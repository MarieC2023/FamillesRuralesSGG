import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { creerCompositionLocale } from './composition-locale.mjs'
import { creerCompositionPersistanteLocale } from './composition-persistante-locale.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { ouvrirQualificationPdf } from '../../scripts/documents/qualifier-rendu-pdf-windows.mjs'
import { TYPE_DOCX } from '../../server/documents/referentiel.js'
import { password } from '../auth/fixture-integration.mjs'

const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(process.env.FR_HARNAIS_CHROME))

test('Chrome compose des PDF réels, une image et des annexes puis publie le carrousel dans l’ordre choisi', { timeout:120_000 }, async t => {
  const { FR_PDF_REEL: menu, FR_PDF_SUPPLEMENT: allergenes, FR_ANNEXE_DOCX: docx } = process.env
  assert(menu && allergenes && docx)
  const pagesPdf = Number(process.env.FR_PAGES_IMPORT ?? 3)
  assert(Number.isSafeInteger(pagesPdf) && pagesPdf >= 2 && pagesPdf <= 8)
  const qualification = await ouvrirQualificationPdf()
  const pool = process.env.FR_PREPARATIONS_PG_PORT ? ouvrirPoolPostgresLocal() : null
  if (pool) t.after(() => pool.end())
  const compositionLocale = pool ? creerCompositionPersistanteLocale(qualification,pool) : creerCompositionLocale(qualification)
  const { hote, origine, releverCatalogue }=await lancerRecetteLocale({ modeCatalogue:'v3', pdfHistoriques:true,
    cataloguePublic:true, exigerVisuel:true, compositionLocale })
  t.after(()=>hote.close())
  const { envoyer, evaluer, capture } = await ouvrirChromeRecette(t)
  await envoyer('Page.enable')
  await envoyer('DOM.enable')
  await envoyer('Page.navigate',{ url:origine+'/' })
  await attendre(()=>evaluer('Boolean(document.querySelector("main"))'),'Accueil')
  assert.equal(await evaluer(`fetch('/api/auth/sign-in/username',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({username:'test_compte',password:${JSON.stringify(password)}})
  }).then(rep=>rep.status)`),200)
  await envoyer('Page.navigate',{ url:origine+'/administration' })
  const ajouter = `[...document.querySelectorAll('.gestion-actions button')].find(b=>b.textContent.trim()==='Ajouter un menu')`
  await attendre(()=>evaluer('Boolean('+ajouter+')'),'Raccourci du menu')
  await evaluer(ajouter+'.click()')
  await attendre(()=>evaluer('Boolean(document.querySelector("#document-titre:not(:disabled)"))'),'Formulaire')
  await evaluer('document.querySelector("#document-titre").focus()')
  await envoyer('Input.insertText',{ text:'Composition locale' })
  await evaluer('[...document.querySelectorAll("button")].find(b=>b.textContent==="Préparer plusieurs pages et annexes").click()')
  const selecteur = '[aria-label="Pages et annexes"]'
  await attendre(()=>evaluer('Boolean(document.querySelector('+JSON.stringify(selecteur)+'))'),'Sélecteur multifichier')
  async function attendreComposition() {
    await attendre(()=>evaluer('Boolean(document.querySelector('+JSON.stringify(selecteur+' fieldset:not(:disabled)')+'))'), 'Prête à modifier')
  }
  async function choisir(index,fichiers) {
    await attendreComposition()
    const { root } = await envoyer('DOM.getDocument')
    const { nodeIds } = await envoyer('DOM.querySelectorAll',{ nodeId:root.nodeId,selector:selecteur+' input[multiple]' })
    await envoyer('DOM.setFileInputFiles',{ nodeId:nodeIds[index],files:fichiers })
  }
  async function voir(nombre) {
    await attendre(()=>evaluer('document.querySelectorAll("[aria-label=\\"Pages et annexes\\"] img").length === '+nombre+
      ' || Boolean(document.querySelector("[aria-label=\\"Pages et annexes\\"] [role=alert]"))'), 'Miniatures attendues '+nombre,55_000)
    assert.equal(await evaluer('document.querySelector("[aria-label=\\"Pages et annexes\\"] [role=alert]")?.textContent ?? ""'),'')
  }
  await choisir(0,[menu,allergenes])
  await voir(pagesPdf)
  const image = fileURLToPath(new URL('../../src/assets/cantine.webp',import.meta.url))
  await choisir(0,[image])
  await voir(pagesPdf + 1)
  const prive = await evaluer('document.querySelector("[aria-label=\\"Pages et annexes\\"] img").getAttribute("src")')
  assert.equal((await fetch(origine+prive)).status,403)
  await choisir(1,[menu,docx])
  await attendre(()=>evaluer('Boolean(document.querySelector("[aria-label=\\"Pages et annexes\\"] fieldset:not(:disabled)"))'),'Annexes prêtes',25_000)
  assert.equal(await evaluer('document.querySelectorAll("[aria-label=\\"Pages et annexes\\"] ul li strong").length'),5)
  await evaluer('document.querySelector("[aria-label^=\\\"Monter \\\"]:not(:disabled)").click()')
  await attendreComposition()
  await evaluer('document.querySelector("[aria-label^=\\\"Retirer \\\"]").click()')
  await voir(pagesPdf)
  if (pool) {
    await evaluer('[...document.querySelectorAll("[aria-label=\\"Pages et annexes\\"] button")].find(b=>b.textContent==="Fermer").click()')
    await evaluer('[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith("Préparer plusieurs pages")).click()')
    await attendreComposition()
    await voir(pagesPdf)
    assert.equal(await evaluer('document.querySelectorAll("[aria-label^=\\"Restaurer \\"]").length'),1)
  }
  await evaluer('document.querySelector("[aria-label^=\\\"Restaurer \\\"]").click()')
  await voir(pagesPdf + 1)
  await capture('composition-pdf-images')
  await evaluer('[...document.querySelectorAll("button")].find(b=>b.textContent==="Enregistrer et prévisualiser").click()')
  await attendre(()=>evaluer('document.querySelector(".atelier-documents-apercu .planning-miniature")?.naturalWidth > 0 || Boolean(document.querySelector("[aria-label=\\"Pages et annexes\\"] [role=alert]"))'),'Aperçu de la composition',25_000)
  const erreur = await evaluer('document.querySelector("[aria-label=\\"Pages et annexes\\"] [role=alert]")?.textContent ?? ""')
  assert.equal(erreur,'',JSON.stringify(releverCatalogue().recentOperations.map(op=>op.action)))
  assert.deepEqual(await (await fetch(origine+'/api/documents?visuel=restauration.menus')).json(),{ etat:'historique' })
  await evaluer('document.querySelector(".atelier-documents details summary").click()')
  await evaluer(`(() => {
    const formulaire = document.querySelector('.atelier-documents details form');
    const date = formulaire.querySelector('input[type=date]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(date,'2026-12-10');
    date.dispatchEvent(new Event('input',{bubbles:true}));
    date.dispatchEvent(new Event('change',{bubbles:true}));
  })()`)
  await evaluer('document.querySelector(".atelier-documents details form").requestSubmit()')
  await attendre(()=>evaluer(`(() => {
    const page=document.querySelector('iframe[title="Aperçu privé de la page choisie"]')?.contentDocument;
    return Boolean(page?.querySelector('main h1')) && Boolean(page.querySelector('.planning-miniature[src^="/api/admin/"]'));
  })()`),'Page publique complète et brouillon privé')
  await capture('composition-page-privee')
  const etat = releverCatalogue()
  const [documentId, doc] = Object.entries(etat.documents).find(([,document])=>document.draft?.title==='Composition locale')
  assert.equal(doc.draft.dossier.pages.length,pagesPdf + 1)
  assert.equal(doc.draft.dossier.pages.some(page=>page.numero===2),pagesPdf > 2)
  assert.equal(doc.draft.dossier.originaux.length,4)
  assert.equal(doc.draft.dossier.annexes.length,2)
  const [premiere] = doc.draft.dossier.pages
  assert.notEqual(premiere.fichier,doc.draft.dossier.annexes[0])
  const baseAnnexe = '/api/documents/' + documentId + '/fichiers/'
  const fichierDocx = doc.draft.dossier.annexes.find(id=>etat.files[id].mediaType === TYPE_DOCX)
  assert(fichierDocx)
  const cheminAnnexe = baseAnnexe + fichierDocx
  assert.equal((await fetch(origine+cheminAnnexe)).status,404)
  await evaluer('document.querySelector("button[value=publier]").click()')
  await attendre(()=>evaluer('document.querySelector(".atelier-documents [role=status]")?.textContent === "Publication enregistrée."'),'Publication atomique')
  await envoyer('Page.navigate',{ url:origine+'/RestaurantScolaire' })
  await attendre(()=>evaluer('document.querySelectorAll(".plannings ul[aria-label^=Annexes] a").length===2'),'Annexes publiées')
  await evaluer('document.querySelector(".planning-miniature-container").click()')
  await attendre(()=>evaluer('document.querySelectorAll(".modal-overlay img").length===' + (pagesPdf + 1)), 'Carrousel complet')
  const annexe = await evaluer('document.querySelector(".plannings a[download$=docx]").getAttribute("href")')
  assert.deepEqual(Buffer.from(await (await fetch(origine+annexe)).arrayBuffer()),await readFile(docx))
  await capture('composition-carrousel-public')
  assert.equal(annexe,cheminAnnexe)
  const version = releverCatalogue().documents[documentId].version
  const retrait = await evaluer(`fetch('/api/admin/documents/actions', {
    method:'POST', headers:{ 'Content-Type':'application/json', 'Idempotency-Key':${JSON.stringify(randomUUID())} },
    body:${JSON.stringify(JSON.stringify({ action:'retirer',documentId,version }))}
  }).then(r=>r.status)`)
  assert.equal(retrait,200)
  assert.equal((await fetch(origine+annexe)).status,404)
})
