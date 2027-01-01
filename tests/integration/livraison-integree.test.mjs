import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { test } from 'node:test'
import { brancheLivraisonRecette, choisirCibleLivraison } from '../../server/vercel/cible-livraison.js'
import { assemblerPreview, originePreview } from '../../server/vercel/preview.js'
import { creerQualificationPreview, messageQualificationPreview } from '../../server/vercel/preview-qualification.js'
import { creerOuvertureBlobLivraison } from '../../server/documents/adaptateur-blob.js'
import { STORES_BLOB_APPROUVES } from '../../server/documents/stores-blob-approuves.js'
import { catalogueVide } from '../../server/documents/catalogue.js'

const sha = 'a'.repeat(40)
const env = {
  VERCEL_PROJECT_ID: 'prj_1fuMWBH2MJysfVdZtFdDhAan09B9', VERCEL_GIT_PROVIDER: 'github',
  VERCEL_GIT_REPO_OWNER: 'MarieC2023', VERCEL_GIT_REPO_SLUG: 'FamillesRuralesSGG',
  VERCEL_PROJECT_PRODUCTION_URL: 'familles-rurales-sgg.vercel.app', VERCEL_REGION: 'fra1',
  VERCEL_BLOB_RETRIES: '0', VERCEL_GIT_COMMIT_SHA: sha, FR_LIVRAISON_SHA: sha, FR_LIVRAISON_MODE: 'integree',
  VERCEL_DEPLOYMENT_ID: 'dpl_previewfictive123',
  VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview', APP_ENV: 'recette', FR_BLOB_STORE_ID: STORES_BLOB_APPROUVES.recette,
  VERCEL_GIT_COMMIT_REF: brancheLivraisonRecette, VERCEL_BRANCH_URL: 'peri-git-fixture.vercel.app'
}
const production = {
  ...env, APP_ENV: 'production', VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'production',
  VERCEL_GIT_COMMIT_REF: 'main', BETTER_AUTH_URL: 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL,
  FR_PRODUCTION_NEON_DIRECT: 'ep-fixture-prod.c-9.eu-central-1.aws.neon.tech',
  FR_PRODUCTION_BLOB_STORE_ID: 'store_ProdFixtureFictive', FR_BLOB_STORE_ID: 'store_ProdFixtureFictive'
}

test('la livraison épingle le SHA, la branche, le projet et les cibles disjointes', () => {
  const cible = choisirCibleLivraison(env)
  const prod = choisirCibleLivraison(production)
  assert.equal(originePreview(env, cible), 'https://' + env.VERCEL_BRANCH_URL)
  assert.equal(originePreview(production, prod), production.BETTER_AUTH_URL)
  assert.notEqual(cible.neon.direct, prod.neon.direct)
  assert.notEqual(cible.storeId, prod.storeId)
  for (const drift of [
    { VERCEL_ENV: 'preview' }, { VERCEL_TARGET_ENV: 'preview' }, { VERCEL_GIT_COMMIT_REF: brancheLivraisonRecette },
    { VERCEL_PROJECT_ID: 'autre' }, { FR_LIVRAISON_SHA: 'b'.repeat(40) }, { BLOB_RECETTE_READ_WRITE_TOKEN: 'fictif' },
    { FR_PREVIEW_QUALIFICATION_PUBLIC_KEY: 'fictif' }, { FR_PREVIEW_MODE: 'qualification' },
    { FR_PRODUCTION_NEON_DIRECT: cible.neon.direct },
    { FR_PRODUCTION_BLOB_STORE_ID: cible.storeId, FR_BLOB_STORE_ID: cible.storeId }
  ]) assert.equal(choisirCibleLivraison({ ...production, ...drift }), null)
  assert.equal(originePreview({ ...env, VERCEL_REGION: 'iad1' }, cible), null)
})

test('le store et son catalogue de recette ne partagent ni le catalogue courant ni le préfixe des anciennes Preview', async () => {
  const chemins = []
  const sdk = { get(chemin) { chemins.push(chemin); return null } }
  const cible = choisirCibleLivraison(env)
  const prod = choisirCibleLivraison(production)
  for (const profil of [cible, prod]) {
    const ouvrir = creerOuvertureBlobLivraison(profil, sdk, env)
    const token = 'vercel_blob_rw_' + profil.storeId.slice(6) + '_fictif'
    const autre = 'vercel_blob_rw_' + (profil === prod ? cible : prod).storeId.slice(6) + '_fictif'
    assert.throws(() => ouvrir({ environnement: profil.environnement, storeId: profil.storeId, token: autre }), /CIBLE_BLOB_REFUSEE/)
    await ouvrir({ environnement: profil.environnement, storeId: profil.storeId, token }).lireCatalogue({ origine: true })
  }
  assert.deepEqual(chemins, ['qualification/livraison-20261229/catalogue/v1.json', 'catalogue/v1.json'])
})

test('le public reste indépendant de Neon et le gel fermé refuse toute mutation', async () => {
  const cible = choisirCibleLivraison(production)
  let lectures = 0
  const traiter = assemblerPreview({
    env: production, cible, preparerAuth: () => assert.fail(),
    ouvrirPoolGel() { throw new Error('Neon indisponible') },
    ouvrirBlob({ environnement, storeId }) {
      assert.equal(environnement, 'production')
      assert.equal(storeId, production.FR_BLOB_STORE_ID)
      return { async lireCatalogue() { lectures++; return { etag: 'version-fictive', catalogue: catalogueVide('2026-12-29T12:00:00Z') } } }
    }
  })
  const origine = production.BETTER_AUTH_URL
  assert.equal((await traiter(new Request(origine + '/api/documents?categorie=restauration.menus'))).status, 200)
  assert.equal(lectures, 1)
  const mutation = new Request(origine + '/api/admin/documents', { method: 'POST', headers: { origin: origine } })
  assert.equal((await traiter(mutation)).status, 503)
})

test('seul le ticket court de la Preview intégrée ouvre le moteur', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const environnement = { ...env, FR_PREVIEW_QUALIFICATION_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'der' }).toString('base64url') }
  const cible = choisirCibleLivraison(environnement)
  const maintenant = 1_798_500_000_000
  const expiration = maintenant + 60_000
  let appels = 0
  const handler = creerQualificationPreview({ env: environnement, cible, portee: 'livraison-pdf', horloge: () => maintenant,
    mesurer: () => { appels++; return Response.json({ statut: 'MESURE_OK' }) } })
  const requete = action => {
    const message = messageQualificationPreview({ deploiement: env.VERCEL_DEPLOYMENT_ID, origine: cible.origine, sha, action, expiration })
    const ticket = String(expiration) + '.' + sign(null, Buffer.from(message), privateKey).toString('base64url')
    return new Request(cible.origine + '/api/mesurer-pdf/' + action, {
      method: 'POST', headers: { origin: cible.origine, 'sec-fetch-site': 'same-origin', 'x-peri-qualification': ticket }
    })
  }
  assert.equal((await handler(requete('distinct'))).status, 404)
  assert.equal((await handler(requete('court'))).status, 200)
  assert.equal((await handler(requete('court'))).status, 409)
  assert.equal(appels, 1)
})
