import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { Socket } from 'node:net'
import { env } from 'node:process'
import { test, beforeEach } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { InterfaceRecette, ResultatSonde, interrogerService } from './interface.js'

// Échec explicite si une bibliothèque tente de sortir des doubles réseau.
Socket.prototype.connect = function () { throw new Error('Réseau sortant interdit dans cet essai') }

const hote = 'recette.example.invalid'
const cibleMutualisee = 'fixture-pooler.example.invalid'
const chaine = `postgresql://fr_recette_service:fixture@${cibleMutualisee}/neondb?sslmode=verify-full&channel_binding=require`
const jeton = 'vercel_blob_rw_fixtures_essai'
let storeSdk = 'fixtures'
let jetonSdk = jeton
const tracePg = []
let pannePg
let panneBlob
let objet
let numero
const traceBlob = []
let preuveInvisible

class ClientSimule {
  constructor(pid) {
    this.pid = pid
    this.transaction = null
    this.ligne = null
    this.connection = {
      stream: { encrypted: true, authorized: pannePg !== 'certificat', getProtocol: () => 'TLSv1.3' },
      emit(event, erreur) {
        assert.equal(event, 'error')
        throw erreur
      }
    }
  }

  _handleAuthSASL(message) { this.saslSession = { mechanism: message.mechanisms[0] } }
  _handleAuthSASLFinal() { if (pannePg !== 'signature') this.saslSession = null }
  _handleReadyForQuery() {}

  async query(sql, parametres) {
    const texte = sql.trim()
    tracePg.push({ pid: this.pid, texte, parametres })
    assert.notEqual(texte, 'COMMIT')
    if (texte === 'BEGIN' || texte === 'BEGIN READ ONLY') {
      assert.equal(this.transaction, null)
      this.transaction = texte
      return { rows: [] }
    }
    if (texte === 'ROLLBACK') {
      this.transaction = null
      this.ligne = null
      if (pannePg === 'rollback' && this.pid === 1 && tracePg.some(x => x.texte.startsWith('INSERT'))) {
        throw new Error('Délai de ROLLBACK')
      }
      return { rows: [] }
    }
    if (texte.startsWith('SET LOCAL')) {
      assert.equal(this.transaction, 'BEGIN')
      return { rows: [] }
    }
    if (texte.includes('pg_backend_pid')) {
      assert.equal(this.transaction, 'BEGIN READ ONLY')
      assert.match(texte, /FROM "user"/)
      return { rows: [{ pid: this.pid, identite: true, schema: pannePg !== 'schema', table_vide: true }] }
    }
    if (texte.endsWith('AS conforme')) {
      assert.equal(this.transaction, 'BEGIN')
      return { rows: [{ conforme: pannePg !== 'contexte' }] }
    }
    if (texte.startsWith('INSERT')) {
      assert.equal(this.transaction, 'BEGIN')
      assert.match(texte, /INSERT INTO app_auth\.verification/)
      assert.match(parametres[0], /^[0-9a-f-]{36}$/)
      assert.equal(parametres[1], `sonde-lot-03:${parametres[0]}`)
      if (pannePg === 'insert') throw new Error('Panne après envoi')
      this.ligne = parametres
      return { rowCount: 1 }
    }
    assert.match(texte, /WHERE id = \$1 AND identifier = \$2/)
    assert.equal(parametres.length, 2)
    if (this.transaction === 'BEGIN') {
      assert.deepEqual(parametres, this.ligne)
      return { rows: [{ presente: true }] }
    }
    assert.equal(this.transaction, null)
    preuveInvisible = this.pid
    return { rows: [{ presente: pannePg === 'residu' }] }
  }

  release(detruire) {
    assert.equal(detruire, true)
    tracePg.push({ pid: this.pid, texte: 'release' })
  }
}

class PoolSimule {
  constructor(options) {
    assert.equal(options.host, cibleMutualisee)
    assert.equal(options.user, 'fr_recette_service')
    assert.equal(options.database, 'neondb')
    assert.equal(options.ssl.rejectUnauthorized, true)
    assert.equal(options.enableChannelBinding, true)
    this.options = options
    this.compteur = 0
  }

