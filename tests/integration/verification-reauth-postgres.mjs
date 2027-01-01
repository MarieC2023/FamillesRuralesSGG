import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { lirePreuveSession, renouvelerPreuve, sessionFraiche } from '../../server/auth/sessions.js'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

test('PostgreSQL lie la preuve renouvelée à la révision, au mot de passe et à la session', async t => {
  const premier = ouvrirPoolPostgresLocal('fr_recette_service')
  const deuxieme = ouvrirPoolPostgresLocal('fr_recette_service')
  t.after(() => Promise.all([premier.end(), deuxieme.end()]))
  const userId = randomUUID()
  const id = randomUUID()
  const username = 't_' + userId.replaceAll('-', '').slice(0,20)
  const hash = randomBytes(32).toString('hex')
  await premier.query(`
    INSERT INTO app_auth."user" (id, name, email, "emailVerified", username, "displayUsername")
    VALUES ($1,'Fixture locale',$2,false,$3,$3)
  `,[userId,userId+'@comptes.invalid',username])
  await premier.query("INSERT INTO app_auth.profil_securite (user_id, role, etat) VALUES ($1,'ADMIN','actif')",[userId])
  await premier.query(`INSERT INTO app_auth.account (id,"accountId","providerId","userId",password,"updatedAt")
    VALUES ($1,$2,'credential',$3,$4,clock_timestamp())`,[randomUUID(),userId,userId,hash])
  await premier.query(`INSERT INTO app_auth.session (id, "userId", token, "createdAt", "expiresAt", "updatedAt")
    VALUES ($1,$2,$3,clock_timestamp() - interval '2 minutes',clock_timestamp() + interval '10 minutes',clock_timestamp())`,
  [id,userId,randomUUID()])
  await premier.query("INSERT INTO app_auth.preuve_session (session_id,revision_acces,usage) VALUES ($1,0,'metier')",[id])
  const session = { id, userId }
  const instantane = await lirePreuveSession(premier,session)
  assert(instantane)
  assert.equal(sessionFraiche(instantane,60),false)
  assert.equal(await renouvelerPreuve(deuxieme,instantane,session,{ hash:'ancien-hash-fictif' }),false)
  assert.equal(await renouvelerPreuve(deuxieme,instantane,session,{ hash, empreinteTotp:randomBytes(32) }),false)
  assert.equal(await renouvelerPreuve(deuxieme,instantane,session,{ hash }),true)
  const rafraichie = await lirePreuveSession(premier,session)
  assert(sessionFraiche(rafraichie,60))
  assert.equal(rafraichie.session_creee_le.getTime(),instantane.session_creee_le.getTime())
  await premier.query('UPDATE app_auth.profil_securite SET revision_acces = 1 WHERE user_id = $1',[userId])
  assert.equal(await renouvelerPreuve(deuxieme,instantane,session,{ hash }),false)
  assert.equal(await lirePreuveSession(premier,session),null)
})
