import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lireJournalComptes } from '../../server/auth/journal.js'

test('le lecteur est borné et projette uniquement les événements de la vue dédiée', async () => {
  const instant = '2026-12-11T12:00:00.000Z'
  let requetes = 0
  const pool = {
    async query(sql, parametres) {
      requetes++
      assert.match(sql, /FROM app_journal\.comptes/)
      assert.match(sql, /ORDER BY at DESC, id/)
      assert.match(sql, /LIMIT \$1::integer/)
      assert.deepEqual(parametres, [100])
      return { rows: [{ id: 'fixture', at: new Date(instant), action: 'compte_cree', acteur: null, cible: null,
        resultat: 'detail-ne-doit-pas-sortir' }] }
    }
  }
  for (const limite of [0, 101, 2.5, '5']) {
    await assert.rejects(() => lireJournalComptes(pool, { limite }), { message: 'LIMITE_JOURNAL_INVALIDE' })
  }
  assert.equal(requetes, 0)
  assert.deepEqual(await lireJournalComptes(pool), [
    { id: 'fixture', at: instant, action: 'compte_cree', acteur: null, cible: null }
  ])
})
