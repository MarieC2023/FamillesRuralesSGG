import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { ouvrir, attendre } from './navigateur-local.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { codeFictif, password } from '../auth/fixture-integration.mjs'
import { pagesAdministratives } from '../../shared/emplacements-administratifs.js'
import { ouvrirQualificationPdf } from '../../scripts/documents/qualifier-rendu-pdf-windows.mjs'
import { creerDepotPdfLocal } from './depot-pdf-local.mjs'
import { ajouterInscriptionHistorique } from './fixtures-inscriptions.mjs'

async function ouvrirAdministration(navigateur, origine, adminPlus = false) {
  const { naviguer, evaluer } = navigateur
  await naviguer(origine)
  await attendre(evaluer, 'Boolean(document.querySelector("main"))', 'Accueil local')
  const connexion = { username: 'test_compte', password }
  const appeler = (chemin, corps, expression) => evaluer(`fetch(${JSON.stringify('/api/auth' + chemin)}, {
    method:'POST',headers:{'content-type':'application/json'},body:${JSON.stringify(JSON.stringify(corps))}
  }).then(rep=>${expression})`, true)
  assert.equal(await appeler('/sign-in/username', connexion, 'rep.status'), 200)
  if (adminPlus) {
    const uri = await appeler('/two-factor/enable', { password }, 'rep.json().then(data=>data.totpURI)')
    assert.equal(await appeler('/two-factor/verify-totp', { code: codeFictif(uri) }, 'rep.status'), 200)
  }
  await naviguer(origine + '/administration')
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Tableau de bord', 25000)
}

const clic = (evaluer, texte) => evaluer(`[...document.querySelectorAll('button')]
  .find(bouton => bouton.textContent.trim() === ${JSON.stringify(texte)}).click()`)

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' centre les modales et conserve les seize liens historiques', { timeout: 75000 }, async t => {
    const { hote, origine } = await lancerRecetteLocale({ role: 'ADMIN', modeCatalogue: 'v3', pdfHistoriques: true,
      cataloguePublic: true, titresMetier: true })
    t.after(() => hote.close())
    const navigateur = await ouvrir(t, moteur)
    const { naviguer, taille, evaluer, capture, toucheTab } = navigateur
    await ouvrirAdministration(navigateur, origine)
    for (const [largeur, hauteur] of [[1440,900], [1920,1080]]) {
      await taille(largeur, hauteur)
      assert(await evaluer('document.documentElement.scrollWidth <= innerWidth'))
      await capture('tableau-' + largeur)
    }
    await clic(evaluer, 'Restauration scolaire')
    await attendre(evaluer, 'Boolean(document.querySelector("button.gestion-crayon"))', 'Crayon du menu')
    await evaluer('(() => {const bouton = document.querySelector("button.gestion-crayon"); bouton.focus(); bouton.click()})()')
    await attendre(evaluer, 'Boolean(document.querySelector("dialog[open] h2"))', 'Modale commune')
    await toucheTab()
    assert(await evaluer('document.querySelector("dialog[open]").contains(document.activeElement)'))
    for (const [largeur, hauteur] of [[1440,900], [768,1024], [390,844]]) {
      await taille(largeur, hauteur)
      assert(await evaluer(`(() => {
        const {x,y,width,height} = document.querySelector('dialog[open]').getBoundingClientRect();
        return Math.abs(x * 2 + width - document.documentElement.clientWidth) <= 2 &&
          Math.abs(y * 2 + height - innerHeight) <= 2 && height <= innerHeight;
      })()`))
      await capture('modale-' + largeur)
    }
    assert(await evaluer("document.querySelector('dialog[open] h2').textContent === 'Modifier le menu'"))
    assert(await evaluer("!document.querySelector('dialog[open]').textContent.includes('Retour aux documents')"))
    await evaluer('document.querySelector("dialog[open] .gestion-fermer").click()')
    await attendre(evaluer, 'Boolean(document.activeElement.closest(".gestion-crayon"))', 'Focus rendu au crayon')
    if (moteur === 'chrome') {
      await taille(1360, 900)
      const densite = await evaluer('devicePixelRatio')
      await naviguer('chrome://settings/appearance')
      await attendre(evaluer, "typeof chrome.settingsPrivate?.setDefaultZoom === 'function'", 'Réglage natif du zoom')
      await evaluer('chrome.settingsPrivate.setDefaultZoom(2)')
      await naviguer(origine + '/administration')
      await attendre(evaluer, `devicePixelRatio === ${densite * 2}`, 'Zoom natif à 200 %')
      await attendre(evaluer, 'Boolean(document.querySelector(".gestion-bandeau .gestion-burger"))', 'Menu mobile à 200 %')
      await evaluer(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Menu').click()`)
      await clic(evaluer, 'Restauration scolaire')
      await attendre(evaluer, 'Boolean(document.querySelector("button.gestion-crayon"))', 'Commandes utilisables à 200 %')
      await evaluer('document.querySelector("button.gestion-crayon").click()')
      await attendre(evaluer, 'Boolean(document.querySelector("dialog[open] h2"))', 'Modale à 200 %')
      assert(await evaluer(`document.querySelector('dialog[open]').getBoundingClientRect().right <= innerWidth &&
        document.querySelector('dialog[open] .gestion-fermer').getBoundingClientRect().right <= innerWidth`))
      await capture('modale-zoom-200')
    }
    let total = 0
    for (const page of pagesAdministratives) {
      await naviguer(origine + page.route)
      const attendus = page.liens.map(lien => '/docs/' + lien.fichier)
      await attendre(evaluer, 'document.querySelectorAll("main a[href^=\\"/docs/\\"]").length === ' + attendus.length, page.route)
      const liens = await evaluer('JSON.stringify([...document.querySelectorAll("main a[href^=\\"/docs/\\"]")].map(a=>a.getAttribute("href")))')
      assert.deepEqual(JSON.parse(liens), attendus)
      total += attendus.length
    }
    assert.equal(total, 16)
    for (const fichier of new Set(pagesAdministratives.flatMap(page => page.liens.map(lien => lien.fichier)))) {
      const reponse = await fetch(origine + '/docs/' + fichier)
      assert.equal(reponse.status, 200)
      assert.deepEqual(Buffer.from(await reponse.arrayBuffer()), await readFile(new URL('../../public/docs/' + fichier, import.meta.url)))
    }
  })
}

