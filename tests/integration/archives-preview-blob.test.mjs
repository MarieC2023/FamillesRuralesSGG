import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ouvrirLectureArchivesPreview, prefixeArchivesPreview } from '../../scripts/recette/archives-preview-blob.mjs'

const store = 'PpgYWWnfndaCSxew'
const env = { FR_BLOB_STORE_ID: 'store_' + store, BLOB_RECETTE_READ_WRITE_TOKEN: 'vercel_blob_rw_' + store + '_fixture',
  VERCEL_BLOB_RETRIES: '0' }
const archive = ['pdf', 'fixture.tar.gz', 3, 'a'.repeat(64)]
const url = 'https://' + store.toLowerCase() + '.private.blob.vercel-storage.com/' +
  prefixeArchivesPreview + archive[3] + '/' + archive[1]

function reponse(corps, entetes = { 'content-length': '3' }, origine = url) {
  const contenu = new Response(corps, { headers: entetes })
  Object.defineProperty(contenu, 'url', { value: origine })
  return contenu
}

test('la lecture d’archive vérifie la provenance et refuse un proxy ou les relances', () => {
  for (const ecart of [{ FR_BLOB_STORE_ID: 'store_autre' }, { BLOB_RECETTE_READ_WRITE_TOKEN: undefined },
    { BLOB_RECETTE_READ_WRITE_TOKEN: 'vercel_blob_rw_autre_fixture' },
    { VERCEL_BLOB_API_URL: 'https://proxy.invalid' }, { VERCEL_BLOB_RETRIES: '1' }]) {
    assert.throws(() => ouvrirLectureArchivesPreview({ ...env, ...ecart }, () => assert.fail('Requête imprévue')))
  }
  assert.equal(prefixeArchivesPreview.startsWith('fichiers/'), false)
})

test('une lecture bornée utilise uniquement le chemin privé épinglé sans suivre de redirection', async () => {
  const dossier = await mkdtemp(join(tmpdir(), 'fr-archive-build-'))
  const fichier = join(dossier, 'archive')
  try {
    let appels = 0
    const lire = ouvrirLectureArchivesPreview(env, async (adresse, options) => {
      appels++
      assert.equal(adresse, url)
      assert.equal(options.method, 'GET')
      assert.equal(options.redirect, 'error')
      assert.equal(options.headers.authorization, 'Bearer ' + env.BLOB_RECETTE_READ_WRITE_TOKEN)
      return reponse('abc')
    })
    await lire(archive, fichier)
    assert.equal(appels, 1)
    assert.equal(await readFile(fichier, 'utf8'), 'abc')
  } finally { await rm(dossier, { recursive: true, force: true }) }
})

test('une URL, une taille, un flux ou un encodage divergents ne produisent aucun fichier', async () => {
  const dossier = await mkdtemp(join(tmpdir(), 'fr-archive-build-'))
  const fichier = join(dossier, 'archive')
  try {
    for (const [resultat, code] of [
      [reponse('abc', {}, 'https://autre.invalid/'), /REPONSE_ARCHIVE_PREVIEW_REFUSEE/],
      [reponse('abc', { 'content-length': '4' }), /REPONSE_ARCHIVE_PREVIEW_REFUSEE/],
      [reponse('abc', { 'content-encoding': 'gzip', 'content-length': '3' }), /REPONSE_ARCHIVE_PREVIEW_REFUSEE/],
      [reponse('ab'), /TAILLE_ARCHIVE_PREVIEW_REFUSEE/],
      [reponse('abcd'), /TAILLE_ARCHIVE_PREVIEW_REFUSEE/]
    ]) {
      let appels = 0
      await assert.rejects(ouvrirLectureArchivesPreview(env, async () => { appels++; return resultat })(archive, fichier), code)
      assert.equal(appels, 1)
      await assert.rejects(readFile(fichier), { code: 'ENOENT' })
    }
  } finally { await rm(dossier, { recursive: true, force: true }) }
})
