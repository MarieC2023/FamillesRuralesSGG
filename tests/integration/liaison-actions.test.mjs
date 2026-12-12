import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lireContexteDocumentaire } from '../../server/auth/documentaire.js'
import { creerPointEntreeActionsDocuments } from '../../server/documents/actions-http.js'
import { documentaire, id, maintenant, portMemoire } from '../documents/fixtures.mjs'

test('la route documentaire utilise la session Better Auth et les droits catégorie du lot 04', async () => {
  const origine = 'https://recette.example.invalid'
  const catalogue = documentaire({ nombre: 2 })
  catalogue.documents[id(2)].category = 'loisirs.camps'
  for (const [cle, doc] of Object.entries(catalogue.documents)) {
    doc.draft = { title: doc.current.title, altText: null, fileId: catalogue.files[doc.current.fileId].documentId === cle
      ? doc.current.fileId : null }
  }
  const stockage = portMemoire(catalogue)
  let revoquee = false
  const runtime = {
    auth: { api: { async getSession() {
      return { user: { id: id(51) }, session: { id: id(52), userId: id(51),
        createdAt: new Date(Date.now() - 10_000), expiresAt: new Date(Date.now() + 60_000) } }
    } } },
    pool: { async query() { return { rows: revoquee ? [] : [{
      user_id: id(51), session_id: id(52), revision_acces: 1, etat: 'actif', role: 'MANAGER', usage: 'metier'
    }] } } }
  }
  const traiter = creerPointEntreeActionsDocuments({
    origine, lireContexte: headers => lireContexteDocumentaire(runtime, headers, new Uint8Array(32).fill(7)),
    ouvrirStockage: () => stockage, horloge: () => maintenant
  })
  const lancer = (documentId, operationId) => traiter(new Request(origine + '/api/admin/documents/actions', {
    method: 'POST', headers: { origin: origine, 'content-type': 'application/json', 'idempotency-key': operationId },
    body: JSON.stringify({ action: 'publier', documentId, version: 1 })
  }))
  assert.equal((await lancer(id(2), id(60))).status, 404)
  assert.equal((await lancer(id(1), id(61))).status, 200)
  assert.equal(stockage.lireEtat().documentEvents[0].actor, id(51))
  revoquee = true
  assert.equal((await lancer(id(1), id(61))).status, 403)
  assert.equal(stockage.traces.filter(trace => trace === 'ecriture-conditionnelle').length, 1)
})
