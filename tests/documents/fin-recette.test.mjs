import assert from 'node:assert/strict'
import test from 'node:test'
import { collecterAlertesDocumentaires, lireAlertesDocumentaires, marquerAlertesLues } from '../../server/documents/alertes.js'
import { referencesFichiers } from '../../server/documents/catalogue.js'
import { executerIntention, reordonnerCategorie } from '../../server/documents/operations.js'
import { listerPublications, publicationVisible } from '../../server/documents/regles.js'
import { contenuBrouillon } from '../../server/documents/versions.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'

const autoriser = async () => true
const categorie = 'restauration.menus'
const jour = 864e5
const plus = (jours, date = maintenant) => new Date(Date.parse(date) + jours * jour).toISOString()
const agir = (stockage, numero, commande, date = maintenant) => executerIntention(stockage, {
  commande, acteur, operationId: id(numero), maintenant: date, autoriser
})

test('retirer une publication conserve un brouillon distinct, la programmation et les fichiers référencés', async () => {
  const initial = documentaire({ nombre: 2 })
  const doc = initial.documents[id(1)]
  doc.draft = { ...contenuBrouillon(doc.current), title: 'Brouillon de remplacement' }
  doc.next = { ...doc.current, title: 'Prochaine publication', startAt: plus(1) }
  const stockage = { ...portMemoire(initial), modeCatalogue: 'v3' }
  const commande = { action: 'retirer', documentId: id(1), version: 1, debutPublication: doc.current.startAt }
  assert.deepEqual(await agir(stockage, 991, commande), await agir(stockage, 991, commande))
  const apres = stockage.lireEtat()
  const modifie = apres.documents[id(1)]
  assert.equal(publicationVisible(modifie, maintenant), null)
  assert.deepEqual(modifie.draft, doc.draft)
  assert.deepEqual(modifie.next, doc.next)
  assert.equal(publicationVisible(modifie, plus(1)).title, doc.next.title)
  assert.deepEqual(listerPublications(apres, categorie, maintenant).map(p => p.id), [id(2)])
  assert(referencesFichiers(apres).has(doc.current.fileId))
  const [retiree] = modifie.anciennesVersions
  assert.equal(retiree.corbeille, true)
  assert.deepEqual(retiree.contenu, doc.current)
  await assert.rejects(agir(stockage, 992, { action: 'restaurer', documentId: id(1), version: 2,
    versionCorbeille: retiree.id }), { code: 'BROUILLON_A_CONFIRMER' })
  await assert.rejects(agir(stockage, 993, { action: 'restaurer', documentId: id(1), version: 2,
    versionCorbeille: retiree.id }, plus(7)), { code: 'CORBEILLE_EXPIREE' })
})

test('l’ordre persiste et un remplacement programmé ne modifie pas sa position', async () => {
  const initial = documentaire({ nombre: 4 })
  initial.schemaVersion = 3
  for (const [index, document] of Object.values(initial.documents).entries()) {
    document.current.startAt = plus(index)
  }
  const stockage = { ...portMemoire(initial), modeCatalogue: 'v3' }
  const ordre = (port, date) => listerPublications(port.lireEtat(), categorie, date).map(doc => doc.id)
  assert.deepEqual(ordre(stockage, plus(3)), [1, 2, 3, 4].map(id))
  await reordonnerCategorie(stockage, { categorie, espace: categorie, categoryRevision: 0,
    documentIds: [2, 1, 3, 4].map(id), acteur, maintenant: plus(3), operationId: id(994), autoriser })
  const reprise = { ...portMemoire(stockage.lireEtat()), modeCatalogue: 'v3' }
  await agir(reprise, 995, { action: 'modifier', documentId: id(2), version: 1, title: 'Remplacement' }, plus(3))
  await agir(reprise, 996, { action: 'publier', documentId: id(2), version: 2, startAt: plus(4) }, plus(3))
  assert.deepEqual(ordre(reprise, plus(4)), [2, 1, 3, 4].map(id))
  await agir(reprise, 997, { action: 'retirer', documentId: id(2), version: 3 }, plus(4))
  assert.deepEqual(ordre(reprise, plus(4)), [1, 3, 4].map(id))
})