  on(evenement) { assert.equal(evenement, 'error') }

  async connect() {
    const client = new this.options.Client(++this.compteur)
    tracePg.push({ pid: client.pid, texte: 'connect' })
    client._handleAuthSASL({
      mechanisms: [pannePg === 'sans-plus' ? 'SCRAM-SHA-256' : 'SCRAM-SHA-256-PLUS']
    })
    client._handleAuthSASLFinal({})
    client._handleReadyForQuery({})
    return client
  }

  async end() { tracePg.push({ texte: 'end' }) }
}

globalThis.pgLot03 = { Client: ClientSimule, Pool: PoolSimule }
globalThis.empreinteLot03 = algorithme => ({
  update(hoteDirect) {
    return {
      digest: encodage => hoteDirect === 'fixture.example.invalid'
        ? '315e2287f265000e2134159013fd410e1289caab1c427324f5d26a25404afd55'
        : createHash(algorithme).update(hoteDirect).digest(encodage)
    }
  }
})

registerHooks({
  resolve(specifier, contexte, suivre) {
    if (specifier === 'undici' && contexte.parentURL?.includes('/@vercel/blob/')) return {
      url: 'data:text/javascript,export const fetch = (...args) => globalThis.fetch(...args)', shortCircuit: true
    }
    if (specifier === 'pg') return {
      url: 'data:text/javascript,export default globalThis.pgLot03', shortCircuit: true
    }
    if (specifier === 'node:crypto' && contexte.parentURL?.endsWith('/api/recette-neon.js')) return {
      url: 'data:text/javascript,export const createHash = globalThis.empreinteLot03', shortCircuit: true
    }
    return suivre(specifier, contexte)
  }
})

// Toute requête HTTP reste dans ce double. Le SDK @vercel/blob reste réel.
globalThis.fetch = async (entree, options) => {
  const requete = new Request(entree, options)
  const url = new URL(requete.url)
  const auth = requete.headers.get('authorization')
  const condition = requete.headers.get('x-if-match')
  traceBlob.push({ methode: requete.method, auth, condition, url })
  const domaine = `${storeSdk.toLowerCase()}.private.blob.vercel-storage.com`
  assert(['vercel.com', domaine].includes(url.hostname))
  if (requete.method === 'GET') {
    assert.equal(url.hostname, domaine)
    if (!auth) return new Response(null, { status: 403 })
    assert.equal(auth, `Bearer ${jetonSdk}`)
    assert.equal(url.searchParams.get('cache'), '0')
    if (panneBlob === 'jeton-refuse') return new Response(null, { status: 403 })
    return objet ? new Response(objet.texte, { headers: { etag: objet.etag } })
      : new Response(null, { status: 404 })
  }
  assert.equal(auth, `Bearer ${jetonSdk}`)
  assert.equal(requete.headers.get('x-vercel-blob-store-id'), storeSdk)
  if (requete.method === 'PUT') {
    assert.equal(requete.headers.get('x-vercel-blob-access'), 'private')
    const pathname = url.searchParams.get('pathname')
    assert.match(pathname, /^sondes-lot-03\/[0-9a-f-]+\.txt$/)
    const texte = await requete.text()
    if (panneBlob === 'jeton-refuse') return Response.json({
      error: { code: 'forbidden', message: 'detail-synthetique-a-ne-pas-exposer' }
    }, { status: 403 })
    if (panneBlob === 'indisponible') return Response.json({
      error: { code: 'service_unavailable', message: 'detail-synthetique-a-ne-pas-exposer' }
    }, { status: 503 })
    if (condition && condition !== objet.etag) return Response.json({
      error: { code: 'precondition_failed', message: 'ETag périmé' }
    }, { status: 412 })
    objet = { texte, etag: `"${++numero}"`, pathname }
    if (panneBlob === 'reponse-perdue') throw new Error('Réponse perdue après écriture')
    return Response.json({
      url: `https://${domaine}/${pathname}`,
      pathname, etag: objet.etag
    })
  }
  assert.equal(requete.method, 'POST')
  assert.match(url.pathname, /\/delete$/)
  const corps = await requete.json()
  const pathname = traceBlob.findLast(requete => requete.methode === 'PUT').url.searchParams.get('pathname')
  assert.deepEqual(corps.urls, [`https://${domaine}/${pathname}`])
  if (panneBlob === 'nettoyage' || panneBlob === 'jeton-refuse') return Response.json({
    error: { code: 'forbidden', message: 'Suppression refusée' }
  }, { status: 403 })
  objet = null
  if (panneBlob === 'suppression-reponse-perdue') throw new Error('detail-synthetique-a-ne-pas-exposer')
  return Response.json({})
}

