import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { test } from 'node:test'
import { PassThrough } from 'node:stream'
import { ORIGINE_RECETTE } from '../../server/auth/configuration.js'
import { histoire, password } from '../auth/fixture-integration.mjs'
import { assemblerPreview, originePreview } from '../../server/vercel/preview.js'
import { creerPointEntreeAuth } from '../../server/auth/http.js'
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
  const alias = '/docs/DossierInscription.pdf?__peri_path=' + url
  assert.equal((await appel('/api/index?__peri_path=' + url)).status, 200)
  assert.equal((await appel(alias)).status, 200)
  assert.equal((await appel(alias, { method: 'HEAD' })).status, 200)
  assert.equal((await appel('/docs/FicheSanitaire.pdf?__peri_path=' + url)).status, 404)
  assert.equal((await appel('/docs/DossierInscription.pdf?__peri_path=/api/auth/get-session')).status, 404)
  assert.equal((await appel(alias + '&__peri_path=' + url)).status, 404)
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
  assert.equal((await appel(alias)).status, 404)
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

test('la trace de connexion sépare le gel et le corps sans journaliser le contenu', async () => {
  const traces = []
  const signalerConnexion = etape => traces.push(etape)
  const lireRuntime = () => ({ get pool() { assert.fail('Le corps invalide ne doit pas atteindre SQL') } })
  let ouvert = false
  const traiter = assemblerPreview({
    env, cible, signalerConnexion,
    preparerAuth: () => ({
      chargerRuntime: lireRuntime,
      traiter: creerPointEntreeAuth(env, lireRuntime, {
        origine: cible.origine, environnementAutorise: () => true, signalerConnexion,
      }),
    }),
    ouvrirPoolGel: () => ({
      async connect() {
        return {
          async query(sql) {
            if (sql.includes('pg_try_advisory')) return { rows: [{ acquis: true }] }
            return { rows: ouvert ? [{ revision: cible.revision, deploiement: env.VERCEL_DEPLOYMENT_ID }] : [] }
          },
          release() {},
        }
      },
    }),
  })
  const connexion = (body, origin = cible.origine) => new Request(cible.origine + '/api/auth/sign-in/username', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body, duplex: 'half',
  })
  const invalide = JSON.stringify({ username: 'fixture', password: 'marqueur-confidentiel-synthetique', champInterdit: true })
  assert.equal((await traiter(connexion(invalide, 'https://autre.vercel.app'))).status, 403)
  assert.deepEqual(traces, [])
  assert.equal((await traiter(connexion(invalide))).status, 503)
  assert.deepEqual(traces.splice(0), ['AVANT_GEL'])

  ouvert = true
  let flux
  let lecture
  const debut = new Promise(resolve => { lecture = resolve })
  const resultat = traiter(connexion(new ReadableStream({
    start(controleur) { flux = controleur },
    pull() { lecture() },
  }, { highWaterMark: 0 })))
  await debut
  assert.deepEqual(traces, ['AVANT_GEL', 'GEL_ADMIS', 'LECTURE_CORPS'])
  flux.enqueue(new TextEncoder().encode(invalide))
  flux.close()
  assert.equal((await resultat).status, 401)
  assert.deepEqual(traces, ['AVANT_GEL', 'GEL_ADMIS', 'LECTURE_CORPS', 'CORPS_LU'])
})

