import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { test } from 'node:test'
import { creerQualificationPreview, messageQualificationPreview } from '../../server/vercel/preview-qualification.js'
import { diagnostiquerPreparationPreview, originePreparationPreview } from '../../scripts/recette/marquer-preview.mjs'
import { cibleApprouvee, cibleQualification, portsApprouves } from '../../server/vercel/cible-approuvee.js'

const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const maintenant = 1_798_000_000_000
const expiration = maintenant + 60_000
const origine = 'https://site-git-qualification.vercel.app'
const deploiement = 'dpl_Synthetique123456'
const sha = 'a'.repeat(40)
const env = {
  APP_ENV: 'recette', FR_PREVIEW_MODE: 'qualification', VERCEL_ENV: 'preview', VERCEL_REGION: 'fra1',
  VERCEL_PROJECT_ID: cibleQualification.identiteVercel.projet, VERCEL_GIT_PROVIDER: 'github',
  VERCEL_GIT_REPO_OWNER: cibleQualification.identiteVercel.proprietaire,
  VERCEL_GIT_REPO_SLUG: cibleQualification.identiteVercel.depot,
  VERCEL_PROJECT_PRODUCTION_URL: cibleQualification.identiteVercel.production,
  VERCEL_TARGET_ENV: 'preview', VERCEL_BRANCH_URL: new URL(origine).host,
  VERCEL_GIT_COMMIT_REF: cibleQualification.branche, VERCEL_GIT_COMMIT_SHA: sha, FR_PREVIEW_SHA: sha,
  VERCEL_DEPLOYMENT_ID: deploiement, FR_PREVIEW_QUALIFICATION_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'der' }).toString('base64url')
}
const chemin = action => action === 'blob' ? '/api/qualification/blob' : '/api/mesurer-pdf/' + action
const signer = (action, contexte) => {
  const contenu = { origine, deploiement, sha, action, expiration, ...contexte }
  return contenu.expiration + '.' + sign(null, Buffer.from(messageQualificationPreview(contenu)), privateKey).toString('base64url')
}
const requete = (action, ticket, options) => new Request(origine + chemin(action), {
  method: 'POST', headers: { origin: origine, 'sec-fetch-site': 'same-origin', 'x-peri-qualification': ticket }, ...options
})

test('le build de qualification accepte seulement le contexte Preview exact sans ouvrir le registre métier', () => {
  const build = { ...env, VERCEL_DEPLOYMENT_ID: undefined, FR_PREVIEW_QUALIFICATION_PUBLIC_KEY: undefined }
  const configuration = { regions: ['fra1'] }
  assert.equal(originePreparationPreview(build, configuration), origine)
  for (const ecart of [{ FR_PREVIEW_MODE: undefined }, { FR_PREVIEW_SHA: 'b'.repeat(40) }, { VERCEL_ENV: 'production' },
    { VERCEL_BRANCH_URL: undefined }, { VERCEL_GIT_COMMIT_REF: 'develop' }, { BETTER_AUTH_URL: 'https://autre.vercel.app' }]) {
    assert.equal(originePreparationPreview({ ...build, ...ecart }, configuration), null)
  }
  assert.equal(cibleApprouvee, null)
  assert.deepEqual(portsApprouves, {})
})

