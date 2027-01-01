import { collecterAlertesDocumentaires } from './alertes.js'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { ErreurDocumentaire } from './catalogue.js'
import { echeanceCalendaireParis, exigerInstant } from './dates.js'
import { lireCatalogueOrigine, modifierCatalogue } from './stockage.js'
import { preparerCorbeillesExpirees, preparerVersionsExpirees, supprimerObjetMarque } from './nettoyage.js'
import { JOUR_MS } from './referentiel.js'

export function echeanceJournal(instant) {
  const date = new Date(exigerInstant(instant))
  const jour = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + 3)
  const dernier = new Date(date)
  dernier.setUTCMonth(dernier.getUTCMonth() + 1, 0)
  date.setUTCDate(Math.min(jour, dernier.getUTCDate()))
  return date.toISOString()
}

export async function purgerJournalDocumentaire(stockage, { maintenant, limite }) {
  const borne = exigerInstant(maintenant)
  verifierLimite(limite)
  return modifierCatalogue(stockage, {
    maintenant,
    preparer(catalogue) {
      const expires = catalogue.documentEvents.filter(event => exigerInstant(echeanceJournal(event.at)) <= borne)
        .sort((a, b) => exigerInstant(a.at) - exigerInstant(b.at) || a.id.localeCompare(b.id))
      const selection = new Set(expires.slice(0, limite).map(event => event.id))
      catalogue.documentEvents = catalogue.documentEvents.filter(event => !selection.has(event.id))
      const operationsExpirees = catalogue.recentOperations.filter(operation => exigerInstant(operation.expiresAt) <= borne)
        .sort((a, b) => exigerInstant(a.expiresAt) - exigerInstant(b.expiresAt) || a.id.localeCompare(b.id))
      const restantes = limite - selection.size
      const operations = new Set(operationsExpirees.slice(0, restantes).map(operation => operation.id))
      catalogue.recentOperations = catalogue.recentOperations.filter(operation => !operations.has(operation.id))
      return { changement: selection.size + operations.size > 0, resultat: {
        supprimes: selection.size, operationsSupprimees: operations.size,
        suite: expires.length > limite || operationsExpirees.length > restantes
      } }
    }
  })
}

export function selectionnerCorbeillesExpirees(catalogue, maintenant, limite) {
  const instant = exigerInstant(maintenant)
  verifierLimite(limite)
  return Object.entries(catalogue.documents)
    .filter(([, doc]) => doc.trash && exigerInstant(doc.trash.trashedAt) + 7 * JOUR_MS <= instant)
    .sort(([idA, a], [idB, b]) =>
      exigerInstant(a.trash.trashedAt) - exigerInstant(b.trash.trashedAt) || idA.localeCompare(idB))
    .slice(0, limite)
    .map(([id]) => id)
}

function verifierLimite(limite) {
  if (!Number.isSafeInteger(limite) || limite < 1) throw new ErreurDocumentaire('LIMITE_PURGE_INVALIDE')
}

export async function purgerLotMarqueurs(stockage, { maintenant, limite, apres = null, avantObjet }) {
  const instant = exigerInstant(maintenant)
  verifierLimite(limite)
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const eligibles = catalogue.garbage
    .filter(marqueur => exigerInstant(marqueur.eligibleAt) <= instant)
    .sort((a, b) => exigerInstant(a.eligibleAt) - exigerInstant(b.eligibleAt) || a.pathname.localeCompare(b.pathname))
  // Le curseur fait avancer le balayage même quand un objet reste indisponible.
  const lot = eligibles.filter(marqueur => !apres ||
    exigerInstant(marqueur.eligibleAt) > exigerInstant(apres.eligibleAt) ||
    (exigerInstant(marqueur.eligibleAt) === exigerInstant(apres.eligibleAt) && marqueur.pathname.localeCompare(apres.pathname) > 0))
  const selection = lot.slice(0, limite)
  let resolus = 0
  let enEchec = 0
  for (const marqueur of selection) {
    await avantObjet?.()
    try {
      const resultat = await supprimerObjetMarque(stockage, marqueur, maintenant)
      if (resultat.etat !== 'non_eligible') resolus++
    } catch {
      enEchec++
    }
  }
  const dernier = selection.at(-1)
  const suivant = lot.length > selection.length
    ? { pathname: dernier.pathname, eligibleAt: dernier.eligibleAt }
    : null
  return { resolus, enEchec, suite: suivant !== null || enEchec > 0, suivant }
}

