import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(process.env.FR_HARNAIS_CHROME))

test('le carrousel montre une publication WebP puis la masque au retrait sans nouveau build', async t => {
  const webp = await readFile(new URL('../../src/assets/menu/menu.webp', import.meta.url))
  const { hote, origine } = await lancerRecetteLocale({ modeCatalogue: 'v3', cataloguePublic: true, pdfHistoriques: true,
    validateurFichier(octets) {
      assert.deepEqual(Buffer.from(octets), webp)
      return { octets, mediaType: 'image/webp' }
    }
  })
  t.after(() => hote.close())
  const { envoyer, evaluer } = await ouvrirChromeRecette(t)
  await envoyer('Page.enable')
  await envoyer('Page.navigate', { url: origine + '/RestaurantScolaire' })
  await attendre(() => evaluer('document.querySelector(".planning-titre")?.textContent === "Menu de la semaine"'), 'Menu historique')
  assert(await evaluer('performance.getEntriesByType("resource").every(entree => !new URL(entree.name).pathname.startsWith("/api/auth"))'))
  const connexion = await fetch(origine + '/api/auth/sign-in/username', {
    method: 'POST', headers: { origin: origine, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test_compte', password })
  })
  assert.equal(connexion.status, 200)
  const cookie = connexion.headers.getSetCookie().map(entree => entree.split(';', 1)[0]).join('; ')
  const base = '/api/admin/documents'
  async function ecrire(chemin, corps, supplement = {}) {
    const reponse = await fetch(origine + chemin, {
      method: 'POST', headers: { origin: origine, cookie, 'idempotency-key': randomUUID(),
        'content-type': 'application/json', ...supplement },
      body: Buffer.isBuffer(corps) ? corps : JSON.stringify(corps)
    })
    const resultat = await reponse.json()
    assert(reponse.ok, JSON.stringify(resultat))
    return resultat
  }
  const documentId = randomUUID()
  const creation = await ecrire(base, { documentId, title: 'Menu de recette', category: 'restauration.menus', slot: null })
  const depot = await ecrire(base + '/' + documentId + '/fichier', webp, {
    'content-type': 'image/webp', 'x-document-file-id': randomUUID(), 'x-document-version': creation.version
  })
  const publication = await ecrire(base + '/actions', { action: 'publier', documentId, version: depot.version })
  await envoyer('Page.reload', { ignoreCache: true })
  const selecteur = JSON.stringify('.planning-miniature[src="/api/documents/' + documentId + '"]')
  await attendre(() => evaluer('document.querySelector(' + selecteur + ')?.naturalWidth > 0'), 'Visuel publié sans build')
  assert.equal(await evaluer('document.querySelector(".planning-titre").textContent'), 'Menu de la semaine')
  await ecrire(base + '/actions', { action: 'retirer', documentId, version: publication.version })
  await envoyer('Page.reload', { ignoreCache: true })
  await attendre(() => evaluer('document.querySelector(".planning-titre")?.textContent === "Tableau des allergènes"'), 'Retrait sans retour du menu historique')
  assert.equal(await evaluer('document.body.textContent.includes("Menu de la semaine")'), false)
  assert.equal((await fetch(origine + '/api/documents/' + documentId)).status, 404)
})
