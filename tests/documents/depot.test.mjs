import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deposerDocumentValide } from '../../server/documents/depot.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'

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
