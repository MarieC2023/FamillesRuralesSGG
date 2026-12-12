import assert from 'node:assert/strict'
import { test } from 'node:test'
import { echeanceJournal, entretenirDocumentsBlob, executerPurgeBlob, purgerJournalDocumentaire, purgerLotMarqueurs, selectionnerCorbeillesExpirees, traiterMaintenances } from '../../server/documents/maintenance.js'
import { marquerObjetInutilise, preparerCorbeillesExpirees } from '../../server/documents/nettoyage.js'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { documentaire, id, maintenant, portMemoire, veille } from './fixtures.mjs'

test('la rétention du journal applique trois mois UTC avec retour au dernier jour valide', () => {
  assert.equal(echeanceJournal('2026-01-31T14:37:19.124Z'), '2026-04-30T14:37:19.124Z')
  assert.equal(echeanceJournal('2027-11-30T00:01:01.000Z'), '2028-02-29T00:01:01.000Z')
})

test('la purge du journal est bornée, idempotente et conserve l’entrée à échéance future', async () => {
  const initial = documentaire()
  initial.documentEvents = ['2026-01-30T12:00:00Z', '2026-01-31T12:00:00Z', '2026-01-31T12:00:00.001Z'].map((at, i) => ({
    id: id(300 + i), actor: id(999), action: 'publier', documentId: id(1), category: 'restauration.menus', at
  }))
  const stockage = portMemoire(initial)
  const options = { maintenant: '2026-04-30T12:00:00Z', limite: 1 }
  assert.deepEqual(await purgerJournalDocumentaire(stockage, options), { supprimes: 1, operationsSupprimees: 0, suite: true })
  assert.deepEqual(await purgerJournalDocumentaire(stockage, options), { supprimes: 1, operationsSupprimees: 0, suite: false })
  assert.deepEqual(await purgerJournalDocumentaire(stockage, options), { supprimes: 0, operationsSupprimees: 0, suite: false })
  assert.deepEqual(stockage.lireEtat().documentEvents.map(event => event.id), [id(302)])
})

test('les clés expirées et le journal utilisent des échéances distinctes', async () => {
  const catalogue = documentaire()
  const operation = { id: id(310), actor: id(999), action: 'publier', digest: 'a'.repeat(64),
    result: { documentId: id(1), version: 1 }, expiresAt: maintenant }
  catalogue.recentOperations = [operation, { ...operation, id: id(311), expiresAt: '2026-12-09T12:00:00.001Z' }]
  catalogue.documentEvents = [{ id: operation.id, actor: operation.actor, action: operation.action,
    documentId: id(1), category: 'restauration.menus', at: veille }]
  const stockage = portMemoire(catalogue)
  assert.deepEqual(await purgerJournalDocumentaire(stockage, { maintenant, limite: 1 }),
    { supprimes: 0, operationsSupprimees: 1, suite: false })
  assert.deepEqual(stockage.lireEtat().recentOperations.map(entree => entree.id), [id(311)])
  assert.deepEqual(stockage.lireEtat().documentEvents.map(entree => entree.id), [id(310)])
})

test('la corbeille est éligible à 168 h exactes et la sélection est bornée', () => {
  const catalogue = documentaire({ nombre: 2 })
  for (const doc of Object.values(catalogue.documents)) doc.trash = { trashedAt: '2026-12-02T12:00:00Z' }
  assert.deepEqual(selectionnerCorbeillesExpirees(catalogue, '2026-12-09T11:59:59.999Z', 2), [])
  assert.deepEqual(selectionnerCorbeillesExpirees(catalogue, maintenant, 1), [id(1)])
})

