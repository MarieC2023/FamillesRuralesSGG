import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { lireOptionsPostgresPreview, preparerPortsAuthPreview } from '../../server/vercel/auth-preview.js'
import { password } from '../auth/fixture-integration.mjs'
import { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'

test('le pilote strict ouvre PostgreSQL TLS jetable et le routeur Preview conserve les permissions et révocations', { timeout: 40_000 }, async t => {
  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(port) && port > 1024 && port !== 59002)
  assert.equal(process.env.FR_FIXTURE_RETOUR_BACKEND, 'postgres-jetable-verifie')
  const racine = join(tmpdir(), 'familles-rurales-prototypes-38c20f09', 'scram')
  assert.equal(createHash('sha256').update(await readFile(join(racine, 'package-lock.json'))).digest('hex'),
    '87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2')
  const resolution = createRequire(join(racine, 'package.json'))
  const charger = nom => import(pathToFileURL(resolution.resolve(nom)).href)
  const [{ default: postgres }, { PostgresJSDialect }] = await Promise.all(['postgres', 'kysely-postgres-js'].map(charger))
  const initialisation = await lancerCandidatPostgresLocal({ config: configCandidat(), persistant: true })
  await initialisation.fermer()

  const ca = await readFile(process.env.FR_CERTIFICAT_AUTH_LOCAL, 'utf8')
  function local(options, servername = 'localhost') {
    assert.equal(options.channel_binding, 'require')
    assert.equal(options.require_auth, 'scram-sha-256')
    assert.equal(options.ssl.rejectUnauthorized, true)
    assert.equal(options.prepare, false)
    return postgres({ ...options, host: '127.0.0.1', port, password: process.env.FR_PREPARATIONS_PG_FIXTURE,
      ssl: { ...options.ssl, servername, ca } })
  }
  const origine = 'https://fixture-preview.vercel.app'
  const cible = { origine, branche: 'feature/fixture', neon: {
    direct: 'ep-fixture-enfant.c-9.eu-central-1.aws.neon.tech',
    pooler: 'ep-fixture-enfant-pooler.c-9.eu-central-1.aws.neon.tech',
  } }
  const uri = hote => 'postgresql://fr_recette_service:fixture@' + hote +
    '/neondb?sslmode=verify-full&channel_binding=require'
  const sqlTls = 'SELECT ssl FROM pg_catalog.pg_stat_ssl WHERE pid = pg_catalog.pg_backend_pid()'
  const direct = lireOptionsPostgresPreview(cible, 'direct', uri(cible.neon.direct))
  const dossierDirect = local(direct)
  t.after(() => dossierDirect.end())
  assert.equal((await dossierDirect.unsafe(sqlTls).simple())[0].ssl, true)
  const mauvaisNom = local(direct, 'fr-mauvais-nom.invalid')
  t.after(() => mauvaisNom.end())
  await assert.rejects(mauvaisNom.unsafe(sqlTls).simple(), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' })

  const revision = 'a'.repeat(40)
  const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_REGION: 'fra1',
    VERCEL_GIT_COMMIT_REF: cible.branche, VERCEL_GIT_COMMIT_SHA: revision, FR_PREVIEW_SHA: revision,
    BETTER_AUTH_URL: origine, DATABASE_URL: uri(cible.neon.pooler),
    BETTER_AUTH_SECRET: 'a'.repeat(32), AUTH_RATE_LIMIT_SECRET: 'b'.repeat(32), AUTH_ACTIVATION_KEY: 'c'.repeat(64),
    AUTH_MAX_COMPTEURS: '512', AUTH_FRAICHEUR_SECONDES: '60', AUTH_TOTP_IP_MAX: '5',
    AUTH_TOTP_IP_FENETRE_SECONDES: '60', AUTH_TOTP_COMPTE_MAX: '5', AUTH_TOTP_COMPTE_FENETRE_SECONDES: '60',
    AUTH_RECUPERATION_IP_MAX: '5', AUTH_RECUPERATION_IP_FENETRE_SECONDES: '60' }
  const ports = preparerPortsAuthPreview({ env, cible, PostgresJSDialect, postgres: options => {
    assert.equal(options.host, cible.neon.pooler)
    return local(options)
  } })
  const { traiter, chargerRuntime } = ports.preparerAuth()
  const runtime = chargerRuntime()
  const gel = ports.ouvrirPoolGel()
  t.after(async () => { await Promise.all([runtime.pool.end(), gel.end()]) })
  assert.notEqual(gel, runtime.pool)
  assert.equal((await gel.query(sqlTls)).rows[0].ssl, true)
  assert.equal((await runtime.pool.query(sqlTls)).rows[0].ssl, true)

  const appel = (chemin, { corps, method, cookie } = {}) => traiter(new Request(origine + chemin, {
    method: method ?? (corps ? 'POST' : 'GET'),
    headers: { origin: origine, 'x-vercel-forwarded-for': '192.0.2.77',
      ...(cookie && { cookie }), ...(corps && { 'content-type': 'application/json' }) },
    body: corps ? JSON.stringify(corps) : undefined,
  }))
  async function session(identifiant) {
    const rep = await appel('/api/auth/sign-in/username', { corps: { username: identifiant, password } })
    assert.equal(rep.status, 200)
    return rep.headers.getSetCookie().map(entete => entete.split(';', 1)[0]).join('; ')
  }
  const direction = await session('fixture_direction')
  const preuveDirection = await appel('/api/auth/get-session', { cookie: direction })
  assert.equal(preuveDirection.status, 200)
  const { session: accesDirection } = await preuveDirection.json()
  assert.equal(accesDirection.role, 'ADMIN')
  const invitation = { identifiant: 'fixture_auth_preview_tls', nom: 'Compte synthétique', role: 'MANAGER' }
  const permissionsPersonnalisees = Array.isArray(accesDirection.espaces)
  if (permissionsPersonnalisees) {
    const sansEspace = await appel('/api/admin/comptes', { cookie: direction, corps: invitation })
    assert.equal(sansEspace.status, 403)
  }
  const cree = await appel('/api/admin/comptes', { cookie: direction, corps: {
    ...invitation, ...(permissionsPersonnalisees && { espaces: ['restauration'] }),
  } })
  assert.equal(cree.status, 201)
  const compte = await cree.json()
  const activation = await appel('/api/auth/invitation/activer', { corps: {
    code: compte.invitation.code, reference: compte.invitation.reference, password,
  } })
  assert.equal(activation.status, 200)
  const responsable = await session('fixture_auth_preview_tls')
  assert.equal((await appel('/api/admin/comptes', { cookie: responsable })).status, 403)
  const desactive = await appel('/api/admin/comptes/' + compte.id, {
    method: 'PATCH', cookie: direction, corps: { etat: 'desactive' },
  })
  assert.equal(desactive.status, 200)
  const etatSession = await appel('/api/auth/get-session', { cookie: responsable })
  assert.equal((await etatSession.json()).session, null)
})