test('la restauration remet uniquement la version retirée en brouillon', async () => {
  const initial = documentaire({ nombre: 2 })
  const original = initial.documents[id(1)].current
  const stockage = { ...portMemoire(initial), modeCatalogue: 'v3' }
  await agir(stockage, 987, { action: 'retirer', documentId: id(1), version: 1 })
  const [version] = stockage.lireEtat().documents[id(1)].anciennesVersions
  await agir(stockage, 988, { action: 'restaurer', documentId: id(1), version: 2, versionCorbeille: version.id }, plus(6))
  const apres = stockage.lireEtat()
  assert.deepEqual(apres.documents[id(1)].draft, contenuBrouillon(original))
  assert.equal(apres.documents[id(1)].current, null)
  assert.equal(apres.documents[id(1)].anciennesVersions.length, 0)
  assert.deepEqual(apres.documents[id(2)], initial.documents[id(2)])
  assert(referencesFichiers(apres).has(original.fileId))
})

test('les notifications expirent par utilisateur et le nettoyage conserve le journal', async () => {
  const initial = documentaire()
  initial.schemaVersion = 3
  const port = { ...portMemoire(initial), modeCatalogue: 'v3' }
  const notification = { id: 'a'.repeat(64), type: 'programmation', categorie, documentId: id(1), at: maintenant }
  const premier = { acteur, autoriserAlerte: autoriser }
  const autre = { ...premier, acteur: id(2) }
  await collecterAlertesDocumentaires(port, maintenant, [notification])
  await marquerAlertesLues(port, premier, [notification.id], plus(2))
  assert.equal((await lireAlertesDocumentaires(port, premier, plus(31))).some(ev => ev.id === notification.id && ev.lue), true)
  assert.equal((await lireAlertesDocumentaires(port, premier, plus(32))).some(ev => ev.id === notification.id), false)
  assert.equal((await lireAlertesDocumentaires(port, autre, plus(89))).some(ev => ev.id === notification.id && !ev.lue), true)
  await collecterAlertesDocumentaires(port, plus(90))
  const apres = port.lireEtat()
  assert.equal(apres.notificationsMetier.evenements.some(ev => ev.id === notification.id), false)
  assert.deepEqual(apres.documentEvents, initial.documentEvents)
  await collecterAlertesDocumentaires(port, plus(90))
  assert.equal(port.lireEtat().revision, apres.revision)
})

test('un incident technique reste actif puis expire trente jours après sa résolution', async () => {
  const initial = documentaire()
  initial.schemaVersion = 3
  initial.maintenance.purge = { lease: null, cutoff: null, cursor: null, hadFailures: true, lastSuccess: null,
    lastRun: { id: id(999), at: maintenant, status: 'echec', resolved: 0, failed: 1 } }
  const port = { ...portMemoire(initial), modeCatalogue: 'v3' }
  await collecterAlertesDocumentaires(port, maintenant)
  await collecterAlertesDocumentaires(port, plus(120))
  const reste = port.lireEtat()
  assert.deepEqual(reste.notificationsMetier.incidentsTechniques, [
    { code: 'echec', detecteeLe: maintenant, resolueLe: null }])
  reste.maintenance.purge.lastRun = { id: id(998), at: plus(120), status: 'termine', resolved: 1, failed: 0 }
  reste.maintenance.purge.lastSuccess = plus(120)
  const resolu = { ...portMemoire(reste), modeCatalogue: 'v3' }
  await collecterAlertesDocumentaires(resolu, plus(120))
  await collecterAlertesDocumentaires(resolu, plus(149))
  assert(resolu.lireEtat().notificationsMetier.incidentsTechniques.some(incident =>
    incident.code === 'echec' && incident.resolueLe === plus(120)))
  await collecterAlertesDocumentaires(resolu, plus(150))
  assert.equal(resolu.lireEtat().notificationsMetier.incidentsTechniques.some(incident => incident.code === 'echec'), false)
})
