import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(process.env.FR_HARNAIS_CHROME))

test('Chrome conserve le formulaire et le reprend après confirmation, sans nouvelle connexion', async t => {
  const { hote, origine, fixture } = await lancerRecetteLocale({ modeCatalogue:'v3' })
  t.after(() => hote.close())
  const { envoyer, evaluer, capture } = await ouvrirChromeRecette(t)
  await envoyer('Page.enable')
  await envoyer('Page.navigate',{ url:origine+'/' })
  await attendre(()=>evaluer('Boolean(document.querySelector("main"))'),'Accueil')
  assert.equal(await evaluer(`fetch('/api/auth/sign-in/username',{
    method:'POST', headers:{ 'content-type':'application/json' },
    body:JSON.stringify({ username:'test_compte', password:${JSON.stringify(password)} })
  }).then(r=>r.status)`),200)
  fixture.data.session[0].createdAt = new Date(Date.now() - 120_000)
  const sessionId = fixture.data.session[0].id
  await envoyer('Page.navigate',{ url:origine+'/administration' })
  async function cliquer(nom) {
    const bouton = `[...document.querySelectorAll('button')].find(b=>!b.disabled && b.textContent.trim()===${JSON.stringify(nom)})`
    await attendre(()=>evaluer('Boolean('+bouton+')'),nom)
    await evaluer(bouton+'.click()')
  }
  async function saisir(id, valeur) {
    await evaluer(`document.getElementById(${JSON.stringify(id)}).value=${JSON.stringify(valeur)}`)
  }
  await cliquer('Utilisateurs')
  await attendre(() => evaluer('Boolean(document.querySelector(".gestion-table"))'), 'Tableau des comptes')
  await capture('direction-utilisateurs')
  await cliquer('Inviter un utilisateur')
  assert.equal(await evaluer('document.querySelector("dialog").matches(":modal")'), true)
  await capture('direction-ajouter-utilisateur')
  await saisir('nom-compte','Invitation synthétique')
  await saisir('identifiant-compte','invitation_300')
  await cliquer('Créer l’invitation')
  await attendre(()=>evaluer('Boolean(document.querySelector("#confirmation-mot-de-passe"))'),'Confirmation dans la session')
  assert.equal(await evaluer('document.querySelector("#identifiant-compte").value'),'invitation_300')
  await cliquer('Annuler la confirmation')
  assert.equal(fixture.journal.length,0)
  assert.equal(await evaluer('document.querySelector("#nom-compte").value'),'Invitation synthétique')
  await cliquer('Créer l’invitation')
  await attendre(()=>evaluer('Boolean(document.querySelector("#confirmation-mot-de-passe"))'),'Confirmation réouverte')
  await saisir('confirmation-mot-de-passe','mot de passe incorrect fictif')
  await cliquer('Confirmer et reprendre')
  await attendre(()=>evaluer('document.querySelector("[role=alert]")?.textContent.includes("incorrectes")'),'Refus visible')
  assert.equal(await evaluer('document.querySelector("#confirmation-mot-de-passe").value'),'')
  assert.equal(fixture.journal.length,0)
  await saisir('confirmation-mot-de-passe',password)
  await cliquer('Confirmer et reprendre')
  await attendre(()=>evaluer('[...document.querySelectorAll(".gestion-table tbody th strong")].some(h=>h.textContent==="Invitation synthétique")'),'Invitation reprise')
  assert.deepEqual(fixture.journal,['compte_cree'])
  assert.deepEqual(fixture.data.session.map(session=>session.id),[sessionId])
})
