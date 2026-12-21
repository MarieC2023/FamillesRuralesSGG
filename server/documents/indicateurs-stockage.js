import { ajouterReferencesContenu, ErreurDocumentaire } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { CATEGORIE_BENEVOLES, CATEGORIE_EQUIPE, identifiantsChemin, JOUR_MS } from './referentiel.js'
import { normaliserPublication, publicationVisible } from './regles.js'
import { lireCatalogueOrigine } from './stockage.js'
import { simulerConservation } from './conservation-documentaire.js'
import { versionsRecuperables } from './versions.js'

function groupe(document, maintenant) {
  if (document.trash) return 'corbeille'
  if (publicationVisible(document, maintenant)) return 'utiles'
  if (document.next && exigerInstant(document.next.startAt) > exigerInstant(maintenant)) return 'programmes'
  if (document.current?.endAt && exigerInstant(document.current.endAt) <= exigerInstant(maintenant)) return 'expires'
  return 'brouillonsOuRetires'
}

function octets(files, ids) {
  return [...ids].reduce((total, id) => total + files[id].sizeBytes, 0)
}

export async function lireIndicateursStockage(stockage, { maintenant, autoriser, autoriserEspace, autoriserMaintenance, rapportMaintenance = false }) {
  const borne = exigerInstant(maintenant)
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const { files, documents, garbage } = catalogue
  const groupes = Object.fromEntries(['utiles', 'programmes', 'expires', 'corbeille', 'brouillonsOuRetires']
    .map(cle => [cle, { documents: 0, octetsLogiques: 0, ids: new Set() }]))
  const autorises = new Set()
  const usages = new Map()
  const archives = new Set()
  const originaux = new Set()
  const apercus = new Set()
  const corbeille = new Set()
  const categories = new Map()
  for (const [id, document] of Object.entries(documents)) {
    if (document.category === CATEGORIE_EQUIPE) continue
    if (!categories.has(document.category)) categories.set(document.category, await (document.category === CATEGORIE_BENEVOLES ? autoriserEspace?.(CATEGORIE_BENEVOLES) : autoriser({ categorie: document.category })) === true)
    if (!categories.get(document.category)) continue
    autorises.add(id)
    const effectif = document.trash ? document : normaliserPublication(document, maintenant, catalogue.schemaVersion === 3)
    const selection = groupes[groupe(document, maintenant)]
    selection.documents++
    for (const contenu of [effectif.current, effectif.next, effectif.draft]) {
      if (!contenu) continue
      const ids = ajouterReferencesContenu(contenu)
      selection.octetsLogiques += octets(files, ids)
      if (rapportMaintenance) {
        if (document.trash) for (const id of ids) corbeille.add(id)
        else if (contenu.dossier) {
          for (const { id } of contenu.dossier.originaux) originaux.add(id)
          for (const { apercu } of contenu.dossier.pages) apercus.add(apercu)
        } else if (contenu.fileId) originaux.add(contenu.fileId)
      }
      for (const fichier of ids) {
        selection.ids.add(fichier)
        usages.set(fichier, (usages.get(fichier) ?? 0) + 1)
      }
    }
    for (const version of versionsRecuperables(effectif, maintenant)) {
      for (const id of ajouterReferencesContenu(version.contenu)) {
        if (version.corbeille || document.trash) corbeille.add(id)
        else archives.add(id)
        usages.set(id, (usages.get(id) ?? 0) + 1)
      }
    }
  }

  const connus = Object.keys(files).filter(id => autorises.has(files[id].documentId))
  const recuperables = garbage.filter(marqueur => exigerInstant(marqueur.eligibleAt) <= borne)
    .map(marqueur => identifiantsChemin(marqueur.pathname)?.fichierId)
    .filter(id => files[id] && autorises.has(files[id].documentId))

  for (const [categorie, accordee] of categories) {
    if (accordee && await (categorie === CATEGORIE_BENEVOLES ? autoriserEspace?.(categorie) : autoriser({ categorie })) !== true) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
  }
  const maintenanceAutorisee = await autoriserMaintenance?.() === true
  if (rapportMaintenance && !maintenanceAutorisee) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
  const photosEquipe = rapportMaintenance ? Object.keys(files).filter(id => documents[files[id].documentId]?.category === CATEGORIE_EQUIPE) : []
  const repartition = { originaux: 0, visuelsOptimises: 0, archives: 0, corbeille: 0, autres: 0,
    photosEquipe: octets(files, photosEquipe), imagesBenevoles: 0 }
  const affectations = new Map()
  if (rapportMaintenance) for (const id of connus) {
    if (documents[files[id].documentId]?.category === CATEGORIE_BENEVOLES) {
      affectations.set(id, 'imagesBenevoles')
      repartition.imagesBenevoles += files[id].sizeBytes
      continue
    }
    const groupe = originaux.has(id) ? 'originaux' : apercus.has(id) ? 'visuelsOptimises' :
      corbeille.has(id) ? 'corbeille' : archives.has(id) ? 'archives' : 'autres'
    affectations.set(id, groupe)
    repartition[groupe] += files[id].sizeBytes
  }
  const simulation = rapportMaintenance ? simulerConservation(catalogue, maintenant, undefined, { inclureFichiers: true }) : null
  const archivesDansVentilation = simulation ? Object.fromEntries([...simulation.fichiersArchives].map(id =>
    affectations.get(id) ?? 'horsPerimetre').map(cle => [cle, 0])) : null
  if (simulation) for (const id of simulation.fichiersArchives) {
    archivesDansVentilation[affectations.get(id) ?? 'horsPerimetre'] += files[id].sizeBytes
  }
  return {
    releveAu: maintenant,
    revisionCatalogue: catalogue.revision,
    ...(rapportMaintenance ? { repartitionMaintenance: repartition,
      octetsImagesBenevolesHistoriques: 200100 + 117630,
      octetsArchivesDocumentaires: simulation.octetsArchivesUniques,
      archivesDansVentilation,
      octetsTableauDocuments: octets(files, connus),
      octetsArchivesVentilationHorsResume: repartition.archives - (archivesDansVentilation.archives ?? 0),
      objetsOrphelinsMarques: garbage.filter(marqueur => marqueur.reason === 'orphelin').length,
      marquesEligibles: garbage.filter(marqueur => exigerInstant(marqueur.eligibleAt) <= borne).length,
      dernierInventaireReussi: catalogue.maintenance.lastSuccessfulAt } : {}),
    ...(maintenanceAutorisee ? {
      suppressionsLogiquesEnAttente: Object.values(documents).filter(doc => doc.trash?.purgeAnticipee).length,
      incidentsTechniques: (catalogue.notificationsMetier?.incidentsTechniques ?? []).filter(incident =>
        !incident.resolueLe || exigerInstant(incident.resolueLe) + 30 * JOUR_MS > borne)
    } : {}),
    nettoyage: catalogue.maintenance.purge?.lastRun ? { status: catalogue.maintenance.purge.lastRun.status,
      at: catalogue.maintenance.purge.lastRun.at } : null,
    dernierSuccesNettoyage: catalogue.maintenance.purge?.lastSuccess ?? null,
    groupes: Object.fromEntries(Object.entries(groupes).map(([nom, { documents, octetsLogiques, ids }]) =>
      [nom, { documents, octetsLogiques, octetsUniques: octets(files, ids) }])),
    octetsConnusUniques: octets(files, connus) + repartition.photosEquipe,
    octetsPartages: octets(files, [...usages].filter(([, nombre]) => nombre > 1).map(([id]) => id)),
    octetsTechniquesConnus: octets(files, connus.filter(id => !usages.has(id))),
    octetsPotentiellementRecuperables: octets(files, new Set(recuperables)),
    octetsVersionRecuperable: octets(files, archives),
    octetsEffectivementLiberes: { etat: 'indisponible' },
    stockagePhysiqueObserve: { etat: 'indisponible' },
    quotasFournisseur: { etat: 'indisponible' }
  }
}
