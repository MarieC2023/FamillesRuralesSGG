import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerOuvertureBlobFixture } from '../../server/documents/adaptateur-blob.js'
import { catalogueVide } from '../../server/documents/catalogue.js'
import { assemblerPreview } from '../../server/vercel/preview.js'
import { preparerMigrationSynthetique } from '../documents/fixtures-migration.mjs'
import { maintenant } from '../documents/fixtures.mjs'

const storeId = 'store_PpgYWWnfndaCSxew'
const token = 'vercel_blob_rw_PpgYWWnfndaCSxew_Synthetique'
const domaine = 'https://ppgywwnfndacsxew.private.blob.vercel-storage.com'
const espace = 'qualification/blob-secours-20261227/'
const catalogueGlobal = 'catalogue/v1.json'
const chemin = 'fichiers/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002'
const origine = 'https://fixture-preview.vercel.app'
const sha = 'a'.repeat(40)
const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_REGION: 'fra1',
  VERCEL_GIT_COMMIT_REF: 'feature/fixture', VERCEL_GIT_COMMIT_SHA: sha, FR_PREVIEW_SHA: sha,
  FR_BLOB_STORE_ID: storeId, BLOB_RECETTE_READ_WRITE_TOKEN: token, VERCEL_DEPLOYMENT_ID: 'dpl_fixture123' }

function stockageFixture() {
  const etat = new Map([
    [catalogueGlobal, { etag: '"intact"', octets: Buffer.from('historique') }],
    ['technique/preview-archives/v1/fichier.tgz', { etag: '"archive"', octets: Buffer.from('archive') }],
    [chemin, { etag: '"existant"', octets: Buffer.from('existant') }]
  ])
  const appels = []
  let horsPerimetre = false
  let compteur = 0
  const metadata = (pathname, valeur) => ({ pathname, url: domaine + '/' + pathname,
    etag: valeur.etag, size: valeur.octets.length, contentType: valeur.contentType, uploadedAt: new Date(maintenant) })
  const tracer = (action, pathname) => {
    assert.ok(pathname.startsWith(espace))
    appels.push([action, pathname])
  }
  const sdk = {
    async get(pathname) {
      tracer('get', pathname)
      const valeur = etat.get(pathname)
      return valeur ? { statusCode: 200, blob: metadata(pathname, valeur), stream: new Response(valeur.octets).body } : null
    },
    async put(pathname, octets, options) {
      tracer('put', pathname)
      assert.equal(options.access, 'private')
      assert.equal(options.addRandomSuffix, false)
      const precedant = etat.get(pathname)
      assert.ok(!precedant || (options.allowOverwrite && options.ifMatch === precedant.etag))
      const valeur = { etag: '"e' + ++compteur + '"', octets, contentType: options.contentType }
      etat.set(pathname, valeur)
      return metadata(pathname, valeur)
    },
    async head(pathname) {
      tracer('head', pathname)
      return metadata(pathname, etat.get(pathname))
    },
    async list({ prefix }) {
      tracer('list', prefix)
      const blobs = [...etat].filter(([p]) => p.startsWith(prefix)).map(([p, v]) => metadata(p, v))
      if (horsPerimetre) blobs.push(metadata(chemin, etat.get(chemin)))
      return { blobs, hasMore: false }
    },
    async del(url, { ifMatch }) {
      const pathname = url.slice(domaine.length + 1)
      tracer('del', pathname)
      assert.equal(etat.get(pathname).etag, ifMatch)
      etat.delete(pathname)
    },
    async generateClientTokenFromReadWriteToken(options) {
      tracer('token', options.pathname)
      return options.pathname
    },
    async handleUpload({ onUploadCompleted, body }) {
      onUploadCompleted(body.payload)
    }
  }
  const ouvrir = creerOuvertureBlobFixture(sdk, { VERCEL_BLOB_RETRIES: '0' })
  return { ouvrir, appels, etat, sortirDuPerimetre() { horsPerimetre = true } }
}

test('la qualification isole le catalogue V3 et toutes les opérations Blob, sans repli sur le catalogue courant', async () => {
  const { ouvrir, appels, etat, sortirDuPerimetre } = stockageFixture()
  assert.throws(() => ouvrir({ environnement: 'production', storeId, token }), { code: 'CIBLE_BLOB_REFUSEE' })
  assert.throws(() => ouvrir({ environnement: 'recette', storeId: 'store_autre', token }), { code: 'CIBLE_BLOB_REFUSEE' })
  const port = ouvrir({ environnement: 'recette', storeId, token })
  assert.equal(await port.lireCatalogue(), null)
  const catalogue = { ...catalogueVide(maintenant), schemaVersion: 3 }
  const etag = await port.initialiserCatalogueFixture(maintenant)
  catalogue.revision++
  assert.equal(await port.ecrireCatalogue(catalogue, { ifMatch: etag }), '"e2"')
  assert.equal((await port.lireCatalogue()).catalogue.revision, 1)
  await assert.rejects(port.initialiserCatalogueFixture(maintenant), { code: 'ECRITURE_INCERTAINE' })
  const octets = Buffer.from('%PDF-fixture')
  const fichier = await port.deposerFichier(chemin, octets, 'application/pdf')
  assert.deepEqual((await port.lireDepotDirect(chemin, { limite: octets.length })).octets, octets)
  assert.equal((await port.verifierDepot(chemin, fichier)).sha256, fichier.sha256)
  assert.equal(await new Response(await port.lireFichier(chemin, fichier)).text(), octets.toString())
  const liste = { prefixe: 'fichiers/', curseur: null, limite: 6 }
  assert.deepEqual((await port.listerFichiers(liste)).objets.map(f => f.pathname), [chemin])
  sortirDuPerimetre()
  await assert.rejects(port.listerFichiers(liste), { code: 'LISTE_BLOB_INDISPONIBLE' })
  await assert.rejects(port.supprimerFichier(espace + chemin, { ifMatch: fichier.etag }), { code: 'CHEMIN_FICHIER_INVALIDE' })
  assert.deepEqual(await port.supprimerFichier(chemin, { ifMatch: fichier.etag }), { etat: 'supprime' })
  assert.equal(etat.get(catalogueGlobal).etag, '"intact"')
  assert.equal(etat.get(chemin).etag, '"existant"')
  assert.equal(etat.get('technique/preview-archives/v1/fichier.tgz').etag, '"archive"')
  assert.ok(appels.every(([, pathname]) => pathname.startsWith(espace)))
})

