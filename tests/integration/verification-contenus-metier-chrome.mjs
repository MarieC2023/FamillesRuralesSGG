import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { codeFictif, password } from '../auth/fixture-integration.mjs'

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
    assert(await evaluer('Boolean(document.querySelector("dialog.gestion-modale:modal"))'))
    await capture('admin-restauration-modification-' + role.toLowerCase())
    await evaluer('document.querySelector("dialog.gestion-modale .gestion-fermer").click()')
    await attendre(() => evaluer('!document.querySelector("dialog.gestion-modale:modal")'), 'Retour à la restauration')
    if (role === 'ADMIN') {
      await ouvrir('Centre de loisirs')
      await attendre(() => evaluer('document.querySelectorAll(".gestion-contenu .planning-miniature").length === 3'), 'Visuels historiques des loisirs')
      assert(await evaluer('Boolean(document.querySelector("details.gestion-panneau-loisirs[open]"))'))
      await evaluer('document.querySelector("details.gestion-panneau-loisirs > summary").click()')
      assert.equal(await evaluer('document.querySelector("details.gestion-panneau-loisirs").open'), false)
      await evaluer('document.querySelector("details.gestion-panneau-loisirs > summary").click()')
      await capture('admin-loisirs-' + role.toLowerCase())
      await ouvrir('Documents administratifs')
      await attendre(() => evaluer('document.querySelectorAll("[aria-label=\\"Documents administratifs par page\\"] .gestion-carte").length === 4'), 'Les quatre blocs')
      await capture('admin-documents-' + role.toLowerCase())
    } else {
      assert.equal(await evaluer('fetch("/api/admin/comptes").then(rep => rep.status)'),403)
    }
  }
})

test('Chrome Admin+ exige le TOTP puis rend la maintenance', async t => {
  const { hote, origine } = await lancerRecetteLocale({ role:'SUPER_ADMIN', modeCatalogue:'v3' })
  t.after(() => hote.close())
  const { envoyer, evaluer, capture } = await ouvrirChromeRecette(t)
  async function appeler(url, corps) {
    const options = corps ? {
      method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify(corps)
    } : {}
    return evaluer(`fetch(${JSON.stringify(url)},${JSON.stringify(options)})
      .then(async r=>({ status:r.status, donnees:await r.json().catch(()=>null) }))`)
  }
  await envoyer('Page.enable')
  await envoyer('Page.navigate', { url:origine + '/' })
  await attendre(() => evaluer('Boolean(document.querySelector("main"))'), 'Accueil')
  const connexion = await appeler('/api/auth/sign-in/username', { username:'test_compte', password })
  assert.equal(connexion.donnees.etape, 'enrollement')
  assert.equal((await appeler('/api/admin/documents/stockage')).status, 403)

  const { totpURI } = (await appeler('/api/auth/two-factor/enable', { password })).donnees
  assert.equal((await appeler('/api/auth/two-factor/verify-totp', { code:codeFictif(totpURI) })).status, 200)
  await envoyer('Page.navigate', { url:origine + '/administration' })
  await attendre(() => evaluer('Boolean(document.querySelector(".gestion-technique"))'), 'État technique du tableau de bord')
  assert(await evaluer('document.querySelector(".gestion-technique").textContent.includes("Aucune mesure disponible")'))
  assert.equal(await evaluer('document.querySelector(".gestion-technique").textContent.includes("Site opérationnel")'), false)
  await capture('admin-plus-tableau-de-bord')
  const entree = '[...document.querySelectorAll("#gestion-lateral nav button")].find(b=>b.textContent.trim()==="Maintenance")'
  await attendre(() => evaluer('Boolean(' + entree + ')'), 'Maintenance')
  await evaluer(entree + '.click()')
  await attendre(() => evaluer('[...document.querySelectorAll("h2")].some(h=>h.textContent==="Rapport de maintenance")'), 'Rapport de maintenance')
  assert.equal((await appeler('/api/admin/documents/stockage')).status, 200)
  await attendre(() => evaluer('document.querySelector(".gestion-maintenance").textContent.includes("Non vérifié")'), 'Rapport disponible')
  assert.equal(await evaluer('document.querySelector(".gestion-maintenance button").disabled'), false)
  assert(await evaluer('document.documentElement.scrollWidth <= document.documentElement.clientWidth'))
  await capture('admin-plus-maintenance')
})
