import assert from 'node:assert/strict'
import { Socket } from 'node:net'
import { test } from 'node:test'
import { protegerOuvertureBlob } from '../../server/documents/cible-blob.js'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

const jetonRecette = 'vercel_blob_rw_RecetteTest_valeur-synthetique'
const recette = { environnement: 'recette', storeId: 'store_RecetteTest', token: jetonRecette }

test('seule la paire du store privé approuvé peut initialiser l’adaptateur', () => {
  const appels = []
  const ouvrir = protegerOuvertureBlob({ recette: 'store_RecetteTest' }, options => appels.push(options), {})
  for (const configuration of [
    { ...recette, environnement: 'production' },
    { ...recette, storeId: undefined },
    { ...recette, token: undefined },
    { ...recette, token: 'vercel_blob_rw_RecetteTest_' },
    { ...recette, storeId: 'store_recettetest' },
    { ...recette, storeId: 'store_store_RecetteTest' },
    { ...recette, token: 'vercel_blob_rw_recettetest_valeur-synthetique' },
    { ...recette, token: 'vercel_blob_rw_AutreTest_valeur-synthetique' },
    { ...recette, token: 'vercel_blob_rw_AutreTest_valeur-synthetique', storeId: 'store_AutreTest' }
  ]) {
    assert.throws(() => ouvrir(configuration), { code: 'CIBLE_BLOB_REFUSEE' })
  }
  assert.equal(appels.length, 0)
  ouvrir(recette)
  ouvrir({ ...recette, storeId: 'RecetteTest' })
  assert.deepEqual(appels, Array.from({ length: 2 }, () => ({ access: 'private', storeId: 'RecetteTest', token: jetonRecette })))
})

test('la garde conserve le suffixe Bearer opaque et refuse les autres formats avant ouverture', () => {
  const appels = []
  const ouvrir = protegerOuvertureBlob({ recette: 'RecetteTest' }, options => appels.push(options), {})
  for (const token of [
    undefined,
    '',
    ' \t\r\n',
    'vercel_blob_client_RecetteTest_fixture',
    'autre_blob_rw_RecetteTest_fixture',
    'jeton.oidc.fictif',
    'vercel_blob_rw_',
    'vercel_blob_rw__fixture',
    'vercel_blob_rw_RecetteTest',
    'vercel_blob_rw_RecetteTest_',
    'vercel_blob_rw_Fix-ture_fixture',
    '"vercel_blob_rw_RecetteTest_fixture"',
    "'vercel_blob_rw_RecetteTest_fixture'",
    'vercel_blob_rw_RecetteTest_fic"ture',
    ' vercel_blob_rw_RecetteTest_fixture',
    'vercel_blob_rw_RecetteTest_fixture\r\n',
    'vercel_blob_rw_RecetteTest_fic ture',
    'vercel_blob_rw_RecetteTest_fic\tture',
    'vercel_blob_rw_RecetteTest_fic\r\nture',
    'vercel_blob_rw_RecetteTest_fic\u00a0ture',
    'vercel_blob_rw_RecetteTest_=fixture',
    'vercel_blob_rw_RecetteTest_fic=ture',
    'vercel_blob_rw_RecetteTest_fixture==_extra',
    'vercel_blob_rw_RecetteTest_fic%ture',
    'vercel_blob_rw_RecetteTest_='
  ]) {
    assert.throws(() => ouvrir({ ...recette, token }), {
      code: 'CIBLE_BLOB_REFUSEE', message: 'CIBLE_BLOB_REFUSEE'
    })
    assert.equal(appels.length, 0)
  }
  for (const [index, suffixe] of ['fixture_a_b', 'fixture.test', 'fixture+test', 'fixture/test', 'fixture~test', 'fixture=', 'fixture=='].entries()) {
    const token = 'vercel_blob_rw_RecetteTest_' + suffixe
    ouvrir({ ...recette, token })
    assert.deepEqual(appels[index], { access: 'private', storeId: 'RecetteTest', token })
  }
})

test('la référence approuvée ne suit pas une mutation de la configuration et les API alternatives sont refusées', () => {
  let appels = 0
  const stores = { recette: 'RecetteTest' }
  const environnementSdk = {}
  const ouvrir = protegerOuvertureBlob(stores, () => { appels++ }, environnementSdk)
  stores.recette = 'AutreTest'
  assert.throws(() => ouvrir({ ...recette, token: 'vercel_blob_rw_AutreTest_valeur-synthetique', storeId: 'AutreTest' }),
    { code: 'CIBLE_BLOB_REFUSEE' })

  environnementSdk.VERCEL_BLOB_API_URL = 'https://blob.example.invalid'
  assert.throws(() => ouvrir(recette), { code: 'CIBLE_BLOB_REFUSEE' })
  assert.equal(appels, 0)
})
