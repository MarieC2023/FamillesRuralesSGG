import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { Socket } from 'node:net'
import { test } from 'node:test'
import { verifyPassword } from 'better-auth/crypto'
import { preparerInterventionAdminPlus } from '../../scripts/auth/admin-plus.js'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

const cible = { environnement: 'recette', idCible: 'branche-fixture', roleOperateur: 'operateur_fictif', hote: 'db.example.invalid' }
const canal = { idCible: cible.idCible, hote: cible.hote, role: cible.roleOperateur,
  roleSession: cible.roleOperateur, base: 'neondb', tls: 'verify-full', authentification: 'SCRAM-SHA-256-PLUS',
  identiteOperateurVerifiee: true }
const code = nombre => Buffer.alloc(32, nombre).toString('base64url')
const initial = { action: 'amorcer', identifiant: 'gestion-fixture', nom: 'Profil fictif',
  motDePasse: 'Phrase de passe fictive pour le test', nouveauCodeSecours: code(1) }
const amorcage = { ...initial, identifiant: 'gestion_fixture' }
const secours = { ...amorcage, action: 'secourir', motDePasse: 'Nouvelle phrase de passe fictive',
  codeSecours: code(1), nouveauCodeSecours: code(2) }

function stockage(preuve = canal) {
  let etat = { profils: [], codes: [], journal: [], sessions: 0, defis: 0, facteurs: 0 }
  let file = Promise.resolve()
  let panneAudit = false
  let verrous = 0
  return {
    lire: () => structuredClone(etat),
    verrous: () => verrous,
    injecterPanne: () => { panneAudit = true },
    simulerConnexions() { etat.sessions = 2; etat.defis = 1; etat.facteurs = 1 },
    transaction(travail) {
      const suite = file.then(async () => {
        const copie = structuredClone(etat)
        const resultat = await travail({
          attesterCanal: async () => preuve,
          verrouillerAdminPlus: async () => { verrous++ },
          lireProfilsAdminPlus: async () => copie.profils,
          creerProfilEnEnrolement: async ({ id, username, passwordHash }) => {
            copie.profils.push({ id, username, passwordHash, etat: 'actif', revision: 0, enrollementRequis: true })
          },
          enregistrerCode: async (id, revision, empreinte) => {
            assert.equal(empreinte.length, 32)
            copie.codes.push({ id, revision, empreinte: empreinte.toString('hex'), consomme: false })
          },
          consommerCode: async (id, revision, empreinte) => {
            const code = copie.codes.find(c => c.id === id && c.revision === revision &&
              c.empreinte === empreinte.toString('hex') && !c.consomme)
            if (code) code.consomme = true
            return Boolean(code)
          },
          reinitialiserPourEnrolement: async ({ id, revision, passwordHash }) => {
            const profil = copie.profils.find(p => p.id === id)
            Object.assign(profil, { revision, passwordHash, enrollementRequis: true })
            copie.sessions = copie.defis = copie.facteurs = 0
          },
          auditer: async (action, id) => {
            if (panneAudit) { panneAudit = false; throw new Error('PANNE_AUDIT') }
            copie.journal.push({ action, id })
          }
        })
        etat = copie
        return resultat
      })
      file = suite.catch(() => {})
      return suite
    }
  }
}

test('la cible et le canal indépendant sont obligatoires avant verrou ou écriture', async () => {
  for (const preuve of [
    { ...canal, hote: 'autre.example.invalid' }, { ...canal, idCible: 'autre-branche' },
    { ...canal, roleSession: 'autre_role' }, { ...canal, identiteOperateurVerifiee: false },
    { ...canal, authentification: 'SCRAM-SHA-256' }, { ...canal, tls: 'require' }
  ]) {
    const memoire = stockage(preuve)
    await assert.rejects(preparerInterventionAdminPlus(memoire, cible)(amorcage), { message: 'CANAL_ADMIN_PLUS_REFUSE' })
    assert.equal(memoire.verrous(), 0)
    assert.deepEqual(memoire.lire().journal, [])
  }
})

test('deux amorçages concurrents créent un seul profil limité à l’enrôlement', async () => {
  const memoire = stockage()
  const intervenir = preparerInterventionAdminPlus(memoire, cible)
  await assert.rejects(intervenir(initial), { message: 'SAISIE_ADMIN_PLUS_INVALIDE' })
  const essais = await Promise.allSettled([intervenir(amorcage), intervenir(amorcage)])
  assert.equal(essais.filter(r => r.status === 'fulfilled').length, 1)
  assert.equal(essais.find(r => r.status === 'rejected').reason.message, 'AMORCAGE_ADMIN_PLUS_REFUSE')
  assert.equal(memoire.lire().profils[0].enrollementRequis, true)
  assert.equal(memoire.lire().codes.length, 1)
})

test('un code erroné échoue, le rollback restaure l’état et le code n’est utilisable qu’une fois', async () => {
  const memoire = stockage()
  const intervenir = preparerInterventionAdminPlus(memoire, cible)
  const { id } = await intervenir(amorcage)
  memoire.simulerConnexions()
  const avant = memoire.lire()
  await assert.rejects(intervenir({ ...secours, codeSecours: code(3) }), { message: 'SECOURS_ADMIN_PLUS_REFUSE' })
  memoire.injecterPanne()
  await assert.rejects(intervenir(secours), { message: 'PANNE_AUDIT' })
  assert.deepEqual(memoire.lire(), avant)
  const essais = await Promise.allSettled([intervenir(secours), intervenir(secours)])
  assert.deepEqual(essais.find(r => r.status === 'fulfilled').value, { id })
  assert.equal(essais.find(r => r.status === 'rejected').reason.message, 'SECOURS_ADMIN_PLUS_REFUSE')
  const apres = memoire.lire()
  assert.deepEqual([apres.sessions, apres.defis, apres.facteurs], [0, 0, 0])
  assert.equal(apres.profils[0].revision, 1)
  assert.equal(apres.profils[0].enrollementRequis, true)
  assert(apres.codes[0].consomme)
  assert.equal(apres.codes[1].consomme, false)
  assert.equal(apres.journal.length, 2)
  assert(await verifyPassword({ hash: apres.profils[0].passwordHash, password: secours.motDePasse }))
})
