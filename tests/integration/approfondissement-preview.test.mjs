import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { origineBuildPreview, originePreview } from '../../server/vercel/preview.js'
import { cibleApprouvee, cibleQualification } from '../../server/vercel/cible-approuvee.js'
import { creerGelPostgres } from '../../server/vercel/gel.js'
import { lireOptionsPostgresPreview, preparerPortsAuthPreview } from '../../server/vercel/auth-preview.js'
import { verifierRepriseDepots } from '../../server/vercel/reconciliation-depots.js'
import { finaliserStatiquePreview } from '../../scripts/recette/marquer-preview.mjs'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { id } from '../documents/fixtures.mjs'

const origine = 'https://fixture-preview.vercel.app'
const revision = 'a'.repeat(40)
const cible = { origine, branche: 'feature/fixture', neon: {
  direct: 'ep-fixture-enfant.c-9.eu-central-1.aws.neon.tech',
  pooler: 'ep-fixture-enfant-pooler.c-9.eu-central-1.aws.neon.tech',
} }
const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_REGION: 'fra1',
  VERCEL_GIT_COMMIT_REF: cible.branche, VERCEL_GIT_COMMIT_SHA: revision, FR_PREVIEW_SHA: revision }
const uri = hote => 'postgresql://fr_recette_service:fixture@' + hote +
  '/neondb?sslmode=verify-full&channel_binding=require'

test('la cible versionnée ne contient pas son propre SHA et l’attestation de déploiement est obligatoire', () => {
  assert.equal(originePreview(env, cible), origine)
  for (const sha of [undefined, 'b'.repeat(40)]) assert.equal(originePreview({ ...env, FR_PREVIEW_SHA: sha }, cible), null)
})

test('le build vérifie la région configurée et le runtime vérifie la région observée', () => {
  const configuration = { regions: ['fra1'] }
  const build = { ...env, VERCEL_REGION: undefined }
  assert.equal(origineBuildPreview(build, cible, configuration), origine)
  assert.equal(origineBuildPreview(build, null, configuration), null)
  assert.equal(originePreview(build, cible), null)
  assert.equal(originePreview({ ...env, VERCEL_REGION: 'iad1' }, cible), null)
  for (const regions of [undefined, 'fra1', ['iad1'], ['fra1', 'iad1']]) {
    assert.equal(origineBuildPreview(build, cible, { regions }), null)
  }
  for (const ecart of [{ VERCEL_ENV: 'production' }, { VERCEL_GIT_COMMIT_REF: 'develop' }, { FR_PREVIEW_SHA: 'b'.repeat(40) }]) {
    assert.equal(origineBuildPreview({ ...build, ...ecart }, cible, configuration), null)
  }
})

test('la première génération utilise l’origine système seulement pour le projet, le dépôt et la branche attestés', () => {
  const cible = {
    branche: 'feature/fixture', identiteVercel: { projet: 'prj_fixture', proprietaire: 'association',
      depot: 'site', production: 'production.vercel.app', exclusions: ['site-git-historique.vercel.app'] },
  }
  const contexte = { ...env, VERCEL_TARGET_ENV: 'preview', VERCEL_PROJECT_ID: 'prj_fixture',
    VERCEL_GIT_PROVIDER: 'github', VERCEL_GIT_REPO_OWNER: 'Association', VERCEL_GIT_REPO_SLUG: 'Site',
    VERCEL_PROJECT_PRODUCTION_URL: 'production.vercel.app', VERCEL_BRANCH_URL: 'site-git-fixture.vercel.app' }
  const origine = 'https://site-git-fixture.vercel.app'
  assert.equal(origineBuildPreview({ ...contexte, VERCEL_REGION: undefined }, cible, { regions: ['fra1'] }), origine)
  assert.equal(originePreview(contexte, cible), origine)
  assert.equal(cibleApprouvee, null)
  assert.equal(cibleQualification.branche, 'feature/qualification-distante-20261222')
  assert.equal(cibleQualification.identiteVercel.production, 'familles-rurales-sgg.vercel.app')
  assert.equal(originePreview({ ...contexte, BETTER_AUTH_URL: origine }, cible), origine)
  for (const ecart of [
    { VERCEL_BRANCH_URL: undefined }, { VERCEL_BRANCH_URL: 'production.vercel.app' },
    { VERCEL_BRANCH_URL: 'site-git-historique.vercel.app' }, { VERCEL_BRANCH_URL: 'site-git-fixture.vercel.app/exemple' },
    { VERCEL_BRANCH_URL: 'site-git-fixture.vercel.app.example.org' }, { VERCEL_PROJECT_ID: 'prj_autre' },
    { VERCEL_GIT_REPO_OWNER: 'autre' }, { VERCEL_GIT_REPO_SLUG: 'autre' }, { VERCEL_GIT_PROVIDER: 'gitlab' },
    { VERCEL_TARGET_ENV: 'production' }, { VERCEL_GIT_COMMIT_REF: 'develop' }, { VERCEL_PROJECT_PRODUCTION_URL: undefined },
    { FR_PREVIEW_SHA: 'b'.repeat(40) }, { VERCEL_REGION: 'iad1' }, { BETTER_AUTH_URL: 'https://site-git-autre.vercel.app' },
  ]) assert.equal(originePreview({ ...contexte, ...ecart }, cible), null)
})