test('Chrome Admin+ affiche son compte, le suivi et la configuration réussie dans le journal', { timeout: 30000 }, async t => {
  const { hote, origine } = await lancerRecetteLocale({ role: 'SUPER_ADMIN', modeCatalogue: 'v3', pdfHistoriques: true })
  t.after(() => hote.close())
  const navigateur = await ouvrir(t, 'chrome')
  await navigateur.taille(1920, 1080)
  await ouvrirAdministration(navigateur, origine, true)
  const { evaluer, capture } = navigateur
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-technique"))', 'État technique')
  await attendre(evaluer, 'document.querySelector(".gestion-contenu").textContent.includes("Double authentification configurée")', 'Événement dans les dernières activités')
  await evaluer('document.getElementById("bouton-gestion-compte").click()')
  assert(await evaluer('document.querySelector(".gestion-panneau").textContent.includes("Compte de qualification")'))
  assert(await evaluer('document.querySelector(".gestion-panneau").textContent.includes("Admin+")'))
  await capture('admin-plus-suivi-compte')
  await clic(evaluer, 'Maintenance')
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-maintenance-services"))', 'État de la maintenance')
  assert.equal(await evaluer('document.querySelectorAll(".gestion-maintenance-services details").length'), 4)
  assert(await evaluer('document.querySelector(".gestion-maintenance").textContent.includes("Capacité fournisseur non mesurée")'))
  await capture('admin-plus-maintenance')
})

