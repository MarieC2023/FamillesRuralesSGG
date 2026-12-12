import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

const { attendre, ouvrirChromeRecette } = await import(pathToFileURL(process.env.FR_HARNAIS_CHROME))

test('une publication du catalogue se projette sur la vraie page et disparaît au retrait sans nouveau build', async t => {
  const { hote, origine } = await lancerRecetteLocale({ modeCatalogue: 'v3', cataloguePublic: true })
  t.after(() => hote.close())
  const { envoyer, evaluer } = await ouvrirChromeRecette(t)
  await envoyer('Page.enable')
  await envoyer('Page.navigate', { url: origine + '/RestaurantScolaire' })
  await attendre(() => evaluer('document.body.textContent.includes("Menu synthétique")'), 'Projection restaurant chargée')
  assert.equal(await evaluer('performance.getEntriesByType("resource").every(entree => !new URL(entree.name).pathname.startsWith("/api/auth"))'), true)
  assert.equal(await evaluer('Boolean(document.querySelector("a[href=\\\"/docs/BulletinInscriptionCantine.pdf\\\"]"))'), true)
  const editer = async () => {
    async function envoyer(url, corps, method = 'POST') {
      const reponse = await fetch(url, { method, headers: { 'Content-Type': 'application/json',
        'idempotency-key': crypto.randomUUID() }, body: JSON.stringify(corps) })
      if (!reponse.ok) throw new Error('Échec HTTP ' + reponse.status)
      return reponse.json()
    }
    await envoyer('/api/auth/sign-in/username', { username: 'test_compte', password: '__MOT_SYNTHETIQUE__' })
    const documents = await (await fetch('/api/admin/documents')).json()
    const menu = documents.find(doc => doc.category === 'restauration.menus' && doc.publie)
    const changement = await envoyer('/api/admin/documents/' + menu.id,
      { title: 'Menu publié après chargement du site', version: menu.version }, 'PATCH')
    return envoyer('/api/admin/documents/actions', { action: 'publier', documentId: menu.id, version: changement.version })
  }
  const action = '(' + editer.toString().replace("'__MOT_SYNTHETIQUE__'", JSON.stringify(password)) + ')()'
  const resultat = await evaluer(action)
  await envoyer('Page.reload', { ignoreCache: true })
  await attendre(() => evaluer('document.body.textContent.includes("Menu publié après chargement du site")'), 'Publication appliquée sans build')
  assert.equal(await evaluer('document.body.textContent.includes("Menu synthétique")'), false)
  const retirer = await evaluer(`fetch('/api/admin/documents/actions', { method: 'POST',
    headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() },
    body: JSON.stringify({ action: 'retirer', ...${JSON.stringify(resultat)} }) }).then(r => r.status)`)
  assert.equal(retirer, 200)
  await envoyer('Page.reload', { ignoreCache: true })
  await attendre(() => evaluer('Boolean(document.querySelector("[aria-label=\\\"Publications du catalogue\\\"]"))'), 'Projection actualisée')
  assert.equal(await evaluer('document.body.textContent.includes("Menu publié après chargement du site")'), false)
  assert.equal(await evaluer('fetch("/api/documents/' + resultat.documentId + '").then(r => r.status)'), 404)
})