test('le prévol distingue les variables absentes et incohérentes, sans journaliser leur valeur', () => {
  const simulation = { ...env, VERCEL_GIT_PROVIDER: undefined, VERCEL_GIT_COMMIT_REF: undefined,
    VERCEL_BRANCH_URL: undefined, VERCEL_PROJECT_ID: 'marqueur-confidentiel-fixture' }
  const configuration = { regions: ['fra1'] }
  const diagnostic = diagnostiquerPreparationPreview(simulation, configuration)
  assert.equal(diagnostic.origine, null)
  assert.deepEqual(diagnostic.refus, [
    'VERCEL_GIT_COMMIT_REF_ABSENT', 'VERCEL_PROJECT_ID_REFUSE', 'VERCEL_GIT_PROVIDER_ABSENT', 'VERCEL_BRANCH_URL_ABSENT'
  ])
  assert.doesNotMatch(JSON.stringify(diagnostic), /marqueur-confidentiel-fixture/)
  assert.deepEqual(diagnostiquerPreparationPreview({ ...env, FR_PREVIEW_MODE: undefined }, configuration).refus,
    ['CIBLE_PREVIEW_ABSENTE'])
  assert.deepEqual(diagnostiquerPreparationPreview(env, { regions: ['iad1'] }).refus, ['CONFIGURATION_REGIONS_REFUSEE'])
  assert.deepEqual(diagnostiquerPreparationPreview({ ...env, FR_PREVIEW_SHA: undefined }, configuration).refus,
    ['FR_PREVIEW_SHA_ABSENT'])
  assert.deepEqual(diagnostiquerPreparationPreview(env, configuration), { origine, refus: [] })
})


test('le runtime refuse tickets absents, expirés, inversés ou destinés à un autre déploiement', async () => {
  const controle = { env, cible: cibleQualification, horloge: () => maintenant, mesurer: () => assert.fail(),
    lireBlob: () => assert.fail() }
  const traiter = creerQualificationPreview(controle)
  for (const demande of [requete('distinct', ''), requete('distinct', signer('court')),
    requete('distinct', signer('distinct', { deploiement: 'dpl_autre1234567' })),
    requete('distinct', signer('distinct', { expiration: maintenant })),
    requete('distinct', signer('distinct', { expiration: maintenant + 120_001 })),
    requete('court', signer('court'), { body: 'fichier utilisateur' }),
    new Request(origine + '/api/admin/documents', { method: 'POST' })]) {
    assert.equal((await traiter(demande)).status, 404)
  }
  const ferme = creerQualificationPreview({ ...controle, env: { ...env, VERCEL_DEPLOYMENT_ID: undefined } })
  assert.equal((await ferme(requete('blob', signer('blob')))).status, 404)
})

test('les autorisations valides ouvrent uniquement une mesure synthétique ou une lecture bornée par instance', async () => {
  let mesures = 0
  let lectures = 0
  const traiter = creerQualificationPreview({ env, cible: cibleQualification, horloge: () => maintenant,
    async mesurer(request) {
      assert.equal(request.body, null)
      mesures++
      return new Response(null, { status: 204 })
    },
    async lireBlob() { lectures++ }
  })
  const fluxVide = new ReadableStream({ start(flux) { flux.close() } })
  assert.equal((await traiter(requete('court', signer('court'), { body: fluxVide, duplex: 'half' }))).status, 204)
  assert.equal((await traiter(requete('court', signer('court')))).status, 409)
  assert.equal((await traiter(requete('blob', signer('blob')))).status, 200)
  assert.equal((await traiter(requete('blob', signer('blob')))).status, 409)
  assert.deepEqual([mesures, lectures], [1, 1])
})

test('les motifs serveur distinguent le 404 de ticket sans modifier le corps public', async () => {
  const refus = []
  const traiter = creerQualificationPreview({ env, cible: cibleQualification, horloge: () => maintenant,
    signalerRefus: code => refus.push(code), mesurer: () => assert.fail(), lireBlob: () => assert.fail() })
  const cas = [
    [requete('distinct', ''), 'TICKET_FORMAT'],
    [requete('distinct', signer('court')), 'TICKET_SIGNATURE'],
    [requete('distinct', signer('distinct', { expiration: maintenant })), 'TICKET_EXPIRE'],
    [requete('court', signer('court'), { body: 'fixture' }), 'CORPS_NON_VIDE']
  ]
  for (const [requeteTest, code] of cas) {
    const reponse = await traiter(requeteTest)
    assert.equal(reponse.status, 404)
    assert.deepEqual(await reponse.json(), { statut: 'INTROUVABLE' })
    assert.equal(refus.pop(), code)
  }
})