const { default: neon } = await import('../../api/recette-neon.js')
const { creerSondeBlob, default: sondeDeployee } = await import('../../api/recette-blob.js')
const blob = creerSondeBlob(createHash('sha256').update('fixtures').digest('hex'))

beforeEach(() => {
  Object.assign(env, {
    APP_ENV: 'recette', VERCEL_REGION: 'fra1', VERCEL_ENV: 'preview',
    VERCEL_GIT_COMMIT_REF: 'develop', VERCEL_BRANCH_URL: hote,
    DATABASE_URL: chaine, BLOB_RECETTE_READ_WRITE_TOKEN: jeton,
    BLOB_RECETTE_STORE_ID: 'store_fixtures', VERCEL_BLOB_RETRIES: '0',
    BLOB_READ_WRITE_TOKEN: 'source-de-repli-interdite'
  })
  for (const nom of ['VERCEL_BLOB_API_URL', 'NEXT_PUBLIC_VERCEL_BLOB_API_URL',
    'VERCEL_BLOB_PROXY_THROUGH_ALTERNATIVE_API', 'NEXT_PUBLIC_VERCEL_BLOB_PROXY_THROUGH_ALTERNATIVE_API']) delete env[nom]
  tracePg.length = 0
  traceBlob.length = 0
  storeSdk = 'fixtures'
  jetonSdk = jeton
  pannePg = panneBlob = objet = preuveInvisible = null
  numero = 0
})

async function appeler(handler, remplacement = {}) {
  const res = {
    entetes: {}, setHeader(nom, valeur) { this.entetes[nom] = valeur },
    status(code) { this.code = code; return this },
    json(corps) { this.corps = corps; return this }
  }
  await handler({ method: 'POST', headers: { host: hote, origin: `https://${hote}` }, ...remplacement }, res)
  assert.equal(res.entetes['Cache-Control'], 'no-store')
  return res
}

test('la garde refuse toutes les cibles hors recette avant un appel fournisseur', async () => {
  for (const [cle, valeur] of Object.entries({
    VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'feature/exemple', APP_ENV: ''
  })) {
    const precedente = env[cle]
    env[cle] = valeur
    for (const handler of [neon, blob]) assert.equal((await appeler(handler)).code, 404)
    env[cle] = precedente
  }
  for (const handler of [neon, blob]) {
    assert.equal((await appeler(handler, { method: 'GET' })).code, 405)
    assert.equal((await appeler(handler, { headers: { host: hote } })).code, 403)
    assert.equal((await appeler(handler, { headers: { host: hote, origin: 'https://autre.invalid' } })).code, 403)
    env.VERCEL_REGION = 'iad1'
    assert.equal((await appeler(handler)).corps.statut, 'REGION_INATTENDUE')
    env.VERCEL_REGION = 'fra1'
  }
  assert.deepEqual(tracePg, [])
  assert.deepEqual(traceBlob, [])
})