test('la connexion accepte le corps Node et le corps prélu par Vercel, avec Better Auth et gel', async t => {
  const cibleAuth = { ...cible, origine: ORIGINE_RECETTE }
  const fixture = await histoire('MANAGER')
  let ouvert = true
  let acquisitions = 0
  let corpsLu
  const traiter = assemblerPreview({
    env, cible: cibleAuth,
    preparerAuth: () => ({ traiter: fixture.handler, chargerRuntime: () => fixture.runtime }),
    ouvrirPoolGel: () => ({
      async connect() {
        acquisitions++
        assert.equal(corpsLu(), true)
        return {
          async query(sql) {
            if (sql.includes('pg_try_advisory')) return { rows: [{ acquis: true }] }
            return { rows: ouvert ? [{ revision: cible.revision, deploiement: env.VERCEL_DEPLOYMENT_ID }] : [] }
          },
          release() {},
        }
      },
    }),
  })
  const node = creerEntreeNode({ origine: cibleAuth.origine, traiter })
  let mode = 'flux'
  const serveur = createServer(async (req, res) => {
    let lectureFournisseur = false
    corpsLu = () => req.readableEnded && (!['objet', 'invalide'].includes(mode) || lectureFournisseur)
    if (mode !== 'flux') {
      const morceaux = []
      for await (const bloc of req) morceaux.push(bloc)
      const brut = Buffer.concat(morceaux)
      if (mode === 'relecture') {
        const original = req.on.bind(req)
        const copie = new PassThrough()
        req.on = (evenement, listener) => ['data', 'end'].includes(evenement)
          ? copie.on(evenement, listener) : original(evenement, listener)
        copie.end(brut)
      }
      if (mode !== 'sans-copie') Object.defineProperty(req, 'body', { get() {
        lectureFournisseur = true
        if (mode === 'invalide') throw new SyntaxError('Corps de test non valide')
        if (mode === 'buffer') return brut
        if (mode === 'chaine') return brut.toString()
        return JSON.parse(brut)
      } })
    }
    await node(req, res)
  })
  t.after(() => { serveur.closeAllConnections(); serveur.close() })
  serveur.listen(0, '127.0.0.1')
  await once(serveur, 'listening')
  const chemin = '/api/index?__peri_path=/api/auth/sign-in/username'
  const body = JSON.stringify({ username: 'test_compte', password })
  const headers = { host: new URL(cibleAuth.origine).host, origin: cibleAuth.origine,
    'content-type': 'application/json', 'content-length': Buffer.byteLength(body), 'x-vercel-forwarded-for': '192.0.2.45' }
  const joindre = (entetes = headers) => appeler(serveur, chemin, { method: 'POST', headers: entetes, body })

  for (const transport of ['flux', 'objet', 'buffer', 'chaine', 'relecture']) {
    mode = transport
    const entetes = transport === 'relecture'
      ? { ...headers, 'content-length': undefined, 'transfer-encoding': 'chunked' } : headers
    if (transport === 'relecture') delete entetes['content-length']
    const reponse = await joindre(entetes)
    assert.equal(reponse.status, 200, transport)
    assert.equal((await reponse.json()).etape, 'connecte', transport)
  }
  assert.equal(acquisitions, 5)
  assert.equal(fixture.data.session.length, 5)

  mode = 'objet'
  ouvert = false
  assert.equal((await joindre()).status, 503)
  assert.equal(fixture.data.session.length, 5)
  assert.equal(acquisitions, 6)

  for (const transport of ['sans-copie', 'invalide']) {
    mode = transport
    const reponse = await joindre()
    assert.equal(reponse.status, 400, transport)
    assert.equal(acquisitions, 6)
  }
  mode = 'flux'
  const incomplet = await joindre({ ...headers, 'content-length': Buffer.byteLength(body) + 1 })
  assert.equal(incomplet.status, 408)
  assert.equal(incomplet.headers.get('connection'), 'close')
  assert.deepEqual(await incomplet.json(), { erreur: 'CORPS_INCOMPLET' })
  assert.equal(acquisitions, 6)

  const tropLong = await joindre({ ...headers, 'content-length': 4097 })
  assert.equal(tropLong.status, 413)
  assert.equal(acquisitions, 6)
})