test('un bloc de z?ro octet est vide, mais un octet qui suit reste refus?', async () => {
  const refus = []
  const traiter = creerQualificationPreview({ env, cible: cibleQualification, horloge: () => maintenant,
    signalerRefus: code => refus.push(code), mesurer: async () => new Response(null, { status: 204 }),
    lireBlob: () => assert.fail() })
  const flux = avecOctet => new ReadableStream({ start(c) {
    c.enqueue(new Uint8Array())
    if (avecOctet) c.enqueue(Uint8Array.of(42))
    c.close()
  } })
  const envoyer = avecOctet => traiter(requete('court', signer('court'), { body: flux(avecOctet), duplex: 'half' }))
  assert.equal((await envoyer(true)).status, 404)
  assert.deepEqual(refus, ['CORPS_NON_VIDE'])
  assert.equal((await envoyer(false)).status, 204)
})

test('le diagnostic HTTP est borné et ne change pas la décision du garde', async () => {
  const { PassThrough, Writable } = await import('node:stream')
  const { creerEntreeNode } = await import('../../server/vercel/node.js')
  const diagnostics = []
  const traiter = creerQualificationPreview({ env, cible: cibleQualification, horloge: () => maintenant,
    signalerCorps: info => diagnostics.push(info),
    mesurer: async () => new Response(null, { status: 204 }), lireBlob: () => assert.fail() })
  const entree = creerEntreeNode({ origine, traiter, observerCorps: true })
  const appeler = async (contenu, longueur, invalide = false) => {
    const req = new PassThrough()
    req.method = 'POST'
    req.url = '/api/index?__peri_path=/api/mesurer-pdf/court'
    req.headers = { host: new URL(origine).host, origin: origine, 'sec-fetch-site': 'same-origin',
      'content-length': longueur, 'x-peri-qualification': invalide ? 'ticket-invalide' : signer('court') }
    req.complete = true
    if (contenu !== null) req.end(contenu)
    const morceaux = []
    const res = new Writable({ write(chunk, _, done) { morceaux.push(chunk); done() } })
    res.setHeader = () => {}
    res.writeHead = statut => { res.statut = statut; return res }
    await entree(req, res)
    return [res.statut, Buffer.concat(morceaux).toString()]
  }
  const refus = [404, '{"statut":"INTROUVABLE"}']
  assert.deepEqual(await appeler('secret-test', '11', true), refus)
  assert.equal(diagnostics.length, 0)
  assert.deepEqual(await appeler('secret-test', '11'), refus)
  assert.deepEqual(await appeler(null, '0'), refus)
  assert.deepEqual(await appeler('', '0'), [204, ''])
  assert.deepEqual(diagnostics.map(({ code, lecture, transport }) => [code, lecture, transport.cadre]),
    [['CORPS_NON_VIDE', 'OCTETS', 'POSITIF'], ['CORPS_DELAI', 'DELAI', 'ZERO']])
  for (const { transport } of diagnostics) {
    for (const phase of ['avant', 'apres', 'auRefus']) {
      assert.deepEqual(Object.keys(transport[phase]), ['complete', 'readableEnded', 'destroyed', 'aborted', 'readableDidRead', 'disturbed'])
      assert(Object.values(transport[phase]).every(valeur => typeof valeur === 'boolean'))
    }
  }
  assert.equal(JSON.stringify(diagnostics).includes('secret-test'), false)
})