test('l’URL unique du déploiement est refusée par les deux sondes avant accès fournisseur', async () => {
  const deploiement = 'deploiement-unique.example.invalid'
  const precedente = env.VERCEL_URL
  env.VERCEL_URL = deploiement
  try {
    for (const handler of [neon, blob]) {
      for (const headers of [
        { host: deploiement, origin: `https://${deploiement}`, 'x-forwarded-host': deploiement },
        { host: deploiement, origin: `https://${hote}`, 'x-forwarded-host': hote },
        { host: hote, origin: `https://${deploiement}`, 'x-vercel-deployment-url': deploiement }
      ]) {
        const refus = await appeler(handler, { headers })
        assert.equal(refus.code, 403)
        assert.deepEqual(refus.corps, { statut: 'ORIGINE_REFUSEE' })
      }
    }
    assert.deepEqual(tracePg, [])
    assert.deepEqual(traceBlob, [])
    const reponse = await appeler(neon, { headers: {
      host: hote, origin: `https://${hote}`, 'x-forwarded-host': hote, 'x-vercel-deployment-url': deploiement
    } })
    assert.equal(reponse.code, 200)
  } finally {
    if (precedente === undefined) delete env.VERCEL_URL
    else env.VERCEL_URL = precedente
  }
})

test('Neon refuse les URL inattendues avant de créer le pool', async () => {
  for (const url of [chaine.replace(cibleMutualisee, 'autre-pooler.example.invalid'),
    chaine.replace('-pooler', ''), chaine.replace('verify-full', 'require'),
    chaine.replace('channel_binding=require', 'channel_binding=disable'),
    chaine + '&options=autre', chaine.replace('fr_recette_service', 'neondb_owner')]) {
    env.DATABASE_URL = url
    assert.equal((await appeler(neon)).corps.statut, 'DATABASE_URL_INATTENDUE')
  }
  delete env.DATABASE_URL
  assert.equal((await appeler(neon)).corps.statut, 'DATABASE_URL_ABSENTE')
  assert.deepEqual(tracePg, [])
})

test('Neon écrit, lit puis annule la ligne; un deuxième client constate son absence', async () => {
  delete env.BLOB_RECETTE_READ_WRITE_TOKEN
  const resultat = await appeler(neon)
  assert.deepEqual(resultat.corps, { statut: 'OK', region: 'fra1', tls: ['TLSv1.3'],
    scram: 'SCRAM-SHA-256-PLUS', transactions: 4, backends: 2, ecritureAnnulee: true })
  const écritures = tracePg.filter(x => x.texte.startsWith('INSERT'))
  assert.equal(écritures.length, 1)
  assert.notEqual(écritures[0].pid, preuveInvisible)
  assert.equal(tracePg.filter(x => x.texte === 'ROLLBACK').length, 5)
  assert.deepEqual(tracePg.slice(-3).map(x => x.texte), ['release', 'release', 'end'])
  assert.deepEqual(traceBlob, [])
})

test('Neon ferme le pool sur les erreurs TLS, SCRAM, SQL et de nettoyage', async () => {
  for (const panne of ['certificat', 'sans-plus', 'signature', 'schema', 'contexte', 'insert', 'rollback', 'residu']) {
    tracePg.length = 0
    pannePg = panne
    const resultat = await appeler(neon)
    assert.equal(resultat.code, 503)
    assert.equal(tracePg.at(-1).texte, 'end')
    if (['certificat', 'sans-plus', 'signature', 'schema', 'contexte'].includes(panne)) {
      assert(!tracePg.some(x => x.texte.startsWith('INSERT')))
    }
    if (['insert', 'rollback'].includes(panne)) {
      assert(tracePg.slice(tracePg.findIndex(x => x.texte.startsWith('INSERT')))
        .some(x => x.texte === 'ROLLBACK'))
    }
  }
})

test('Blob refuse le jeton absent, un autre store et une API alternative avant tout fetch', async () => {
  delete env.BLOB_RECETTE_READ_WRITE_TOKEN
  assert.equal((await appeler(blob)).corps.statut, 'JETON_BLOB_ABSENT')
  env.BLOB_RECETTE_READ_WRITE_TOKEN = jeton
  env.BLOB_RECETTE_STORE_ID = 'store_autre'
  assert.equal((await appeler(blob)).corps.statut, 'CIBLE_BLOB_NON_APPROUVEE')
  env.BLOB_RECETTE_STORE_ID = 'store_fixtures'
  env.VERCEL_BLOB_API_URL = 'https://autre.invalid'
  assert.equal((await appeler(blob)).corps.statut, 'API_BLOB_ALTERNATIVE_REFUSEE')
  assert.deepEqual(traceBlob, [])
})

