import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifierSessionsNeonB } from '../../scripts/recette/qualifier-sessions-neon-b.mjs'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'

const uri = hote => 'postgresql://fr_recette_service:fixture-sessions-expurgee@' + hote +
  '/neondb?sslmode=verify-full&channel_binding=require'

function banc({ hote = cibleNeonB.pooler, ecart } = {}) {
  const traces = []
  const requetes = []
  const connexions = []
  let fermees = 0
  const passer = () => verifierSessionsNeonB({
    directe:uri(cibleNeonB.direct),pooler:uri(hote),journal:(...champs) => traces.push(champs.join(' ')),
    postgres(options) {
      connexions.push(options.host)
      assert.equal(options.channel_binding,'require')
      assert.equal(options.require_auth,'scram-sha-256')
      assert.equal(options.ssl.rejectUnauthorized,true)
      assert.equal(options.prepare,false)
      let lecture = 0
      return {
        async reserve() {
          return {
            release() {},
            unsafe(sql) {
              requetes.push(sql)
              return { async simple() {
                if (sql === 'ROLLBACK') return { command:'ROLLBACK' }
                if (!sql.includes('pg_backend_pid')) return []
                const pid = 100 + connexions.length + (ecart === 'backend' ? lecture++ : 0)
                return [{ pid,cible:true,lecture_seule:true,resolution:ecart !== 'schema',droits:ecart !== 'droits' }]
              } }
            }
          }
        },
        async end() { fermees++ }
      }
    }
  })
  return { passer, traces, requetes, connexions, fermees:() => fermees }
}

test('deux sessions fraîches par transport, avec backend stable dans chaque transaction', async () => {
  const b = banc()
  assert.equal(await b.passer(),true)
  assert.deepEqual(b.connexions,[cibleNeonB.direct,cibleNeonB.direct,cibleNeonB.pooler,cibleNeonB.pooler])
  assert.equal(b.requetes.filter(sql => sql === 'BEGIN READ ONLY').length,4)
  assert.equal(b.requetes.filter(sql => sql === 'ROLLBACK').length,4)
  assert.equal(b.fermees(),4)
})

test('la paire est validée intégralement avant la première connexion et sans répéter la saisie', async () => {
  const b = banc({ hote:cibleNeonB.direct })
  assert.equal(await b.passer(),false)
  assert.equal(b.connexions.length,0)
  assert.deepEqual(b.traces,['PREFLIGHT_URI URI_REFUSEE'])
})

test('les écarts de résolution, de droits et de backend arrêtent les transports suivants', async () => {
  for (const [ecart,statut] of [['schema','SEARCH_PATH_REFUSE'],['droits','DROITS_REFUSES'],
    ['backend','BACKEND_TRANSACTION_INATTENDU']]) {
    const b = banc({ ecart })
    assert.equal(await b.passer(),false)
    assert.deepEqual(b.traces,['DIRECT ' + statut])
    assert.equal(b.connexions.length,1)
    assert.equal(b.requetes.at(-1),'ROLLBACK')
    assert.equal(b.fermees(),1)
  }
})
