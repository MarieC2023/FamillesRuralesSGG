import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'
import { executerDdlNeonB, verifierInventaireDdl } from '../../scripts/recette/qualifier-ddl-neon-b.mjs'

test('les DDL épinglés s’enchaînent sur PostgreSQL 18 jetable et refusent leur rejeu', async () => {
  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(port) && port > 1024 && port <= 65535)
  const source = join(tmpdir(), 'familles-rurales-prototypes-38c20f09', 'scram', 'node_modules', 'postgres', 'src', 'index.js')
  const postgres = (await import(pathToFileURL(source).href)).default
  async function ouvrir({ username }) {
    const password = { neondb_owner: 'fixture-autorite-locale', fr_recette_migration: 'fixture-migration-locale' }[username]
    assert(password)
    const pool = postgres({ host: '127.0.0.1', port, database: 'neondb', username, password, max: 1, onnotice: false })
    const connexion = await pool.reserve()
    const executer = sql => connexion.unsafe(sql).simple()
    return { executer, fermer: () => pool.end({ timeout: 1 }) }
  }
  const journal = []
  const uri = user => 'postgresql://' + user + ':synthetique@' + cibleNeonB.direct + '/neondb?sslmode=verify-full&channel_binding=require'
  const options = { selection: ['AdminPlus', 'Journal'], saisies: { autorite: uri('neondb_owner'), migration: uri('fr_recette_migration') },
    ouvrir, ...await verifierInventaireDdl(), journal: (...statuts) => journal.push(statuts.join(' ')) }
  assert.equal(await executerDdlNeonB(options), true, journal.join('\n'))
  assert(journal.includes('AdminPlus_MATRICE OK_CONNEXION_FRAICHE'))
  assert(journal.includes('Journal_MATRICE OK_CONNEXION_FRAICHE'))
  journal.length = 0
  assert.equal(await executerDdlNeonB(options), false)
  assert(journal.includes('VERROU_ET_PREFLIGHT ARRET_EXPURGE dernier_commit=AUCUN'))
})
