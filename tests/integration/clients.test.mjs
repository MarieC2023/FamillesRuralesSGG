import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appelAuth, appelComptes, messageAuth } from '../../src/admin/client.js'
import { sourceDocuments } from '../../src/admin/documents/clientDocuments.js'

test('les clients utilisent les routes et cookies prévus et gardent les diagnostics expurgés', async t => {
  const traces = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    traces.push([url, options])
    return url === '/api/admin/comptes'
      ? Response.json({ erreur: 'ACCES_REFUSE', detail: 'diagnostic interne synthétique' }, { status: 403 })
      : Response.json({ session: null })
  })
  assert.deepEqual(await appelAuth('/get-session'), { session: null })
  await assert.rejects(appelComptes(), erreur => {
    assert.equal(erreur.statut, 403)
    assert.equal(erreur.code, 'ACCES_REFUSE')
    assert.doesNotMatch(messageAuth(erreur), /diagnostic interne/)
    return true
  })
  assert.deepEqual(traces.map(([url]) => url), ['/api/auth/get-session', '/api/admin/comptes'])
  for (const [, options] of traces) {
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.redirect, 'error')
    assert.equal(options.cache, 'no-store')
  }
})

test('le client documentaire reprend un dépôt en lecture avec les identifiants initiaux', async t => {
  const traces = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    traces.push([url, options])
    if (options.headers?.['x-document-reprise'] === 'lecture') return Response.json({ documentId: 'fixture' })
    if (options.method === 'POST') return new Response(null, { status: 503 })
    return Response.json({ id: 'fixture', version: 2 })
  })
  const document = { id: 'fixture', version: 1 }
  const operation = { id: 'operation-fixture', fileId: 'fichier-fixture' }
  const fichier = new Blob(['fixture'], { type: 'application/pdf' })
  await assert.rejects(sourceDocuments.deposer(document, fichier, operation, false), { statut: 503 })
  assert.deepEqual(await sourceDocuments.deposer(document, fichier, operation, true), { id: 'fixture', version: 2 })
  const [premier, reprise, lecture] = traces
  assert.deepEqual(traces.map(trace => trace[0]), [
    '/api/admin/documents/fixture/fichier', '/api/admin/documents/fixture/fichier', '/api/admin/documents/fixture'
  ])
  assert.equal(premier[1].body, fichier)
  assert.equal(reprise[1].body, fichier)
  assert.deepEqual(reprise[1].headers, { ...premier[1].headers, 'x-document-reprise': 'lecture' })
  assert.equal(lecture[1].method, 'GET')
})
