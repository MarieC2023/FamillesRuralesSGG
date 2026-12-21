import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerTransportTestMaintenance } from '../../server/documents/transport-test-maintenance.js'

test('Le transport exige une Preview autorisée et limite le test à son destinataire', async () => {
  const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', FR_MAINTENANCE_MAIL_TEST: 'autorise',
    FR_MAINTENANCE_MAIL_EXPEDITEUR: 'expediteur@example.test', FR_MAINTENANCE_MAIL_DESTINATAIRE: 'reception@example.test',
    FR_MAINTENANCE_RESEND_KEY: 're_fixture_seulement' }
  const appels = []
  const fauxTransport = async (url, options) => {
    appels.push({ url, options })
    return Response.json({ id: 'fixture' })
  }
  assert.deepEqual(creerTransportTestMaintenance({ ...env, VERCEL_ENV: 'production' }, fauxTransport), {})
  const port = creerTransportTestMaintenance(env, fauxTransport)
  assert.deepEqual(await port.envoyerTestMail('autre@example.test', '2026-12-20T12:00:00Z'), { accepte: false })
  assert.deepEqual(await port.envoyerTestMail(port.destinataireTestMail, '2026-12-20T12:00:00Z'), { accepte: true })
  assert.equal(appels.length, 1)
  assert.equal(appels[0].url, 'https://api.resend.com/emails')
  assert.equal(appels[0].options.redirect, 'error')
  assert.equal(appels[0].options.headers['Idempotency-Key'], 'maintenance-recette-2026-12-20')
  assert.deepEqual(JSON.parse(appels[0].options.body).to, [port.destinataireTestMail])
})
