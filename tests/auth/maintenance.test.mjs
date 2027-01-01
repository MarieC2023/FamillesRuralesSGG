import assert from 'node:assert/strict'
import { test } from 'node:test'
import { purgerJournalSecurite } from '../../server/auth/maintenance.js'

test('la purge du journal est bornée, transactionnelle et exclusive', async () => {
  const maintenant = '2026-04-30T12:00:00.000Z'
  const traces = []
  let disponible = false
  const pool = { async connect() {
    return {
      async query(sql, params) {
        traces.push(sql.trim())
        if (sql.includes('pg_try_advisory_xact_lock')) return { rows: [{ disponible }] }
        if (sql.includes('DELETE')) {
          assert.deepEqual(params, [maintenant, 2])
          assert.match(sql, /interval '3 months'/)
          assert.match(sql, /ORDER BY enregistre_le, id/)
          return { rowCount: 2 }
        }
        return { rows: [] }
      },
      release() { traces.push('release') }
    }
  } }

  await assert.rejects(purgerJournalSecurite(pool, { maintenant, limite: 101 }))
  await assert.rejects(purgerJournalSecurite(pool, { maintenant: '2026-02-31T12:00:00Z' }))
  await assert.rejects(purgerJournalSecurite(pool, { maintenant: '2026-04-30T14:00:00+02:00' }))
  assert.deepEqual(traces, [])
  assert.deepEqual(await purgerJournalSecurite(pool, { maintenant, limite: 2 }), { supprimes: 0, suite: true, occupe: true })
  assert(!traces.some(sql => sql.includes('DELETE')))
  disponible = true
  assert.deepEqual(await purgerJournalSecurite(pool, { maintenant, limite: 2 }), { supprimes: 2, suite: true, occupe: false })
  assert.deepEqual(traces.slice(-2), ['COMMIT', 'release'])
})
