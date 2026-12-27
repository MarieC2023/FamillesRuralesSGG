import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { cibleQualification, choisirCiblePreview } from '../../server/vercel/cible-approuvee.js'
import { portsBlobQualification } from '../../server/vercel/fixtures-blob-preview.js'
import { diagnostiquerPreparationPreview } from '../../scripts/recette/marquer-preview.mjs'

const sha = 'a'.repeat(40)
const env = {
  APP_ENV: 'recette', FR_PREVIEW_MODE: 'qualification-blob-secours', VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview',
  VERCEL_PROJECT_ID: cibleQualification.identiteVercel.projet, VERCEL_GIT_PROVIDER: 'github',
  VERCEL_GIT_REPO_OWNER: 'mariec2023', VERCEL_GIT_REPO_SLUG: 'famillesruralessgg',
  VERCEL_PROJECT_PRODUCTION_URL: cibleQualification.identiteVercel.production,
  VERCEL_BRANCH_URL: 'familles-rurales-git-fixtures.vercel.app', VERCEL_GIT_COMMIT_SHA: sha, FR_PREVIEW_SHA: sha
}

test('la Preview de fixtures ne s’assemble que sur ses deux branches Git attestées', async () => {
  const config = JSON.parse(await readFile(new URL('../../vercel.json', import.meta.url), 'utf8'))
  for (const [branche, fixtureBlob] of [
    ['feature/qualification-blob-secours-isoles', 'connectee'], ['feature/qualification-secours-isolee', 'secours']
  ]) {
    const courant = { ...env, VERCEL_GIT_COMMIT_REF: branche }
    const cible = choisirCiblePreview(courant)
    assert.equal(cible.fixtureBlob, fixtureBlob)
    assert.deepEqual(cible.neon, cibleQualification.neon)
    assert.equal(config.git.deploymentEnabled[branche], false)
    assert.equal(diagnostiquerPreparationPreview(courant, config).origine, 'https://' + env.VERCEL_BRANCH_URL)
    for (const changement of [
      { VERCEL_ENV: 'production' }, { VERCEL_PROJECT_ID: 'autre' }, { VERCEL_BRANCH_URL: cibleQualification.identiteVercel.production },
      { VERCEL_GIT_COMMIT_REF: 'develop' }, { FR_PREVIEW_MODE: undefined }, { FR_PREVIEW_HTTP_ONLY: '1' }
    ]) assert.equal(diagnostiquerPreparationPreview({ ...courant, ...changement }, config).origine, null)
  }
  assert.equal(choisirCiblePreview({ ...env, VERCEL_GIT_COMMIT_REF: cibleQualification.branche }), null)
})

test('le dépôt direct de qualification vérifie les empreintes exactes et la correspondance des pages', () => {
  const port = portsBlobQualification.depotsDirects
  const sha256 = '643427d9d0fac0d42d1055d01bf31535e25b99c1a425b821f998219a3be11680'
  const page = '9a98df19583d2ca68a0dbfc36a4a227f800cbc8763694de744114c8d7bc6cdbb'
  const fichier = { sha256, mediaType: 'application/pdf', sizeBytes: 5001362 }
  assert.equal(port.notifications, false)
  assert.equal(port.plafonds.octetsDossier, 5001956)
  assert.equal(port.accepterReservation(fichier), true)
  assert.equal(port.accepterReservation({ ...fichier, sizeBytes: fichier.sizeBytes + 1 }), false)
  assert.equal(port.accepterReservation({ ...fichier, mediaType: 'image/webp' }), false)
  assert.notEqual(port.accepterReservation({ ...fichier, sha256: 'f'.repeat(64) }), true)
  assert.throws(() => port.validerContenu(Buffer.from('%PDF-objet-exterieur'), fichier), { code: 'FICHIER_QUALIFICATION_REFUSE' })
  assert.equal(port.verifierCorrespondance({ original: sha256, derive: page, numero: 1 }), true)
  assert.equal(port.verifierCorrespondance({ original: sha256, derive: page, numero: 2 }), false)
  assert.equal(port.verifierCorrespondance({ original: 'f'.repeat(64), derive: page, numero: 1 }), false)
})
