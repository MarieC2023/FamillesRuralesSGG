import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assemblerPreview } from '../../server/vercel/preview.js'
import { CLE_GEL_PREVIEW, creerGelPostgres } from '../../server/vercel/gel.js'
import { dansTransaction } from '../../server/auth/transaction.js'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'
import { preparerMigrationSynthetique } from '../documents/fixtures-migration.mjs'
import { maintenant } from '../documents/fixtures.mjs'

test('deux instances et leur stockage jetable respectent le gel, le drainage et la reprise sur un seul SHA', { timeout: 25_000 }, async t => {
  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(port) && port > 1024 && port !== 59002)
  assert.equal(process.env.FR_FIXTURE_RETOUR_BACKEND, 'postgres-jetable-verifie')
  const controle = ouvrirPoolPostgresLocal('postgres')
  const poolA = ouvrirPoolPostgresLocal('fr_recette_service')
  const poolB = ouvrirPoolPostgresLocal('fr_recette_service')

  const origine = 'https://fixture-preview.vercel.app'
  const branche = 'feature/fixture'
  const revisionA = 'a'.repeat(40)
  const revisionB = 'b'.repeat(40)
  const { catalogue, octets } = preparerMigrationSynthetique()
  const ecritures = []
  const entreeMutation = Promise.withResolvers()
  const finirMutation = Promise.withResolvers()
  const enCours = { valeur: null }
  t.after(async () => {
    finirMutation.resolve()
    try { await enCours.valeur } finally { await Promise.all([controle.end(), poolA.end(), poolB.end()]) }
  })
  assert.equal((await controle.query("SELECT to_regnamespace('secours_backend_jetable') IS NOT NULL AS ok")).rows[0].ok, true)
  const dossier = Object.values(catalogue.documents).find(doc => doc.slot === 'dossier-inscription')
  const backend = (revision, deploiement, pool, attendre) => assemblerPreview({
    env: { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_REGION: 'fra1',
      VERCEL_GIT_COMMIT_REF: branche, VERCEL_GIT_COMMIT_SHA: revision, FR_PREVIEW_SHA: revision, VERCEL_DEPLOYMENT_ID: deploiement, CRON_SECRET: 'c'.repeat(32) },
    cible: { origine, branche, revision, cron: true },
    ouvrirPurge: () => assert.fail('Le traitement planifié ne doit pas démarrer pendant le gel'),
    horloge: () => maintenant,
    ouvrirPoolGel: () => pool,
    ouvrirBlob: () => ({
      lireCatalogue: async () => ({ catalogue, etag: '"fixture"' }),
      lireFichier: async chemin => octets.has(chemin) ? new Response(octets.get(chemin)).body : null,
    }),
    preparerAuth: () => ({
      traiter: async () => {
        if (attendre) {
          entreeMutation.resolve()
          await finirMutation.promise
        }
        // Un effet externe borné de l’opération, simulé sur le stockage jetable.
        dossier.withdrawnAt = maintenant
        octets.set('fixture-sans-publication', Buffer.from(revision))
        ecritures.push(revision)
        return new Response(null, { status: 204 })
      },
      chargerRuntime: () => assert.fail('La lecture publique ne charge jamais le runtime Auth'),
    }),
  })
  const instanceA = backend(revisionA, 'dpl_fixtureA', poolA, true)
  const instanceB = backend(revisionB, 'dpl_fixtureB', poolB, false)
  const memeShaAutreDeploiement = backend(revisionB, 'dpl_fixtureC', poolB, false)
  const creerMutation = () => new Request(origine + '/api/auth/sign-out', { method: 'POST', headers: { origin: origine } })
  const lireDossier = () => new Request(origine + '/docs/DossierInscription.pdf')
  assert.equal((await instanceA(creerMutation())).status, 503, 'Le schéma commence fermé')
  await assert.rejects(poolA.query('UPDATE app_preview.admission SET ouvert = true WHERE singleton'), { code: '42501' })
  await controle.query('UPDATE app_preview.admission SET ouvert = true, revision = $1, deploiement = $2 WHERE singleton', [revisionA, 'dpl_fixtureA'])
  assert.equal((await instanceA(lireDossier())).status, 200)

  enCours.valeur = instanceA(creerMutation())
  await entreeMutation.promise
  await controle.query('UPDATE app_preview.admission SET ouvert = false WHERE singleton')
  const exclusif = client => client.query('SELECT pg_try_advisory_xact_lock($1::bigint) AS acquis', [CLE_GEL_PREVIEW])
  assert.equal((await dansTransaction(controle, exclusif)).rows[0].acquis, false, 'Une écriture admise reste à drainer')
  assert.equal((await instanceA(creerMutation())).status, 503)
  assert.equal((await instanceB(creerMutation())).status, 503)
  assert.equal((await instanceA(new Request(origine + '/api/maintenance/quotidienne'))).status, 404)
  assert.equal((await instanceA(new Request(origine + '/api/maintenance/quotidienne', {
    headers: { authorization: 'Bearer ' + 'c'.repeat(32) },
  }))).status, 503)
  assert.equal((await instanceA(new Request(origine + '/api/admin/documents/actions',
    { method: 'POST', headers: { origin: origine } }))).status, 503)
  assert.equal((await instanceA(new Request(origine + '/api/documents/retour-depot-direct', { method: 'POST' }))).status, 404)

  // Le client Blob déjà autorisé ne passe pas par la Function. Ce modèle ne lui donne jamais de publication.
  octets.set('fixture-depot-deja-autorise', Buffer.from('octets privés'))
  assert(!Object.values(catalogue.files).some(fichier => fichier.pathname === 'fixture-depot-deja-autorise'))
  finirMutation.resolve()
  assert.equal((await enCours.valeur).status, 204)
  assert.deepEqual(ecritures, [revisionA])
  assert.equal((await instanceB(lireDossier())).status, 404)
  await dansTransaction(controle, async client => {
    assert.equal((await exclusif(client)).rows[0].acquis, true)
    assert.equal((await instanceA(creerMutation())).status, 503, 'Le verrou exclusif ferme aussi l’admission')
    await client.query('UPDATE app_preview.admission SET ouvert = true, revision = $1, deploiement = $2 WHERE singleton', [revisionB, 'dpl_fixtureB'])
  })
  assert.equal((await instanceA(creerMutation())).status, 503, 'L’ancien SHA reste exclu')
  assert.equal((await memeShaAutreDeploiement(creerMutation())).status, 503, 'Un autre déploiement du même SHA reste exclu')
  assert.equal((await instanceB(creerMutation())).status, 204)
  assert.deepEqual(ecritures, [revisionA, revisionB])
  assert.equal((await instanceB(lireDossier())).status, 404, 'Le retrait demeure après reprise')

  const admettre = creerGelPostgres({ pool: poolB, revision: revisionB, deploiement: 'dpl_fixtureB' })
  const incertaine = await admettre(async () => { throw Error('Effet externe incertain') })
  assert.equal((await incertaine.json()).erreur, 'ECRITURE_A_RECONCILIER')
  await controle.query('UPDATE app_preview.admission SET ouvert = false WHERE singleton')
})
