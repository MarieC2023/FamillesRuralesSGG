import { createHash } from 'node:crypto'
import { ErreurDocumentaire } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { projeterVisuel } from './regles.js'
import { JOUR_MS } from './referentiel.js'
import { lireCatalogueOrigine, modifierCatalogue } from './stockage.js'
import { MAX_ALERTES, MAX_LECTURES_ALERTES } from '../../shared/alertes-documentaires.js'

const vide = () => ({ evenements:[], lectures:[] })
const visuelsObligatoires = ['restauration.menus', 'restauration.allergenes']
const retention = 30 * JOUR_MS
const cle = (...elements) => createHash('sha256').update(JSON.stringify(elements)).digest('hex')

function ajouter(candidats, type, categorie, documentId, at, signature) {
  candidats.push({ id:cle(type,categorie,documentId,signature), type, categorie, documentId, at })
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
    if (doc.next === publication || publiee && exigerInstant(publiee.at) < start) {
      ajouter(candidats,'publication',doc.category,id,publication.startAt,publication.startAt)
    }
    if (publication.endAt) {
      const fin = exigerInstant(publication.endAt)
      const reste = fin - borne
      const type = reste <= 0 ? 'expiration' : reste <= JOUR_MS ? 'expiration_1j' : reste <= 7 * JOUR_MS ? 'expiration_7j' : null
      if (type) ajouter(candidats,type,doc.category,id,
        new Date(Math.max(start,fin - ({ expiration_7j:7, expiration_1j:1, expiration:0 })[type] * JOUR_MS)).toISOString(),
        publication.startAt + '/' + publication.endAt)
    }
  }
  for (const categorie of visuelsObligatoires) {
    if (projeterVisuel(catalogue,categorie,maintenant).etat === 'masque') {
      ajouter(candidats,'visuel_absent',categorie,null,maintenant,categorie)
    }
  }
  return candidats.filter(event => exigerInstant(event.at) >= borne - retention)
}

function conserverAlertes(evenements, lectures) {
  const bornees = [...evenements].sort((a,b)=>a.at.localeCompare(b.at)).slice(-MAX_ALERTES)
  const ids = new Set(bornees.map(ev=>ev.id))
  return { evenements:bornees, lectures:lectures.filter(lecture=>ids.has(lecture.id)) }
}

export function consignerProgrammationDocumentaire(catalogue, { documentId, categorie, operationId, maintenant }) {
  const precedentes = catalogue.notificationsMetier ?? vide()
  const evenements = [...precedentes.evenements]
  ajouter(evenements,'programmation',categorie,documentId,maintenant,operationId)
  catalogue.notificationsMetier = conserverAlertes(evenements, precedentes.lectures)
}

export async function collecterAlertesDocumentaires(stockage, maintenant, supplement = []) {
  if (stockage.modeCatalogue !== 'v3') return 0
  let attendu
  const resultat = await modifierCatalogue(stockage, {
    maintenant,
    async preparer(catalogue) {
      const precedentes = catalogue.notificationsMetier ?? vide()
      const aConserver = exigerInstant(maintenant) - retention
      const proposees = [...evenementsAlertes(catalogue,maintenant),...supplement]
      const absences = new Set(proposees.filter(ev=>ev.type === 'visuel_absent').map(ev=>ev.id))
      const connues = new Map(precedentes.evenements.filter(ev => ev.type === 'visuel_absent'
        ? absences.has(ev.id) : exigerInstant(ev.at) >= aConserver).map(ev => [ev.id,ev]))
      let nouvelles = 0
      for (const ev of proposees) {
        if (!connues.has(ev.id)) { connues.set(ev.id,ev); nouvelles++ }
      }
      const { evenements, lectures } = conserverAlertes(connues.values(), precedentes.lectures)
      if (nouvelles === 0 && evenements.length === precedentes.evenements.length) return { changement:false, resultat:{ nouvelles:0 } }
      catalogue.schemaVersion = 3
      catalogue.notificationsMetier = { evenements, lectures }
      attendu = { evenements, nouvelles }
      return { changement:true, resultat:{ nouvelles } }
    },
    reconcilier(catalogue) {
      const origine = catalogue.notificationsMetier?.evenements
      if (origine?.length !== attendu.evenements.length) return null
      return origine.every((ev, index) => ev.id === attendu.evenements[index].id && ev.at === attendu.evenements[index].at)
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

async function visibles(catalogue, contexte) {
  const { evenements, lectures } = catalogue.notificationsMetier ?? vide()
  const lues = new Set(lectures.filter(ligne=>ligne.acteur === contexte.acteur).map(ligne=>ligne.id))
  const droits = new Map()
  const liste = []
  for (const ev of evenements) {
    if (!droits.has(ev.categorie)) droits.set(ev.categorie, await contexte.autoriserAlerte(ev.categorie))
    if (droits.get(ev.categorie)) liste.push({ ...ev, lue:lues.has(ev.id) })
  }
  return liste.reverse()
}

export async function lireAlertesDocumentaires(stockage, contexte) {
  const { catalogue } = await lireCatalogueOrigine(stockage)
  return visibles(catalogue, contexte)
}

export async function marquerAlertesLues(stockage, contexte, ids, maintenant) {
  let categories
  return modifierCatalogue(stockage, {
    maintenant,
    async preparer(catalogue) {
      const demandes = new Set(ids)
      const choix = (await visibles(catalogue, contexte)).filter(ev => demandes.has(ev.id))
      if (choix.length !== demandes.size) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
      const aMarquer = choix.filter(ev => !ev.lue)
      if (!aMarquer.length) return { changement:false, resultat:{ ok:true } }
      const lectures = catalogue.notificationsMetier.lectures
      if (lectures.length + aMarquer.length > MAX_LECTURES_ALERTES) throw new ErreurDocumentaire('SERVICE_INDISPONIBLE')
      categories = new Set(aMarquer.map(ev=>ev.categorie))
      for (const { id } of aMarquer) lectures.push({ id, acteur:contexte.acteur })
      return { changement:true, resultat:{ ok:true } }
    },
    async avantEcriture() {
      for (const categorie of categories) {
        if (!await contexte.autoriserAlerte(categorie)) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
      }
    },
    async reconcilier(catalogue) {
      const liste = await visibles(catalogue, contexte)
      return ids.every(id=>liste.some(ev=>ev.id===id && ev.lue)) ? { ok:true } : null
    }
  })
}
