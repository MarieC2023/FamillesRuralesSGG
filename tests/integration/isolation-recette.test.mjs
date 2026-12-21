import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

test('les aides de qualification refusent les ports réservés à la recette manuelle avant toute connexion', async t => {
  await assert.rejects(lancerRecetteLocale({ port: 4188 }), /réservé à la recette manuelle/)
  const avant = process.env.FR_PREPARATIONS_PG_PORT
  t.after(() => {
    if (avant === undefined) delete process.env.FR_PREPARATIONS_PG_PORT
    else process.env.FR_PREPARATIONS_PG_PORT = avant
  })
  process.env.FR_PREPARATIONS_PG_PORT = '59002'
  assert.throws(() => ouvrirPoolPostgresLocal(), /réservé à la recette manuelle/)
})
