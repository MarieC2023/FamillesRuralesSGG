import assert from 'node:assert/strict'
import { test } from 'node:test'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { ouvrir } from './navigateur-local.mjs'
import { setTimeout as pause } from 'node:timers/promises'
import { creerHoteDocumentaire } from './hote-documentaire.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'
import { pdfVierge } from '../documents/fixtures-migration.mjs'

const racine = process.env.FR_REFERENCE_PUBLIQUE
async function attendre(condition, libelle) {
  const fin = Date.now() + 15000
  while (Date.now() < fin) {
    const resultat = await condition().catch(() => null)
    if (resultat) return resultat
    await pause(120)
  }
  assert.fail(libelle)
}
const routes = [['accueil', '/'], ['loisirs', '/AccueilDeLoisirs'], ['periscolaire', '/Periscolaire'],
  ['restauration', '/RestaurantScolaire'], ['equipe', '/TeamAnim'], ['benevoles', '/Benevoles'], ['contact', '/Contact'],
  ['introuvable', '/page-inconnue']]

test('les pages publiques conservent leurs contenus, interactions et téléchargements de référence', async t => {
  const statique = creerHoteDocumentaire({ racine, routes: async request => {
    const chemin = new URL(request.url).pathname
    if (!/^\/docs\/[A-Za-z]+\.pdf$/.test(chemin)) return new Response(null, { status: 404 })
    return new Response(await readFile(join(racine, chemin)), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment' }
    })
  } })
  statique.listen(0, '127.0.0.1')
  await once(statique, 'listening')
  t.after(() => statique.close())
  const origines = [['reference', 'http://127.0.0.1:' + statique.address().port]]
  if (!process.env.FR_REFERENCE_SEULE) {
    const { hote, origine } = await lancerRecetteLocale({ modeCatalogue: 'v3', cataloguePublic: true, titresMetier: true, pdfHistoriques: true })
    t.after(() => hote.close())
    origines.push(['candidat', origine])
  }

  const moteur = process.env.FR_MOTEUR_PUBLIC === 'firefox' ? 'firefox' : 'chrome'
  const navigateur = await ouvrir(t, moteur)
  const { envoyer, capture } = navigateur
  const evaluer = expression => navigateur.evaluer(expression, true)
  const reference = new Map()
  let telechargements = 0
  if (moteur === 'chrome') await envoyer('Page.enable')
  for (const [mode, origine] of origines) {
    for (const [nom, chemin] of routes) {
      await navigateur.naviguer(origine + chemin)
      await attendre(() => evaluer('location.origin === ' + JSON.stringify(origine) + ' && location.pathname === ' + JSON.stringify(chemin) + ' && Boolean(document.querySelector("main h1") && document.querySelector("footer"))'), 'Page ' + nom)
      if (mode === 'candidat') await attendre(() => evaluer('!document.querySelector(".plannings [aria-busy=true]")'), 'Projection chargée')
      await evaluer('document.querySelectorAll("main img[loading=lazy], footer img[loading=lazy]").forEach(img => { img.loading = "eager" })')
      await attendre(() => evaluer(`Array.from(document.querySelectorAll('main img, footer img'))
        .filter(img => img.src.startsWith('data:') || new URL(img.src).origin === location.origin)
        .every(img => img.complete && img.naturalWidth > 0)`), mode + ' ' + nom + ' visuels locaux chargés')
      const empreinte = await evaluer(`(() => {
        const main = document.querySelector('main');
        const racines = [main, document.querySelector('footer')];
        return {
          texte: racines.map(e => e.innerText),
          titres: Array.from(main.querySelectorAll('h1,h2,h3')).map(e => e.textContent.trim()),
          images: racines.flatMap(e => Array.from(e.querySelectorAll('img')).map(img =>
            [new URL(img.src).pathname, img.alt,
              new URL(img.src).origin === location.origin ? img.naturalWidth : null,
              new URL(img.src).origin === location.origin ? img.naturalHeight : null,
              Math.round(img.getBoundingClientRect().width), Math.round(img.getBoundingClientRect().height)])),
          liens: racines.flatMap(e => Array.from(e.querySelectorAll('a[href]')).map(a =>
            [a.getAttribute('href'), a.textContent.trim(), a.hasAttribute('download')])),
          nav: Array.from(document.querySelectorAll('nav a[href]')).filter(a => a.getAttribute('href') !== '/administration')
            .map(a => [a.getAttribute('href'), a.textContent.trim()])
        };
      })()`)
      if (mode === 'reference') reference.set(nom, empreinte)
      else assert.deepEqual(empreinte, reference.get(nom), nom)
      assert(await evaluer('document.documentElement.scrollWidth <= innerWidth'), nom)
      await capture(mode + '-' + nom)

      if (nom === 'restauration' || nom === 'loisirs') {
        await evaluer('document.querySelector(".planning-miniature-container").click()')
        await attendre(() => evaluer('Boolean(document.querySelector(".modal-overlay .carousel img"))'), 'Agrandissement ' + nom)
        await capture(mode + '-agrandissement-' + nom)
        if (mode === 'candidat') {
          const dimensions = JSON.parse(await evaluer('JSON.stringify([innerWidth, innerHeight])'))
          assert.equal(await evaluer(`[...document.querySelectorAll('.planning-agrandissement[open] button')]
            .some(bouton => bouton.textContent.trim() === 'Zoom')`), false)
          for (const [orientation, largeur, hauteur] of [['portrait', 390, 844], ['paysage', 844, 390]]) {
            await navigateur.taille(largeur, hauteur)
            await attendre(() => evaluer(`(() => {
              const image = document.querySelector('.planning-agrandissement[open] img');
              if (!image?.naturalWidth || innerWidth !== ${largeur} || innerHeight !== ${hauteur}) return false;
              const cadre = image.closest('.carousel');
              const dimensions = image.getBoundingClientRect();
              return dimensions.width <= cadre.clientWidth + 1 && dimensions.height <= cadre.clientHeight + 1 &&
                Math.abs(dimensions.width / dimensions.height - image.naturalWidth / image.naturalHeight) < 0.02;
            })()`), 'Proportions conservées en ' + orientation + ' sur ' + nom)
            await capture('fin-recette-' + nom + '-' + orientation)
          }
          await navigateur.taille(...dimensions)
        }
        await evaluer('document.querySelector(".modal-overlay .close-btn").click()')
        await attendre(() => evaluer('!document.querySelector(".modal-overlay")'), 'Fermeture agrandissement')
      }
      if (mode === 'candidat' && moteur === 'chrome' && process.env.FR_TELECHARGEMENTS) {
        const liens = await evaluer('Array.from(document.querySelectorAll("main a[download]")).map(a => a.getAttribute("href"))')
        for (const [index, href] of liens.entries()) {
          if (!href.startsWith('/docs/')) continue
          const dossier = join(process.env.FR_TELECHARGEMENTS, nom + '-' + index)
          await mkdir(dossier, { recursive: true })
          await envoyer('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dossier })
          await evaluer(`document.querySelectorAll('main a[download]')[${index}].click()`)
          const fichier = basename(href)
          const attendu = await readFile(join(racine, 'docs', fichier))
          const reel = await attendre(async () => {
            const octets = await readFile(join(dossier, fichier))
            return octets.length === attendu.length && octets
          }, 'Téléchargement ' + nom + ' ' + fichier)
          assert.deepEqual(reel, attendu, nom + ' ' + fichier)
          telechargements++
        }
      }
      if (moteur === 'firefox' && (mode === 'candidat' || origines.length === 1)) {
        const liens = JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll('main a[download]')]
          .map(lien => lien.getAttribute('href')).filter(href => href.startsWith('/docs/')))`))
        for (const href of liens) {
          const attendu = await readFile(join(racine, 'docs', basename(href)))
          const resultat = JSON.parse(await evaluer(`fetch(${JSON.stringify(href)}).then(async reponse => {
            const octets = await reponse.arrayBuffer();
            const empreinte = await crypto.subtle.digest('SHA-256', octets);
            return JSON.stringify([reponse.status, octets.byteLength,
              [...new Uint8Array(empreinte)].map(x => x.toString(16).padStart(2, '0')).join('')]);
          })`))
          assert.deepEqual(resultat, [200, attendu.length, createHash('sha256').update(attendu).digest('hex')], nom + ' ' + href)
          telechargements++
        }
      }
    }
  }
  if (moteur === 'firefox') assert.equal(telechargements, 16)
  if (moteur === 'chrome' && process.env.FR_TELECHARGEMENTS) {
    assert.equal(telechargements, 16)
    const origine = origines.at(-1)[1]
    await envoyer('Page.navigate', { url: origine + '/' })
    await attendre(() => evaluer('location.origin === ' + JSON.stringify(origine) + ' && Boolean(document.querySelector("main h1"))'), 'Accueil du candidat')
    assert.equal(await evaluer(`fetch('/api/auth/sign-in/username', { method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'test_compte', password: ${JSON.stringify(password)} }) }).then(rep => rep.status)`), 200)
    await envoyer('Page.navigate', { url: origine + '/administration' })
    const entree = `Array.from(document.querySelectorAll('#gestion-lateral nav button'))
      .find(bouton => bouton.textContent.trim() === 'Documents administratifs')`
    await attendre(() => evaluer('Boolean(' + entree + ')'), 'Navigation des documents administratifs')
    await evaluer(entree + '.click()')
    const bloc = `Array.from(document.querySelectorAll('[aria-label="Documents administratifs par page"] section'))
      .find(section => section.querySelector('h2').textContent === 'Périscolaire')`
    await attendre(() => evaluer('Boolean(' + bloc + ')'), 'Bloc Périscolaire')
    await evaluer(bloc + `.querySelector('button').click()`)
    await attendre(() => evaluer('Boolean(document.querySelector("#document-fichier:not(:disabled)"))'), 'Formulaire du dossier')
    assert.equal(await evaluer('document.querySelectorAll("[aria-label=\\"Emplacements publics\\"] li").length'), 3)
    const nouveau = Buffer.from(pdfVierge(2))
    await evaluer(`(() => {
      const input = document.querySelector('#document-fichier');
      const transfert = new DataTransfer();
      transfert.items.add(new File([Uint8Array.from(${JSON.stringify([...nouveau])})], 'dossier-local.pdf', { type:'application/pdf' }));
      input.files = transfert.files;
      input.dispatchEvent(new Event('change', { bubbles:true }));
    })()`)
    assert.equal(await evaluer('document.querySelector("#document-fichier").files[0].name'), 'dossier-local.pdf')
    await evaluer('document.querySelector("button[value=apercu]").click()')
    const lienPrive = '.atelier-documents-apercu a[href$="&fichier=1"]'
    await attendre(() => evaluer(`Boolean(document.querySelector(${JSON.stringify(lienPrive)}))`), 'Lien privé du dossier')
    assert.equal(await evaluer('Boolean(document.querySelector(".atelier-documents-apercu :is(object,embed,iframe)"))'), false)
    assert.equal(await evaluer('document.querySelector("#document-titre").value'), 'dossier-local')
    await evaluer('document.querySelector(".atelier-documents-apercu details").open = true')
    const bilanPdf = await evaluer('document.querySelector(".atelier-documents-apercu details").innerText')
    assert(bilanPdf.includes('dossier-local.pdf') && bilanPdf.includes('Format du document') &&
      bilanPdf.includes('PDF') && !bilanPdf.includes('optimisé') && !bilanPdf.includes('WebP'))
    await evaluer('document.querySelector("button[value=publier]").click()')
    await attendre(() => evaluer('document.querySelector(".atelier-documents [role=status]")?.textContent === "Publication enregistrée."'), 'Publication du dossier')
    for (const [index, chemin] of ['/', '/Periscolaire', '/AccueilDeLoisirs'].entries()) {
      await envoyer('Page.navigate', { url: origine + chemin })
      const lien = `document.querySelector('main a[href="/docs/DossierInscription.pdf"][download]')`
      await attendre(() => evaluer('location.pathname === ' + JSON.stringify(chemin) + ' && Boolean(' + lien + ')'), 'Lien de ' + chemin)
      const dossier = join(process.env.FR_TELECHARGEMENTS, 'dossier-actualise-' + index)
      await mkdir(dossier, { recursive: true })
      await envoyer('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dossier })
      await evaluer(lien + '.click()')
      const octets = await attendre(async () => {
        const octets = await readFile(join(dossier, 'DossierInscription.pdf'))
        return octets.length === nouveau.length && octets
      }, 'Fichier actualisé de ' + chemin)
      assert.deepEqual(octets, nouveau, chemin)
    }
  }
})
