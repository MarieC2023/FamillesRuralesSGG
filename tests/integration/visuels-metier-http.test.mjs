import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'
import { pdfVierge } from '../documents/fixtures-migration.mjs'

test('un PDF sans visuel reste privé et le WebP programmé expire sans repli historique', async t => {
  let maintenant = '2026-12-10T12:00:00Z'
  const startAt = '2026-12-10T13:00:00Z'
  const endAt = '2026-12-10T14:00:00Z'
  const webp = await readFile(new URL('../../src/assets/menu/menu.webp', import.meta.url))
  const pdf = Buffer.from(pdfVierge(2))
  const { hote, origine } = await lancerRecetteLocale({ modeCatalogue:'v3', pdfHistoriques:true, exigerVisuel:true, compositionLocale:{},
    horloge: () => maintenant,
    validateurFichier: octets => ({ octets, mediaType: Buffer.from(octets).equals(pdf) ? 'application/pdf' : 'image/webp' })
  })
  t.after(() => hote.close())
  const connexion = await fetch(origine + '/api/auth/sign-in/username', {
    method:'POST', headers:{ origin:origine, 'content-type':'application/json' },
    body:JSON.stringify({ username:'test_compte', password })
  })
  assert.equal(connexion.status, 200)
  const cookie = connexion.headers.getSetCookie().map(entree => entree.split(';', 1)[0]).join('; ')
  const base = '/api/admin/documents'
  const categorie = 'restauration.menus'
  const documentId = randomUUID()
  const ecrire = (chemin, corps, supplement = {}) => fetch(origine + chemin, {
    method:'POST', headers:{ origin:origine, cookie, 'idempotency-key':randomUUID(),
      'content-type':'application/json', ...supplement },
    body: Buffer.isBuffer(corps) ? corps : JSON.stringify(corps)
  })
  const creer = await ecrire(base, { documentId, category:categorie, title:'Menu de recette', slot:null })
  assert.equal(creer.status, 201)
  const depot = (octets, type, version) => ecrire(base + '/' + documentId + '/fichier', octets, {
    'content-type':type, 'x-document-file-id':randomUUID(), 'x-document-version':version
  })
  const publier = version => ecrire(base + '/actions', { action:'publier', documentId, version, startAt, endAt })
  const projection = async () => {
    const reponse = await fetch(origine + '/api/documents?visuel=' + categorie)
    assert.equal(reponse.status, 200)
    assert.match(reponse.headers.get('cache-control'), /no-store/)
    return reponse.json()
  }
  assert.equal((await depot(pdf, 'application/pdf', 1)).status, 200)
  const refuse = await publier(2)
  assert.equal(refuse.status, 422)
  assert.deepEqual(await refuse.json(), { erreur:'VISUEL_PUBLIC_REQUIS' })
  const alertes = '/api/admin/notifications'
  assert.equal((await fetch(origine + alertes)).status,403)
  const privees = await (await fetch(origine + alertes,{ headers:{ cookie } })).json()
  assert.equal(privees.length,1)
  assert.equal(privees[0].type,'echec_publication')
  assert.equal(privees[0].lue,false)
  const lecture = await ecrire(alertes,{ ids:[privees[0].id] })
  assert.equal(lecture.status,200)
  assert.equal((await (await fetch(origine + alertes,{ headers:{ cookie } })).json())[0].lue,true)
  assert.deepEqual(await projection(), { etat:'historique' })
  assert.equal((await fetch(origine + '/api/documents/' + documentId)).status, 404)
  assert.equal((await depot(webp, 'image/webp', 2)).status, 200)
  const operation = { 'idempotency-key':randomUUID() }
  const programmer = () => ecrire(base + '/actions',{ action:'publier', documentId, version:3, startAt, endAt },operation)
  assert.equal((await programmer()).status, 200)
  assert.equal((await programmer()).status, 200)
  const notifications = await (await fetch(origine + alertes,{ headers:{ cookie } })).json()
  assert.equal(notifications.filter(alerte=>alerte.type === 'programmation' && alerte.documentId === documentId).length,1)
  assert.deepEqual(await projection(), { etat:'historique' })
  const apercu = '/api/admin/apercu-visuel?visuel=' + categorie + '&date='
  assert.equal((await fetch(origine+apercu+startAt)).status,403)
  const prive = async date => {
    const reponse = await fetch(origine+apercu+date,{ headers:{ cookie } })
    assert.equal(reponse.status,200)
    return reponse.json()
  }
  assert.deepEqual(await prive(maintenant),{ etat:'historique' })
  const future = await prive(startAt)
  assert.equal(future.etat,'publie')
  assert.match(future.images[0],/\/previsualisation\?version=\d+&vue=next&fichier=1$/)
  assert.equal((await fetch(origine+future.images[0])).status,403)
  const futurWebp = await fetch(origine+future.images[0],{ headers:{ cookie } })
  assert.deepEqual(Buffer.from(await futurWebp.arrayBuffer()),webp)
  assert.deepEqual(await prive(endAt),{ etat:'masque' })
  maintenant = startAt
  assert.deepEqual(await projection(), { etat:'publie', images:['/api/documents/' + documentId] })
  maintenant = '2026-12-10T13:59:59Z'
  const objet = await fetch(origine + '/api/documents/' + documentId)
  assert.deepEqual(Buffer.from(await objet.arrayBuffer()), webp)
  maintenant = endAt
  assert.deepEqual(await projection(), { etat:'masque' })
  assert.equal((await fetch(origine + '/api/documents/' + documentId)).status, 404)
  maintenant = '2026-12-10T16:00:00Z'
  assert.deepEqual(await projection(), { etat:'masque' })
})
