import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deposerDocumentValide } from '../../server/documents/depot.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'

test('un rattachement déjà confirmé est relu sans second PUT ni événement', async () => {
  const catalogue = documentaire()
  catalogue.documents[id(1)].draft = { title: 'PDF fixture', altText: null, fileId: null }
  const stockage = portMemoire(catalogue)
  let ecritures = 0
  stockage.deposerFichier = async () => { ecritures++ }
  stockage.verifierDepot = async (_pathname, attendu) => ({ ...attendu, etag: '"fixture-nouvelle"', createdAt: maintenant })
  const options = {
    documentId: id(1), fileId: id(200), version: 1, acteur, operationId: id(201), scopeKey: 'a'.repeat(64),
    expiresAt: '2026-12-09T12:05:00Z', horloge: () => maintenant, autoriser: async () => true,
    octets: Buffer.from('PDF fixture'), valider: async octets => ({ octets, mediaType: 'application/pdf' })
  }
  const confirme = await deposerDocumentValide(stockage, options)
  const apres = stockage.lireEtat()
  stockage.verifierDepot = () => assert.fail('Le reçu du catalogue suffit pour une opération confirmée')
  assert.deepEqual(await deposerDocumentValide(stockage, { ...options, reconcilierSeulement: true }), confirme)
  assert.deepEqual(await deposerDocumentValide(stockage, options), confirme)
  for (const variante of [
    { fileId: id(202) }, { version: 2 }, { scopeKey: 'b'.repeat(64) }, { acteur: id(998) },
    { octets: Buffer.from('Autre contenu') }
  ]) {
    await assert.rejects(deposerDocumentValide(stockage, { ...options, ...variante }), { code: 'CLE_OPERATION_DEJA_UTILISEE' })
  }
  await assert.rejects(deposerDocumentValide(stockage, {
    ...options, autoriser: async () => false, valider: () => assert.fail('Validation après refus')
  }), { code: 'DOCUMENT_INDISPONIBLE' })
  await assert.rejects(deposerDocumentValide(stockage, { ...options, operationId: id(203), fileId: id(204) }),
    { code: 'CONFLIT_VERSION' })
  assert.equal(ecritures, 1)
  assert.equal(apres.documentEvents.filter(event => event.id === options.operationId).length, 1)
  assert.deepEqual(stockage.lireEtat(), apres)
})

test('un dépôt dont la réponse est perdue est réconcilié sans second PUT', async () => {
  const catalogue = documentaire()
  catalogue.documents[id(1)].draft = { title: 'PDF fixture', altText: null, fileId: null }
  const stockage = portMemoire(catalogue)
  let ecritures = 0
  stockage.deposerFichier = async () => {
    ecritures++
    throw Object.assign(new Error('Réponse perdue'), { code: 'ECRITURE_INCERTAINE' })
  }
  stockage.verifierDepot = async () => null
  const options = {
    documentId: id(1), fileId: id(200), version: 1, acteur, operationId: id(201), scopeKey: 'a'.repeat(64),
    expiresAt: '2026-12-09T12:05:00Z', horloge: () => maintenant, autoriser: async () => true,
    octets: Buffer.from('PDF fixture'), valider: async octets => ({ octets, mediaType: 'application/pdf' })
  }
  await assert.rejects(deposerDocumentValide(stockage, options), { code: 'DEPOT_A_RECONCILIER' })
  assert.equal(stockage.lireEtat().documents[id(1)].draft.fileId, null)
  stockage.verifierDepot = async (_pathname, attendu) => ({ ...attendu, etag: '"fixture-nouvelle"', createdAt: maintenant })
  const resultat = await deposerDocumentValide(stockage, { ...options, reconcilierSeulement: true })
  assert.equal(resultat.version, 2)
  assert.equal(stockage.lireEtat().documents[id(1)].draft.fileId, id(200))
  assert.equal(ecritures, 1)
})

test('une autorisation révoquée pendant la validation empêche le PUT', async () => {
  const catalogue = documentaire()
  catalogue.documents[id(1)].draft = { title: 'PDF fixture', altText: null, fileId: null }
  const stockage = portMemoire(catalogue)
  let autorise = true
  stockage.deposerFichier = () => assert.fail('Mutation appelée après révocation')
  await assert.rejects(deposerDocumentValide(stockage, {
    documentId: id(1), fileId: id(200), version: 1, acteur, operationId: id(201), scopeKey: 'a'.repeat(64),
    expiresAt: '2026-12-09T12:05:00Z', horloge: () => maintenant, autoriser: async () => autorise,
    octets: Buffer.from('PDF fixture'),
    async valider(octets) {
      autorise = false
      return { octets, mediaType: 'application/pdf' }
    }
  }), { code: 'DOCUMENT_INDISPONIBLE' })
})

test('un refus de permission empêche la validation et la mutation fournisseur', async () => {
  const stockage = portMemoire(documentaire())
  stockage.deposerFichier = () => assert.fail('Mutation appelée')
  const options = {
    documentId: id(1), fileId: id(200), version: 1, acteur, operationId: id(201), scopeKey: 'a'.repeat(64),
    expiresAt: '2026-12-09T12:05:00Z', horloge: () => maintenant, autoriser: async () => false,
    octets: Buffer.from('fixture'), valider: () => assert.fail('Validation appelée')
  }
  await assert.rejects(deposerDocumentValide(stockage, options), { code: 'DOCUMENT_INDISPONIBLE' })
})
