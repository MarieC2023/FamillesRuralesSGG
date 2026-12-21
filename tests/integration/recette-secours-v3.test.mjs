import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { id } from '../documents/fixtures.mjs'
import { EMPLACEMENTS } from '../../server/documents/referentiel.js'
import { consignerProgrammationDocumentaire } from '../../server/documents/alertes.js'
import { password } from '../auth/fixture-integration.mjs'

test('le secours public bloque les écritures et les sessions avant tout traitement', async t => {
  const { hote, origine, fixture, releverCatalogue } = await lancerRecetteLocale({
    modeCatalogue: 'lecture-seule', secoursPublic: true, cataloguePublic: true
  })
  t.after(() => hote.close())
  assert.equal(fixture, null)
  const avant = structuredClone(releverCatalogue())
  const accueil = await fetch(origine)
  assert.equal(accueil.status, 200)
  assert.equal(accueil.headers.get('cache-control'), 'no-store')
  assert.match(await accueil.text(), /name="catalogue-public" content="actif"/)
  const admin = await fetch(origine + '/administration')
  assert.equal(admin.status, 503)
  assert.match(await admin.text(), /Espace de gestion temporairement indisponible/)
  for (const chemin of ['/api/auth/get-session', '/api/admin/benevoles', '/api/admin/comptes', '/api/maintenance/quotidienne']) {
    assert.equal((await fetch(origine + chemin)).status, 403, chemin)
  }
  for (const [methode, chemin] of [['POST','/api/auth/sign-in/username'], ['POST','/api/documents/retour-depot-direct'],
    ['PUT','/api/admin/benevoles'], ['PATCH','/api/admin/comptes'], ['DELETE','/api/admin/documents'], ['POST','/api/maintenance/quotidienne']]) {
    const reponse = await fetch(origine + chemin, { method: methode })
    assert.equal(reponse.status, 503, chemin)
    assert.deepEqual(await reponse.json(), { erreur: 'ECRITURES_SUSPENDUES' })
  }
  assert.equal((await fetch(origine + '/api/documents')).status, 404)
  assert.deepEqual(releverCatalogue(), avant)
})

test('le build est servi avec le même catalogue V3 en lecture seule et sans finalisation', async t => {
  const origineV1 = await lancerRecetteLocale()
  t.after(() => origineV1.hote.close())
  const catalogueRecupere = origineV1.releverCatalogue()
  catalogueRecupere.schemaVersion = 3
  catalogueRecupere.visuelsPublics = { 'restauration.menus': true }
  Object.values(catalogueRecupere.documents).find(d => d.category === 'restauration.menus').withdrawnAt = '2026-12-10T12:00:00Z'
  Object.values(catalogueRecupere.documents).find(d => d.category === 'restauration.allergenes').current = null
  catalogueRecupere.rubriques = { [id(402)]: { titre: 'Rubrique de secours', rang: 0, visible: true, debut: null, fin: null } }
  const doc = Object.values(catalogueRecupere.documents).find(d => d.category === 'loisirs.mercredis' && d.current)
  doc.emplacements = [id(402)]
  const documentId = Object.keys(catalogueRecupere.documents).find(id => catalogueRecupere.documents[id] === doc)
  consignerProgrammationDocumentaire(catalogueRecupere,{ documentId, categorie:doc.category, operationId:id(409), maintenant:'2026-12-10T12:00:00Z' })
  const { hote, origine, releverCatalogue, fixture } = await lancerRecetteLocale({ modeCatalogue: 'lecture-seule', catalogueRecupere, cataloguePublic: true })
  t.after(() => hote.close())
  const get = chemin => fetch(origine + chemin)
  const publicHtml = await get('/AccueilDeLoisirs')
  assert.equal(publicHtml.status, 200)
  assert.match(await publicHtml.text(), /name="catalogue-public" content="actif"/)
  const etatMenu = await get('/api/documents?visuel=restauration.menus')
  assert.equal(etatMenu.status, 200)
  assert.deepEqual(await etatMenu.json(), { etat: 'masque' })
  const etatAllergenes = await get('/api/documents?visuel=restauration.allergenes')
  assert.deepEqual(await etatAllergenes.json(), { etat: 'historique' })
  const projection = await (await get('/api/documents?emplacement=loisirs')).json()
  assert.equal(projection.rubriques[0].titre, 'Rubrique de secours')
  for (const nom of Object.values(EMPLACEMENTS)) assert.equal((await get('/docs/' + nom)).status, 200, nom)
  for (const path of ['/api/admin/documents/actions', '/api/admin/rubriques', '/api/documents/retour-depot-direct']) {
    assert.equal((await fetch(origine + path, { method: 'POST' })).status, 503)
  }
  assert.equal((await get('/api/maintenance/quotidienne')).status, 404)
  assert.equal((await get('/api/admin/notifications')).status,403)
  assert.equal((await fixture.appel('/sign-in/username',{ username:'test_compte',password })).code,200)
  const cookie = [...fixture.cookies].map(([nom,valeur])=>nom+'='+valeur).join('; ')
  const alertes = await fetch(origine+'/api/admin/notifications',{ headers:{ cookie } })
  assert.equal(alertes.status,200)
  assert.equal((await alertes.json())[0].type,'programmation')
  assert.equal((await fetch(origine+'/api/admin/notifications',{ method:'POST', headers:{ cookie } })).status,503)
  assert.deepEqual(releverCatalogue(), catalogueRecupere)
})
