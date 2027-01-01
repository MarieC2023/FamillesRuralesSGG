import assert from 'node:assert/strict'
import { test } from 'node:test'
import { anniversaireParis, echeanceCalendaireParis, instantParDefautParis } from '../../server/documents/dates.js'
import { placerPublicationsExpirees } from '../../server/documents/maintenance.js'
import { executerIntention } from '../../server/documents/operations.js'
import { publicationVisible } from '../../server/documents/regles.js'
import { acteur, documentaire, id, portMemoire } from './fixtures.mjs'

test('les trente jours gardent la date et l’heure civiles en Europe/Paris', () => {
  assert.equal(echeanceCalendaireParis('2026-02-27T01:30:00Z', 30), '2026-03-29T01:30:00.000Z')
  assert.equal(echeanceCalendaireParis('2026-09-25T00:30:00Z', 30), '2026-10-25T01:30:00.000Z')
  assert.equal(echeanceCalendaireParis('2026-01-31T12:15:01.123Z', 30), '2026-03-02T12:15:01.123Z')
})

test('les saisies de publication choisissent la seconde occurrence et traversent le saut horaire', () => {
  assert.equal(instantParDefautParis('2026-10-25', '02:30'), '2026-10-25T01:30:00.000Z')
  assert.equal(instantParDefautParis('2026-03-29', '02:30'), '2026-03-29T01:30:00.000Z')
  assert.equal(instantParDefautParis('2026-02-29', '12:00'), null)
})

test('la confirmation annuelle retient le dernier jour de février après une année bissextile', () => {
  assert.equal(anniversaireParis('2024-02-29T11:15:01.123Z'), '2025-02-28T11:15:01.123Z')
  assert.equal(anniversaireParis('2025-03-29T01:30:00Z'), '2026-03-29T01:30:00.000Z')
})

test('la corbeille commence au passage effectif et exclut le permanent, le brouillon et le programmé', async () => {
  const etat = documentaire({ nombre: 6 })
  const echeance = '2027-01-10T12:00:00Z'
  for (const document of Object.values(etat.documents)) document.current.endAt = '2026-12-11T12:00:00Z'
  etat.documents[id(2)].category = 'administratif'
  etat.documents[id(3)].next = { ...etat.documents[id(3)].current, startAt: '2027-04-04T12:00:00Z', endAt: null }
  etat.documents[id(4)].draft = { title: 'Nouvelle proposition', fileId: null, altText: null }
  etat.documents[id(5)].current.endAt = null
  const { startAt: _debut, endAt: _fin, ...copie } = etat.documents[id(6)].current
  etat.documents[id(6)].draft = copie
  const stockage = portMemoire(etat)
  assert.deepEqual(await placerPublicationsExpirees(stockage, { maintenant: '2027-01-10T11:59:59Z', limite: 6 }),
    { places: 0, suite: false })
  assert.deepEqual(await placerPublicationsExpirees(stockage, { maintenant: echeance, limite: 1 }),
    { places: 1, suite: true })
  const retard = '2027-01-12T12:00:00Z'
  assert.deepEqual(await placerPublicationsExpirees(stockage, { maintenant: retard, limite: 6 }),
    { places: 1, suite: false })
  const apres = stockage.lireEtat()
  assert.equal(apres.documents[id(1)].trash.trashedAt, echeance)
  assert.equal(apres.documents[id(6)].trash.trashedAt, retard)
  for (const n of [2, 3, 4, 5]) assert.equal(apres.documents[id(n)].trash, null)
  assert.deepEqual(apres.files, etat.files)

  await executerIntention(stockage, { acteur, maintenant: retard, operationId: id(900),
    autoriser: async () => true, commande: { action: 'restaurer', documentId: id(6), version: 2 } })
  const restaure = stockage.lireEtat().documents[id(6)]
  assert.deepEqual(restaure.draft, copie)
  assert.equal(publicationVisible(restaure, retard), null)
  assert.deepEqual(await placerPublicationsExpirees(stockage, { maintenant: retard, limite: 6 }),
    { places: 0, suite: false })
})