test('Chrome convertit un nouveau PDF de fermeture et affiche le WebP public', { timeout: 90000 }, async t => {
  const qualifier = await ouvrirQualificationPdf()
  const inscription = randomUUID()
  const modele = await readFile(new URL('../../src/assets/menu/0menu.webp', import.meta.url))
  const { hote, origine } = await lancerRecetteLocale({ role: 'ADMIN', modeCatalogue: 'v3', pdfHistoriques: true,
    cataloguePublic: true, titresMetier: true, exigerVisuel: true,
    preparerCatalogue: (catalogue, objets) => ajouterInscriptionHistorique(catalogue, objets, {
      documentId: inscription, titre: 'Formulaire synthétique', octets: modele, etat: 'brouillon'
    }),
    validateurFichier: qualifier.validerFichier, deposerPdfLocal: creerDepotPdfLocal(qualifier) })
  t.after(() => hote.close())
  const navigateur = await ouvrir(t, 'chrome')
  const { naviguer, taille, evaluer, capture } = navigateur
  await ouvrirAdministration(navigateur, origine)
  await taille(1440, 900)
  await clic(evaluer, 'Restauration scolaire')
  await evaluer('document.querySelector("section[aria-label=\\"Fermetures de la restauration\\"] button").click()')
  await attendre(evaluer, 'Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur de fermeture')
  const contenu = 'BT /F1 24 Tf 30 180 Td (FERMETURE DE RECETTE) Tj ET\n'
  const objets = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 260] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + contenu.length + ' >>\nstream\n' + contenu + 'endstream'
  ]
  let source = '%PDF-1.4\n'
  const positions = objets.map((objet, index) => {
    const position = source.length
    source += (index + 1) + ' 0 obj\n' + objet + '\nendobj\n'
    return String(position).padStart(10, '0') + ' 00000 n \n'
  })
  const xref = source.length
  const pdf = Buffer.from(source + 'xref\n0 6\n0000000000 65535 f \n' + positions.join('') +
    'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n' + xref + '\n%%EOF\n', 'ascii')
  await evaluer(`(() => {
    const transfert = new DataTransfer()
    const octets = Uint8Array.from(atob(${JSON.stringify(pdf.toString('base64'))}), lettre => lettre.charCodeAt(0))
    transfert.items.add(new File([octets], 'fermeture-fixture.pdf', { type:'application/pdf' }))
    const fichier = document.querySelector('#document-fichier')
    fichier.files = transfert.files
    fichier.dispatchEvent(new Event('change', { bubbles:true }))
  })()`)
  assert.equal(await evaluer('document.querySelector("#document-titre").value'), 'fermeture-fixture')
  await evaluer(`(() => {
    const titre = document.querySelector('#document-titre')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(titre, 'Fermeture de recette')
    titre.dispatchEvent(new Event('input',{bubbles:true}))
    const champ = document.querySelector('#document-fichier')
    champ.value = ''
    champ.dispatchEvent(new Event('change', {bubbles:true}))
  })()`)
  assert.equal(await evaluer('document.querySelector("#document-titre").value'), 'Fermeture de recette')
  await clic(evaluer, 'Prévisualiser')
  await attendre(evaluer, 'Boolean(document.querySelector(".atelier-documents-apercu img")?.naturalWidth)', 'Aperçu WebP', 35000)
  assert(await evaluer(`(() => {
    const formulaire = document.getElementById('document-titre').getBoundingClientRect()
    const apercu = document.querySelector('.atelier-documents-apercu').getBoundingClientRect()
    return formulaire.right <= apercu.left && apercu.width > 300
  })()`))
  await evaluer('document.querySelector(".atelier-documents-apercu details").open = true')
  const bilan = await evaluer('document.querySelector(".atelier-documents-apercu details").innerText')
  assert(bilan.includes('fermeture-fixture.pdf') && bilan.includes('WebP') && bilan.includes('1 page'))
  console.log('Mesure PDF synthétique', bilan.split('\n').filter(Boolean).join(' · '))
  await capture('fermeture-apercu')
  await clic(evaluer, 'Publier maintenant')
  await attendre(evaluer, 'document.querySelector(".atelier-documents [role=status]")?.textContent === "Publication enregistrée."', 'Publication')
  await naviguer(origine + '/RestaurantScolaire')
  const selecteur = 'section[aria-label="Fermetures de la restauration"] img'
  await attendre(evaluer, `Boolean(document.querySelector(${JSON.stringify(selecteur)})?.naturalWidth)`, 'Fermeture visible publiquement', 20000)
  assert.equal(await evaluer('document.querySelectorAll("section[aria-label=\\\"Fermetures de la restauration\\\"] .carte-activite").length'), 0)
  const href = await evaluer(`document.querySelector(${JSON.stringify(selecteur)}).getAttribute('src')`)
  const reponse = await fetch(origine + href)
  assert.equal(reponse.headers.get('content-type'), 'image/webp')
  const octetsWebp = Buffer.from(await reponse.arrayBuffer())
  const tailleWebp = octetsWebp.byteLength
  const dimensions = await evaluer(`(() => {const image = document.querySelector(${JSON.stringify(selecteur)});
    return image.naturalWidth + '×' + image.naturalHeight;})()`)
  console.log('Première page publique', dimensions, tailleWebp, 'octets')
  await capture('fermeture-publique')

  await naviguer(origine + '/administration')
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Retour à l’administration')
  await clic(evaluer, 'Restauration scolaire')
  const crayon = 'section[aria-label="Fermetures de la restauration"] .gestion-crayon'
  await attendre(evaluer, `Boolean(document.querySelector(${JSON.stringify(crayon)}))`, 'Crayon de la fermeture publiée')
  await evaluer(`document.querySelector(${JSON.stringify(crayon)}).click()`)
  await attendre(evaluer, 'Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Modification de la fermeture')
  assert.equal(await evaluer('document.querySelector(".gestion-modale[open] h2").textContent'), 'Modifier le document de fermeture')
  assert(await evaluer('document.querySelector(".atelier-documents form").innerText.includes("fermeture-fixture.pdf")'))
  assert(await evaluer('!document.querySelector(".atelier-documents form").innerText.includes("Pages et annexes")'))
  await capture('modale-fermeture')
  await evaluer('document.querySelector(".gestion-modale[open] .gestion-fermer").click()')

  const rubriques = '/api/admin/rubriques'
  const api = '/api/admin/documents'
  const json = (chemin, objet) => evaluer(`fetch(${JSON.stringify(chemin)}, { method:'POST',
    headers:{'content-type':'application/json','idempotency-key':${JSON.stringify(randomUUID())}},
    body:${JSON.stringify(JSON.stringify(objet))} }).then(r=>r.status)`, true)
  const etat = JSON.parse(await evaluer(`fetch('${rubriques}').then(r=>r.text())`, true))
  const rubrique = randomUUID()
  assert.equal(await json(rubriques, { action:'enregistrer_rubrique', id: rubrique, revision: etat.revision,
    rubrique:{ titre:'Espace de recette', rang:0, visible:true, debut:null, fin:null } }), 200)
  for (const [category, title, destination] of [['loisirs.ponctuel',"Visuel de l'espace de recette",rubrique]]) {
    const documentId = randomUUID()
    assert.equal(await json(api,{ documentId,category,title,slot:null,rubrique:destination }),201)
    assert.equal(await evaluer(`fetch('${api}/${documentId}/fichier', { method:'POST',
      headers:{'idempotency-key':'${randomUUID()}','x-document-file-id':'${randomUUID()}','x-document-version':'1'},
      body:Uint8Array.from(atob('${octetsWebp.toString('base64')}'),char=>char.charCodeAt(0)) }).then(r=>r.status)`, true),200)
    assert.equal(await json(api+'/actions',{ documentId,version:2,action:'publier' }), 200)
  }
  assert.equal(await evaluer(`fetch('${api}/${inscription}/fichier', { method:'POST',
    headers:{'idempotency-key':'${randomUUID()}','x-document-file-id':'${randomUUID()}','x-document-version':'1'},
    body:Uint8Array.from(atob('${pdf.toString('base64')}'),char=>char.charCodeAt(0)) }).then(r=>r.status)`, true), 200)
  assert.equal(await json(api+'/actions', { documentId: inscription, version: 2, action: 'publier' }), 200)
  await naviguer(origine + '/AccueilDeLoisirs')
  const publications = await fetch(origine + '/api/documents?categorie=loisirs.inscriptions').then(reponse => reponse.json())
  const nouveauVisuel = publications.find(publication => publication.id === inscription)
  assert.ok(nouveauVisuel.dossier.pages.length > 0, 'Le nouveau PDF a des pages publiques')
  assert.equal((await fetch(origine + nouveauVisuel.dossier.pages[0].href)).headers.get('content-type'), 'image/webp')
  await attendre(evaluer, `Boolean(document.querySelector('a[href="/docs/CouponInscription.pdf"][download]'))`, 'Coupon historique')
  for (const nom of ['Informations pour les inscriptions', 'Espace de recette']) {
    const image = JSON.stringify('section[aria-label="' + nom + '"] img')
    await attendre(evaluer, `Boolean(document.querySelector(${image}))`, nom)
    await evaluer(`document.querySelector(${image}).scrollIntoView()`)
    await attendre(evaluer, `Boolean(document.querySelector(${image})?.naturalWidth)`, 'Octets visibles · ' + nom)
  }
  assert(await evaluer('document.querySelector("main").textContent.includes("Espace de recette")'))
  await capture('loisirs-destinations-publiques')

  await naviguer(origine + '/administration')
  await attendre(evaluer, 'Boolean(document.querySelector(".gestion-compteurs"))', 'Retour à l’administration')
  await clic(evaluer, 'Centre de loisirs')
  const espace = 'document.querySelector(".gestion-cartes-documentaires > section[aria-label=\\"Espace de recette\\"]")'
  await attendre(evaluer, 'Boolean(' + espace + ')', 'Espace personnalisé dans l’administration')
  await evaluer(espace + '.querySelector("button.gestion-ligne").click()')
  await attendre(evaluer, 'Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur de l’espace personnalisé')
  await selectionner(evaluer, 'Programme de février.pdf', pdf)
  assert.equal(await evaluer('document.querySelector("#document-titre").value'), 'Programme de février')
  assert(await evaluer('document.querySelector(".atelier-documents form").innerText.includes("Nouveau fichier sélectionné")'))
  await evaluer('document.querySelector(".gestion-modale[open] .gestion-fermer").click()')
  await clic(evaluer, 'Ajouter un document')
  await attendre(evaluer, 'Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur général du centre de loisirs')
  await selectionner(evaluer, 'Planning vacances février.pdf', pdf)
  assert.equal(await evaluer('document.querySelector("#document-titre").value'), 'Planning vacances février')
})

