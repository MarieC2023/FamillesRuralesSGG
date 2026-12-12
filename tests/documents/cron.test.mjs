import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerCronDocumentaire } from '../../server/documents/cron.js'

test('le Cron préparé refuse un appel hors cible ou sans preuve avant les ports', async () => {
  const origine = 'https://maintenance.example.invalid'
  const chemin = '/api/maintenance/quotidienne'
  const jeton = 'fixture-synthetique-de-lot09-sans-acces'
  const headers = { authorization: 'Bearer ' + jeton }
  let charges = 0
  let blob = 0
  const cron = creerCronDocumentaire({
    origine, secret: jeton, horloge: () => '2026-12-10T03:00:00Z',
    chargerPorts() {
      charges++
      return {
        blob: async () => { blob++; return { suite: false } },
        postgres: async () => { throw new Error('détail non exposé') }
      }
    }
  })
  for (const demande of [new Request(origine + chemin), new Request(origine + chemin, { method: 'POST', headers }),
    new Request('https://autre.example.invalid' + chemin, { headers }),
    new Request(origine + chemin + '?rejeu', { headers })]) {
    assert.equal((await cron(demande)).status, 404)
  }
  assert.equal(charges, 0)
  const resultat = await cron(new Request(origine + chemin, { headers }))
  assert.equal(resultat.status, 503)
  assert.deepEqual(await resultat.json(), { blob: 'termine', postgres: 'echec' })
  assert.equal(blob, 1)
})

test('le Cron signale un échec Blob enregistré même si le lot reste reprenable', async () => {
  const origine = 'https://maintenance.example.invalid'
  const secret = 'fixture-synthetique-de-lot09-sans-acces'
  const cron = creerCronDocumentaire({
    origine, secret, horloge: () => '2026-12-10T03:00:00Z',
    chargerPorts: () => ({
      blob: async () => ({ suite: true, objets: { status: 'partiel', failed: 1 } }),
      postgres: async () => ({ suite: false })
    })
  })
  const reponse = await cron(new Request(origine + '/api/maintenance/quotidienne', {
    headers: { authorization: 'Bearer ' + secret }
  }))
  assert.equal(reponse.status, 503)
  assert.deepEqual(await reponse.json(), { blob: 'echec', postgres: 'termine' })
})