test('la sonde HTTP partage le garde, isole les tickets et ne dispose d’aucun port métier', async () => {
  const { PassThrough, Writable } = await import('node:stream')
  const { creerEntreeNode } = await import('../../server/vercel/node.js')
  const path = '/api/qualification/sonde-http'
  const action = 'sonde-http'
  const ticket = signer(action)
  const refusPublic = '{"statut":"INTROUVABLE"}'
  const diagnostics = []
  const gardes = []
  let effets = 0
  const interdit = () => { effets++; assert.fail('port PDF ou Blob atteint') }
  const fixture = (seule = true) => creerQualificationPreview({
    env: { ...env, FR_PREVIEW_HTTP_ONLY: seule ? '1' : undefined }, cible: cibleQualification,
    horloge: () => maintenant, signalerRefus: code => gardes.push(code),
    signalerCorps: info => diagnostics.push(info), mesurer: interdit, lireBlob: interdit
  })
  const construire = (valeur, options) => new Request(origine + path, {
    method: 'POST', headers: { origin: origine, 'sec-fetch-site': 'same-origin', 'x-peri-qualification': valeur },
    ...options
  })
  const verifier = async (reponse, code, texte) => {
    assert.equal(reponse.status, code)
    assert.equal(await reponse.text(), texte)
  }
  const garde = fixture()
  for (const valeur of ['', 'invalide', signer('court'), signer('blob')]) {
    await verifier(await garde(construire(valeur)), 404, refusPublic)
  }
  for (const route of ['court', 'blob']) {
    await verifier(await garde(requete(route, ticket)), 404, refusPublic)
    await verifier(await garde(requete(route, signer(route))), 404, refusPublic)
    await verifier(await fixture(false)(requete(route, ticket)), 404, refusPublic)
  }
  await verifier(await fixture(false)(construire(ticket)), 404, refusPublic)
  assert.equal(diagnostics.length, 0)
  const flux = start => ({ body: new ReadableStream({ start }), duplex: 'half' })
  const vide = () => flux(c => { c.enqueue(new Uint8Array()); c.close() })
  const contenu = flux(c => { c.enqueue(new Uint8Array()); c.enqueue(Uint8Array.of(42)); c.close() })
  await verifier(await garde(construire(ticket, contenu)), 404, refusPublic)
  assert.equal(gardes.at(-1), 'CORPS_NON_VIDE')
  let annule = false
  const nonTermine = { body: new ReadableStream({ cancel() { annule = true } }), duplex: 'half' }
  await verifier(await garde(construire(ticket, nonTermine)), 404, refusPublic)
  assert.equal(gardes.at(-1), 'CORPS_DELAI')
  assert.equal(annule, true)
  const consommee = construire(ticket, { body: 'contenu deja lu' })
  await consommee.text()
  await verifier(await garde(consommee), 404, refusPublic)
  assert.equal(gardes.at(-1), 'CORPS_ETAT_INITIAL')
  await verifier(await garde(construire(ticket, vide())), 200, '{"statut":"SONDE_HTTP_OK"}')
  assert.equal(diagnostics.at(-1).blocVideObserve, true)
  assert.equal(diagnostics.at(-1).lecture, 'FIN')
  await verifier(await garde(construire(ticket)), 409, '{"statut":"QUALIFICATION_DEJA_ADMISE"}')

  for (const consomme of [false, true]) {
    const req = new PassThrough()
    req.method = 'POST'
    req.url = '/api/index?__peri_path=' + path
    req.headers = { host: new URL(origine).host, origin: origine, 'sec-fetch-site': 'same-origin',
      'content-length': consomme ? '1' : '0', 'x-peri-qualification': ticket }
    req.complete = true
    req.end(consomme ? 'X' : '')
    if (consomme) for await (const _ of req) { /* Consommation par un adaptateur en amont. */ }
    const chunks = []
    const res = new Writable({ write(chunk, _, done) { chunks.push(chunk); done() } })
    res.setHeader = () => {}
    res.writeHead = statut => { res.statut = statut; return res }
    await creerEntreeNode({ origine, traiter: fixture(), observerCorps: true })(req, res)
    assert.equal(res.statut, consomme ? 404 : 200)
    assert.equal(Buffer.concat(chunks).toString(), consomme ? refusPublic : '{"statut":"SONDE_HTTP_OK"}')
    assert.equal(diagnostics.at(-1).transport.avant.readableDidRead, consomme)
  }
  assert.equal(effets, 0)
  assert.equal(JSON.stringify(diagnostics).includes(ticket), false)
})

