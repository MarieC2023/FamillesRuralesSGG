import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { ErreurDocumentaire } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { projeterVisuel } from './regles.js'
import { JOUR_MS } from './referentiel.js'
import { lireCatalogueOrigine, modifierCatalogue } from './stockage.js'
import { MAX_ALERTES, MAX_LECTURES_ALERTES } from '../../shared/alertes-documentaires.js'
import { codesIncidentsNettoyage } from '../../shared/incidents-maintenance.js'

const vide = () => ({ evenements:[], lectures:[] })
const visuelsObligatoires = ['restauration.menus', 'restauration.allergenes']
const retentionLue = 30 * JOUR_MS
const retentionNonLue = 90 * JOUR_MS
const cle = (...elements) => createHash('sha256').update(JSON.stringify(elements)).digest('hex')

function ajouter(candidats, type, categorie, documentId, at, signature, titre) {
  candidats.push({ id:cle(type,categorie,documentId,signature), type, categorie, documentId, at, ...(titre && { titre }) })
}

export function evenementsAlertes(catalogue, maintenant) {
  const borne = exigerInstant(maintenant)
  const candidats = []
  for (const [id, doc] of Object.entries(catalogue.documents)) {
    if (doc.trash || doc.withdrawnAt) continue
    const publication = doc.next && exigerInstant(doc.next.startAt) <= borne ? doc.next : doc.current
    if (!publication || exigerInstant(publication.startAt) > borne) continue
    const start = exigerInstant(publication.startAt)
    const publiee = catalogue.documentEvents.findLast(ev => ev.documentId === id && ev.action === 'publier' && exigerInstant(ev.at) <= start)
    // Pour une publication immédiate, le journal et le début ont le même instant.
    if (doc.next === publication || (publiee && exigerInstant(publiee.at) < start)) {
      ajouter(candidats,'publication',doc.category,id,publication.startAt,publication.startAt, publication.title)
    }
    if (publication.endAt) {
      const fin = exigerInstant(publication.endAt)
      const reste = fin - borne
      const type = reste <= 0 ? 'expiration' : reste <= JOUR_MS ? 'expiration_1j' : reste <= 7 * JOUR_MS ? 'expiration_7j' : null
      if (type) ajouter(candidats,type,doc.category,id,
        new Date(Math.max(start,fin - ({ expiration_7j:7, expiration_1j:1, expiration:0 })[type] * JOUR_MS)).toISOString(),
        publication.startAt + '/' + publication.endAt, publication.title)
    }
  }
  for (const categorie of visuelsObligatoires) {
    if (projeterVisuel(catalogue,categorie,maintenant).etat === 'masque') {
      ajouter(candidats,'visuel_absent',categorie,null,maintenant,categorie)
    }
  }
  return candidats.filter(event => exigerInstant(event.at) > borne - retentionNonLue)
}

function nonExpiree(ev, lecture, borne) {
  if (ev.type === 'visuel_absent') return !ev.resolueLe || exigerInstant(ev.resolueLe) + retentionLue > borne
  if (lecture) return !lecture.lueLe || exigerInstant(lecture.lueLe) + retentionLue > borne
  return exigerInstant(ev.at) + retentionNonLue > borne
}

function conserverAlertes(evenements, anciennesLectures, maintenant) {
  const borne = exigerInstant(maintenant)
  const lectures = anciennesLectures.map(ligne => ligne.lueLe ? ligne : { ...ligne, lueLe: maintenant })
  const dernieresLectures = new Map()
  for (const lecture of lectures) {
    if (lecture.lueLe > (dernieresLectures.get(lecture.id)?.lueLe ?? '')) dernieresLectures.set(lecture.id, lecture)
  }
  const conservees = [...evenements].filter(ev => nonExpiree(ev, null, borne) ||
    (dernieresLectures.has(ev.id) && nonExpiree(ev, dernieresLectures.get(ev.id), borne)))
  const actives = conservees.filter(ev => ev.type === 'visuel_absent' && !ev.resolueLe)
  const ordinaires = conservees.filter(ev => !actives.includes(ev)).sort((a, b) => a.at.localeCompare(b.at))
  const bornees = [...actives, ...ordinaires.slice(Math.max(0, ordinaires.length + actives.length - MAX_ALERTES))]
    .sort((a, b) => a.at.localeCompare(b.at))
  const ids = new Set(bornees.map(ev=>ev.id))
  return { evenements:bornees, lectures:lectures.filter(lecture=>ids.has(lecture.id)) }
}

export function consignerProgrammationDocumentaire(catalogue, { documentId, categorie, operationId, maintenant, titre }) {
  const precedentes = catalogue.notificationsMetier ?? vide()
  const evenements = [...precedentes.evenements]
  ajouter(evenements,'programmation',categorie,documentId,maintenant,operationId,titre)
  catalogue.notificationsMetier = { ...precedentes, ...conserverAlertes(evenements, precedentes.lectures, maintenant) }
}

