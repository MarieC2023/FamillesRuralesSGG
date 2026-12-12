import assert from 'node:assert/strict'
import { test } from 'node:test'
import { construireRuntimePostgresJs, creerPortSqlPostgresJs } from '../../scripts/auth/runtime-postgres-js.js'
import { dansTransaction } from '../../server/auth/transaction.js'

test('le candidat refuse une origine hors recette avant de construire le pilote', () => {
  const invoquer = () => assert.fail('Pilote ouvert')
  assert.throws(() => construireRuntimePostgresJs({ VERCEL_ENV: 'production' }, {
    postgres: invoquer, PostgresJSDialect: invoquer
  }), { message: 'CONFIGURATION_AUTH_INCOMPLETE' })
})

test('le SQL métier conserve sa connexion et ferme le pool si rollback échoue', async () => {
  const appels = []
  let panne = false
  const pilote = {
    async reserve() {
      return {
        unsafe(texte, valeurs, options) {
          assert.equal(options.prepare, false)
          appels.push([texte, valeurs])
          async function resultat() {
            if (panne && texte === 'ROLLBACK') throw new Error('Canal rompu')
            return Object.assign([{ ok: true }], { count: 1, command: 'SELECT' })
          }
          return { then: (ok, ko) => resultat().then(ok, ko), simple: resultat }
        },
        release() { appels.push(['release']) }
      }
    },
    async end() { appels.push(['end']) }
  }
  const pool = creerPortSqlPostgresJs(pilote)
  await dansTransaction(pool, async client => {
    const resultat = await client.query('SELECT $1', ['synthétique'])
    assert.equal(resultat.rowCount, 1)
  })
  assert.deepEqual(appels.map(([texte]) => texte), ['BEGIN', 'SELECT $1', 'COMMIT', 'release'])
  panne = true
  await assert.rejects(dansTransaction(pool, async () => { throw new Error('Fixture') }), /Fixture/)
  await pool.end()
  assert.deepEqual(appels.slice(-3).map(([texte]) => texte), ['BEGIN', 'ROLLBACK', 'end'])
})