function pdfVisuel(largeur, hauteur, alourdir = false) {
  const contenu = 'BT /F1 20 Tf 40 170 Td (DOCUMENT SYNTHETIQUE) Tj ET\n'
  const objets = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${largeur} ${hauteur}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + contenu.length + ' >>\nstream\n' + contenu + 'endstream'
  ]
  let source = '%PDF-1.4\n'
  if (alourdir) source += ('% ' + ' '.repeat(400) + '\n').repeat(300)
  const positions = objets.map((objet, index) => {
    const position = source.length
    source += (index + 1) + ' 0 obj\n' + objet + '\nendobj\n'
    return String(position).padStart(10, '0') + ' 00000 n \n'
  })
  return Buffer.from(source + 'xref\n0 6\n0000000000 65535 f \n' + positions.join('') +
    'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n' + source.length + '\n%%EOF\n', 'ascii')
}

async function selectionner(evaluer, nom, octets) {
  await evaluer(`(() => {
    const transfert = new DataTransfer()
    const octets = Uint8Array.from(atob(${JSON.stringify(octets.toString('base64'))}), lettre => lettre.charCodeAt(0))
    transfert.items.add(new File([octets], ${JSON.stringify(nom)}, { type:'application/pdf' }))
    const fichier = document.querySelector('#document-fichier')
    fichier.files = transfert.files
    fichier.dispatchEvent(new Event('change', { bubbles:true }))
  })()`)
}

