import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

const harnais = process.env.FR_HARNAIS_CHROME
assert(harnais, 'Chemin du harnais Chrome local requis')
const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(harnais))

test('modale sur deux pages réelles et administration avec session serveur locale', async t => {
  const { hote, origine } = await lancerRecetteLocale({ role: 'ADMIN' })
  t.after(() => hote.close())
  const { envoyer, evaluer, capture, erreurs } = await ouvrirChromeRecette(t)
  await envoyer('Page.enable')
  await envoyer('Network.enable')
  const sources = ['/RestaurantScolaire', '/AccueilDeLoisirs']

  async function ouvrir() {
    await evaluer(`(() => {
      const bouton = document.querySelector('.connexion-navigation');
      if (!bouton.getClientRects().length) document.querySelector('.navbar-toggler').click();
    })()`)
    await attendre(() => evaluer("Boolean(document.querySelector('.connexion-navigation')?.getClientRects().length)"), 'Bouton de connexion visible')
    await evaluer("document.querySelector('.connexion-navigation').focus(); document.querySelector('.connexion-navigation').click()")
    await attendre(() => evaluer("document.querySelector('.gestion-connexion')?.open"), 'Ouverture de la modale')
  }

  for (const chemin of sources) {
    await envoyer('Page.navigate', { url: origine + chemin })
    await attendre(() => evaluer("Boolean(document.querySelector('main h1') && document.querySelector('.connexion-navigation'))"), 'Page publique chargée')
    await evaluer('scrollTo(0, 100)')
    const scroll = await evaluer('scrollY')
    assert((await evaluer("performance.getEntriesByType('resource').every(entree => !new URL(entree.name).pathname.startsWith('/api/'))")))
    await ouvrir()
    assert.equal(await evaluer('location.pathname'), chemin)
    assert.equal(await evaluer('document.querySelector("main h1").textContent.length > 0'), true)
    assert.equal(await evaluer('document.documentElement.scrollWidth <= innerWidth'), true)
    if (chemin === sources[0]) await capture('connexion-site')
    await envoyer('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await attendre(() => evaluer('!document.querySelector(".gestion-connexion") && document.activeElement.matches(".connexion-navigation")'), 'Restitution du focus')
    assert.equal(await evaluer('scrollY'), scroll)
  }

  await ouvrir()
  async function saisir(id, valeur) {
    await evaluer('document.getElementById(' + JSON.stringify(id) + ').focus()')
    await envoyer('Input.insertText', { text: valeur })
  }
  await saisir('identifiant', 'test_compte')
  await saisir('mot-de-passe', 'mot de passe invalide')
  await evaluer('document.querySelector(".gestion-connexion form").requestSubmit()')
  await attendre(() => evaluer('Boolean(document.querySelector(".gestion-connexion [role=alert]"))'), 'Message de refus')
  assert.equal(await evaluer('document.querySelector("#identifiant").value'), 'test_compte')
  assert.equal(await evaluer('document.querySelector("#mot-de-passe").value'), '')
  await saisir('mot-de-passe', password)
  await evaluer('document.querySelector(".gestion-connexion form").requestSubmit()')
  await attendre(() => evaluer('document.querySelector(".gestion-titre h1")?.textContent === "Tableau de bord"'), 'Session et tableau validés')
  await attendre(() => evaluer('Boolean(document.querySelector(".gestion-compteurs"))'), 'Données documentaires chargées')
  assert.equal(await evaluer('document.documentElement.scrollWidth <= innerWidth'), true)
  await capture('tableau-direction-site')
  if (await evaluer('Boolean(document.querySelector(".gestion-marque .gestion-burger").getClientRects().length)')) {
    await evaluer('document.querySelector(".gestion-marque .gestion-burger").click()')
    await attendre(() => evaluer('document.activeElement.textContent === "Fermer le menu"'), 'Focus dans la navigation')
    await envoyer('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    assert.equal(await evaluer('document.activeElement.textContent'), 'Menu')
  }
  await evaluer('document.querySelector("#bouton-gestion-compte").click()')
  await attendre(() => evaluer('Boolean(document.querySelector(".gestion-panneau button"))'), 'Panneau Mon compte')
  await evaluer('document.querySelector(".gestion-panneau button").click()')
  await attendre(() => evaluer('location.pathname === "/" && Boolean(document.querySelector(".connexion-navigation"))'), 'Retour au site après déconnexion')
  assert.deepEqual(erreurs, [])
})
