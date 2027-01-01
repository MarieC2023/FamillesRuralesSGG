import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { Socket } from 'node:net'
import { test } from 'node:test'
import { creerPortOperateurPostgres } from '../../scripts/auth/port-operateur-postgres.js'
import { preparerInterventionAdminPlus } from '../../scripts/auth/admin-plus.js'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

const cible = { environnement: 'recette', idCible: 'branche-fixture', roleOperateur: 'operateur_fictif', hote: 'db.example.invalid' }
const canal = { idCible: cible.idCible, hote: cible.hote, tls: 'verify-full', authentification: 'SCRAM-SHA-256-PLUS',
  identiteOperateurVerifiee: true }
const demande = { action: 'amorcer', identifiant: 'admin_fixture', nom: 'Compte synthétique', motDePasse: 'Phrase de passe fictive uniquement',
  nouveauCodeSecours: Buffer.alloc(32, 1).toString('base64url') }

function creerCanal({ role = cible.roleOperateur, panne, profil, permissions = false } = {}) {
  const traces = []
  const ouvrir = async () => ({
    attestation: canal,
    client: { async query(texte, parametres) {
      const sql = texte.trim()
      traces.push({ sql, parametres })
      if (panne && sql.includes(panne)) throw new Error('DETAIL_INTERNE_NE_PAS_PROPAGER')
      if (sql.startsWith('SELECT current_database')) return { rows: [{ base: 'neondb', role, roleSession: role }] }
      if (sql.includes("attname = 'role_metier'")) return { rows: [{ permissions }] }
      if (sql.startsWith('SELECT p.user_id')) return { rows: profil ? [profil] : [] }
      return { rowCount: 1 }
    } },
    fermer: async () => traces.push({ sql: 'FERMER' })
  })
  return { traces, intervenir: preparerInterventionAdminPlus(creerPortOperateurPostgres(ouvrir), cible) }
}

test('le port refuse le rôle SQL inattendu avant verrou et écritures', async () => {
  const { intervenir, traces } = creerCanal({ role: 'fr_recette_service' })
  await assert.rejects(intervenir(demande), { message: 'CANAL_ADMIN_PLUS_REFUSE' })
  assert.deepEqual(traces.slice(-2).map(t => t.sql), ['ROLLBACK', 'FERMER'])
  assert(!traces.some(t => /INSERT|advisory_xact_lock/.test(t.sql)))
})

test('amorçage paramétré dans une transaction et rollback sur erreur de journal', async () => {
  const { intervenir, traces } = creerCanal({ panne: 'INSERT INTO app_auth.journal_securite' })
  await assert.rejects(intervenir(demande), { message: 'REQUETE_ADMIN_PLUS_REFUSEE' })
  assert.deepEqual(traces.slice(-2).map(t => t.sql), ['ROLLBACK', 'FERMER'])
  assert(traces.some(t => t.sql.includes('pg_advisory_xact_lock(46821, 41)')))
  assert(!traces.some(t => t.sql.includes(demande.motDePasse) || t.sql.includes(demande.identifiant)))
  assert(!traces.some(t => t.parametres?.includes(demande.motDePasse) || t.parametres?.includes(demande.nouveauCodeSecours)))
  assert.equal(traces.find(t => t.sql.startsWith('INSERT INTO app_auth.secours_admin_plus')).parametres[2].length, 32)
})

test('le port opérateur utilise le rôle physique du schéma des permissions', async () => {
  const { intervenir, traces } = creerCanal({ permissions: true })
  await intervenir(demande)
  assert(traces.some(trace => trace.sql.includes('profil_securite (user_id, role_metier,')))
})

test('secours révoque les sessions, le facteur et les défis dans la transaction', async () => {
  const profil = { id: '00000000-0000-4000-8000-000000000001', username: demande.identifiant, etat: 'actif', revision: 3 }
  const { intervenir, traces } = creerCanal({ profil })
  await intervenir({ ...demande, action: 'secourir', codeSecours: demande.nouveauCodeSecours,
    nouveauCodeSecours: Buffer.alloc(32, 2).toString('base64url') })
  for (const table of ['session', 'defi_totp', '"twoFactor"']) {
    assert(traces.some(t => t.sql.startsWith('DELETE FROM app_auth.' + table) && t.parametres[0] === profil.id))
  }
  assert.deepEqual(traces.slice(-2).map(t => t.sql), ['COMMIT', 'FERMER'])
})

test('une réponse de COMMIT perdue expose une référence d’audit et ne relance aucune mutation', async () => {
  const { intervenir, traces } = creerCanal({ panne: 'COMMIT' })
  await assert.rejects(intervenir(demande), e => e.message === 'COMMIT_ADMIN_PLUS_INCERTAIN' &&
    e.operationId === traces.find(t => t.sql.startsWith('INSERT INTO app_auth.journal_securite')).parametres[0])
  assert.deepEqual(traces.slice(-2).map(t => t.sql), ['COMMIT', 'FERMER'])
})
