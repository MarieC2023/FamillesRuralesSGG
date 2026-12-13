import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(process.env.FR_HARNAIS_CHROME))

test('les anciens visuels sont consultables dans les espaces administratifs des deux profils', async t => {
  const { envoyer, evaluer, capture } = await ouvrirChromeRecette(t)
  await envoyer('Page.enable')
  for (const role of ['ADMIN', 'MANAGER']) {
    const { hote, origine } = await lancerRecetteLocale({ role, modeCatalogue:'v3', pdfHistoriques:true,
      titresMetier:true, cataloguePublic:true, exigerVisuel:true })
    t.after(() => hote.close())
    await envoyer('Page.navigate', { url:origine + '/' })
    await attendre(() => evaluer('location.origin === ' + JSON.stringify(origine) + ' && Boolean(document.querySelector("main h1"))'), role)
    const connexion = await evaluer(`fetch('/api/auth/sign-in/username',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({username:'test_compte',password:${JSON.stringify(password)}})
    }).then(rep=>rep.status)`)
    assert.equal(connexion,200)
    await envoyer('Page.navigate', { url:origine + '/administration' })
    await attendre(() => evaluer('Boolean(document.querySelector(".gestion-compteurs"))'), 'Tableau de bord')
    async function ouvrir(nom) {
      const cible = `[...document.querySelectorAll('#gestion-lateral nav button')]
        .find(b => b.textContent.trim() === ${JSON.stringify(nom)})`
      await attendre(() => evaluer('Boolean(' + cible + ')'), nom)
      await evaluer(cible + '.click()')
    }
    await ouvrir('Restauration scolaire')
    await attendre(() => evaluer('document.querySelectorAll(".gestion-contenu .planning-miniature").length === 2'), 'Menu et allergènes historiques')
    assert(await evaluer('Array.from(document.querySelectorAll(".gestion-contenu .planning-miniature")).every(img => !img.src.includes("/api/"))'))
    assert(await evaluer('!document.body.textContent.includes("Gérer l’ordre")'))
    await capture('admin-restauration-' + role.toLowerCase())
    await evaluer('document.querySelector(".gestion-carte[aria-label=\\"Menu de la semaine\\"] button").click()')
    await attendre(() => evaluer('document.querySelector("#document-categorie")?.value === "restauration.menus"'), 'Destination du menu')
    if (role === 'ADMIN') {
      await ouvrir('Centre de loisirs')
      await attendre(() => evaluer('document.querySelectorAll(".gestion-contenu .planning-miniature").length === 3'), 'Visuels historiques des loisirs')
      await capture('admin-loisirs-' + role.toLowerCase())
      await ouvrir('Documents administratifs')
      await attendre(() => evaluer('document.querySelectorAll("[aria-label=\\"Documents administratifs par page\\"] .gestion-carte").length === 4'), 'Les quatre blocs')
      await capture('admin-documents-' + role.toLowerCase())
    } else {
      assert.equal(await evaluer('fetch("/api/admin/comptes").then(rep => rep.status)'),403)
    }
  }
})