const BAIL_MS = 60_000
const BUDGET_MS = 20_000
const MAX_OBJETS = 10

// Le curseur et la borne survivent aux nouvelles instances. La suppression reste protégée par le marqueur et l’ETag.
export async function executerPurgeBlob(stockage, { limite, horloge = () => new Date().toISOString(), id = randomUUID() }) {
  verifierLimite(limite)
  if (limite > MAX_OBJETS) throw new ErreurDocumentaire('LIMITE_PURGE_INVALIDE')
  const debut = horloge()
  const t0 = exigerInstant(debut)
  const bail = { id, expiresAt: new Date(t0 + BAIL_MS).toISOString() }
  const reserver = copie => {
    const purge = copie.maintenance.purge ??= { lease: null, cutoff: null, cursor: null, hadFailures: false, lastRun: null, lastSuccess: null }
    if (purge.lease && exigerInstant(purge.lease.expiresAt) > t0) return { changement: false, resultat: null }
    if (!purge.cutoff && purge.lastSuccess?.slice(0, 10) === debut.slice(0, 10)) return { changement: false, resultat: null }
    purge.lease = bail
    purge.cutoff ??= debut
    return { changement: true, resultat: { cutoff: purge.cutoff, cursor: purge.cursor, hadFailures: purge.hadFailures, lastSuccess: purge.lastSuccess } }
  }
  const etat = await modifierCatalogue(stockage, {
    maintenant: debut, preparer: reserver,
    reconcilier: copie => {
      const purge = copie.maintenance.purge
      return purge?.lease?.id === id ? { cutoff: purge.cutoff, cursor: purge.cursor, hadFailures: purge.hadFailures, lastSuccess: purge.lastSuccess } : null
    }
  })
  if (!etat) return { etat: 'ignore' }

  let resultat
  let statut
  try {
    resultat = await purgerLotMarqueurs(stockage, {
      maintenant: etat.cutoff, limite, apres: etat.cursor,
      avantObjet: async () => {
        if (exigerInstant(horloge()) >= t0 + BUDGET_MS) throw new ErreurDocumentaire('BUDGET_PURGE_DEPASSE')
        const { catalogue } = await lireCatalogueOrigine(stockage)
        if (catalogue.maintenance.purge?.lease?.id !== id) throw new ErreurDocumentaire('BAIL_PURGE_PERDU')
      }
    })
    statut = resultat.suite || etat.hadFailures ? 'partiel' : 'termine'
  } catch {
    resultat = { resolus: 0, enEchec: 1, suite: true, suivant: etat.cursor }
    statut = 'echec'
  }
  const fin = horloge()
  const rapport = { id, at: fin, status: statut, resolved: resultat.resolus, failed: resultat.enEchec }
  const confirme = copie => copie.maintenance.purge?.lastRun?.id === id ? rapport : null
  return modifierCatalogue(stockage, {
    maintenant: fin,
    preparer(copie) {
      const purge = copie.maintenance.purge
      if (purge?.lease?.id !== id || exigerInstant(purge.lease.expiresAt) <= exigerInstant(fin)) {
        throw new ErreurDocumentaire('BAIL_PURGE_PERDU')
      }
      purge.lease = null
      purge.lastRun = rapport
      purge.cursor = resultat.suivant
      purge.hadFailures ||= resultat.enEchec > 0
      if (statut !== 'echec' && !purge.cursor) {
        purge.cutoff = null
        purge.hadFailures = false
      }
      if (statut === 'termine') purge.lastSuccess = fin
      return { changement: true, resultat: rapport }
    },
    reconcilier: confirme
  })
}

