import assert from 'node:assert/strict'
import { test } from 'node:test'
import { codeFictif, histoire, password } from './fixture-integration.mjs'

const compte = { identifiant:'reprise_invitation', nom:'Compte de recette', role:'MANAGER' }
const connexion = { username:'test_compte', password }

test('une session Direction ancienne confirme son identité avant de reprendre une invitation', async () => {
  const f = await histoire('ADMIN', { comptesExemple:true })
  assert.equal((await f.appel('/sign-in/username',connexion)).code,200)
  const ancienne = f.data.session[0]
  ancienne.createdAt = new Date(Date.now() - 120_000)
  const delaiInitial = ancienne.expiresAt
  const ancienneSession = [...f.cookies]
  const attente = await f.appel('/api/admin/comptes',compte)
  assert.equal(attente.code,403)
  assert.equal(attente.corps.erreur,'PREUVE_COMPTE_ANCIENNE')
  assert.equal(f.journal.length,0)
  assert.equal((await f.appel('/reauthentifier',{ password:'mot de passe incorrect fictif' })).code,401)
  assert.equal(f.preuves.get(ancienne.id).mot_de_passe_verifie_le,undefined)
  assert.equal((await f.appel('/reauthentifier',{ password })).code,200)
  assert.deepEqual([...f.cookies],ancienneSession)
  assert.equal(f.data.session[0].expiresAt,delaiInitial)
  const reprise = await f.appel('/api/admin/comptes',compte)
  assert.equal(reprise.code,201)
  assert.deepEqual(f.journal,['compte_cree'])

  const cible = '/api/admin/comptes/' + reprise.corps.id
  assert.equal((await f.appel(cible,{ etat:'desactive', revision:0 },'PATCH')).code,200)
  assert.equal((await f.appel(cible+'/recuperation',{ revision:0 })).code,409)
  assert.equal(f.journal.length,2)
  f.profil.revision_acces++
  assert.equal((await f.appel('/reauthentifier',{ password })).corps.erreur,'SESSION_INDISPONIBLE')
  f.profil.revision_acces--
  f.profil.etat = 'desactive'
  assert.equal((await f.appel('/reauthentifier',{ password })).corps.erreur,'SESSION_INDISPONIBLE')
  f.profil.etat = 'actif'
  ancienne.expiresAt = new Date(Date.now() - 1000)
  assert.equal((await f.appel('/reauthentifier',{ password })).corps.erreur,'SESSION_INDISPONIBLE')
})

test('la confirmation Admin+ conserve le TOTP et refuse le rejeu de la même preuve', async () => {
  const f = await histoire('SUPER_ADMIN',{ enrollement:true })
  assert.equal((await f.appel('/sign-in/username',connexion)).corps.etape,'enrollement')
  const { totpURI } = (await f.appel('/two-factor/enable',{ password })).corps
  assert.equal((await f.appel('/two-factor/verify-totp',{ code:codeFictif(totpURI) })).code,200)
  const session = f.data.session.at(-1)
  session.createdAt = new Date(Date.now() - 120_000)
  f.preuves.get(session.id).totp_verifie_le = new Date(Date.now() - 90_000)
  assert.equal((await f.appel('/api/admin/comptes',compte)).corps.erreur,'PREUVE_COMPTE_ANCIENNE')
  assert.equal((await f.appel('/reauthentifier',{ password })).code,400)
  const code = codeFictif(totpURI)
  assert.equal((await f.appel('/reauthentifier',{ password, code })).code,200)
  assert.equal((await f.appel('/reauthentifier',{ password, code })).code,401)
  assert.equal((await f.appel('/api/admin/comptes',compte)).code,201)
})
