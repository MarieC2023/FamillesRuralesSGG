import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

const harnais = process.env.FR_HARNAIS_CHROME
assert(harnais, 'Chemin du harnais Chrome local requis')
const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(harnais))

test('modale sur deux pages réelles et administration avec session serveur locale', async t => {
  const { hote, origine } = await lancerRecetteLocale({ role: 'ADMIN', modeCatalogue: 'v3' })
  t.after(() => hote.close())
  const { envoyer, evaluer, capture, erreurs } = await ouvrirChromeRecette(t)
  const redistribution = process.env.FR_REDISTRIBUTION === '1'
  if (redistribution) {
    await envoyer('Emulation.setDeviceMetricsOverride', { width: 720, height: 500, deviceScaleFactor: 2, mobile: false })
  }
  const capturer = nom => capture(redistribution ? nom + '-redistribution' : nom)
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
    assert.equal(await evaluer(`(() => {
      const {x,y,width,height} = document.querySelector('.gestion-connexion').getBoundingClientRect();
      return Math.abs(x+width/2-innerWidth/2) < 10 && Math.abs(y+height/2-innerHeight/2) < 10;
    })()`), true)
    if (chemin === sources[0]) await capturer('connexion-site')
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
  assert.equal(await evaluer('getComputedStyle(document.querySelector(".gestion-contenu")).marginTop'), '0px')
  assert.equal(await evaluer('getComputedStyle(document.querySelector(".gestion-titre h1")).color'), 'rgb(68, 68, 68)')
  await capturer('tableau-direction-site')
  if (await evaluer('Boolean(document.querySelector(".gestion-marque .gestion-burger").getClientRects().length)')) {
    await evaluer('document.querySelector(".gestion-marque .gestion-burger").click()')
    await attendre(() => evaluer('document.activeElement.textContent === "Fermer le menu"'), 'Focus dans la navigation')
    await envoyer('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    assert.equal(await evaluer('document.activeElement.textContent.trim()'), 'Menu')
  }
  await evaluer('Array.from(document.querySelectorAll(".gestion-carte button")).find(b => b.textContent === "Ajouter un menu").click()')
  await attendre(() => evaluer('document.querySelector("#document-categorie")?.value === "restauration.menus"'), 'Action rapide avec catégorie choisie')
  await saisir('document-titre', 'Brouillon de recette navigateur')
  await evaluer('document.querySelector("#document-titre").form.requestSubmit()')
  await attendre(() => evaluer('document.querySelector("#titre-edition")?.textContent === "Modifier le brouillon"'), 'Brouillon créé avec les API locales')
  await capturer('edition-document')
  const menuMobile = await evaluer('Boolean(document.querySelector(".gestion-marque .gestion-burger").getClientRects().length)')
  if (menuMobile) await evaluer('document.querySelector(".gestion-marque .gestion-burger").click()')
  await attendre(() => evaluer('Array.from(document.querySelectorAll("#gestion-lateral nav button")).some(b => b.textContent.trim() === "Centre de loisirs" && b.getClientRects().length)'), 'Navigation loisirs visible')
  await evaluer('Array.from(document.querySelectorAll("#gestion-lateral nav button")).find(b => b.textContent.trim() === "Centre de loisirs").click()')
  await attendre(() => evaluer('Boolean(document.querySelector("#rubrique-titre"))'), 'Éditeur des rubriques')
  await saisir('rubrique-titre', 'Rubrique de recette navigateur')
  await evaluer('document.querySelector("#rubrique-titre").form.requestSubmit()')
  await attendre(() => evaluer('Array.from(document.querySelectorAll("#rubrique option")).some(o => o.textContent === "Rubrique de recette navigateur")'), 'Rubrique enregistrée en V3')
  await capturer('rubriques')
  async function naviguer(nom) {
    if (menuMobile) await evaluer('document.querySelector(".gestion-marque .gestion-burger").click()')
    const cible = `Array.from(document.querySelectorAll('#gestion-lateral nav button')).find(b => b.textContent.trim() === ${JSON.stringify(nom)})`
    await attendre(() => evaluer(cible + '?.getClientRects().length > 0'), 'Navigation ' + nom)
    await evaluer(cible + '.click()')
  }
  await naviguer('Corbeille')
  await attendre(() => evaluer('Boolean(document.querySelector("[aria-label=\\"Documents en corbeille\\"]"))'), 'Écran dédié à la corbeille')
  assert.equal(await evaluer('Boolean(document.querySelector("#document-titre, #filtrer-etat"))'), false)
  await capturer('corbeille')
  await naviguer('Utilisateurs')
  await attendre(() => evaluer('document.body.textContent.includes("Invitation restauration")'), 'Comptes visibles pour la direction')
  assert.equal(await evaluer('Boolean(document.querySelector("#nom-compte"))'), false)
  assert.equal(await evaluer('Array.from(document.querySelectorAll(".gestion-cadre .gestion-carte")).every(c => getComputedStyle(c).backgroundColor !== "rgb(255, 255, 255)")'), true)
  await evaluer('Array.from(document.querySelectorAll(".gestion-contenu button")).find(b => b.textContent.trim() === "Inviter un utilisateur").click()')
  await attendre(() => evaluer('Boolean(document.querySelector("#nom-compte"))'), 'Ouverture volontaire du formulaire')
  await capturer('utilisateurs')
  await evaluer('document.querySelector("#bouton-gestion-compte").click()')
  await attendre(() => evaluer('Boolean(document.querySelector(".gestion-panneau button"))'), 'Panneau Mon compte')
  await evaluer('document.querySelector(".gestion-panneau button").click()')
  await attendre(() => evaluer('location.pathname === "/" && Boolean(document.querySelector(".connexion-navigation"))'), 'Retour au site après déconnexion')
  assert.deepEqual(erreurs, [])
})