function saisirTitre(evaluer, texte) {
  return evaluer(`(() => {
    const titre = document.querySelector('#document-titre')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(titre, ${JSON.stringify(texte)})
    titre.dispatchEvent(new Event('input',{bubbles:true}))
  })()`)
}

const dimensionsAgrandissement = [[1440, 900], [900, 1440], [768, 1024], [1024, 768], [390, 844], [844, 390]]

async function verifierAgrandissement(navigateur, portrait) {
  const { evaluer, taille, capture, touche } = navigateur
  const miniature = '.atelier-documents-apercu .planning-miniature-container'
  const modale = '.planning-agrandissement[open]'
  await evaluer('document.querySelector(' + JSON.stringify(miniature) + ').focus()')
  assert(await evaluer('document.activeElement.matches(' + JSON.stringify(miniature) + ')'), 'La vignette reçoit le focus')
  await touche('Enter')
  await attendre(evaluer, 'Boolean(document.querySelector(".planning-agrandissement[open]"))', 'Agrandissement ouvert au clavier')
  await attendre(evaluer, 'Boolean(document.querySelector(".planning-agrandissement[open] img")?.naturalWidth)', 'Image agrandie chargée')
  for (const [largeur, hauteur] of dimensionsAgrandissement) {
    await taille(largeur, hauteur)
    await attendre(evaluer, `innerWidth === ${largeur} && innerHeight === ${hauteur}`, 'Taille du navigateur')
    await attendre(evaluer, `(() => {
      const dlg = document.querySelector('${modale}')
      const img = dlg.querySelector('img')
      const panneau = dlg.querySelector('.carousel')
      const bord = panneau.getBoundingClientRect()
      const page = img.getBoundingClientRect()
      const ferme = dlg.querySelector('.close-btn').getBoundingClientRect()
      const titre = dlg.querySelector('h3').getBoundingClientRect()
      return (img.naturalHeight > img.naturalWidth) === ${portrait} &&
        page.width > 0 && page.height > 0 && Math.abs(page.width * img.naturalHeight / img.naturalWidth - page.height) < 2 &&
        page.left >= bord.left - 1 && page.right <= bord.right + 1 &&
        page.top >= bord.top - 1 && page.bottom <= bord.bottom + 1 &&
        panneau.scrollHeight <= panneau.clientHeight + 1 && panneau.scrollWidth <= panneau.clientWidth + 1 &&
        titre.top >= 0 && ferme.top >= 0 && ferme.bottom <= innerHeight && ferme.right <= innerWidth
    })()`, largeur + ' × ' + hauteur)
    if (largeur === 1440 || largeur === 844) await capture((portrait ? 'portrait' : 'paysage') + '-' + largeur)
  }
  assert.equal(await evaluer(`document.querySelector('${modale} button[aria-pressed]') === null`), true)
  await touche('Tab')
  assert(await evaluer('document.querySelector(".planning-agrandissement").contains(document.activeElement)'))
  await touche('Escape')
  await attendre(evaluer, '!document.querySelector(".planning-agrandissement") && document.activeElement.matches(' + JSON.stringify(miniature) + ')',
    'Échap ferme seulement l’agrandissement et restitue le focus')
}