test('la relecture Vercel transmet les octets bruts d’un dépôt sans utiliser le parseur JSON', async t => {
  const contenu = Buffer.from([0x25, 0x50, 0x44, 0x46, 0xff, 0x00])
  const node = creerEntreeNode({ origine: cible.origine, traiter: async req => {
    assert.equal(new URL(req.url).pathname, '/api/admin/documents/fixture/fichier')
    assert.deepEqual(Buffer.from(await req.arrayBuffer()), contenu)
    return Response.json({ octets: contenu.length })
  } })
  const serveur = createServer(async (req, res) => {
    const blocs = []
    for await (const bloc of req) blocs.push(bloc)
    const copie = new PassThrough()
    const original = req.on.bind(req)
    req.on = (evenement, listener) => ['data', 'end'].includes(evenement)
      ? copie.on(evenement, listener) : original(evenement, listener)
    Object.defineProperty(req, 'body', { get() { assert.fail('Le parseur ne sert pas au dépôt binaire') } })
    copie.end(Buffer.concat(blocs))
    await node(req, res)
  })
  t.after(() => { serveur.closeAllConnections(); serveur.close() })
  serveur.listen(0, '127.0.0.1')
  await once(serveur, 'listening')
  const reponse = await appeler(serveur, '/api/admin/documents/fixture/fichier', { method: 'POST', body: contenu,
    headers: { origin: cible.origine, 'content-type': 'application/pdf', 'content-length': contenu.length } })
  assert.equal(reponse.status, 200)
  assert.deepEqual(await reponse.json(), { octets: contenu.length })
})

test('un PDF tamponné par Vercel est transmis sans attendre une seconde fin de flux', async t => {
  const contenu = Buffer.from([0x25, 0x50, 0x44, 0x46, 0xff, 0x00])
  const node = creerEntreeNode({ origine: cible.origine, traiter: async req => {
    assert.deepEqual(Buffer.from(await req.arrayBuffer()), contenu)
    return Response.json({ octets: contenu.length })
  } })
  const serveur = createServer(async (req, res) => {
    const blocs = []
    for await (const bloc of req) blocs.push(bloc)
    Object.defineProperty(req, 'body', { get: () => Buffer.concat(blocs) })
    await node(req, res)
  })
  t.after(() => { serveur.closeAllConnections(); serveur.close() })
  serveur.listen(0, '127.0.0.1')
  await once(serveur, 'listening')
  const reponse = await appeler(serveur, '/api/admin/documents/7398c3f0-f35c-4fe7-8172-cc6cac710ad5/fichier', {
    method: 'POST', body: contenu,
    headers: { origin: cible.origine, 'content-type': 'application/octet-stream', 'content-length': contenu.length } })
  assert.equal(reponse.status, 200)
  assert.deepEqual(await reponse.json(), { octets: contenu.length })
})

test('une mutation documentaire reçoit le JSON Vercel déjà tamponné', async t => {
  const contenu = { title: 'Brouillon de qualification' }
  const node = creerEntreeNode({ origine: cible.origine, traiter: async req => {
    assert.equal(new URL(req.url).pathname, '/api/admin/documents')
    assert.deepEqual(await req.json(), contenu)
    return Response.json({ ok: true }, { status: 201 })
  } })
  const serveur = createServer(async (req, res) => {
    const blocs = []
    for await (const bloc of req) blocs.push(bloc)
    Object.defineProperty(req, 'body', { get: () => JSON.parse(Buffer.concat(blocs)) })
    await node(req, res)
  })
  t.after(() => { serveur.closeAllConnections(); serveur.close() })
  serveur.listen(0, '127.0.0.1')
  await once(serveur, 'listening')
  const body = JSON.stringify(contenu)
  const reponse = await appeler(serveur, '/api/admin/documents', { method: 'POST', body,
    headers: { origin: cible.origine, 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } })
  assert.equal(reponse.status, 201)
})