const temporaires = new Set([
  'restauration.menus', 'restauration.allergenes', 'restauration.fermetures',
  'loisirs.mercredis', 'loisirs.ouvertures', 'loisirs.vacances', 'loisirs.camps', 'loisirs.ponctuel'
])

export async function placerPublicationsExpirees(stockage, { maintenant, limite }) {
  const borne = exigerInstant(maintenant)
  verifierLimite(limite)
  return modifierCatalogue(stockage, {
    maintenant,
    preparer(catalogue) {
      const eligibles = []
      for (const [id, document] of Object.entries(catalogue.documents)) {
        if (!temporaires.has(document.category) || document.trash || document.withdrawnAt || document.next ||
            !document.current?.endAt || exigerInstant(document.current.endAt) > borne) continue
        const { startAt: _debut, endAt, ...publie } = document.current
        // Une copie de travail identique subsiste après publication. Seul un brouillon distinct bloque la corbeille.
        if (document.draft && !isDeepStrictEqual(document.draft, publie)) continue
        const echeance = echeanceCalendaireParis(endAt, 30)
        if (exigerInstant(echeance) <= borne) eligibles.push({ id, document, echeance })
      }
      eligibles.sort((a, b) => exigerInstant(a.echeance) - exigerInstant(b.echeance) || a.id.localeCompare(b.id))
      const selection = eligibles.slice(0, limite)
      for (const { id, document } of selection) {
        catalogue.documentEvents.push({ id: randomUUID(), at: maintenant, documentId: id, category: document.category,
          actor: '00000000-0000-4000-8000-000000000000', action: 'corbeille_automatique' })
        document.trash = { trashedAt: maintenant }
        document.updatedAt = maintenant
        document.version++
        catalogue.categoryRevisions[document.category] = (catalogue.categoryRevisions[document.category] ?? 0) + 1
      }
      return { changement: selection.length > 0, resultat: { places: selection.length, suite: eligibles.length > limite } }
    }
  })
}

export async function entretenirDocumentsBlob(stockage, options) {
  const maintenant = options.horloge?.() ?? new Date().toISOString()
  const alertes = await collecterAlertesDocumentaires(stockage, maintenant)
    .then(nouvelles => ({ nouvelles, echec:false }), () => ({ nouvelles:0, echec:true }))
  const versions = await preparerVersionsExpirees(stockage, { maintenant, limite: options.limite })
  const expirations = await placerPublicationsExpirees(stockage, { maintenant, limite: options.limite })
  const corbeille = await preparerCorbeillesExpirees(stockage, { maintenant, limite: options.limite })
  const objets = await executerPurgeBlob(stockage, options)
  const journal = await purgerJournalDocumentaire(stockage, { maintenant, limite: options.limite })
  return { versions, expirations, corbeille, objets, journal, alertes,
    suite: alertes.echec || versions.suite || expirations.suite || corbeille.suite || journal.suite || objets.status === 'partiel' || objets.status === 'echec' }
}

// Les deux traitements ont chacun la responsabilité de leur verrou et de leur état durable.
export async function traiterMaintenances({ blob, postgres }, maintenant) {
  const borne = exigerInstant(maintenant)
  async function executer(traiter) {
    try {
      const resultat = await traiter({ maintenant, borne })
      const echecObjets = resultat.objets?.status === 'echec' || resultat.objets?.failed > 0
      return { etat: echecObjets ? 'echec' : resultat.suite ? 'partiel' : 'termine', resultat }
    } catch {
      return { etat: 'echec' }
    }
  }
  const [etatBlob, etatPostgres] = await Promise.all([executer(blob), executer(postgres)])
  return { blob: etatBlob, postgres: etatPostgres }
}