test('la fin de lecture ne dépend pas de la fermeture du côté inscriptible du transport', async () => {
  const { Duplex, Readable, Writable } = await import('node:stream')
  const { creerEntreeNode } = await import('../../server/vercel/node.js')
  const creerFlux = (bloc, termine = true) => new Duplex({
    read() {
      if (bloc) this.push(bloc)
      if (termine) this.push(null)
    },
    write(_bloc, _encodage, fait) { fait() }
  })
  const temoin = creerFlux(null)
  const lecteur = Readable.toWeb(temoin).getReader()
  const attente = lecteur.read()
  assert.equal(await Promise.race([attente, new Promise(ok => setTimeout(ok, 50, 'en attente'))]), 'en attente')
  assert.equal(temoin.readableEnded, true)
  assert.equal(temoin.writableFinished, false)
  await lecteur.cancel()
  await attente

  for (const [bloc, complete, termine, statut] of [
    [null, true, true, 200], [Buffer.of(42), true, true, 404], [null, false, true, 503], [null, true, false, 404]
  ]) {
    const req = creerFlux(bloc, termine)
    req.complete = complete
    req.url = '/api/index?__peri_path=/api/qualification/sonde-http'
    req.method = 'POST'
    req.headers = { host: new URL(origine).host, origin: origine, 'sec-fetch-site': 'same-origin',
      'content-length': bloc ? '1' : '0', 'x-peri-qualification': signer('sonde-http') }
    const traiter = creerQualificationPreview({ env: { ...env, FR_PREVIEW_HTTP_ONLY: '1' }, cible: cibleQualification,
      horloge: () => maintenant, mesurer: () => assert.fail(), lireBlob: () => assert.fail() })
    const res = new Writable({ write(_bloc, _encodage, fait) { fait() } })
    res.setHeader = () => {}
    res.writeHead = code => { res.statut = code; return res }
    try {
      await creerEntreeNode({ origine, traiter, observerCorps: true })(req, res)
      assert.equal(res.statut, statut)
      assert.equal(req.writableFinished, false)
    } finally { req.destroy() }
  }
})

test('le mode Blob refuse PDF, sonde, tickets croises et une seconde lecture sur la meme instance', async () => {
  const environnement = { ...env, FR_PREVIEW_MODE: 'qualification-blob' }
  let lectures = 0
  const ports = { cible: cibleQualification, lectureBlobSeule: true, horloge: () => maintenant,
    async lireBlob() { lectures++ }, mesurer: () => assert.fail('PDF atteint') }
  const traiter = creerQualificationPreview({ ...ports, env: environnement })
  const ferme = creerQualificationPreview({ ...ports, env: { ...environnement, FR_PREVIEW_HTTP_ONLY: '1' } })
  assert.equal((await ferme(requete('blob', signer('blob')))).status, 404)
  assert.equal((await traiter(requete('court', signer('court')))).status, 404)
  assert.equal((await traiter(requete('court', signer('blob')))).status, 404)
  assert.equal((await traiter(requete('blob', signer('court')))).status, 404)
  assert.equal((await traiter(requete('blob', signer('blob'), { body: 'contenu interdit' }))).status, 404)
  const resultat = await traiter(requete('blob', signer('blob')))
  assert.equal(resultat.status, 200)
  assert.deepEqual(await resultat.json(), { statut: 'LECTURE_BLOB_OK' })
  assert.equal((await traiter(requete('blob', signer('blob')))).status, 409)
  assert.equal(lectures, 1)
})

test('le build Blob atteste la branche specifique et conserve les PDF hors sortie statique', async () => {
  const { cibleQualificationBlob } = await import('../../server/vercel/cible-approuvee.js')
  const configuration = { regions: ['fra1'] }
  const build = { ...env, FR_PREVIEW_MODE: 'qualification-blob', VERCEL_GIT_COMMIT_REF: cibleQualificationBlob.branche }
  assert.equal(originePreparationPreview(build, configuration), origine)
  assert.equal(originePreparationPreview({ ...build, VERCEL_GIT_COMMIT_REF: cibleQualification.branche }, configuration), null)
  assert.equal(originePreparationPreview({ ...build, VERCEL_ENV: 'production' }, configuration), null)
})