for (const moteur of ['chrome', 'firefox']) {
  test(moteur + ' conserve les fichiers préparés et adapte les visuels portrait et paysage', { timeout: 100000 }, async t => {
    const qualifier = await ouvrirQualificationPdf()
    const { hote, origine, releverCatalogue } = await lancerRecetteLocale({ role: 'ADMIN', modeCatalogue: 'v3', pdfHistoriques: true,
      cataloguePublic: true, titresMetier: true, exigerVisuel: true,
      validateurFichier: qualifier.validerFichier, deposerPdfLocal: creerDepotPdfLocal(qualifier) })
    t.after(() => hote.close())
    const navigateur = await ouvrir(t, moteur)
    const { taille, evaluer, capture } = navigateur
    await ouvrirAdministration(navigateur, origine)
    await clic(evaluer, 'Ajouter un menu')
    await attendre(evaluer, 'Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Éditeur depuis le tableau de bord')
    const titre = () => evaluer('document.querySelector("#document-titre").value')
    const informations = async () => {
      await evaluer('document.querySelector(".atelier-documents-apercu details").open = true')
      return evaluer('document.querySelector(".atelier-documents-apercu details").innerText')
    }
    const paysage = pdfVisuel(360, 260)
    await selectionner(evaluer, 'Menu initial.pdf', paysage)
    assert.equal(await titre(), 'Menu initial')
    await saisirTitre(evaluer, 'Mon titre personnalisé')
    await clic(evaluer, 'Prévisualiser')
    const apercuCharge = 'Boolean(document.querySelector(".atelier-documents-apercu img")?.naturalWidth)'
    await attendre(evaluer, apercuCharge, 'Premier aperçu WebP', 35000)
    assert.equal(await titre(), 'Mon titre personnalisé')
    assert(await evaluer('document.querySelector("#document-fichier").hidden && document.body.innerText.includes("Menu initial.pdf")'))
    const bilanPaysage = await informations()
    assert(bilanPaysage.includes('Menu initial.pdf') && bilanPaysage.includes('format adapté') && !bilanPaysage.includes('% plus léger'))
    await verifierAgrandissement(navigateur, false)
    await taille(1440, 900)
    await evaluer('document.querySelector(".gestion-modale[open] .gestion-fermer").click()')
    await attendre(evaluer, '[...document.querySelectorAll("button")].some(b=>b.textContent === "Consulter les brouillons (1)")', 'Accès aux brouillons')
    await clic(evaluer, 'Consulter les brouillons (1)')
    const ligne = '[...document.querySelectorAll(".gestion-modale[open] .gestion-ligne")].find(b => b.querySelector("strong")?.textContent === "Mon titre personnalisé")'
    await attendre(evaluer, 'Boolean(' + ligne + ')', 'Brouillon retrouvé')
    await evaluer(ligne + '.click()')
    await attendre(evaluer, 'Boolean(document.querySelector("#document-titre:not(:disabled)"))', 'Brouillon rouvert')
    assert.equal(await titre(), 'Mon titre personnalisé')
    assert(await evaluer('document.querySelector(".atelier-documents form").innerText.includes("Menu initial.pdf")'))
    await clic(evaluer, 'Publier maintenant')
    await attendre(evaluer, 'document.querySelector(".atelier-documents [role=status]")?.textContent === "Publication enregistrée."', 'Publication explicite')
    const portrait = pdfVisuel(290, 760, true)
    await selectionner(evaluer, 'Menu février.pdf', portrait)
    assert.equal(await titre(), 'Menu février')
    assert(await evaluer('!document.querySelector(".atelier-documents-apercu")'))
    await selectionner(evaluer, 'Menu mars.pdf', portrait)
    assert.equal(await titre(), 'Menu mars')
    await clic(evaluer, 'Prévisualiser')
    await attendre(evaluer, apercuCharge, 'Second aperçu WebP', 35000)
    const bilanPortrait = await informations()
    assert(bilanPortrait.includes('Menu mars.pdf') && bilanPortrait.includes('% plus léger') && !bilanPortrait.includes('février.pdf'))
    assert(await evaluer('document.body.innerText.includes("Fichier préparé")'))
    const menu = Object.values(releverCatalogue().documents).find(document => document.draft?.title === 'Menu mars')
    assert(menu && menu.current?.title === 'Mon titre personnalisé' && !menu.next,
      'La prévisualisation du remplacement laisse la publication en ligne intacte')
    assert(await evaluer('document.querySelector(".atelier-documents form").innerText.includes("Fichier actuellement publié") && document.querySelector(".atelier-documents form").innerText.includes("Menu initial.pdf")'))
    await capture('import-apres-previsualisation')
    await verifierAgrandissement(navigateur, true)
    await selectionner(evaluer, 'Vide.pdf', Buffer.alloc(0))
    assert(await evaluer('!document.querySelector(".atelier-documents-apercu") && document.querySelector("button[value=apercu]").disabled'))
    await attendre(evaluer, 'document.body.innerText.includes("Fichier refusé.")', 'Rejet du fichier vide')
  })
}
