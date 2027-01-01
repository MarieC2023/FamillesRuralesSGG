import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { verifyPassword } from 'better-auth/crypto'
import { amorcerAdminFixture, identifiantAdminFixture } from '../../scripts/recette/amorcer-admin-fixture-livraison.mjs'
import { creerAdmissionPdfLivraison } from '../../server/vercel/admission-pdf-livraison.js'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

test('la base jetable prépare un seul Admin+ sans session par le hachage Better Auth', async () => {
  const pool = ouvrirPoolPostgresLocal('postgres', { schemaAuth: true })
  try {
    const motDePasse = 'Fictive!' + randomBytes(24).toString('hex')
    const id = await amorcerAdminFixture(pool, motDePasse)
    const { rows: [profil] } = await pool.query(
      'SELECT u.username,p.role_metier,p.enrollement_requis,a.password FROM app_auth."user" u ' +
      'JOIN app_auth.profil_securite p ON p.user_id=u.id JOIN app_auth.account a ON a."userId"=u.id WHERE u.id=$1', [id]
    )
    assert.equal(profil.username, identifiantAdminFixture)
    assert.equal(profil.role_metier, 'SUPER_ADMIN')
    assert.equal(profil.enrollement_requis, true)
    assert(profil.password !== motDePasse && await verifyPassword({ hash: profil.password, password: motDePasse }))
    const { rows: [etat] } = await pool.query('SELECT count(*)::integer AS total FROM app_auth.session')
    assert.equal(etat.total, 0)
    await assert.rejects(() => amorcerAdminFixture(pool, motDePasse), /BASE_FIXTURE_NON_VIDE/)
  } finally { await pool.end() }
})

test('la réservation est globale, le crédit court est unique et une fin incertaine garde le créneau fermé', async () => {
  const root = ouvrirPoolPostgresLocal('postgres')
  const service1 = ouvrirPoolPostgresLocal('fr_recette_service')
  const service2 = ouvrirPoolPostgresLocal('fr_recette_service')
  try {
    const premier = creerAdmissionPdfLivraison({ pool: service1, deploiement: 'dpl_synthetique01234' })
    const autre = creerAdmissionPdfLivraison({ pool: service2, deploiement: 'dpl_synthetique56789' })
    await assert.rejects(() => service1.query('SELECT * FROM app_pdf_livraison.creneau'), { code: '42501' })
    await premier(true, async fini => {
      await assert.rejects(() => autre(false, () => assert.fail()), /ADMISSION_PDF_REFUSEE/)
      fini()
    })
    await assert.rejects(() => premier(true, () => assert.fail()), /ADMISSION_PDF_REFUSEE/)
    await autre(false, fini => fini())
    await autre(false, () => undefined)
    await assert.rejects(() => premier(false, () => assert.fail()), /ADMISSION_PDF_REFUSEE/)
    const { rows: [etat] } = await root.query('SELECT deploiement, reservation IS NOT NULL AS retenue FROM app_pdf_livraison.creneau')
    assert.deepEqual(etat, { deploiement: 'dpl_synthetique56789', retenue: true })
  } finally { await Promise.all([root.end(), service1.end(), service2.end()]) }
})
