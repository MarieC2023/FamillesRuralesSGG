import { isDeepStrictEqual } from 'node:util'
import { ajouterReferencesContenu, referencesFichiers } from './catalogue.js'
import { echeanceCalendaireParis, exigerInstant } from './dates.js'
import { versionsArchiveesDocument } from './operations.js'
import { normaliserPublication, publicationVisible } from './regles.js'
import { versionsRecuperables } from './versions.js'

export const politiqueConservationCible = Object.freeze({
  jours: Object.freeze({ precedente: 30, archives: 30, expires: 30, corbeille: 7 }),
  moisJournal: 3,
  categoriesExpirees: Object.freeze(['restauration.menus', 'loisirs.mercredis', 'loisirs.vacances']),
  categories: Object.freeze({
    'restauration.allergenes': Object.freeze({ validationParticuliere: true }),
    administratif: Object.freeze({ validationParticuliere: true })
  })
})

function avantEcheance(date, jours, instant) {
  return exigerInstant(echeanceCalendaireParis(date, jours)) <= instant
}

export function simulerConservation(catalogue, maintenant, politique = politiqueConservationCible, { inclureFichiers = false } = {}) {
  const borne = exigerInstant(maintenant)
  const conserver = catalogue.schemaVersion === 3
  const apresSimulation = { ...catalogue, documents: {} }
  const objetsCandidats = new Set()
  const objetsArchives = new Set()
  const archives = []
  let archivesEligibles = 0
  const documentsExpires = []
  const octets = ids => [...ids].reduce((total, id) => total + catalogue.files[id].sizeBytes, 0)
  for (const [id, source] of Object.entries(catalogue.documents)) {
    if (['equipe', 'benevoles'].includes(source.category)) {
      apresSimulation.documents[id] = source
      continue
    }
    const document = source.trash ? source : normaliserPublication(source, maintenant, conserver)
    const versions = versionsArchiveesDocument(source, maintenant, conserver)
    const derniere = versions.reduce((precedente, version) =>
      !precedente || exigerInstant(version.remplaceeLe) >= exigerInstant(precedente.remplaceeLe) ? version : precedente, null)
    const regle = politique.categories[document.category]
    const jours = { ...politique.jours, ...regle?.jours }
    const recuperables = new Set(versionsRecuperables(document, maintenant).map(version => version.id))
    const conservees = []
    for (const version of versions) {
      if (version.corbeille) {
        conservees.push(version)
        continue
      }
      const fichiers = ajouterReferencesContenu(version.contenu)
      for (const idFichier of fichiers) objetsArchives.add(idFichier)
      const delai = version === derniere ? jours.precedente : jours.archives
      const eligible = !regle?.validationParticuliere && !document.trash && !recuperables.has(version.id) &&
        avantEcheance(version.remplaceeLe, delai, borne)
      if (eligible) {
        archivesEligibles++
        for (const idFichier of fichiers) objetsCandidats.add(idFichier)
      } else conservees.push(version)
      archives.push({
        documentId: id, versionDocument: document.version, id: version.id, categorie: document.category,
        title: version.contenu.title, date: version.remplaceeLe, octets: octets(fichiers),
        conservationJours: regle?.validationParticuliere ? null : delai,
        eligibleAu: regle?.validationParticuliere ? null : echeanceCalendaireParis(version.remplaceeLe, delai),
        motif: regle?.validationParticuliere ? 'validation_categorie' : recuperables.has(version.id) ? 'restaurable' :
          version === derniere ? 'version_precedente' : 'archive_historique',
        nettoyage: regle?.validationParticuliere ? 'validation_particuliere' : eligible ? 'candidat' : 'conserve'
      })
    }
    apresSimulation.documents[id] = { ...document, anciennesVersions: conservees }
    const courant = document.current
    if (politique.categoriesExpirees.includes(document.category) && !regle?.validationParticuliere && !document.slot && !document.trash && !document.withdrawnAt && !document.next &&
        courant?.endAt && !publicationVisible(document, maintenant) &&
        avantEcheance(courant.endAt, jours.expires, borne)) {
      // Un brouillon distinct reste protégé même lorsque le document public a expiré.
      const { startAt: _debut, endAt: _fin, ...publie } = courant
      if (!document.draft || isDeepStrictEqual(document.draft, publie)) {
        documentsExpires.push({ id, categorie: document.category, title: courant.title, date: courant.endAt })
      }
    }
  }
  const references = referencesFichiers(apresSimulation)
  const objetsSansAutreReference = [...objetsCandidats].filter(id => !references.has(id) && !catalogue.pendingUploads[id])
  return {
    archives: archives.sort((a, b) => exigerInstant(b.date) - exigerInstant(a.date) || a.id.localeCompare(b.id)),
    octetsArchivesUniques: octets(objetsArchives),
    ...(inclureFichiers ? { fichiersArchives: objetsArchives } : {}),
    documentsExpires: documentsExpires.sort((a, b) => exigerInstant(a.date) - exigerInstant(b.date) || a.id.localeCompare(b.id)),
    simulation: { archivesEligibles, expiresEligibles: documentsExpires.length, octetsSansAutreReference: octets(objetsSansAutreReference) }
  }
}
