import { ajouterReferencesContenu, ErreurDocumentaire } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { identifiantsChemin } from './referentiel.js'
import { normaliserPublication, publicationVisible } from './regles.js'
import { lireCatalogueOrigine } from './stockage.js'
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

export async function lireIndicateursStockage(stockage, { maintenant, autoriser, autoriserMaintenance }) {
  const borne = exigerInstant(maintenant)
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const { files, documents, garbage } = catalogue
  const groupes = Object.fromEntries(['utiles', 'programmes', 'expires', 'corbeille', 'brouillonsOuRetires']
    .map(cle => [cle, { documents: 0, octetsLogiques: 0, ids: new Set() }]))
  const autorises = new Set()
  const usages = new Map()
  const archives = new Set()
  const categories = new Map()
  for (const [id, document] of Object.entries(documents)) {
    if (!categories.has(document.category)) categories.set(document.category, await autoriser({ categorie: document.category }) === true)
    if (!categories.get(document.category)) continue
    autorises.add(id)
    const effectif = document.trash ? document : normaliserPublication(document, maintenant, catalogue.schemaVersion === 3)
    const selection = groupes[groupe(document, maintenant)]
    selection.documents++
    for (const contenu of [effectif.current, effectif.next, effectif.draft]) {
      if (!contenu) continue
      const ids = ajouterReferencesContenu(contenu)
      selection.octetsLogiques += octets(files, ids)
      for (const fichier of ids) {
        selection.ids.add(fichier)
        usages.set(fichier, (usages.get(fichier) ?? 0) + 1)
      }
    }
    for (const version of versionsRecuperables(effectif, maintenant)) {
      for (const id of ajouterReferencesContenu(version.contenu)) {
        archives.add(id)
        usages.set(id, (usages.get(id) ?? 0) + 1)
      }
    }
  }

  const connus = Object.keys(files).filter(id => autorises.has(files[id].documentId))
  const recuperables = garbage.filter(marqueur => exigerInstant(marqueur.eligibleAt) <= borne)
    .map(marqueur => identifiantsChemin(marqueur.pathname)?.fichierId)
    .filter(id => files[id] && autorises.has(files[id].documentId))

  for (const [categorie, accordee] of categories) {
    if (accordee && await autoriser({ categorie }) !== true) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
  }
  return {
    releveAu: maintenant,
    ...((await autoriserMaintenance?.()) === true ? {
      suppressionsLogiquesEnAttente: Object.values(documents).filter(doc => doc.trash?.purgeAnticipee).length
    } : {}),
    nettoyage: catalogue.maintenance.purge?.lastRun ? { status: catalogue.maintenance.purge.lastRun.status,
      at: catalogue.maintenance.purge.lastRun.at } : null,
    dernierSuccesNettoyage: catalogue.maintenance.purge?.lastSuccess ?? null,
    groupes: Object.fromEntries(Object.entries(groupes).map(([nom, { documents, octetsLogiques, ids }]) =>
      [nom, { documents, octetsLogiques, octetsUniques: octets(files, ids) }])),
    octetsConnusUniques: octets(files, connus),
    octetsPartages: octets(files, [...usages].filter(([, nombre]) => nombre > 1).map(([id]) => id)),
    octetsTechniquesConnus: octets(files, connus.filter(id => !usages.has(id))),
    octetsPotentiellementRecuperables: octets(files, new Set(recuperables)),
    octetsVersionRecuperable: octets(files, archives),
    octetsEffectivementLiberes: { etat: 'indisponible' },
    stockagePhysiqueObserve: { etat: 'indisponible' },
    quotasFournisseur: { etat: 'indisponible' }
  }
}