test('la configuration Preview donne priorité aux alias contrôlés et garde API et documents hors SPA', async () => {
  const lire = async fichier => JSON.parse(await readFile(new URL(fichier, import.meta.url), 'utf8'))
  const base = await lire('../../vercel.json')
  const overlay = await lire('../../config/vercel.preview.json')
  if (base.routes) {
    const { git, ...configEffective } = base
    assert.deepEqual(configEffective, overlay)
    assert.deepEqual(git, { deploymentEnabled: { 'feature/qualification-distante-20261222': false, 'feature/sonde-capacite-pdf-locale': false, 'feature/qualification-blob-secours-isoles': false, 'feature/qualification-secours-isolee': false, 'feature/livraison-consolidee-20261228': false, 'feature/finalisation-integree-20261229': false } })
  } else {
    assert.equal(base.functions, undefined)
  }
  const { routes, functions, crons } = overlay
  assert.equal(crons, undefined)
  assert.equal(routes[0].dest, '/api/index?__peri_path=/api/__document-historique/$1')
  assert(new RegExp('^' + routes[0].src + '$').test('/docs/DossierInscription.pdf'))
  assert.equal(routes[2].dest, '/api/pdf-runtime?__peri_path=$1')
  assert.equal(routes[5].handle, 'filesystem')
  const spa = new RegExp('^' + routes[6].src + '$')
  for (const chemin of ['/api', '/api/inconnue', '/docs', '/docs/DossierInscription.pdf', '/assets', '/assets/kevin.webp']) assert(!spa.test(chemin))
  for (const chemin of ['/', '/AccueilDeLoisirs', '/route-inconnue']) assert(spa.test(chemin))
  assert.equal(functions['api/index.js'].includeFiles, undefined)
  assert.equal(functions['api/pdf-runtime.js'].maxDuration, 75)
})

test('les modes de qualification restent fermés sur la livraison, develop et la production', async () => {
  const { diagnostiquerPreparationPreview } = await import('../../scripts/recette/marquer-preview.mjs')
  const { choisirCiblePreview, cibleCapacitePdf, cibleQualification } = await import('../../server/vercel/cible-approuvee.js')
  const modes = [
    { FR_PREVIEW_MODE: 'qualification' },
    { FR_PREVIEW_MODE: 'qualification', FR_PREVIEW_HTTP_ONLY: '1' },
    { FR_PREVIEW_MODE: 'qualification', FR_PREVIEW_PDF_PROFILE: 'processus-v1' },
    { FR_PREVIEW_MODE: 'qualification', FR_PREVIEW_PDF_PROFILE: 'processus-v1', FR_PREVIEW_PDF_CAPACITY_ONLY: '1' },
    { FR_PREVIEW_MODE: 'qualification-blob-secours' },
  ]
  const base = {
    ...env, VERCEL_TARGET_ENV: 'preview', VERCEL_PROJECT_ID: cibleQualification.identiteVercel.projet,
    VERCEL_GIT_PROVIDER: 'github', VERCEL_GIT_REPO_OWNER: 'mariec2023', VERCEL_GIT_REPO_SLUG: 'famillesruralessgg',
    VERCEL_PROJECT_PRODUCTION_URL: cibleQualification.identiteVercel.production,
    VERCEL_BRANCH_URL: 'peri-git-qualification.vercel.app',
  }
  const refusPort = () => assert.fail('Port ouvert pour une cible non autorisée')
  for (const mode of modes) {
    for (const branche of ['feature/livraison-consolidee-20261228', 'develop', 'main']) {
      const configuration = { ...base, ...mode, VERCEL_GIT_COMMIT_REF: branche }
      assert.equal(diagnostiquerPreparationPreview(configuration, { regions: ['fra1'] }).origine, null)
      const cibleMode = choisirCiblePreview(configuration)
      assert.equal(cibleMode, null)
      const traiter = assemblerPreview({ env: configuration, cible: cibleMode,
        preparerAuth: refusPort, ouvrirPoolGel: refusPort, ouvrirBlob: refusPort })
      assert.equal((await traiter(new Request('https://' + base.VERCEL_BRANCH_URL + '/api/documents'))).status, 404)
    }
    for (const branche of [cibleQualification.branche, cibleCapacitePdf.branche,
      'feature/qualification-blob-secours-isoles', 'feature/qualification-secours-isolee']) {
      const production = { ...base, ...mode, VERCEL_GIT_COMMIT_REF: branche,
        VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'production' }
      assert.equal(diagnostiquerPreparationPreview(production, { regions: ['fra1'] }).origine, null)
      for (const cibleTechnique of [cibleQualification, cibleCapacitePdf, choisirCiblePreview(production)]) {
        assert.equal(originePreview(production, cibleTechnique), null)
      }
    }
  }
})
