import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collecterAlertesDocumentaires, lireAlertesDocumentaires, marquerAlertesLues } from '../../server/documents/alertes.js'
import { acteur, documentaire, id, portMemoire } from './fixtures.mjs'

test('les alertes planifiées persistent sans session et les lectures restent propres au compte', async () => {
  const catalogue = documentaire()
  catalogue.schemaVersion = 3
  const doc = catalogue.documents[id(1)]
  const ancienne = doc.current
  ancienne.altText = 'Menu de recette'
  catalogue.files[ancienne.fileId].mediaType = 'image/webp'
  doc.next = { ...ancienne, startAt:'2026-12-10T12:00:00Z', endAt:'2026-12-20T12:00:00Z' }
  const stockage = { ...portMemoire(catalogue), modeCatalogue:'v3' }
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-10T11:59:59Z'), 0)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-10T12:00:00Z'), 1)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-10T12:00:00Z'), 0)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-13T12:00:00Z'), 1)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-19T12:00:00Z'), 1)
  assert.equal(await collecterAlertesDocumentaires(stockage,'2026-12-20T12:00:00Z'), 2)
  const persistance = { ...portMemoire(stockage.lireEtat()), modeCatalogue:'v3' }
  const direction = { acteur, autoriserAlerte:async () => true }
  const autre = { ...direction, acteur:id(199) }
  const sansDroit = { ...direction, autoriserAlerte:async () => false }
  const ouvertes = await lireAlertesDocumentaires(persistance,direction)
  assert.deepEqual(new Set(ouvertes.map(ev=>ev.type)),new Set(['publication','expiration_7j','expiration_1j','expiration','visuel_absent']))
  const ids = ouvertes.map(ev=>ev.id)
  await assert.rejects(marquerAlertesLues(persistance,sansDroit,ids,'2026-12-20T12:10:00Z'), { code:'DOCUMENT_INDISPONIBLE' })
  assert.deepEqual(await lireAlertesDocumentaires(persistance,sansDroit),[])
  const avant = persistance.lireEtat().revision
  await marquerAlertesLues(persistance,direction,ids,'2026-12-20T12:10:00Z')
  await marquerAlertesLues(persistance,direction,ids,'2026-12-20T12:10:01Z')
  assert.equal(persistance.lireEtat().revision,avant+1)
  assert((await lireAlertesDocumentaires(persistance,direction)).every(ev=>ev.lue))
  assert((await lireAlertesDocumentaires(persistance,autre)).every(ev=>!ev.lue))
})