test('les deux transports Postgres.js épinglent la cible, imposent TLS et refusent les options de repli', () => {
  for (const transport of ['direct', 'pooler']) {
    const hote = cible.neon[transport]
    const options = lireOptionsPostgresPreview(cible, transport, uri(hote))
    assert.equal(options.ssl.servername, hote)
    assert.equal(options.ssl.rejectUnauthorized, true)
    assert.equal(options.channel_binding, 'require')
    assert.equal(options.require_auth, 'scram-sha-256')
    assert.equal(options.prepare, false)
    for (const invalide of [uri('ep-etranger.c-9.eu-central-1.aws.neon.tech'),
      uri(hote).replace('verify-full', 'require'), uri(hote).replace('binding=require', 'binding=prefer'),
      uri(hote) + '&sslmode=disable', uri(hote).replace('fr_recette_service', 'postgres')]) {
      assert.throws(() => lireOptionsPostgresPreview(cible, transport, invalide), { message: 'CONFIGURATION_AUTH_PREVIEW_REFUSEE' })
    }
  }
})

test('le raccordement Auth fermé refuse les erreurs de cible, de CSRF et les chemins inaccessibles avant la connexion', async () => {
  const options = { ...env, BETTER_AUTH_URL: origine, DATABASE_URL: uri(cible.neon.pooler),
    BETTER_AUTH_SECRET: 'a'.repeat(32), AUTH_RATE_LIMIT_SECRET: 'b'.repeat(32), AUTH_ACTIVATION_KEY: 'c'.repeat(64),
    AUTH_MAX_COMPTEURS: '512', AUTH_FRAICHEUR_SECONDES: '60', AUTH_TOTP_IP_MAX: '5',
    AUTH_TOTP_IP_FENETRE_SECONDES: '60', AUTH_TOTP_COMPTE_MAX: '5', AUTH_TOTP_COMPTE_FENETRE_SECONDES: '60',
    AUTH_RECUPERATION_IP_MAX: '5', AUTH_RECUPERATION_IP_FENETRE_SECONDES: '60' }
  const outils = { postgres: () => assert.fail('Le pilote ne doit pas s’ouvrir'), PostgresJSDialect: class {} }
  assert.throws(() => preparerPortsAuthPreview({ env: { ...options, AUTH_ACTIVATION_KEY: '' }, cible, ...outils }),
    { message: 'CONFIGURATION_AUTH_PREVIEW_REFUSEE' })
  const { traiter } = preparerPortsAuthPreview({ env: options, cible, ...outils }).preparerAuth()
  const entree = '/api/auth/sign-in/username'
  assert.equal((await traiter(new Request(origine + entree, { method: 'POST' }))).status, 403)
  assert.equal((await traiter(new Request(origine + entree, { method: 'POST',
    headers: { origin: origine, 'sec-fetch-site': 'cross-site' } }))).status, 403)
  assert.equal((await traiter(new Request(origine + '/api/auth/sign-up/email', { method: 'POST' }))).status, 404)
  assert.equal((await traiter(new Request('https://autre.vercel.app' + entree, { method: 'POST', headers: { origin: origine } }))).status, 403)
})

