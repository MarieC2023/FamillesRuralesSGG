import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer, get } from 'node:http'
import { test } from 'node:test'
import { creerEntreeNode } from '../../server/vercel/node.js'
import { EMPLACEMENTS } from '../../server/documents/referentiel.js'

const lire = nom => JSON.parse(readFileSync(new URL('../../' + nom, import.meta.url), 'utf8'))
const { git, ...deploiement } = lire('vercel.json')
const [docs, interne, pdf, traitement, api, fichiers, spa] = deploiement.routes
const matcher = regle => new RegExp('^' + regle.src + '$', 'i')

test('une Function à chemin fixe reçoit les API par réécriture, avant le repli SPA', () => {
  assert.deepEqual(deploiement, lire('config/vercel.preview.json'))
  assert.equal(git.deploymentEnabled['feature/qualification-distante-20261222'], false)
  assert.equal(pdf.dest, '/api/pdf-runtime?__peri_path=$1')
  assert(matcher(pdf).test('/api/mesurer-pdf/court'))
  assert(!matcher(pdf).test('/api/admin/documents'))
  assert.equal(traitement.dest, pdf.dest)
  assert(matcher(traitement).test('/api/admin/documents/0000/finaliser-depot-direct'))
  assert(matcher(traitement).test('/api/admin/equipe'))
  assert(!matcher(traitement).test('/api/documents/equipe'))
  assert(!matcher(traitement).test('/api/auth/get-session'))
  assert(matcher(interne).test('/api/pdf-runtime.js'))
  assert.equal(api.dest, '/api/index?__peri_path=$1')
  assert.equal(interne.status, 404)
  assert(matcher(interne).test('/api/index.js'))
  for (const chemin of ['/api', '/api/mesurer-pdf/court', '/api/auth/get-session', '/api/admin/documents']) {
    assert.equal(matcher(api).exec(chemin)[1], chemin)
    assert.equal(matcher(spa).test(chemin), false)
  }
  assert.equal(matcher(api).test('/api/mesurer-pdf/court&x=y'), false)
  assert.equal(fichiers.handle, 'filesystem')
  assert(matcher(spa).test('/contact'))
  assert(!matcher(spa).test('/assets/image.webp'))
  assert.equal(docs.dest, '/api/index?__peri_path=/api/__document-historique/$1')
})

test('le serveur conserve méthode et requête, refuse les chemins ambigus et restaure les alias historiques', async () => {
  let origine
  const serveur = createServer((req, res) => entree(req, res))
  await new Promise(ok => serveur.listen(0, '127.0.0.1', ok))
  origine = 'http://127.0.0.1:' + serveur.address().port
  const refus = []
  const entree = creerEntreeNode({ origine, signalerRefus: code => refus.push(code), async traiter(request) {
    const url = new URL(request.url)
    return Response.json({ chemin: url.pathname, query: url.search, methode: request.method })
  } })
  try {
    const post = await fetch(origine + '/api/index?__peri_path=/api/mesurer-pdf/court', { method: 'POST' })
    assert.deepEqual(await post.json(), { chemin: '/api/mesurer-pdf/court', query: '', methode: 'POST' })
    const statutHost = await new Promise((ok, non) => {
      get(origine + '/api/mesurer-pdf/court', { headers: { Host: 'autre.invalid' } }, reponse => {
        reponse.resume()
        ok(reponse.statusCode)
      }).once('error', non)
    })
    assert.equal(statutHost, 404)
    assert.equal(refus.pop(), 'HOST_RUNTIME')
    const auth = await fetch(origine + '/api/index?__peri_path=/api/auth/get-session&lang=fr')
    assert.deepEqual(await auth.json(), { chemin: '/api/auth/get-session', query: '?lang=fr', methode: 'GET' })
    const nom = Object.values(EMPLACEMENTS)[0]
    const doc = await fetch(origine + '/api/index?__peri_path=/api/__document-historique/' + nom)
    assert.equal((await doc.json()).chemin, '/docs/' + nom)
    for (const chemin of ['/api/index', '/api/index?__peri_path=/api/admin/../docs',
      '/api/index?__peri_path=/api/admin&__peri_path=/api/auth', '/api/public?__peri_path=/api/admin',
      '/api/index?__peri_path=//autre.invalid/api', '/api/index?__peri_path=/api/__document-historique/faux.pdf']) {
      assert.equal((await fetch(origine + chemin)).status, 404, chemin)
    }
  } finally { await new Promise(ok => serveur.close(ok)) }
})
