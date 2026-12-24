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
      assert.deepEqual(Object.keys(transport[phase]), ['complete', 'readableEnded', 'destroyed', 'aborted', 'readableDidRead'])
      assert(Object.values(transport[phase]).every(valeur => typeof valeur === 'boolean'))
    }
  }
  assert.equal(JSON.stringify(diagnostics).includes('secret-test'), false)
})
