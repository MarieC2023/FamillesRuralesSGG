import { ErreurDocumentaire } from '../../server/documents/catalogue.js'
import { uuidValide } from '../../server/documents/referentiel.js'
import { empreinteRendu, rattacherRendusLocaux, verifierBrouillonLocal } from './depot-pdf-local.mjs'

const duree = 10 * 60_000
const tailleMax = 48_000_000
const limiteFichiers = 18
const limitePages = 18

function exiger(condition, code = 'COMPOSITION_DOSSIER_INVALIDE') {
  if (!condition) throw new ErreurDocumentaire(code)
}

export function creerCompositionLocale(qualifier) {
  const fichierRecettes = new Map()
  let renduEnCours = false

  function expirer() {
    const maintenant = Date.now()
    for (const [id, source] of fichierRecettes) if (source.echeance <= maintenant) fichierRecettes.delete(id)
  }

  function disponible(id, { scopeKey, documentId, version }) {
    const fichier = fichierRecettes.get(id)
    exiger(fichier?.scopeKey === scopeKey && fichier.documentId === documentId && fichier.version === version, 'DOCUMENT_INDISPONIBLE')
    return fichier
  }

  return {
    async preparer(stockage, options, { id, octets, usage }) {
      expirer()
      exiger(await verifierBrouillonLocal(stockage, options), 'DOCUMENT_INDISPONIBLE')
      const precedent = fichierRecettes.get(id)
      if (precedent) {
        const meme = disponible(id, options)
        exiger(meme.sha256 === empreinteRendu(octets) && meme.usage === usage, 'CONFLIT_VERSION')
        return meme.derives.map(({ numero })=>numero)
      }
      exiger(!renduEnCours && fichierRecettes.size < limiteFichiers, 'PLAFOND_DEPOTS_ATTEINT')
      renduEnCours = true
      try {
        const rendu = await qualifier(octets, usage)
        const taille = octets.length + rendu.derives.reduce((total,page)=>total+page.octets.length,0)
        const presentes = [...fichierRecettes.values()].reduce((total,source)=>total+source.taille,0)
        exiger(presentes+taille <= tailleMax, 'TAILLE_DOSSIER_INVALIDE')
        exiger(await verifierBrouillonLocal(stockage, options), 'DOCUMENT_INDISPONIBLE')
        const entree = { ...rendu,id,octets,usage,scopeKey:options.scopeKey,documentId:options.documentId,
          version:options.version,taille,echeance:Date.now()+duree }
        fichierRecettes.set(id,entree)
        setTimeout(() => {
          if (fichierRecettes.get(id) === entree) fichierRecettes.delete(id)
        },duree).unref()
        return rendu.derives.map(({ numero })=>numero)
      } finally { renduEnCours = false }
    },
    async lire(stockage, options, id, numero) {
      expirer()
      exiger(await verifierBrouillonLocal(stockage, options), 'DOCUMENT_INDISPONIBLE')
      const image = disponible(id, options).derives.find(page=>page.numero===numero)
      exiger(image, 'DOCUMENT_INDISPONIBLE')
      return image.octets
    },
    async terminer(stockage, options, { fichiers, pages, annexes }) {
      expirer()
      exiger(Array.isArray(fichiers) && fichiers.length <= 6 &&
        Array.isArray(pages) && pages.length > 0 && pages.length <= limitePages && Array.isArray(annexes) &&
        fichiers.every(fichier=>uuidValide(fichier?.id) && typeof fichier.nom === 'string') &&
        new Set(fichiers.map(fichier=>fichier.id)).size === fichiers.length &&
        pages.every(page=>uuidValide(page?.fichier) && Number.isSafeInteger(page.numero)) && annexes.every(uuidValide))
      const selection = new Set([...pages.map(page=>page.fichier),...annexes])
      exiger(selection.size === fichiers.length && fichiers.every(fichier=>selection.has(fichier.id)))
      const sources = fichiers.map(({ id,nom }) => ({ ...disponible(id,options),nom }))
      const sourcesParId = new Map(sources.map(source=>[source.id,source]))
      exiger(pages.every(page=>sourcesParId.get(page.fichier)?.usage === 'visuel') &&
        annexes.every(id=>sourcesParId.get(id)?.usage === 'annexe'))
      return rattacherRendusLocaux(stockage,options,{ sources,selection:pages,annexes,nommer:true })
    }
  }
}
