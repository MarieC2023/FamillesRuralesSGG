import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { test } from 'node:test'
import { assemblerPreview, originePreview } from '../../server/vercel/preview.js'
import { creerEntreeNode } from '../../server/vercel/node.js'
import { preparerMigrationSynthetique } from '../documents/fixtures-migration.mjs'
import { maintenant } from '../documents/fixtures.mjs'

const cible = { origine: 'https://fixture-preview.vercel.app', branche: 'feature/fixture', revision: 'a'.repeat(40) }
const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_REGION: 'fra1',
  VERCEL_GIT_COMMIT_REF: cible.branche, VERCEL_GIT_COMMIT_SHA: cible.revision, FR_PREVIEW_SHA: cible.revision, VERCEL_DEPLOYMENT_ID: 'dpl_fixture' }

function appeler(serveur, path, { method = 'GET', headers, body } = {}) {
  return new Promise((ok, non) => {
    const req = request({ hostname: '127.0.0.1', port: serveur.address().port, path, method,
      headers: { host: new URL(cible.origine).host, ...headers } }, res => {
      const morceaux = []
      res.on('data', morceau => morceaux.push(morceau))
      res.once('error', non)
      res.once('end', () => {
        const entetes = new Headers()
        for (let i = 0; i < res.rawHeaders.length; i += 2) entetes.append(res.rawHeaders[i], res.rawHeaders[i + 1])
        const contenu = Buffer.concat(morceaux)
        ok(new Response(contenu.length ? contenu : null, { status: res.statusCode, headers: entetes }))
      })
    })
    req.once('error', non)
    req.end(body)
  })
}

test('le montage Preview refuse une cible non attestée et ne construit aucun port', async () => {
  const interdit = () => assert.fail('Port ouvert avant attestation')
  for (const [configuration, approuvee] of [[env, null], [{ ...env, VERCEL_ENV: 'production' }, cible],
    [{ ...env, VERCEL_REGION: 'iad1' }, cible], [{ ...env, VERCEL_GIT_COMMIT_REF: 'develop' }, cible],
    [{ ...env, VERCEL_GIT_COMMIT_SHA: 'b'.repeat(40) }, cible],
    [{ ...env, VERCEL_GIT_COMMIT_REF: undefined }, { ...cible, branche: undefined }]]) {
    assert.equal(originePreview(configuration, approuvee), null)
    const traiter = assemblerPreview({ env: configuration, cible: approuvee, preparerAuth: interdit,
      ouvrirBlob: interdit, ouvrirPoolGel: interdit })
    assert.equal((await traiter(new Request(cible.origine + '/api/documents'))).status, 404)
  }
})

test('la Function relaie les documents publics sans Neon et ne sert aucun repli sur un retrait', async t => {
  const { catalogue, octets } = preparerMigrationSynthetique()
  const interdit = () => assert.fail('Port privé ouvert pendant une lecture publique')
  const traiter = assemblerPreview({ env, cible, preparerAuth: interdit, ouvrirPoolGel: interdit,
    horloge: () => maintenant, ouvrirBlob: () => ({
      lireCatalogue: async () => ({ catalogue, etag: '"fixture"' }),
      lireFichier: async chemin => octets.has(chemin) ? new Response(octets.get(chemin)).body : null,
    }) })
  const serveur = createServer(creerEntreeNode({ origine: cible.origine, traiter }))
  t.after(() => serveur.close())
  serveur.listen(0, '127.0.0.1')
  await once(serveur, 'listening')
  const appel = (chemin, options) => appeler(serveur, chemin, options)
  const url = '/api/__document-historique/DossierInscription.pdf'
  const reponse = await appel(url)
  assert.equal(reponse.status, 200)
  assert.equal(reponse.headers.get('cache-control'), 'no-store')
  assert.match(await reponse.text(), /^%PDF-/)
  assert.equal((await appel(url, { method: 'HEAD' })).status, 200)
  assert.equal((await appel(url, { headers: { host: 'autre.vercel.app' } })).status, 404)
  assert.equal((await appel('/api/__document-historique/autre/DossierInscription.pdf')).status, 404)
  assert.equal((await appel('/api/inconnue')).status, 404)
  assert.equal((await appel('/api/maintenance/quotidienne')).status, 404)
  assert.equal((await appel('/api/documents/retour-depot-direct', { method: 'POST' })).status, 404)
  Object.values(catalogue.documents).find(doc => doc.slot === 'dossier-inscription').withdrawnAt = maintenant
  const retrait = await appel(url, { headers: { 'if-none-match': '"fixture"' } })
  assert.equal(retrait.status, 404)
  assert.equal(await retrait.text(), '')
})

