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

test('l’expéditeur de test Resend conserve la restriction de cible et de destinataire', async () => {
  const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', FR_MAINTENANCE_MAIL_TEST: 'autorise',
    FR_MAINTENANCE_MAIL_EXPEDITEUR: 'onboarding@resend.dev',
    FR_MAINTENANCE_MAIL_DESTINATAIRE: 'reception@example.test', FR_MAINTENANCE_RESEND_KEY: 're_fixture_seulement' }
  const demandes = []
  const envoyer = async (_url, options) => {
    demandes.push(JSON.parse(options.body))
    return Response.json({ id: 'fixture' })
  }
  for (const ecart of [{ APP_ENV: 'production' }, { VERCEL_ENV: 'production' }, { FR_MAINTENANCE_MAIL_TEST: '' }]) {
    assert.deepEqual(creerTransportTestMaintenance({ ...env, ...ecart }, envoyer), {})
  }
  const transport = creerTransportTestMaintenance(env, envoyer)
  const instant = '2026-12-22T00:00:00Z'
  assert.deepEqual(await transport.envoyerTestMail('autre@example.test', instant), { accepte: false })
  assert.equal(demandes.length, 0)
  assert.deepEqual(await transport.envoyerTestMail(env.FR_MAINTENANCE_MAIL_DESTINATAIRE, instant), { accepte: true })
  assert.equal(demandes.length, 1)
  assert.equal(demandes[0].from, env.FR_MAINTENANCE_MAIL_EXPEDITEUR)
  assert.deepEqual(demandes[0].to, [env.FR_MAINTENANCE_MAIL_DESTINATAIRE])
})