test('la corbeille expirée conserve sa fiche jusqu’à suppression de ses octets', async () => {
  const catalogue = documentaire({ nombre: 2 })
  catalogue.documents[id(1)].trash = { trashedAt: '2026-12-02T12:00:00Z' }
  const fichier = catalogue.files[id(101)]
  const stockage = portMemoire(catalogue, [fichier, catalogue.files[id(102)]])
  assert.deepEqual(await preparerCorbeillesExpirees(stockage, { maintenant: '2026-12-09T11:59:59.999Z', limite: 2 }),
    { dossiers: 0, objets: 0, suite: false })
  assert.deepEqual(await preparerCorbeillesExpirees(stockage, { maintenant, limite: 2 }),
    { dossiers: 0, objets: 1, suite: false })
  assert.equal(stockage.lireEtat().documents[id(1)].current, null)
  assert(stockage.lireEtat().files[id(101)])
  assert.equal((await purgerLotMarqueurs(stockage, { maintenant, limite: 2 })).resolus, 1)
  assert.deepEqual(await preparerCorbeillesExpirees(stockage, { maintenant, limite: 2 }),
    { dossiers: 1, objets: 0, suite: false })
  assert.equal(stockage.lireEtat().documents[id(1)], undefined)
  assert(stockage.lireEtat().documents[id(2)].current)
  assert(stockage.lireEtat().files[id(102)])
})

test('une purge bornée reprend le reste et ne touche pas un fichier encore référencé', async () => {
  const catalogue = documentaire()
  const reference = catalogue.files[id(101)]
  const op = [200, 201].map(n => ({ pathname: cheminFichier(id(1), id(n)), etag: '"fixture-' + n + '"', createdAt: veille }))
  const stockage = portMemoire(catalogue, [reference, ...op])
  assert.equal(await marquerObjetInutilise(stockage, reference, maintenant), null)
  for (const objet of op) await marquerObjetInutilise(stockage, objet, maintenant)
  const premier = await purgerLotMarqueurs(stockage, { maintenant, limite: 1 })
  assert.equal(premier.resolus, 1)
  assert.equal(premier.enEchec, 0)
  assert.equal(premier.suite, true)
  assert.equal(premier.suivant.pathname, op[0].pathname)
  assert.deepEqual(await purgerLotMarqueurs(stockage, { maintenant, limite: 1 }), { resolus: 1, enEchec: 0, suite: false, suivant: null })
  assert.deepEqual(await purgerLotMarqueurs(stockage, { maintenant, limite: 1 }), { resolus: 0, enEchec: 0, suite: false, suivant: null })
  assert(Object.hasOwn(stockage.lireEtat().files, id(101)))
})

test('le curseur permet de traiter un objet sain malgré une panne persistante au premier', async () => {
  const objets = [200, 201].map(n => ({ pathname: cheminFichier(id(1), id(n)), etag: '"fixture-' + n + '"', createdAt: veille }))
  const stockage = portMemoire(documentaire(), objets)
  for (const objet of objets) await marquerObjetInutilise(stockage, objet, maintenant)
  const supprimer = stockage.supprimerFichier
  stockage.supprimerFichier = (pathname, options) => {
    if (pathname === objets[0].pathname) throw new Error('FIXTURE_PANNE_PERSISTANTE')
    return supprimer(pathname, options)
  }
  const premier = await purgerLotMarqueurs(stockage, { maintenant, limite: 1 })
  assert.equal(premier.enEchec, 1)
  assert.equal(premier.suivant.pathname, objets[0].pathname)
  const second = await purgerLotMarqueurs(stockage, { maintenant, limite: 1, apres: premier.suivant })
  assert.equal(second.resolus, 1)
  assert.equal(second.suivant, null)
  assert.equal(stockage.lireEtat().garbage[0].pathname, objets[0].pathname)
})

