import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { registerHooks } from 'node:module'
import { Socket } from 'node:net'
import { test } from 'node:test'
import { catalogueVide } from '../../server/documents/catalogue.js'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { id, maintenant } from './fixtures.mjs'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
registerHooks({
  resolve(specifier, contexte, suivre) {
    if (specifier === 'undici' && contexte.parentURL?.includes('/@vercel/blob/')) {
      return { url: 'data:text/javascript,export const fetch = (...args) => globalThis.fetch(...args)', shortCircuit: true }
    }
    if (specifier === './stores-blob-approuves.js' && contexte.parentURL?.endsWith('?fixture')) {
      return { url: 'data:text/javascript,export const STORES_BLOB_APPROUVES = Object.freeze({recette:"FixTures"})', shortCircuit: true }
    }
    return suivre(specifier, contexte)
  }
})

const { getPayloadFromClientToken } = await import('@vercel/blob/client')
const { creerOuvertureBlobLivraison, ouvrirStockageBlob: ouvrirReel } = await import('../../server/documents/adaptateur-blob.js')
const { ouvrirStockageBlob: ouvrir } = await import('../../server/documents/adaptateur-blob.js?fixture')
const jeton = 'vercel_blob_rw_FixTures_exemple-synthetique'
const config = { environnement: 'recette', storeId: 'store_FixTures', token: jeton }
const origine = 'https://fixtures.private.blob.vercel-storage.com'
const origineSdk = 'https://FixTures.private.blob.vercel-storage.com'
const chemin = cheminFichier(id(1), id(2))

test('le registre livré ferme l’adaptateur et les variables cohérentes étrangères ne déclenchent aucun transport', () => {
  let appels = 0
  globalThis.fetch = () => { appels++; throw new Error('APPEL_INTERDIT') }
  assert.throws(() => ouvrirReel(config), { code: 'CIBLE_BLOB_REFUSEE' })
  assert.throws(() => ouvrir({ ...config, storeId: 'autre', token: 'vercel_blob_rw_autre_exemple-test',
    storesApprouves: { recette: 'autre' } }), { code: 'CIBLE_BLOB_REFUSEE' })
  assert.equal(appels, 0)
})

test('le SDK 2.4.0 signe la réservation et authentifie seulement le retour du store approuvé hors réseau', async () => {
  let appels = 0
  globalThis.fetch = () => { appels++; throw new Error('APPEL_INTERDIT') }
  const port = ouvrir(config)
  const validUntil = Date.now() + 60_000
  const attendues = { pathname: chemin, allowedContentTypes: ['application/pdf'], maximumSizeInBytes: 5_000_000,
    validUntil, addRandomSuffix: false, allowOverwrite: false }
  const autorisation = await port.emettreAutorisationDepotDirect({ ...attendues, access: 'private' })
  assert.deepEqual(getPayloadFromClientToken(autorisation), attendues)
  await assert.rejects(port.emettreAutorisationDepotDirect({ ...attendues, access: 'private', allowOverwrite: true }),
    { code: 'RESERVATION_INVALIDE' })

  const operationId = id(4)
  const callbackUrl = 'https://recette.example.invalid/api/documents/retour-depot-direct'
  const avecRetour = await port.emettreAutorisationDepotDirect({ ...attendues, operationId, access: 'private' }, callbackUrl)
  assert.deepEqual(getPayloadFromClientToken(avecRetour).onUploadCompleted, { callbackUrl, tokenPayload: operationId })
  const retour = { type: 'blob.upload-completed', payload: {
    blob: { pathname: chemin, url: origineSdk + '/' + chemin }, tokenPayload: operationId
  } }
  const signer = body => createHmac('sha256', jeton).update(JSON.stringify(body)).digest('hex')
  const requete = signature => new Request('https://recette.example.invalid/depot', {
    method: 'POST', headers: { 'x-vercel-signature': signature }
  })
  assert.deepEqual(await port.authentifierRetourDepotDirect({ request: requete(signer(retour)), body: retour }), { pathname: chemin, operationId })
  assert.equal(await port.authentifierRetourDepotDirect({ request: requete('0'.repeat(64)), body: retour }), null)
  const etranger = structuredClone(retour)
  etranger.payload.blob.url = 'https://etranger.invalid/' + chemin
  assert.equal(await port.authentifierRetourDepotDirect({ request: requete(signer(etranger)), body: etranger }), null)
  assert.equal(appels, 0)
})