test('Blob exige la référence indépendante et conserve la casse du quatrième segment', async () => {
  const cible = 'FixtureMixte'
  const nominal = creerSondeBlob(createHash('sha256').update(cible).digest('hex'))
  for (const [store, token, statut] of [
    ['store_AutreFixture', 'vercel_blob_rw_AutreFixture_fictif', 'CIBLE_BLOB_NON_APPROUVEE'],
    ['store_fixturemixte', 'vercel_blob_rw_FixtureMixte_fictif', 'CIBLE_BLOB_NON_APPROUVEE'],
    ['store_FixtureMixte', 'vercel_blob_rw_fixturemixte_fictif', 'STORE_BLOB_INATTENDU'],
    ['FixtureMixte', 'vercel_blob_rw_AutreFixture_fictif', 'STORE_BLOB_INATTENDU'],
    ['FixtureMixte', 'vercel_blob_rw_FixtureMixte_', 'STRUCTURE_JETON_BLOB_INATTENDUE'],
    ['store_store_FixtureMixte', 'vercel_blob_rw_FixtureMixte_fictif', 'CONFIGURATION_BLOB_ABSENTE']
  ]) {
    env.BLOB_RECETTE_STORE_ID = store
    env.BLOB_RECETTE_READ_WRITE_TOKEN = token
    const refus = await appeler(nominal)
    assert.equal(refus.code, 503)
    assert.deepEqual(refus.corps, { statut })
    assert.deepEqual(traceBlob, [])
  }
  env.BLOB_RECETTE_STORE_ID = 'store_fixtures'
  env.BLOB_RECETTE_READ_WRITE_TOKEN = jeton
  assert.deepEqual((await appeler(sondeDeployee)).corps, { statut: 'CIBLE_BLOB_NON_APPROUVEE' })
  assert.deepEqual(traceBlob, [])
})

test('Blob accepte les deux formats de l’identifiant épinglé', async () => {
  env.BLOB_RECETTE_STORE_ID = 'fixtures'
  assert.equal((await appeler(blob)).code, 200)
  env.BLOB_RECETTE_STORE_ID = 'store_fixtures'
  assert.equal((await appeler(blob)).code, 200)
})

test('le SDK installé transmet la casse exacte à l’API et utilise le nom DNS canonique', async () => {
  const manifeste = JSON.parse(readFileSync(new URL('../../node_modules/@vercel/blob/package.json', import.meta.url), 'utf8'))
  assert.equal(manifeste.version, '2.4.0')
  storeSdk = 'FixtureMixte'
  jetonSdk = 'vercel_blob_rw_FixtureMixte_essai'
  const nominal = creerSondeBlob(createHash('sha256').update(storeSdk).digest('hex'))
  env.BLOB_RECETTE_READ_WRITE_TOKEN = jetonSdk
  env.BLOB_RECETTE_STORE_ID = 'store_' + storeSdk
  assert.equal((await appeler(nominal)).code, 200)
  assert(traceBlob.some(trace => trace.url.hostname === 'fixturemixte.private.blob.vercel-storage.com'))
})

test('le SDK transmet le suffixe Bearer opaque sans modifier le jeton ou le store', async () => {
  for (const suffixe of ['fixture_a_b', 'fixture.test', 'fixture+test', 'fixture/test', 'fixture~test', 'fixture=', 'fixture==']) {
    jetonSdk = 'vercel_blob_rw_fixtures_' + suffixe
    env.BLOB_RECETTE_READ_WRITE_TOKEN = jetonSdk
    const resultat = await appeler(blob)
    assert.equal(resultat.code, 200)
    assert.equal(resultat.corps.objetSupprime, true)
  }
})

