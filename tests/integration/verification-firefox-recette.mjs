import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pagesAdministratives } from '../../shared/emplacements-administratifs.js'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

test('Firefox vérifie les vues publiques et les seize liens sur un serveur jetable', { timeout: 60_000 }, async t => {
  const { hote, origine } = await lancerRecetteLocale({ cataloguePublic: true, modeCatalogue: 'v3', pdfHistoriques: true })
  t.after(() => hote.close())
  const { evaluer, naviguer, taille } = await ouvrir(t, 'firefox')
  let premiereVue = true
  for (const { route, liens } of pagesAdministratives) {
    await naviguer(origine + route)
    if (premiereVue) { await taille(1360, 900); premiereVue = false }
    const urls = liens.map(({ fichier }) => '/docs/' + fichier)
    await attendre(evaluer, `Boolean(document.querySelector('main h1')) && ${JSON.stringify(urls)}.every(href =>
      [...document.querySelectorAll('a[href]')].some(lien => new URL(lien.href).pathname === href))`, 'Vue publique et liens attendus')
  }
  await attendre(evaluer, "Boolean(document.querySelector('.planning-miniature')?.naturalWidth)", 'Visuel public chargé')
  assert.equal(new URL(origine).hostname, '127.0.0.1')
})