test('le SDK transmet une plage à l’origine et le port refuse une réponse complète ou divergente', async () => {
  const etag = '"fixture-plage"'
  const attendu = { etag, sizeBytes: 6, mediaType: 'application/pdf' }
  let mode = 'partiel'
  globalThis.fetch = async (entree, options) => {
    const requete = new Request(entree, options)
    assert.equal(new URL(requete.url).origin, origine)
    assert.equal(new URL(requete.url).searchParams.get('cache'), '0')
    assert.equal(requete.headers.get('range'), 'bytes=1-2')
    assert.equal(requete.headers.get('if-match'), etag)
    const headers = { etag, 'content-type': attendu.mediaType, 'last-modified': new Date(maintenant).toUTCString() }
    if (mode === 'complet') return new Response('abcdef', { headers: { ...headers, 'content-length': '6' } })
    return new Response('bc', { status: 206, headers: { ...headers, 'content-length': '2',
      'content-range': mode === 'partiel' ? 'bytes 1-2/6' : 'bytes 2-3/6' } })
  }
  const port = ouvrir(config)
  const intervalle = { debut: 1, fin: 2 }
  assert.equal((await port.lirePlageFichier(chemin, attendu, intervalle)).toString(), 'bc')
  mode = 'complet'
  await assert.rejects(port.lirePlageFichier(chemin, attendu, intervalle), { code: 'OBJET_MODIFIE' })
  mode = 'inexact'
  await assert.rejects(port.lirePlageFichier(chemin, attendu, intervalle), { code: 'OBJET_MODIFIE' })
})