test('seule la sonde de recette renvoie la catégorie de refus sans aucune donnée du jeton', async () => {
  for (const [token, statut] of [
    [undefined, 'JETON_BLOB_ABSENT'],
    ['', 'JETON_BLOB_ABSENT'],
    [' \t\r\n', 'JETON_BLOB_ABSENT'],
    ['vercel_blob_client_fixtures_fixture', 'PREFIXE_JETON_BLOB_INATTENDU'],
    ['autre_blob_rw_fixtures_fixture', 'PREFIXE_JETON_BLOB_INATTENDU'],
    ['jeton.oidc.fictif', 'PREFIXE_JETON_BLOB_INATTENDU'],
    ['vercel_blob_rw_', 'STRUCTURE_JETON_BLOB_INATTENDUE'],
    ['vercel_blob_rw__fixture', 'STRUCTURE_JETON_BLOB_INATTENDUE'],
    ['vercel_blob_rw_fixtures', 'STRUCTURE_JETON_BLOB_INATTENDUE'],
    ['vercel_blob_rw_fixtures_', 'STRUCTURE_JETON_BLOB_INATTENDUE'],
    ['vercel_blob_rw_Fix-ture_fixture', 'STRUCTURE_JETON_BLOB_INATTENDUE'],
    ['"vercel_blob_rw_fixtures_fixture"', 'JETON_BLOB_GUILLEMETS'],
    ["'vercel_blob_rw_fixtures_fixture'", 'JETON_BLOB_GUILLEMETS'],
    ['vercel_blob_rw_fixtures_fic"ture', 'JETON_BLOB_GUILLEMETS'],
    [' vercel_blob_rw_fixtures_fixture', 'JETON_BLOB_BLANCS'],
    ['vercel_blob_rw_fixtures_fixture\r\n', 'JETON_BLOB_BLANCS'],
    ['vercel_blob_rw_fixtures_fic ture', 'JETON_BLOB_BLANCS'],
    ['vercel_blob_rw_fixtures_fic\tture', 'JETON_BLOB_BLANCS'],
    ['vercel_blob_rw_fixtures_fic\r\nture', 'JETON_BLOB_BLANCS'],
    ['vercel_blob_rw_fixtures_fic\u00a0ture', 'JETON_BLOB_BLANCS'],
    ['vercel_blob_rw_fixtures_=fixture', 'SUFFIXE_JETON_BLOB_INATTENDU'],
    ['vercel_blob_rw_fixtures_fic=ture', 'SUFFIXE_JETON_BLOB_INATTENDU'],
    ['vercel_blob_rw_fixtures_fixture==_extra', 'SUFFIXE_JETON_BLOB_INATTENDU'],
    ['vercel_blob_rw_fixtures_fic%ture', 'SUFFIXE_JETON_BLOB_INATTENDU'],
    ['vercel_blob_rw_fixtures_=', 'SUFFIXE_JETON_BLOB_INATTENDU']
  ]) {
    if (token === undefined) delete env.BLOB_RECETTE_READ_WRITE_TOKEN
    else env.BLOB_RECETTE_READ_WRITE_TOKEN = token
    const refus = await appeler(blob)
    assert.equal(refus.code, 503)
    assert.deepEqual(refus.corps, { statut })
    assert.deepEqual(traceBlob, [])
  }
})

test('le vrai SDK Blob envoie le jeton explicite, le cache désactivé et les deux écritures conditionnelles', async () => {
  delete env.DATABASE_URL
  const resultat = await appeler(blob)
  assert.equal(resultat.code, 200, JSON.stringify(resultat.corps))
  assert.equal(resultat.corps.refusAnonyme, 403)
  assert.equal(resultat.corps.conflitETag, 412)
  assert.equal(resultat.corps.objetSupprime, true)
  assert.match(resultat.corps.document.texte, /^Sonde lot 03, version 2[AB]$/)
  assert.equal(objet, null)
  assert.deepEqual(traceBlob.filter(x => x.condition).map(x => x.condition), ['"1"', '"1"'])
  assert.equal(traceBlob.filter(x => x.auth === null).length, 1)
  assert.deepEqual(traceBlob.slice(-2).map(x => x.methode), ['POST', 'GET'])
  assert.deepEqual(tracePg, [])
})

