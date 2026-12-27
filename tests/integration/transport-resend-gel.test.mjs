import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerGelPostgres } from '../../server/vercel/gel.js'
import { creerTransportTestMaintenance } from '../../server/documents/transport-test-maintenance.js'

test('fermer le gel partagé retire le transport à l’ancienne génération même si sa clé reste configurée', async () => {
  const destinataire = 'destinataire@example.invalid'
  const transports = []
  let signalerEnvoi
  const debutEnvoi = new Promise(resolve => { signalerEnvoi = resolve })
  const notifier = creerTransportTestMaintenance({
    APP_ENV: 'recette', VERCEL_ENV: 'preview', FR_MAINTENANCE_MAIL_TEST: 'autorise',
    FR_MAINTENANCE_MAIL_DESTINATAIRE: destinataire, FR_MAINTENANCE_MAIL_EXPEDITEUR: 'onboarding@resend.dev',
    FR_MAINTENANCE_RESEND_KEY: 're_synthetique424242'
  }, async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails')
    assert.deepEqual(JSON.parse(options.body).to, [destinataire])
    transports.push(options.headers['Idempotency-Key'])
    signalerEnvoi()
    return Response.json({ id: 'resultat-fictif' })
  })

  const generation = { revision: 'a'.repeat(40), deploiement: 'dpl_fixture123' }
  let admission = generation
  let verrous = 0
  let autoriserFin
  const suspendu = new Promise(resolve => { autoriserFin = resolve })
  const pool = {
    async connect() {
      let acquis = false
      return {
        async query(sql) {
          if (sql.includes('pg_try_advisory_xact_lock_shared')) {
            acquis = true
            verrous++
            return { rows: [{ acquis: true }] }
          }
          if (sql.includes('FROM app_preview.admission')) return { rows: admission ? [admission] : [] }
          return { rows: [] }
        },
        release() { if (acquis) verrous-- }
      }
    }
  }
  const admettre = creerGelPostgres({ pool, ...generation })
  const envoyer = () => notifier.envoyerTestMail(destinataire, '2026-12-27T18:00:00Z')
  const autorise = admettre(async () => {
    const reponse = await envoyer()
    await suspendu
    return reponse
  })
  await Promise.race([debutEnvoi, autorise])
  assert.equal(verrous, 1)
  autoriserFin()
  assert.deepEqual(await autorise, { accepte: true })
  assert.equal(verrous, 0)
  admission = null
  assert.equal((await admettre(envoyer)).status, 503)
  admission = { revision: 'b'.repeat(40), deploiement: 'dpl_fixture456' }
  assert.equal((await admettre(envoyer)).status, 503)
  assert.equal(transports.length, 1)
})