test('la préparation du build connecté n’embarque aucun PDF historique de repli', async t => {
  const dossier = await mkdtemp(join(tmpdir(), 'fr-preview-statique-fixture-'))
  t.after(() => {
    const cibleTemporaire = resolve(dossier)
    assert.equal(dirname(cibleTemporaire), resolve(tmpdir()))
    assert(basename(cibleTemporaire).startsWith('fr-preview-statique-fixture-'))
    return rm(cibleTemporaire, { recursive: true, force: true })
  })
  const publicDir = join(dossier, 'public')
  const dist = join(dossier, 'dist')
  await mkdir(join(publicDir, 'docs'), { recursive: true })
  await mkdir(join(dist, 'assets'), { recursive: true })
  await mkdir(join(publicDir, 'assets'))
  await writeFile(join(dist, 'assets', 'compile.js'), 'compilé')
  await writeFile(join(publicDir, 'assets', 'source.txt'), 'public')
  await writeFile(join(publicDir, 'assets', 'kevin.webp'), 'portrait historique')
  await writeFile(join(publicDir, 'docs', 'historique.pdf'), 'archive synthétique')
  await writeFile(join(publicDir, 'robots.txt'), 'fixture')
  await writeFile(join(dist, 'index.html'), '<html><head></head></html>')
  await finaliserStatiquePreview(publicDir, dist)
  assert.deepEqual((await readdir(dist)).sort(), ['assets', 'index.html', 'robots.txt'])
  assert.deepEqual((await readdir(join(dist, 'assets'))).sort(), ['compile.js', 'source.txt'])
  assert.equal(await readFile(join(dist, 'assets', 'compile.js'), 'utf8'), 'compilé')
  assert.match(await readFile(join(dist, 'index.html'), 'utf8'), /name="catalogue-public" content="actif"/)
})

test('le contrôle de reprise garde les dépôts tardifs en quarantaine et refuse une preuve incomplète ou divergente', () => {
  const expire = '2027-01-05T12:10:00.000Z'
  const chemin = cheminFichier(id(801), id(802))
  const ref = cheminFichier(id(801), id(803))
  const catalogue = { revision: 12, pendingUploads: { depot: { pathname: chemin, direct: {}, expiresAt: expire } },
    files: { fichier: { pathname: ref, etag: '"intact"' } } }
  const stable = { avant: { revision: 12, etag: '"identique"' }, apres: { revision: 12, etag: '"identique"' } }
  const fournisseur = { fluxTermines: true, inventaireComplet: true, observeLe: expire }
  const objets = [{ pathname: chemin, etag: '"tardif"' }, { pathname: ref, etag: '"intact"' }]
  const preuve = { catalogue, stable, fournisseur, objets }
  assert.deepEqual(verifierRepriseDepots(preuve), { reservations: 1, quarantaine: 1, revision: 12 })
  for (const ecart of [
    { fournisseur: { ...fournisseur, fluxTermines: false } },
    { fournisseur: { ...fournisseur, inventaireComplet: false } },
    { fournisseur: { ...fournisseur, observeLe: '2027-01-05T12:09:59.000Z' } },
    { stable: { ...stable, apres: { revision: 12, etag: '"diverge"' } } },
    { objets: [{ pathname: ref, etag: '"modifie"' }] },
    { objets: [{ pathname: cheminFichier(id(801), id(804)), etag: '"etranger"' }] },
  ]) assert.throws(() => verifierRepriseDepots({ ...preuve, ...ecart }), { message: 'REPRISE_DEPOTS_NON_ATTESTEE' })
})

test('un COMMIT de gel perdu après un effet extérieur ne déclenche aucun rejeu', async () => {
  let appels = 0
  const admettre = creerGelPostgres({ pool: { async connect() {
    return { async query(sql) {
      if (sql === 'COMMIT') throw Error('Connexion perdue')
      if (sql.includes('pg_try_advisory')) return { rows: [{ acquis: true }] }
      return { rows: [{ revision, deploiement: 'dpl_fixture' }] }
    }, release() {} }
  } }, revision, deploiement: 'dpl_fixture' })
  const reponse = await admettre(async () => { appels++; return new Response(null, { status: 204 }) })
  assert.equal(reponse.status, 503)
  assert.equal((await reponse.json()).erreur, 'ECRITURE_A_RECONCILIER')
  assert.equal(appels, 1)
})