test('la réservation directe suit le chemin physique et la notification refuse un autre espace', async () => {
  const { ouvrir } = stockageFixture()
  const port = ouvrir({ environnement: 'recette', storeId, token })
  const operationId = '00000000-0000-0000-0000-000000000003'
  assert.equal(port.cheminTeleversement(chemin), espace + chemin)
  assert.equal(await port.emettreAutorisationDepotDirect({
    pathname: chemin, operationId, access: 'private', allowOverwrite: false, addRandomSuffix: false,
    allowedContentTypes: ['application/pdf'], maximumSizeInBytes: 16, validUntil: Date.now() + 10_000
  }, origine + '/api/documents/retour-depot-direct'), espace + chemin)
  const request = new Request(origine + '/api/documents/retour-depot-direct', {
    method: 'POST', headers: { 'x-vercel-signature': 'a'.repeat(64) }
  })
  const retour = (pathname, url = domaine + '/' + pathname) => ({
    type: 'blob.upload-completed', payload: { blob: { pathname, url }, tokenPayload: operationId }
  })
  assert.deepEqual(await port.authentifierRetourDepotDirect({ request, body: retour(espace + chemin) }),
    { pathname: chemin, operationId })
  assert.equal(await port.authentifierRetourDepotDirect({ request, body: retour(chemin) }), null)
  assert.equal(await port.authentifierRetourDepotDirect({ request, body: retour(espace + chemin, domaine + '/' + chemin) }), null)
})

test('les deux générations lisent les mêmes publications isolées et le secours ne revient jamais sur un retrait', async () => {
  const { ouvrir, etat } = stockageFixture()
  const { catalogue, octets } = preparerMigrationSynthetique()
  const port = ouvrir({ environnement: 'recette', storeId, token })
  const v3 = { ...catalogue, revision: 1, schemaVersion: 3 }
  const initial = await port.initialiserCatalogueFixture(maintenant)
  const etag = await port.ecrireCatalogue(v3, { ifMatch: initial })
  for (const [pathname, contenu] of octets) {
    const meta = Object.values(v3.files).find(fichier => fichier.pathname === pathname)
    await port.deposerFichier(pathname, contenu, meta.mediaType)
    etat.get(espace + pathname).etag = meta.etag
  }
  const interdit = () => assert.fail('Port privé initialisé durant la lecture de secours')
  const origineSecours = 'https://fixture-secours.vercel.app'
  const shaSecours = 'b'.repeat(40)
  const envSecours = { ...env, VERCEL_GIT_COMMIT_REF: 'feature/secours', VERCEL_DEPLOYMENT_ID: 'dpl_secours123',
    VERCEL_GIT_COMMIT_SHA: shaSecours, FR_PREVIEW_SHA: shaSecours }
  const assembler = (fixtureBlob, configuration, hote) => assemblerPreview({
    env: configuration, cible: { origine: hote, branche: configuration.VERCEL_GIT_COMMIT_REF, fixtureBlob },
    horloge: () => maintenant, preparerAuth: interdit, ouvrirPoolGel: interdit, ouvrirBlob: ouvrir
  })
  const a = assembler('connectee', env, origine)
  const b = assembler('secours', envSecours, origineSecours)
  const historique = '/docs/DossierInscription.pdf'
  const lire = (backend, path, hote = origine) => backend(new Request(hote + path))
  assert.equal((await lire(a, historique)).status, 200)
  assert.equal((await lire(b, historique, origineSecours)).status, 200)
  assert.equal((await lire(b, historique)).status, 404)
  for (const path of ['/api/auth/session', '/api/admin/notifications', '/api/maintenance/quotidienne',
    '/api/documents/retour-depot-direct']) {
    assert.equal((await b(new Request(origineSecours + path, { method: 'POST' }))).status, 404)
  }
  Object.values(v3.documents).find(doc => doc.slot === 'dossier-inscription').withdrawnAt = maintenant
  v3.revision++
  await port.ecrireCatalogue(v3, { ifMatch: etag })
  assert.equal((await lire(a, historique)).status, 404)
  assert.equal((await lire(b, historique, origineSecours)).status, 404)
  assert.equal(etat.get(catalogueGlobal).etag, '"intact"')
  const nonIsole = assemblerPreview({ env, cible: { origine, branche: env.VERCEL_GIT_COMMIT_REF, fixtureBlob: 'secours' },
    ouvrirBlob: () => ({ lireCatalogue: interdit }) })
  assert.notEqual((await lire(nonIsole, historique)).status, 200)
})
