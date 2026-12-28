import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { cibleCapacitePdf, cibleQualification } from '../../server/vercel/cible-approuvee.js'
import { cheminCapacitePdf, creerQualificationPreview,
  messageQualificationPreview } from '../../server/vercel/preview-qualification.js'
import { diagnostiquerPreparationPreview } from '../../scripts/recette/marquer-preview.mjs'

const origine = 'https://familles-rurales-git-capacite.vercel.app'
const sha = 'a'.repeat(40)
const deploiement = 'dpl_testcapacite123'
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const maintenant = 1760000000000
const env = {
  APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview', VERCEL_REGION: 'fra1',
  VERCEL_GIT_PROVIDER: 'github', VERCEL_PROJECT_ID: cibleCapacitePdf.identiteVercel.projet,
  VERCEL_GIT_REPO_OWNER: 'mariec2023', VERCEL_GIT_REPO_SLUG: 'famillesruralessgg',
  VERCEL_PROJECT_PRODUCTION_URL: cibleCapacitePdf.identiteVercel.production, VERCEL_BRANCH_URL: new URL(origine).host,
  VERCEL_GIT_COMMIT_REF: cibleCapacitePdf.branche, VERCEL_DEPLOYMENT_ID: deploiement,
  FR_PREVIEW_MODE: 'qualification', VERCEL_GIT_COMMIT_SHA: sha, FR_PREVIEW_SHA: sha,
  FR_PREVIEW_PDF_CAPACITY_ONLY: '1', FR_PREVIEW_PDF_PROFILE: 'processus-v1',
  FR_PREVIEW_QUALIFICATION_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'der' }).toString('base64url')
}

function demande({ chemin = cheminCapacitePdf, action = 'capacite-pdf', body, expiration = maintenant + 30000,
  hote = origine } = {}) {
  const contenu = messageQualificationPreview({ deploiement, origine, sha, action, expiration })
  const signature = sign(null, Buffer.from(contenu), privateKey).toString('base64url')
  return new Request(hote + chemin, {
    method: 'POST', body,
    headers: { origin: origine, 'sec-fetch-site': 'same-origin', 'x-peri-qualification': expiration + '.' + signature }
  })
}

test('la capacité exige son ticket et ferme le PDF, Blob et les autres modes', async () => {
  let mesures = 0
  const interdit = () => assert.fail('Port interdit ouvert par la sonde')
  const traiter = creerQualificationPreview({ env, cible: cibleCapacitePdf, portee: 'capacite-pdf',
    horloge: () => maintenant, lireCapacite: async () => { mesures++ }, mesurer: interdit, lireBlob: interdit })
  for (const q of [
    demande({ action: 'court' }), demande({ chemin: '/api/mesurer-pdf/court', action: 'court' }),
    demande({ chemin: '/api/qualification/blob', action: 'blob' }),
    demande({ chemin: '/api/qualification/sonde-http', action: 'sonde-http' }),
    demande({ body: 'x' }), demande({ expiration: maintenant - 1 }), demande({ hote: 'https://autre.vercel.app' })
  ]) assert.equal((await traiter(q)).status, 404)
  const result = await traiter(demande())
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), { statut: 'CAPACITE_PDF_OK' })
  assert.equal(mesures, 1)
  assert.equal((await traiter(demande())).status, 409)
})

test('mode incompatible, branche courante ou capacité refusée gardent le runtime fermé', async () => {
  const config = JSON.parse(await readFile(new URL('../../vercel.json', import.meta.url), 'utf8'))
  assert.equal(diagnostiquerPreparationPreview(env, config).origine, origine)
  assert.equal(config.git.deploymentEnabled[cibleCapacitePdf.branche], false)
  const route = config.routes.find(r => r.dest?.startsWith('/api/pdf-runtime?'))
  assert(new RegExp('^' + route.src + '$').test(cheminCapacitePdf))
  for (const changement of [
    { FR_PREVIEW_PDF_CAPACITY_ONLY: '0' }, { FR_PREVIEW_PDF_PROFILE: undefined },
    { FR_PREVIEW_HTTP_ONLY: '1' }, { VERCEL_GIT_COMMIT_REF: cibleQualification.branche }
  ]) {
    const mauvais = { ...env, ...changement }
    assert.equal(diagnostiquerPreparationPreview(mauvais, config).origine, null)
    const traiter = creerQualificationPreview({ env: mauvais, cible: cibleCapacitePdf, portee: 'capacite-pdf',
      horloge: () => maintenant, lireCapacite: () => assert.fail('Mode de sonde non valide') })
    assert.equal((await traiter(demande())).status, 404)
  }
  const refus = creerQualificationPreview({ env, cible: cibleCapacitePdf, portee: 'capacite-pdf',
    horloge: () => maintenant, lireCapacite: () => { throw Error('ISOLATION_MEMOIRE_REQUISE') } })
  const reponse = await refus(demande())
  assert.equal(reponse.status, 503)
  assert.deepEqual(await reponse.json(), { statut: 'ISOLATION_MEMOIRE_REQUISE' })
})