test('une reprise distincte reprend le curseur persistant, même deux jours après', async () => {
  const objets = [200, 201].map(n => ({ pathname: cheminFichier(id(1), id(n)), etag: '"fixture-' + n + '"', createdAt: veille }))
  const stockage = portMemoire(documentaire(), objets)
  for (const objet of objets) await marquerObjetInutilise(stockage, objet, maintenant)
  const premier = await executerPurgeBlob(stockage, { limite: 1, horloge: () => maintenant, id: id(990) })
  assert.equal(premier.status, 'partiel')
  assert.equal(stockage.lireEtat().maintenance.purge.cursor.pathname, objets[0].pathname)
  const reprise = '2026-12-11T12:00:00Z'
  const second = await executerPurgeBlob(stockage, { limite: 1, horloge: () => reprise, id: id(991) })
  assert.equal(second.status, 'termine')
  assert.equal(stockage.lireEtat().maintenance.purge.lastSuccess, reprise)
  assert.deepEqual(await executerPurgeBlob(stockage, { limite: 1, horloge: () => reprise, id: id(992) }), { etat: 'ignore' })
})

test('deux exécutions concurrentes du même lot ne déclenchent qu’une suppression', async () => {
  const objet = { pathname: cheminFichier(id(1), id(200)), etag: '"fixture-200"', createdAt: veille }
  const stockage = portMemoire(documentaire(), [objet])
  await marquerObjetInutilise(stockage, objet, maintenant)
  let suppressions = 0
  const supprimer = stockage.supprimerFichier
  stockage.supprimerFichier = (...args) => { suppressions++; return supprimer(...args) }
  const rapports = await Promise.all([990, 991].map(n =>
    executerPurgeBlob(stockage, { limite: 1, horloge: () => maintenant, id: id(n) })))
  assert.equal(suppressions, 1)
  assert(rapports.some(r => r.etat === 'ignore'))
  assert(rapports.some(r => r.status === 'termine'))
})

test('l’entretien Blob reprend entre deux passages et ne touche ni au catalogue actif ni au journal récent', async () => {
  const catalogue = documentaire({ nombre: 2 })
  catalogue.documents[id(1)].trash = { trashedAt: '2026-12-02T12:00:00Z' }
  catalogue.documentEvents = ['2026-09-09T12:00:00Z', maintenant].map((at, i) => ({
    id: id(310 + i), actor: id(999), action: 'publier', documentId: id(2), category: 'restauration.menus', at
  }))
  const fichiers = Object.values(catalogue.files)
  const stockage = portMemoire(catalogue, fichiers)

  const premier = await entretenirDocumentsBlob(stockage, { limite: 2, horloge: () => maintenant, id: id(990) })
  assert.equal(premier.corbeille.objets, 1)
  assert.equal(premier.objets.resolved, 1)
  assert.equal(premier.journal.supprimes, 1)
  assert.equal(stockage.lireEtat().documents[id(1)].current, null)
  assert(!Object.hasOwn(stockage.lireEtat().files, id(101)))

  const lendemain = '2026-12-10T12:00:00Z'
  const second = await entretenirDocumentsBlob(stockage, { limite: 2, horloge: () => lendemain, id: id(991) })
  assert.equal(second.corbeille.dossiers, 1)
  assert.equal(second.objets.resolved, 0)
  assert.equal(second.journal.supprimes, 0)
  assert.deepEqual(Object.keys(stockage.lireEtat().files), [id(102)])
  assert.deepEqual(Object.keys(stockage.lireEtat().documents), [id(2)])
  assert.deepEqual(stockage.lireEtat().documentEvents.map(event => event.id), [id(311)])
  assert.equal(stockage.traces.filter(trace => trace === 'suppression-conditionnelle').length, 1)
})

test('une panne partielle ne masque pas le résultat de la source saine', async () => {
  const resultats = await traiterMaintenances({
    blob: async () => ({ suite: true, resolus: 1 }),
    postgres: async () => { throw new Error('détail non public') }
  }, maintenant)
  assert.deepEqual(resultats, { blob: { etat: 'partiel', resultat: { suite: true, resolus: 1 } }, postgres: { etat: 'echec' } })
})
