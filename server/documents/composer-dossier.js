import { ErreurDocumentaire } from './catalogue.js'
import { preparerDossier } from './dossier.js'
import { executerIntention } from './operations.js'
import { lireCatalogueOrigine } from './stockage.js'

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

// Les preuves d’original et de conversion proviennent des ports de validation serveur.
// Les objets existent déjà. La composition n’écrit que le catalogue.
export async function composerDossierValide(stockage, {
  categorie, documentId, version, fichiersVerifies, pages, annexes, originauxPublics, apercusVerifies, depotsVerifies = [], title,
  conserverNoms = true
}, { autoriser, acteur, operationId, scopeKey, maintenant, plafonds, usages }) {
  exiger(await autoriser({ action: 'composer_dossier', acteur, documentId, categorie }) === true, 'DOCUMENT_INDISPONIBLE')
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const document = catalogue.documents[documentId]
  exiger(document?.category === categorie && !document.trash, 'DOCUMENT_INDISPONIBLE')
  exiger(Array.isArray(fichiersVerifies) && Array.isArray(pages) && Array.isArray(apercusVerifies) &&
    apercusVerifies.length === pages.length, 'COMPOSITION_DOSSIER_INVALIDE')

  const depots = new Map(depotsVerifies.map(depot => [depot.id, depot.meta]))
  exiger(depots.size === depotsVerifies.length, 'REFERENCE_FICHIER_INVALIDE')
  const lireMeta = id => depots.get(id) ?? catalogue.files[id]
  const originaux = new Map()
  for (const original of fichiersVerifies) {
    const meta = lireMeta(original?.id)
    exiger(meta?.documentId === documentId && meta.sha256 === original.sha256 &&
      meta.mediaType === original.mediaType && meta.sizeBytes === original.taille, 'REFERENCE_FICHIER_INVALIDE')
    originaux.set(original.id, meta)
  }

  const preuves = new Map()
  let octetsDerives = 0
  for (const preuve of apercusVerifies) {
    const cle = preuve?.fichier + '/' + preuve?.numero
    const original = originaux.get(preuve?.fichier)
    const derive = lireMeta(preuve?.apercu)
    exiger(original && !preuves.has(cle) && original.sha256 === preuve.sha256Original &&
      derive?.documentId === documentId && derive.mediaType === 'image/webp' &&
      derive.sha256 === preuve.sha256Apercu, 'APERCU_NON_VERIFIE')
    preuves.set(cle, preuve.apercu)
    if (!originaux.has(preuve.apercu)) octetsDerives += derive.sizeBytes
  }
  const plan = await preparerDossier({ categorie, fichiersVerifies, pages, annexes, originauxPublics }, {
    autoriser: () => autoriser({ action: 'composer_dossier', acteur, documentId, categorie }),
    plafonds, usages, octetsDerives
  })
  const dossier = {
    originaux: plan.originaux.map(({ id, nombrePages }) => ({ id, nombrePages })),
    pages: plan.pages.map(page => {
      const apercu = preuves.get(page.fichier + '/' + page.numero)
      exiger(apercu, 'APERCU_NON_VERIFIE')
      return { ...page, apercu }
    }),
    annexes: plan.annexes,
    ...(plan.originauxPublics.length ? { originauxPublics: plan.originauxPublics } : {})
  }
  const noms = new Map(plan.originaux.map(({ id, nom }) => [id, nom]))
  return executerIntention(stockage, {
    commande: { action: 'composer_dossier', documentId, version, dossier, title, depots: depotsVerifies.map(({ id, meta }) => ({
      id, meta: { mediaType: meta.mediaType, sizeBytes: meta.sizeBytes, sha256: meta.sha256, etag: meta.etag, createdAt: meta.createdAt,
        ...(conserverNoms && noms.has(id) && (!Object.hasOwn(catalogue.files, id) || catalogue.files[id].nomOriginal) &&
          { nomOriginal: noms.get(id) }) }
    })) },
    acteur, operationId, scopeKey, maintenant, autoriser
  })
}
