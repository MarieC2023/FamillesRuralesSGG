import { createHash } from 'node:crypto'
import { ErreurDocumentaire } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { placerPublicationsExpirees, purgerJournalDocumentaire } from './maintenance.js'
import { marquerPageOrphelins, preparerCorbeillesExpirees, preparerVersionsExpirees, supprimerObjetMarque } from './nettoyage.js'
import { identifiantsChemin, JOUR_MS } from './referentiel.js'
import { exigerEcritureCatalogue, lireCatalogueOrigine } from './stockage.js'

const limiteObjets = 2
const dureeApercu = 5 * 60_000
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex')

async function planifier(stockage, journal, instant) {
  const borne = exigerInstant(instant)
  const { catalogue: source, etag } = await lireCatalogueOrigine(stockage)
  let catalogue = source
  let objetsVus = []
  // Les routines existantes travaillent sur une copie. Seule la page d'objets est lue chez le fournisseur.
  const copie = {
    modeCatalogue: 'v3',
    lireCatalogue: () => ({ catalogue, etag: String(catalogue.revision) }),
    ecrireCatalogue: suivante => { catalogue = suivante },
    async listerFichiers(options) {
      const page = await stockage.listerFichiers(options)
      objetsVus = page.objets
      return page
    }
  }
  const options = { maintenant: instant, limite: limiteObjets }
  const versions = await preparerVersionsExpirees(copie, options)
  const expirations = await placerPublicationsExpirees(copie, options)
  const echeances = await preparerCorbeillesExpirees(copie, { ...options, respecterDelai: true })
  const balayage = await marquerPageOrphelins(copie, { maintenant: instant, limite: 25 })
  const documentaire = await purgerJournalDocumentaire(copie, { ...options, limite: 100 })
  const comptes = journal ? await journal(instant) : null
  const eligibles = catalogue.garbage.filter(marque => {
    const { documentId, fichierId } = identifiantsChemin(marque.pathname)
    const doc = catalogue.documents[documentId]
    return exigerInstant(marque.eligibleAt) <= borne && !catalogue.pendingUploads[fichierId] &&
      (!doc?.trash || exigerInstant(doc.trash.trashedAt) + 7 * JOUR_MS <= borne)
  }).sort((a, b) => a.eligibleAt.localeCompare(b.eligibleAt) || a.pathname.localeCompare(b.pathname))
  const marques = eligibles.slice(0, limiteObjets)
  const tailles = new Map(objetsVus.map(objet => [objet.pathname, objet]))
  const groupes = new Map()
  for (const marque of marques) {
    const objet = tailles.get(marque.pathname)
    const taille = catalogue.files[identifiantsChemin(marque.pathname).fichierId]?.sizeBytes ??
      (objet?.etag === marque.etag && Number.isSafeInteger(objet.sizeBytes) ? objet.sizeBytes : null)
    const groupe = groupes.get(marque.reason) ?? { raison: marque.reason, objets: 0, octets: 0 }
    groupe.objets++
    groupe.octets = groupe.octets === null || taille === null ? null : groupe.octets + taille
    groupes.set(marque.reason, groupe)
  }
  const candidats = [...groupes.values()]
  const octets = candidats.reduce((total, groupe) => total === null || groupe.octets === null ? null : total + groupe.octets, 0)
  const corbeille = Object.entries(catalogue.documents).filter(([id, doc]) => doc.trash && !source.documents[id]?.trash)
    .map(([id]) => source.documents[id]?.current?.title)
  const corbeillesEchues = Object.entries(source.documents).filter(([id, doc]) => doc.trash && (
    !catalogue.documents[id] || (doc.draft || doc.current || doc.next) &&
    !catalogue.documents[id].draft && !catalogue.documents[id].current && !catalogue.documents[id].next)).length
  const afficher = { instant, candidats, nb: marques.length, octets, corbeille, corbeillesEchues, archives: versions.archives,
    journalDocuments: documentaire.supprimes, journalComptes: comptes?.eligibles ?? null, operations: documentaire.operationsSupprimees,
    suite: eligibles.length > marques.length || balayage.suite || versions.suite || expirations.suite || echeances.suite || documentaire.suite || comptes?.suite === true,
    travail: catalogue.revision !== source.revision || marques.length > 0 || (comptes?.eligibles ?? 0) > 0 }
  const revision = empreinte([etag, source.revision, catalogue.maintenance.scanCursor, marques, afficher, comptes?.revision])
  return { catalogue, source, etag, marques, comptes, apercu: { ...afficher, revision } }
}

export async function apercuNettoyageManuel(stockage, journal, instant) {
  return (await planifier(stockage, journal, instant)).apercu
}

export async function nettoyerManuellement(stockage, journal, { instant, revision, maintenant, autoriser }) {
  const age = exigerInstant(maintenant) - exigerInstant(instant)
  if (age < 0 || age > dureeApercu) throw new ErreurDocumentaire('PLAN_NETTOYAGE_MODIFIE')
  const plan = await planifier(stockage, journal, instant)
  if (plan.apercu.revision !== revision || !plan.apercu.travail) throw new ErreurDocumentaire('PLAN_NETTOYAGE_MODIFIE')
  const verifier = async () => {
    if (!await autoriser()) throw new ErreurDocumentaire('NETTOYAGE_NON_AUTORISE')
  }
  await verifier()
  // La révision change même si les objets étaient déjà marqués. Deux confirmations du même aperçu ne s'exécutent pas.
  exigerEcritureCatalogue(stockage, plan.catalogue.schemaVersion)
  const prepare = { ...plan.catalogue, revision: plan.source.revision + 1 }
  if (exigerInstant(prepare.updatedAt) < exigerInstant(instant)) prepare.updatedAt = instant
  await stockage.ecrireCatalogue(prepare, { ifMatch: plan.etag })
  const resultat = { supprimes: 0, dejaAbsents: 0, aReprendre: 0, journalComptesSupprimes: 0,
    journalComptesAReprendre: false, journalDocumentsSupprimes: plan.apercu.journalDocuments,
    misEnCorbeille: plan.apercu.corbeille.length, suite: plan.apercu.suite }
  for (const marque of plan.marques) {
    if (!await autoriser()) { resultat.aReprendre++; continue }
    try {
      const { etat } = await supprimerObjetMarque(stockage, marque, instant)
      if (etat === 'supprime') resultat.supprimes++
      else if (etat === 'deja_absent') resultat.dejaAbsents++
      else resultat.aReprendre++
    } catch { resultat.aReprendre++ }
  }
  if (plan.comptes?.eligibles) {
    try {
      await verifier()
      const traite = await journal(instant, plan.comptes.revision)
      resultat.journalComptesSupprimes = traite.supprimes
    } catch { resultat.journalComptesAReprendre = true }
  }
  return resultat
}
