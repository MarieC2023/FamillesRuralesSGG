import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preparerPortsPdfPreview } from '../../server/vercel/pdf-preview.js'
import { lireOptionsPostgresPreview } from '../../server/vercel/auth-preview.js'
import { assemblerPreview } from '../../server/vercel/preview.js'

const direct = 'ep-fixture-enfant.c-9.eu-central-1.aws.neon.tech'
const pooler = direct.replace('.', '-pooler.')
const cible = { origine: 'https://fixture-preview.vercel.app', branche: 'feature/fixture', neon: { direct, pooler } }
const uri = (role, hote = pooler) => 'postgresql://' + role + ':fixture@' + hote +
  '/neondb?sslmode=verify-full&channel_binding=require'
const qualifierPdf = Object.assign(() => assert.fail('Aucun fichier à traiter'), {
  validerFichier() {}, profilRendu: 'a'.repeat(64),
})

test('le port PDF n’ouvre le pilote qu’à la demande, avec le seul rôle de préparation poolé', () => {
  const options = []
  const ports = preparerPortsPdfPreview({ env: { FR_PREPARATION_DATABASE_URL: uri('fr_recette_preparation') }, cible,
    postgres: option => { options.push(option); return { unsafe() {}, reserve() {} } }, qualifierPdf })
  assert.equal(options.length, 0)
  assert.equal(ports.ouvrirComposition(), ports.ouvrirComposition())
  assert.equal(options.length, 1)
  assert.equal(options[0].username, 'fr_recette_preparation')
  assert.equal(options[0].host, pooler)
  assert.equal(options[0].ssl.rejectUnauthorized, true)
  assert.equal(options[0].channel_binding, 'require')
  assert.equal(options[0].max, 1)
  assert.throws(() => lireOptionsPostgresPreview(cible, 'direct', uri('fr_recette_preparation', direct), 'fr_recette_preparation'))
  assert.throws(() => lireOptionsPostgresPreview(cible, 'pooler', uri('fr_recette_preparation')))
  const faux = preparerPortsPdfPreview({ env: { FR_PREPARATION_DATABASE_URL: uri('fr_recette_service') }, cible,
    postgres: () => assert.fail('Rôle étranger'), qualifierPdf })
  assert.throws(() => faux.ouvrirComposition(), /CONFIGURATION_AUTH_PREVIEW_REFUSEE/)
})

test('la composition privée reste fermée lorsque le gel est indisponible', async () => {
  const sha = 'a'.repeat(40)
  const traiter = assemblerPreview({ cible, env: { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_REGION: 'fra1',
    VERCEL_GIT_COMMIT_REF: cible.branche, VERCEL_GIT_COMMIT_SHA: sha, FR_PREVIEW_SHA: sha, VERCEL_DEPLOYMENT_ID: 'dpl_fixture' },
    ouvrirPoolGel() { throw new Error('Gel ferme') }, ouvrirComposition() { assert.fail('Composition interdite') },
    ouvrirBlob() { assert.fail('Blob interdit') } })
  const chemin = cible.origine + '/api/admin/documents/11111111-1111-4111-8111-111111111111/composer-local'
  assert.equal((await traiter(new Request(chemin + '?version=1'))).status, 404)
  assert.equal((await traiter(new Request(chemin, { method: 'POST', headers: { origin: cible.origine } }))).status, 503)
})