function actualiserIncidents(catalogue, precedents, maintenant) {
  const purge = catalogue.maintenance.purge
  const borne = exigerInstant(maintenant)
  const actifs = new Set(codesIncidentsNettoyage({
    status: purge?.lastRun?.status, dernierSucces: Date.parse(purge?.lastSuccess)
  }, borne))
  const incidents = []
  for (const incident of precedents) {
    if (incident.resolueLe) {
      if (exigerInstant(incident.resolueLe) + retentionLue > borne) incidents.push(incident)
    } else {
      incidents.push(actifs.delete(incident.code) ? incident : { ...incident, resolueLe: maintenant })
    }
  }
  for (const code of actifs) incidents.push({ code, detecteeLe: maintenant, resolueLe: null })
  return incidents
}

export async function collecterAlertesDocumentaires(stockage, maintenant, supplement = []) {
  if (stockage.modeCatalogue !== 'v3') return 0
  let attendu
  const resultat = await modifierCatalogue(stockage, {
    maintenant,
    async preparer(catalogue) {
      const precedentes = catalogue.notificationsMetier ?? vide()
      const proposees = [...evenementsAlertes(catalogue,maintenant),...supplement]
      const absences = new Set(proposees.filter(ev=>ev.type === 'visuel_absent').map(ev=>ev.categorie))
      const connues = new Map(precedentes.evenements.map(ev => [ev.id,
        ev.type === 'visuel_absent' && !ev.resolueLe && !absences.has(ev.categorie) ? { ...ev, resolueLe: maintenant } : ev]))
      const absencesActives = new Set([...connues.values()]
        .filter(ev => ev.type === 'visuel_absent' && !ev.resolueLe).map(ev => ev.categorie))
      let nouvelles = 0
      for (const proposition of proposees) {
        const absence = proposition.type === 'visuel_absent'
        if (absence && absencesActives.has(proposition.categorie)) continue
        const ev = absence ? { ...proposition, id: cle(proposition.id, maintenant) } : proposition
        if (!connues.has(ev.id)) {
          connues.set(ev.id, ev)
          if (absence) absencesActives.add(ev.categorie)
          nouvelles++
        }
      }
      const suivant = conserverAlertes(connues.values(), precedentes.lectures, maintenant)
      const incidents = actualiserIncidents(catalogue, precedentes.incidentsTechniques ?? [], maintenant)
      if (incidents.length) suivant.incidentsTechniques = incidents
      if (isDeepStrictEqual(suivant, precedentes)) return { changement:false, resultat:{ nouvelles:0 } }
      catalogue.schemaVersion = 3
      catalogue.notificationsMetier = suivant
      attendu = { suivant, nouvelles }
      return { changement:true, resultat:{ nouvelles } }
    },
    reconcilier(catalogue) {
      return attendu && isDeepStrictEqual(catalogue.notificationsMetier, attendu.suivant)
        ? { nouvelles:attendu.nouvelles } : null
    }
  })
  return resultat.nouvelles
}

export function alertePublicationRefusee({ documentId, categorie, operationId, maintenant }) {
  const evenements = []
  ajouter(evenements,'echec_publication',categorie,documentId,maintenant,operationId)
  return evenements[0]
}

async function visibles(catalogue, contexte, maintenant) {
  const { evenements, lectures } = catalogue.notificationsMetier ?? vide()
  const lues = new Map(lectures.filter(ligne=>ligne.acteur === contexte.acteur).map(ligne=>[ligne.id, ligne]))
  const borne = exigerInstant(maintenant)
  const droits = new Map()
  const liste = []
  for (const ev of evenements) {
    if (!nonExpiree(ev, lues.get(ev.id), borne)) continue
    if (!droits.has(ev.categorie)) droits.set(ev.categorie, await contexte.autoriserAlerte(ev.categorie))
    if (droits.get(ev.categorie)) liste.push({ ...ev, lue:lues.has(ev.id) })
  }
  return liste.reverse()
}

export async function lireAlertesDocumentaires(stockage, contexte, maintenant = new Date().toISOString()) {
  const { catalogue } = await lireCatalogueOrigine(stockage)
  return visibles(catalogue, contexte, maintenant)
}

export async function marquerAlertesLues(stockage, contexte, ids, maintenant) {
  let categories
  return modifierCatalogue(stockage, {
    maintenant,
    async preparer(catalogue) {
      const demandes = new Set(ids)
      const choix = (await visibles(catalogue, contexte, maintenant)).filter(ev => demandes.has(ev.id))
      if (choix.length !== demandes.size) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
      const aMarquer = choix.filter(ev => !ev.lue)
      if (!aMarquer.length) return { changement:false, resultat:{ ok:true } }
      const lectures = catalogue.notificationsMetier.lectures
      if (lectures.length + aMarquer.length > MAX_LECTURES_ALERTES) throw new ErreurDocumentaire('SERVICE_INDISPONIBLE')
      categories = new Set(aMarquer.map(ev=>ev.categorie))
      for (const { id } of aMarquer) lectures.push({ id, acteur:contexte.acteur, lueLe: maintenant })
      return { changement:true, resultat:{ ok:true } }
    },
    async avantEcriture() {
      for (const categorie of categories) {
        if (!await contexte.autoriserAlerte(categorie)) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
      }
    },
    async reconcilier(catalogue) {
      const liste = await visibles(catalogue, contexte, maintenant)
      return ids.every(id=>liste.some(ev=>ev.id===id && ev.lue)) ? { ok:true } : null
    }
  })
}