test('Blob nettoie après une réponse perdue et signale un nettoyage refusé', async () => {
  panneBlob = 'reponse-perdue'
  const perte = await appeler(blob)
  assert.equal(perte.code, 503)
  assert.deepEqual(perte.corps, { statut: 'SONDE_BLOB_ECHOUEE' })
  assert.equal(objet, null)
  assert.deepEqual(traceBlob.map(x => x.methode), ['PUT', 'POST', 'GET'])
  traceBlob.length = 0
  storeSdk = 'fixtures'
  jetonSdk = jeton
  panneBlob = 'nettoyage'
  const refus = await appeler(blob)
  assert.equal(refus.code, 503)
  assert.deepEqual(refus.corps, { statut: 'NETTOYAGE_BLOB_A_VERIFIER' })
  assert(objet)
})

test('le premier PUT refusé reste identifiable même si le nettoyage échoue', async t => {
  const traces = ['log', 'error', 'warn', 'debug'].map(nom => t.mock.method(console, nom, () => {}))
  panneBlob = 'jeton-refuse'
  const refus = await appeler(blob)
  assert.equal(refus.code, 503)
  assert.deepEqual(refus.corps, { statut: 'ACCES_BLOB_REFUSE_NETTOYAGE_NON_CONFIRME' })
  assert.deepEqual(traceBlob.map(x => x.methode), ['PUT', 'POST', 'GET'])
  assert.equal(objet, null)
  for (const trace of traces) assert.equal(trace.mock.callCount(), 0)
})

test('la politique exige zéro relance et borne un 503 fournisseur à un seul PUT', async () => {
  for (const valeur of [undefined, '', '00', '10']) {
    if (valeur === undefined) delete env.VERCEL_BLOB_RETRIES
    else env.VERCEL_BLOB_RETRIES = valeur
    const refus = await appeler(blob)
    assert.equal(refus.code, 503)
    assert.deepEqual(refus.corps, { statut: 'POLITIQUE_REJEU_BLOB_INVALIDE' })
    assert.deepEqual(traceBlob, [])
  }

  env.VERCEL_BLOB_RETRIES = '0'
  panneBlob = 'indisponible'
  const resultat = await appeler(blob)
  assert.equal(resultat.code, 503)
  assert.deepEqual(resultat.corps, { statut: 'SONDE_BLOB_ECHOUEE' })
  assert.deepEqual(traceBlob.map(x => x.methode), ['PUT', 'POST', 'GET'])
})

test('une suppression réussie dont la réponse est perdue est confirmée à l’origine', async () => {
  panneBlob = 'suppression-reponse-perdue'
  const resultat = await appeler(blob)
  assert.equal(resultat.code, 200)
  assert.equal(resultat.corps.objetSupprime, true)
  assert.deepEqual(traceBlob.map(x => x.methode), ['PUT', 'GET', 'GET', 'PUT', 'PUT', 'GET', 'POST', 'GET'])
})

test('React affiche le document synthétique malgré une panne Neon et conserve un état indépendant', async () => {
  const entree = { titre: 'Document synthétique', texte: '<script>Exemple</script>' }
  const requete = async service => {
    if (service === 'neon') throw new Error('Panne simulée')
    return { statut: 'OK', document: entree }
  }
  const [etatNeon, etatBlob] = await Promise.all(['neon', 'blob'].map(s => interrogerService(s, requete)))
  assert.deepEqual(etatNeon, { statut: 'erreur' })
  const html = renderToStaticMarkup(createElement(ResultatSonde, { service: 'blob', resultat: etatBlob }))
  assert.match(html, /Document synthétique/)
  assert.match(html, /&lt;script&gt;/)
  assert.doesNotMatch(html, /<script>/)
  assert.match(renderToStaticMarkup(createElement(InterfaceRecette, { requete })), /Contrôler Neon/)
  assert.deepEqual(await interrogerService('blob', async () => ({ statut: 'OK' })), { statut: 'erreur' })
  assert.deepEqual(await interrogerService('neon', async () => ({ statut: 'OK' })), {
    statut: 'ok', document: undefined
  })
})
