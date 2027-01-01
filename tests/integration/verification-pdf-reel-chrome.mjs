import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { creerDepotPdfLocal } from './depot-pdf-local.mjs'
import { ouvrirQualificationPdf } from '../../scripts/documents/qualifier-rendu-pdf-windows.mjs'
import { password } from '../auth/fixture-integration.mjs'

const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(process.env.FR_HARNAIS_CHROME))

test('un PDF réel sélectionné dans Chrome remplace le menu public après aperçu privé et publication', { timeout:60_000 }, async t => {
  assert(process.env.FR_PDF_REEL)
  const { hote, origine } = await lancerRecetteLocale({ modeCatalogue:'v3', pdfHistoriques:true, titresMetier:true,
    cataloguePublic:true, exigerVisuel:true, deposerPdfLocal:creerDepotPdfLocal(await ouvrirQualificationPdf()) })
  t.after(() => hote.close())
  const { envoyer, evaluer, capture } = await ouvrirChromeRecette(t)
  await envoyer('Page.enable')
  await envoyer('DOM.enable')
  await envoyer('Page.navigate', { url:origine + '/RestaurantScolaire' })
  await attendre(() => evaluer('document.querySelector(".planning-miniature")?.naturalWidth > 0'), 'Menu historique')
  const avant = await evaluer('document.querySelector(".planning-miniature").getAttribute("src")')
  assert.match(avant,/^\/assets\/menu-/)
  assert.equal(await evaluer(`fetch('/api/auth/sign-in/username',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({username:'test_compte',password:${JSON.stringify(password)}})
  }).then(rep=>rep.status)`),200)
  await envoyer('Page.navigate', { url:origine + '/administration' })
  const menu = `[...document.querySelectorAll('.gestion-actions button')].find(b => b.textContent.trim() === 'Ajouter un menu')`
  await attendre(() => evaluer('Boolean(' + menu + ')'), 'Action Ajouter un menu')
  await evaluer(menu + '.click()')
  await attendre(() => evaluer('Boolean(document.querySelector("#document-titre:not(:disabled)"))'), 'Éditeur')
  await evaluer('document.querySelector("#document-titre").focus()')
  await envoyer('Input.insertText', { text:'Menu PDF de recette locale' })
  const { root } = await envoyer('DOM.getDocument')
  const { nodeId } = await envoyer('DOM.querySelector', { nodeId:root.nodeId, selector:'#document-fichier' })
  await envoyer('DOM.setFileInputFiles', { nodeId, files:[process.env.FR_PDF_REEL] })
  await attendre(() => evaluer('Boolean(document.querySelector("button[value=apercu]:not(:disabled)"))'), 'Sélection du PDF réel')
  await evaluer('document.querySelector("button[value=apercu]").click()')
  try {
    await attendre(() => evaluer('document.querySelector(".atelier-documents-apercu .planning-miniature")?.naturalWidth > 0'), 'WebP privé rendu', 32_000)
  } catch (echec) {
    const diagnostic = await evaluer('document.querySelector(".atelier-documents [role=alert]")?.textContent ?? ""')
    throw new Error(echec.message + (diagnostic ? ' · ' + diagnostic : ''), { cause:echec })
  }
  const image = await evaluer('document.querySelector(".atelier-documents-apercu .planning-miniature").getAttribute("src")')
  const [, id] = /\/api\/admin\/documents\/([^/]+)/.exec(image)
  const page = new URL(image, origine).searchParams.get('piece')
  assert.match(page,/^[a-f0-9-]+$/)
  const href = '/api/documents/' + id + '/fichiers/' + page
  assert.equal((await fetch(origine + image)).status,403)
  assert.equal((await fetch(origine + href)).status,404)
  assert.deepEqual(await (await fetch(origine + '/api/documents?visuel=restauration.menus')).json(), { etat:'historique' })
  await capture('pdf-apercu-prive')
  await evaluer('document.querySelector("button[value=publier]").click()')
  await attendre(() => evaluer('document.querySelector(".atelier-documents [role=status]")?.textContent === "Publication enregistrée."'), 'Publication')
  await envoyer('Page.navigate', { url:origine + '/RestaurantScolaire' })
  await attendre(() => evaluer('document.querySelector(".planning-miniature")?.getAttribute("src") === ' + JSON.stringify(href)), 'Nouveau menu')
  await evaluer('document.querySelector(".planning-miniature-container").click()')
  await attendre(() => evaluer('document.querySelector(".modal-overlay img")?.naturalWidth > 0'), 'Agrandissement du nouveau menu')
  assert.equal(await evaluer('document.querySelector(".modal-overlay img").getAttribute("src")'),href)
  assert.equal((await fetch(origine + href)).headers.get('content-type'),'image/webp')
  await capture('pdf-webp-public-agrandi')
})
