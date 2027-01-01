import assert from 'node:assert/strict'
import { test } from 'node:test'
import { password } from '../auth/fixture-integration.mjs'
import { pdfVierge } from '../documents/fixtures-migration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { ouvrirQualificationPdf } from '../../scripts/documents/qualifier-rendu-pdf-windows.mjs'
import { creerDepotPdfLocal } from './depot-pdf-local.mjs'

import { ouvrir, attendre as attendreNavigateur } from './navigateur-local.mjs'

test('Chrome programme une publication et affiche la cloche, son activation et son expiration', { timeout:45_000 }, async t => {
  const qualifier = await ouvrirQualificationPdf()
  let maintenant = '2026-12-10T12:59:50Z'
  const { hote, origine, releverCatalogue } = await lancerRecetteLocale({
    modeCatalogue:'v3', pdfHistoriques:true, cataloguePublic:true, horloge:() => maintenant,
    validateurFichier: qualifier.validerFichier, deposerPdfLocal: creerDepotPdfLocal(qualifier)
  })
  t.after(() => hote.close())
  const navigateur = await ouvrir(t, 'chrome')
  const { envoyer } = navigateur
  const evaluer = expression => navigateur.evaluer(expression, true)
  const attendre = (condition, message) => attendreNavigateur(condition, null, message)
  const titre = 'Menu programmé de qualification'
  await envoyer('Page.enable')
  await envoyer('Page.navigate',{ url:origine+'/' })
  await attendre(()=>evaluer('Boolean(document.querySelector("main"))'),'Accueil')
  assert.equal(await evaluer(`fetch('/api/auth/sign-in/username',{
    method:'POST', headers:{'content-type':'application/json'},
    body:JSON.stringify({ username:'test_compte',password:${JSON.stringify(password)} })
  }).then(r=>r.status)`),200)
  await envoyer('Page.navigate',{ url:origine+'/administration' })
  async function cliquer(nom, racine = 'button') {
    const bouton = `[...document.querySelectorAll(${JSON.stringify(racine)})].find(b=>!b.disabled && b.textContent.trim()===${JSON.stringify(nom)})`
    await attendre(()=>evaluer('Boolean('+bouton+')'),nom)
    await evaluer(bouton+'.click()')
  }
  await cliquer('Ajouter un menu')
  await attendre(()=>evaluer('Boolean(document.querySelector("#document-titre:not(:disabled)"))'),'Formulaire de publication')
  await evaluer(`(() => {
    const fichier = document.querySelector('#document-fichier');
    const transfert = new DataTransfer();
    transfert.items.add(new File([Uint8Array.from(${JSON.stringify([...Buffer.from(pdfVierge(2))])})],
      'menu-qualification.pdf', { type:'application/pdf' }));
    fichier.files = transfert.files;
    fichier.dispatchEvent(new Event('change', { bubbles:true }));
    for (const mot of ['Programmer la publication','Définir une date de fin']) {
      [...document.querySelectorAll('label')].find(label => label.textContent.trim() === mot).querySelector('input').click();
    }
  })()`)
  assert.equal(await evaluer('document.querySelector("#document-titre").value'), 'menu-qualification')
  await evaluer('document.querySelector("#document-titre").select()')
  await envoyer('Input.insertText',{ text:titre })
  await attendre(()=>evaluer('document.querySelectorAll(".atelier-documents input[type=date]").length===2'),'Deux dates disponibles')
  await evaluer(`(() => {
    const direct = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    const remplir = (type,valeurs) => [...document.querySelectorAll('.atelier-documents input[type='+type+']')].forEach((input,i) => {
      direct.call(input,valeurs[i]);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    remplir('date',['2026-12-10','2026-12-10']);
    remplir('time',['14:00','14:00']);
  })()`)
  await cliquer('Programmer la publication','button[type=submit]')
  await attendre(()=>evaluer('document.querySelector(".atelier-documents [role=status]")?.textContent === "Publication programmée."'),'Programmation confirmée')
  const [documentId, document] = Object.entries(releverCatalogue().documents).find(([,doc])=>doc.next?.title===titre)
  assert.equal(document.next.startAt,'2026-12-10T13:00:00.000Z')
  assert.equal(document.next.endAt,'2026-12-10T13:01:00.000Z')
  const publicStatus = () => evaluer(`fetch('/api/documents/${documentId}').then(r=>r.status)`)
  assert.equal(await publicStatus(),404)
  await evaluer('document.querySelector("#bouton-gestion-notifications").click()')
  const badge = JSON.stringify('[aria-label="1 non lues"]')
  await attendre(()=>evaluer('Boolean(document.querySelector('+badge+'))'),'Notification non lue')
  await attendre(()=>evaluer('document.querySelector(".gestion-panneau")?.textContent.includes("Programmation enregistrée")'),'Programmation dans la cloche')
  await evaluer(`[...document.querySelectorAll(".gestion-panneau .gestion-notification")]
    .find(b=>b.querySelector("strong").textContent === "Programmation enregistrée").click()`)
  await attendre(()=>evaluer('Boolean(document.querySelector("#document-titre:not(:disabled)")) && !document.querySelector('+badge+')'),
    'La notification ouvre la publication et enregistre la lecture')
  await evaluer('document.querySelector(".gestion-modale[open] .gestion-fermer").click()')
  async function statut(nom, chemin) {
    await cliquer('Tableau de bord','#gestion-lateral nav button')
    await attendre(()=>evaluer(`Boolean(document.querySelector('[data-statut="${nom}"] strong'))`),'Tableau de bord')
    await evaluer(`document.querySelector('[data-statut="${nom}"]').click()`)
    await attendre(()=>evaluer(`document.querySelector('.gestion-contenu')?.textContent.includes(${JSON.stringify(chemin)})`),'Liste actualisée')
  }
  await statut('programme',titre)
  await evaluer('document.querySelector(".gestion-ligne:has([data-statut=programme])").click()')
  await attendre(()=>evaluer('Boolean(document.querySelector("#document-titre:not(:disabled)"))'), 'Programmation rouverte')
  assert.equal(await evaluer('document.querySelector("#document-titre").value'), titre)
  assert.equal(await evaluer('document.querySelector(".atelier-documents input[type=date]").value'), '2026-12-10')
  await evaluer(`(() => {
    const fichier = document.querySelector('#document-fichier');
    const transfert = new DataTransfer();
    transfert.items.add(new File([Uint8Array.from(${JSON.stringify([...Buffer.from(pdfVierge(3))])})],
      'Programme révisé.pdf', { type:'application/pdf' }));
    fichier.files = transfert.files;
    fichier.dispatchEvent(new Event('change', { bubbles:true }));
  })()`)
  assert.equal(await evaluer('document.querySelector("#document-titre").value'), 'Programme révisé')
  await cliquer('Prévisualiser','button[type=submit]')
  await attendre(()=>evaluer('Boolean(document.querySelector(".atelier-documents-apercu, .atelier-documents [role=alert]"))'), 'Aperçu du remplacement programmé')
  assert.equal(await evaluer('document.querySelector(".atelier-documents [role=alert]")?.textContent ?? ""'), '')
  assert(await evaluer('Boolean(document.querySelector(".atelier-documents-apercu"))'))
  assert.equal(releverCatalogue().documents[documentId].next.title, titre)
  assert.equal(releverCatalogue().documents[documentId].draft.title, 'Programme révisé')
  await evaluer('document.querySelector(".gestion-modale[open] .gestion-fermer").click()')
  maintenant = document.next.startAt
  assert.equal(await publicStatus(),200)
  maintenant = document.next.endAt
  assert.equal(await publicStatus(),404)
  await envoyer('Page.reload',{ ignoreCache:true })
  await statut('expire','Programme révisé')
})