test('le SDK lit à l’origine et envoie les ETag de mutation et de suppression', async t => {
  const ancienneValeur = process.env.VERCEL_BLOB_RETRIES
  t.after(() => {
    if (ancienneValeur === undefined) delete process.env.VERCEL_BLOB_RETRIES
    else process.env.VERCEL_BLOB_RETRIES = ancienneValeur
  })
  process.env.VERCEL_BLOB_RETRIES = '0'
  const appels = []
  const objets = new Map([['catalogue/v1.json', {
    corps: JSON.stringify(catalogueVide(maintenant)), type: 'application/json', etag: '"catalogue-1"'
  }]])
  let perdreReponse = false
  globalThis.fetch = async (entree, options) => {
    const requete = new Request(entree, options)
    const url = new URL(requete.url)
    appels.push([requete.method, url.hostname])
    assert.equal(requete.headers.get('authorization'), 'Bearer ' + jeton)
    if (url.origin === origine) {
      assert.equal(url.searchParams.get('cache'), '0')
      const objet = objets.get(url.pathname.slice(1))
      if (!objet) return new Response(null, { status: 404 })
      return new Response(objet.corps, { headers: { 'content-type': objet.type, etag: objet.etag,
        'content-length': String(new TextEncoder().encode(objet.corps).length), 'last-modified': new Date(maintenant).toUTCString() } })
    }
    assert.equal(url.hostname, 'vercel.com')
    const condition = requete.headers.get('x-if-match')
    const conflit = () => Response.json({ error: { code: 'precondition_failed', message: 'Fixture' } }, { status: 412 })
    if (requete.method === 'PUT') {
      const pathname = url.searchParams.get('pathname')
      const precedent = objets.get(pathname)
      assert.equal(requete.headers.get('x-vercel-blob-access'), 'private')
      if (pathname === 'catalogue/v1.json') {
        if (condition !== precedent.etag) return conflit()
      } else {
        assert.equal(pathname, chemin)
        assert(!precedent)
        assert.equal(requete.headers.get('x-allow-overwrite'), '0')
      }
      const etag = '"nouveau"'
      objets.set(pathname, { corps: await requete.text(), etag, type: pathname === chemin ? 'application/pdf' : 'application/json' })
      if (perdreReponse) throw new Error('TRANSPORT_SYNTHETIQUE')
      return Response.json({ pathname, etag, url: origineSdk + '/' + pathname })
    }
    if (requete.method === 'GET' && url.searchParams.has('url')) {
      assert.equal(url.searchParams.get('url'), chemin)
      return Response.json({ pathname: chemin, url: origineSdk + '/' + chemin, etag: '"nouveau"', uploadedAt: maintenant })
    }
    if (requete.method === 'GET') {
      assert.equal(url.searchParams.get('prefix'), 'fichiers/')
      return Response.json({ hasMore: false, blobs: [{
        pathname: chemin, url: origine + '/' + chemin, etag: '"nouveau"', uploadedAt: maintenant
      }] })
    }
    assert.deepEqual((await requete.json()).urls, [origine + '/' + chemin])
    if (condition !== objets.get(chemin)?.etag) return conflit()
    objets.delete(chemin)
    if (perdreReponse) throw new Error('TRANSPORT_SYNTHETIQUE')
    return Response.json({})
  }
  const stockage = ouvrir(config)
  const { catalogue, etag } = await stockage.lireCatalogue()
  assert.equal(etag, '"catalogue-1"')
  await assert.rejects(stockage.ecrireCatalogue(catalogue, { ifMatch: '"perime"' }), { code: 'ETAG_CONFLIT' })
  perdreReponse = true
  const avantPerte = appels.length
  await assert.rejects(stockage.ecrireCatalogue(catalogue, { ifMatch: etag }), { code: 'ECRITURE_INCERTAINE' })
  assert.deepEqual(appels.slice(avantPerte).map(([methode]) => methode), ['PUT'])
  perdreReponse = false
  assert.equal((await stockage.lireCatalogue()).etag, '"nouveau"')
  const avant = appels.length
  await assert.rejects(stockage.ecrireCatalogue(catalogue), { code: 'ETAG_BLOB_INVALIDE' })
  await assert.rejects(stockage.supprimerFichier(chemin), { code: 'ETAG_BLOB_INVALIDE' })
  await assert.rejects(stockage.lireFichier('https://autre.invalid', { etag }), { code: 'CHEMIN_FICHIER_INVALIDE' })
  assert.equal(appels.length, avant)
  const meta = await stockage.deposerFichier(chemin, new TextEncoder().encode('octets synthétiques'), 'application/pdf')
  assert.equal(await new Response(await stockage.lireFichier(chemin, meta)).text(), 'octets synthétiques')
  await assert.rejects(stockage.lireFichier(chemin, { ...meta, etag }), { code: 'OBJET_MODIFIE' })
  assert.deepEqual(await stockage.verifierDepot(chemin, meta), { ...meta, createdAt: new Date(maintenant).toISOString() })
  await assert.rejects(stockage.verifierDepot(chemin, { ...meta, sha256: '0'.repeat(64) }), { code: 'OBJET_MODIFIE' })
  assert.deepEqual(await stockage.listerFichiers({ prefixe: 'fichiers/', curseur: null, limite: 10 }),
    { objets: [{ pathname: chemin, etag: meta.etag, createdAt: new Date(maintenant).toISOString() }], suivant: null })
  await assert.rejects(stockage.supprimerFichier(chemin, { ifMatch: etag }), { code: 'OBJET_MODIFIE' })
  perdreReponse = true
  assert.deepEqual(await stockage.supprimerFichier(chemin, { ifMatch: meta.etag }), { etat: 'supprime' })
  perdreReponse = false
  assert.deepEqual(appels.slice(-2).map(([methode]) => methode), ['POST', 'GET'])
  const avantRefus = appels.length
  process.env.VERCEL_BLOB_RETRIES = '1'
  await assert.rejects(stockage.ecrireCatalogue(catalogue, { ifMatch: etag }), { code: 'POLITIQUE_REJEU_BLOB_INVALIDE' })
  assert.equal(appels.length, avantRefus)
})

