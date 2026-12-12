import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'

test('la fermeture disparaît de la page publique à sa date de fin avec l’horloge injectable', async t => {
  let instant = '2026-12-10T13:00:00Z'
  const { hote, origine } = await lancerRecetteLocale({ horloge: () => instant, titresMetier: true })
  t.after(() => hote.close())
  const url = origine + '/api/documents?categorie=restauration.fermetures'
  const avant = await (await fetch(url)).json()
  assert.equal(avant[0].title, 'Fermeture de la restauration')
  assert.equal(avant[0].endAt, '2026-12-11T12:00:00Z')
  instant = '2026-12-11T12:00:00Z'
  assert.deepEqual(await (await fetch(url)).json(), [])
})
