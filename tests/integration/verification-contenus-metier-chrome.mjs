import assert from 'node:assert/strict'
import { test } from 'node:test'
import { attendre, ouvrir as ouvrirNavigateur } from './navigateur-local.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { codeFictif, password } from '../auth/fixture-integration.mjs'

test('les anciens visuels sont consultables dans les espaces administratifs des deux profils', async t => {
  const navigateur = await ouvrirNavigateur(t, 'chrome')
  const { naviguer } = navigateur
  const evaluer = expression => navigateur.evaluer(expression, true)
  for (const role of ['ADMIN', 'MANAGER']) {
    const { hote, origine } = await lancerRecetteLocale({ role, modeCatalogue:'v3', pdfHistoriques:true,
      titresMetier:true, cataloguePublic:true, exigerVisuel:true })
    t.after(() => hote.close())
    await naviguer(origine + '/')
    await attendre(evaluer, 'location.origin === ' + JSON.stringify(origine) + ' && Boolean(document.querySelector("main h1"))', role)
    const connexion = await evaluer(`fetch('/api/auth/sign-in/username',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({username:'test_compte',password:${JSON.stringify(password)}})
    }).then(rep=>rep.status)`)
    assert.equal(connexion,200)
    await naviguer(origine + '/administration')
    await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord')
    async function ouvrir(nom) {
      const cible = `[...document.querySelectorAll('#gestion-lateral nav button')]
        .find(b => b.textContent.trim() === ${JSON.stringify(nom)})`
      await attendre(evaluer, 'Boolean(' + cible + ')', nom)
      await evaluer(cible + '.click()')
    }
    await ouvrir('Restauration scolaire')
    await attendre(evaluer, 'document.querySelectorAll(".gestion-contenu .planning-miniature").length === 2', 'Menu et allergènes historiques')
    assert(await evaluer('Array.from(document.querySelectorAll(".gestion-contenu .planning-miniature")).every(img => !img.src.includes("/api/"))'))
    assert(await evaluer('!document.body.textContent.includes("Gérer l’ordre")'))
    await evaluer('document.querySelector(".gestion-carte[aria-label=\\"Menu de la semaine\\"] button").click()')
    await attendre(evaluer, 'document.querySelector("#document-categorie")?.value === "restauration.menus"', 'Destination du menu')
    assert(await evaluer('Boolean(document.querySelector("dialog.gestion-modale:modal"))'))
    const fermer = 'document.querySelector("dialog.gestion-modale:modal .gestion-fermer:enabled")'
    await attendre(evaluer, `Boolean(${fermer})`, 'Éditeur prêt à fermer')
    await evaluer(`${fermer}.click()`)
    const abandon = '[...document.querySelectorAll("dialog.gestion-confirmation:modal button")].find(b => b.textContent.trim() === "Abandonner les modifications")'
    await attendre(evaluer, `Boolean(${abandon}) || !document.querySelector("dialog.gestion-modale:modal")`, 'Fermeture de l’éditeur')
    await evaluer(`${abandon}?.click()`)
    await attendre(evaluer, '!document.querySelector("dialog.gestion-modale:modal")', 'Retour à la restauration')
    if (role === 'ADMIN') {
      await ouvrir('Centre de loisirs')
      await attendre(evaluer, 'document.querySelectorAll(".gestion-contenu .planning-miniature").length === 3', 'Visuels historiques des loisirs')
      const espaces = await evaluer(`[...document.querySelectorAll('.gestion-cartes-documentaires > section.gestion-espace-document')]
        .map(espace => espace.getAttribute('aria-label'))`)
      assert.deepEqual(espaces, ['Planning des mercredis', 'Planning des vacances scolaires', 'Ouverture vacances scolaires', 'Camps'])
      await ouvrir('Documents administratifs')
      await attendre(evaluer, 'document.querySelectorAll("[aria-label=\\"Documents administratifs par page\\"] .gestion-carte").length === 4', 'Les quatre blocs')
    } else {
      assert.equal(await evaluer('fetch("/api/admin/comptes").then(rep => rep.status)'),403)
    }
  }
})

test('Chrome Admin+ exige le TOTP puis rend la maintenance', async t => {
  const { hote, origine } = await lancerRecetteLocale({ role:'SUPER_ADMIN', modeCatalogue:'v3' })
  t.after(() => hote.close())
  const navigateur = await ouvrirNavigateur(t, 'chrome')
  const { naviguer } = navigateur
  const evaluer = expression => navigateur.evaluer(expression, true)
  async function appeler(url, corps) {
    const options = corps ? {
      method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify(corps)
    } : {}
    return evaluer(`fetch(${JSON.stringify(url)},${JSON.stringify(options)})
      .then(async r=>({ status:r.status, donnees:await r.json().catch(()=>null) }))`)
  }
  await naviguer(origine + '/')
  await attendre(evaluer, 'Boolean(document.querySelector("main"))', 'Accueil')
  const connexion = await appeler('/api/auth/sign-in/username', { username:'test_compte', password })
  assert.equal(connexion.donnees.etape, 'enrollement')
  assert.equal((await appeler('/api/admin/documents/stockage')).status, 403)

  const { totpURI } = (await appeler('/api/auth/two-factor/enable', { password })).donnees
  assert.equal((await appeler('/api/auth/two-factor/verify-totp', { code:codeFictif(totpURI) })).status, 200)
  await naviguer(origine + '/administration')
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-technique"))', 'État technique du tableau de bord')
  assert(await evaluer('document.querySelector(".gestion-technique").textContent.includes("Aucune mesure disponible")'))
  assert.equal(await evaluer('document.querySelector(".gestion-technique").textContent.includes("Site opérationnel")'), false)
  const entree = '[...document.querySelectorAll("#gestion-lateral nav button")].find(b=>b.textContent.trim()==="Maintenance")'
  await attendre(evaluer, 'Boolean(' + entree + ')', 'Maintenance')
  await evaluer(entree + '.click()')
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-maintenance-export button:enabled"))', 'Export du rapport de maintenance disponible')
  assert.equal((await appeler('/api/admin/documents/stockage')).status, 200)
  await attendre(evaluer, 'document.querySelector(".gestion-maintenance").textContent.includes("Non vérifié")', 'Rapport disponible')
  assert.equal(await evaluer('document.querySelector(".gestion-maintenance-export button").disabled'), false)
  assert(await evaluer('document.documentElement.scrollWidth <= document.documentElement.clientWidth'))
})