test('le SDK demande le catalogue sans compression et un ETag faible reste refusé', async () => {
  const etag = '"catalogue-identite"'
  const catalogue = catalogueVide(maintenant)
  let forceFaible = true
  globalThis.fetch = async (entree, options) => {
    const requete = new Request(entree, options)
    assert.equal(new URL(requete.url).pathname, '/catalogue/v1.json')
    assert.equal(new URL(requete.url).searchParams.get('cache'), '0')
    assert.equal(requete.headers.get('accept-encoding'), 'identity')
    return Response.json(catalogue, { headers: { etag: forceFaible ? 'W/' + etag : etag } })
  }
  const stockage = ouvrir(config)
  await assert.rejects(stockage.lireCatalogue(), { code: 'CATALOGUE_INVALIDE' })
  forceFaible = false
  assert.deepEqual(await stockage.lireCatalogue(), { etag, catalogue })
})

test('le réglage 0 désactive retries de list et de mutation, get privé reste direct', async t => {
  const { get, list } = await import('@vercel/blob')
  const ancienneValeur = process.env.VERCEL_BLOB_RETRIES
  t.after(() => {
    if (ancienneValeur === undefined) delete process.env.VERCEL_BLOB_RETRIES
    else process.env.VERCEL_BLOB_RETRIES = ancienneValeur
  })
  let essais = []
  globalThis.fetch = async (entree, options) => {
    const requete = new Request(entree, options)
    essais.push(requete.headers.get('x-api-blob-request-attempt'))
    if (essais.length === 1) {
      return Response.json({ error: { code: 'service_unavailable', message: 'Fixture transitoire' } }, { status: 503 })
    }
    return Response.json({ hasMore: false, blobs: [] })
  }
  process.env.VERCEL_BLOB_RETRIES = '0'
  await assert.rejects(list({ token: jeton, prefix: 'fichiers/' }))
  assert.deepEqual(essais, ['0'])
  essais = []
  process.env.VERCEL_BLOB_RETRIES = '1'
  await list({ token: jeton, prefix: 'fichiers/' })
  assert.deepEqual(essais, ['0', '1'])
  essais = []
  await assert.rejects(get(chemin, { token: jeton, access: 'private', useCache: false }))
  assert.deepEqual(essais, [null])
})


test('la livraison accepte les variations de casse du seul nom d\u2019h\u00f4te dans une r\u00e9ponse SDK', async () => {
  const cible = { livraison: true, environnement: 'recette', storeId: config.storeId, prefixe: 'qualification/livraison-20261229/' }
  const pathname = cible.prefixe + 'catalogue/v1.json'
  const url = origineSdk + '/' + pathname
  let retour = url
  let cheminRenvoye = pathname
  const stockage = creerOuvertureBlobLivraison(cible, {
    async get(cheminDemande) {
      assert.equal(cheminDemande, pathname)
      return {
        statusCode: 200,
        blob: { url: retour, pathname: cheminRenvoye, etag: '"catalogue"' },
        stream: new Response(JSON.stringify(catalogueVide(maintenant))).body,
      }
    },
  }, { VERCEL_BLOB_RETRIES: '0' })({ ...cible, token: jeton })

  for (const hote of [origine, origineSdk, 'https://FIXTURES.PRIVATE.BLOB.VERCEL-STORAGE.COM']) {
    retour = hote + '/' + pathname
    assert.equal((await stockage.lireCatalogue()).etag, '"catalogue"')
  }
  for (const invalide of [
    url.replace('https:', 'http:'),
    url.replace('https:', 'HTTPS:'),
    url.replace('FixTures', 'autre'),
    url.replace('.private.', '.public.'),
    url.replace('.com/', '.com.invalid/'),
    url.replace('.com/', '.com./'),
    url.replace('.com/', '.com:443/'),
    url.replace('https://', 'https://utilisateur@'),
    url.replace('/catalogue/', '/Catalogue/'),
    url.replace('/catalogue/', '/%63atalogue/'),
    url.replace('/catalogue/', '/ailleurs/../catalogue/'),
    url + '?cache=0',
    url + '#fragment',
    url + '\n',
    ' ' + url,
  ]) {
    retour = invalide
    await assert.rejects(stockage.lireCatalogue(), { code: 'REPONSE_BLOB_INVALIDE' })
  }
  retour = url
  cheminRenvoye = 'catalogue/v1.json'
  await assert.rejects(stockage.lireCatalogue(), { code: 'REPONSE_BLOB_INVALIDE' })
})
