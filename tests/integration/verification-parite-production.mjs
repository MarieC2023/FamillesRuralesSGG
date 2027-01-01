import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { lireSourcesEquipeHistorique } from '../../scripts/documents/portraits-equipe-locaux.mjs'
import { initialiserEquipe } from '../../server/documents/equipe.js'
import { modifierBenevoles } from '../../server/documents/benevoles.js'
import { validerCatalogue } from '../../server/documents/catalogue.js'
import { id, portMemoire } from '../documents/fixtures.mjs'
import { creerHoteDocumentaire } from './hote-documentaire.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

const racine = process.env.FR_REFERENCE_PUBLIQUE
const instant = '2026-12-30T12:00:00.000Z'
const horloge = () => instant
const hash = contenu => createHash('sha256').update(contenu).digest('hex')

test('le profil connecté restitue le menu et les deux pages officielles initialisées', { timeout: 90000 }, async t => {
  assert(racine, 'Miroir public vérifié requis')
  const sources = await lireSourcesEquipeHistorique()
  const inventaire = JSON.parse(await readFile(join(racine, 'inventaire-sources-initialisation.json'), 'utf8'))
  assert.equal(sources.length, inventaire.equipe.fiches)
  assert.deepEqual(sources.map(fiche => hash(Buffer.from(fiche.portrait.base64, 'base64'))),
    inventaire.equipe.portraits.map(portrait => portrait.sha256))

  const navigateur = await ouvrir(t, 'chrome')
  const { evaluer, naviguer, taille } = navigateur
  async function optimiser(entree) {
    const source = JSON.stringify('data:image/webp;base64,' + entree.toString('base64'))
    const sortie = await evaluer('(async () => { const image = new Image(); image.src = ' + source +
      '; await image.decode(); const facteur = Math.min(1, 960 / Math.max(image.width, image.height));' +
      'const canvas = document.createElement("canvas"); canvas.width = Math.round(image.width * facteur);' +
      'canvas.height = Math.round(image.height * facteur); canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);' +
      'return canvas.toDataURL("image/webp", 0.84).split(",")[1]; })()', true)
    return Buffer.from(sortie, 'base64')
  }
  let catalogueInitialise
  const { hote, origine } = await lancerRecetteLocale({
    modeCatalogue: 'v3', cataloguePublic: true, horloge, titresMetier: true, pdfHistoriques: true,
    async ouvrirCatalogue(catalogue, objets) {
      const stockage = {
        ...portMemoire(catalogue), modeCatalogue: 'v3',
        lireFichier: async chemin => objets.has(chemin) ? new Response(objets.get(chemin)).body : null,
        async deposerFichier(chemin, octets) {
          assert(!objets.has(chemin))
          objets.set(chemin, octets)
        },
        async verifierDepot(chemin, attendu) {
          if (!objets.has(chemin)) return null
          assert.equal(hash(objets.get(chemin)), attendu.sha256)
          return { ...attendu, etag: '"portrait-' + attendu.sha256 + '"', createdAt: instant }
        }
      }
      const contexte = { acteur: id(80), scopeKey: '2'.repeat(64), horloge, autoriser: async () => true }
      assert.equal(await initialiserEquipe(stockage, { ...contexte, sources, optimiser }), true)
      await modifierBenevoles(stockage, { ...contexte, operationId: id(81), commande: { action: 'initialiser', version: 0 } })
      catalogueInitialise = validerCatalogue(stockage.lireEtat())
      return stockage
    }
  })
  t.after(() => hote.close())

  const secours = await lancerRecetteLocale({
    modeCatalogue: 'lecture-seule', secoursPublic: true, cataloguePublic: true, catalogueRecupere: catalogueInitialise, horloge
  })
  t.after(() => secours.hote.close())
  for (const route of ['/api/documents/equipe', '/api/documents/benevoles']) {
    const [active, repli] = await Promise.all([fetch(origine + route), fetch(secours.origine + route)])
    assert.equal(active.status, 200)
    assert.equal(repli.status, 200)
    assert.deepEqual(await repli.json(), await active.json())
  }
  assert.equal((await fetch(secours.origine + '/api/admin/benevoles', { method: 'PUT' })).status, 503)
  assert.deepEqual(secours.releverCatalogue(), catalogueInitialise)

  const reference = creerHoteDocumentaire({ racine, routes: () => new Response(null, { status: 404 }) })
  reference.listen(0, '127.0.0.1')
  await once(reference, 'listening')
  t.after(() => reference.close())
  const publique = 'http://127.0.0.1:' + reference.address().port

  for (const largeur of [1366, 390]) {
    await taille(largeur, 844)
    for (const [chemin, contenu] of [['/TeamAnim', '.team-card'], ['/Benevoles', '.texte-col p']]) {
      const empreintes = []
      for (const site of [publique, origine]) {
        await naviguer(site + chemin)
        await attendre(evaluer, 'location.href === ' + JSON.stringify(site + chemin) +
          ' && Boolean(document.querySelector(' + JSON.stringify(contenu) + '))', chemin)
        if (largeur < 992) {
          await evaluer('document.querySelector(".navbar-toggler").click()')
          await attendre(evaluer, 'document.querySelector(".navbar-collapse").classList.contains("show")', 'Menu mobile')
        }
        const resultat = JSON.parse(await evaluer("(" + (() => {
          const menu = [...document.querySelectorAll('.navbar-nav a, .navbar-nav button')]
          return JSON.stringify({
            texte: document.querySelector('main').innerText,
            nav: menu.map(e => [e.tagName, e.getAttribute('href'), e.innerText.trim(), e.getClientRects().length > 0])
          })
        }).toString() + ")()"))
        empreintes.push({ texte: hash(resultat.texte), nav: resultat.nav })
      }
      assert.deepEqual(empreintes[1], empreintes[0], chemin + ' à ' + largeur + ' px')
    }
  }
})
