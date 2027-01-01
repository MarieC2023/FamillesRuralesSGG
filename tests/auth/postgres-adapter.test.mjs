import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Socket } from 'node:net'
import { readFileSync } from 'node:fs'
import pg from 'pg'
import { betterAuth } from 'better-auth'
import { optionsBetterAuth, ORIGINE_RECETTE } from '../../server/auth/configuration.js'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

// Simule uniquement les lignes du catalogue. Le contrôle de schéma de Better Auth reste actif.
const lireMigration = fichier => readFileSync(new URL('../../db/migrations/' + fichier, import.meta.url), 'utf8')
const migration = lireMigration('001_app_auth.sql')
const usernameObligatoire = /ALTER COLUMN username SET NOT NULL/i.test(lireMigration('002_app_auth_integrite.sql'))
const catalogue = [...migration.matchAll(/^create table "app_auth"\."([^"]+)" \((.+)\);\r?$/gm)]
  .flatMap(([, table, definition]) => definition.split(', ').map(champ => {
    const [, column, dataType, suffixe] = champ.match(/^"([^"]+)" (uuid|text|boolean|integer|timestamptz)(.*)$/)
    return {
      schema: 'app_auth', table, column, dataType, isView: false, isForeign: false,
      isAutoIncrementing: false,
      isNullable: !/\bnot null\b/i.test(suffixe) && !(table === 'user' && column === 'username' && usernameObligatoire),
      hasDefaultValue: /\bdefault\b/i.test(suffixe)
    }
  }))

function poolPourCatalogue(colonnes, executer) {
  const traces = []
  const pool = new pg.Pool({ host: 'postgres.example.invalid', database: 'fixture', user: 'fixture', password: 'fixture' })
  pool.connect = async () => ({
    async query(sql) {
      traces.push(sql)
      if (/^(begin|commit|rollback)$/i.test(sql)) return { rows: [] }
      if (sql.includes('current_schemas')) return { rows: [{ schemas: ['pg_catalog', 'app_auth'] }] }
      if (sql.includes('FROM pg_catalog.pg_attribute')) return { rows: colonnes }
      return executer(sql)
    },
    release() {}
  })
  const auth = betterAuth(optionsBetterAuth({
    pool, origine: ORIGINE_RECETTE, authSecret: 'Secret fictif exclusivement pour cette simulation installée'
  }))
  return { auth, pool, traces }
}

test('la validation de schéma ferme les accès si une colonne Better Auth attendue manque', async () => {
  const incomplet = catalogue.filter(c => c.table !== 'verification' || c.column !== 'expiresAt')
  const { auth, pool } = poolPourCatalogue(incomplet, () => assert.fail('Le SQL métier ne doit pas être exécuté'))
  try {
    await assert.rejects(() => auth.api.getSession({ headers: new Headers() }), { code: 'SCHEMA_MISMATCH' })
  } finally {
    await pool.end()
  }
})

test('l’adaptateur PostgreSQL installé consomme un défi par SELECT, INSERT et DELETE sans UPDATE de verification', async () => {
  assert.equal(usernameObligatoire, true)
  const ligne = {
    id: '00000000-0000-4000-8000-000000000033', identifier: 'defi-local', value: 'valeur-synthetique',
    expiresAt: new Date(Date.now() + 60000), createdAt: new Date(), updatedAt: new Date()
  }
  let presente = false
  const { auth, pool, traces } = poolPourCatalogue(catalogue, sql => {
    assert.match(sql, /"verification"/i)
    if (/^insert into/i.test(sql)) {
      presente = true
      return { rows: [ligne], numAffectedRows: 1n, rowCount: 1, command: 'INSERT' }
    }
    if (/^select/i.test(sql)) return { rows: presente ? [ligne] : [], command: 'SELECT' }
    if (/^delete from/i.test(sql)) {
      if (!/returning/i.test(sql)) return { rows: [], rowCount: 0, command: 'DELETE' }
      const rows = presente ? [ligne] : []
      presente = false
      return { rows, rowCount: rows.length, command: 'DELETE' }
    }
    assert.fail('Requête imprévue pour le rôle de service')
  })

  try {
    const { internalAdapter } = await auth.$context
    await internalAdapter.createVerificationValue(ligne)
    assert.equal((await internalAdapter.consumeVerificationValue(ligne.identifier)).value, ligne.value)
    assert.equal(await internalAdapter.consumeVerificationValue(ligne.identifier), null)
    assert(traces.some(sql => /^begin$/i.test(sql)))
    assert(traces.some(sql => /^delete from "verification".+ returning /i.test(sql)))
    assert(!traces.some(sql => /^update "verification"/i.test(sql)))
  } finally {
    await pool.end()
  }
})