test('la Function relaie le corps et tous les cookies, refuse les mutations sans admission', async t => {
  let appels = 0
  let admission = false
  let permissions = 0
  const traiter = assemblerPreview({ env, cible, preparerAuth: () => ({
    traiter: async request => {
      appels++
      const reponse = Response.json(await request.json())
      reponse.headers.append('set-cookie', 'fixture1=a; Secure; HttpOnly')
      reponse.headers.append('set-cookie', 'fixture2=b; Secure; HttpOnly')
      return reponse
    },
    chargerRuntime: () => assert.fail(),
  }), ouvrirPoolGel: () => ({
    async connect() {
      permissions++
      return {
        async query(sql) {
          if (sql.includes('pg_try_advisory')) return { rows: [{ acquis: true }] }
          return { rows: admission ? [{ revision: cible.revision, deploiement: env.VERCEL_DEPLOYMENT_ID }] : [] }
        },
        release() {},
      }
    },
  }) })
  const serveur = createServer(creerEntreeNode({ origine: cible.origine, traiter }))
  t.after(() => serveur.close())
  serveur.listen(0, '127.0.0.1')
  await once(serveur, 'listening')
  const appel = origine => appeler(serveur, '/api/auth/sign-in/username', {
    method: 'POST', headers: { origin: origine, 'content-type': 'application/json' },
    body: '{"fixture":true}',
  })
  assert.equal((await appel('https://autre.vercel.app')).status, 403)
  assert.equal(permissions, 0)
  assert.equal((await appel(cible.origine)).status, 503)
  assert.equal(appels, 0)
  admission = true
  const reponse = await appel(cible.origine)
  assert.deepEqual(await reponse.json(), { fixture: true })
  assert.equal(reponse.headers.getSetCookie().length, 2)
  assert.equal(appels, 1)
})

test('la configuration Preview donne priorité aux alias contrôlés et garde API et documents hors SPA', async () => {
  const lire = async fichier => JSON.parse(await readFile(new URL(fichier, import.meta.url), 'utf8'))
  const base = await lire('../../vercel.json')
  const overlay = await lire('../../config/vercel.preview.json')
  if (base.routes) {
    const { git, ...configEffective } = base
    assert.deepEqual(configEffective, overlay)
    assert.deepEqual(git, { deploymentEnabled: {
      'feature/qualification-distante-20261222': false,
      'feature/qualification-blob-secours-isoles': false,
      'feature/qualification-secours-isolee': false
    } })
  } else {
    assert.equal(base.functions, undefined)
  }
  const { routes, functions, crons } = overlay
  assert.equal(crons, undefined)
  assert.equal(routes[0].dest, '/api/index?__peri_path=/api/__document-historique/$1')
  assert(new RegExp('^' + routes[0].src + '$').test('/docs/DossierInscription.pdf'))
  assert.equal(routes[1].status, 404)
  assert.equal(routes[2].dest, '/api/index?__peri_path=$1')
  assert.equal(routes[3].handle, 'filesystem')
  const spa = new RegExp('^' + routes[4].src + '$')
  for (const chemin of ['/api', '/api/inconnue', '/docs', '/docs/DossierInscription.pdf', '/assets', '/assets/kevin.webp']) assert(!spa.test(chemin))
  for (const chemin of ['/', '/AccueilDeLoisirs', '/route-inconnue']) assert(spa.test(chemin))
  assert.equal(functions['api/*.js'].maxDuration, 60)
})
