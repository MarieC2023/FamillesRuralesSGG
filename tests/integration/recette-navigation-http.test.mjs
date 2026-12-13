import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { password } from '../auth/fixture-integration.mjs'

test('hôte local : Better Auth, comptes, journal, expiration et déconnexion', async t => {
  const { hote, origine, fixture } = await lancerRecetteLocale()
  t.after(() => new Promise(resolve => hote.close(resolve)))
  const cookies = new Map()
  async function appeler(path, method = 'GET', body) {
    const headers = { origin: origine, cookie: [...cookies.values()].join('; ') }
    if (body !== undefined) headers['content-type'] = 'application/json'
    const resultat = await fetch(origine + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    for (const valeur of resultat.headers.getSetCookie()) {
      const paire = valeur.split(';', 1)[0]
      const position = paire.indexOf('=')
      if (paire.length === position + 1) cookies.delete(paire.slice(0, position))
      else cookies.set(paire.slice(0, position), paire)
    }
    return resultat
  }
  assert.equal((await appeler('/api/admin/comptes')).status, 403)
  assert.equal((await appeler('/api/admin/documents')).status, 403)
  assert.equal((await fetch(origine + '/api/auth/sign-in/username', {
    method: 'POST', headers: { origin: 'https://autre.example.invalid', 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test_compte', password })
  })).status, 403)
  assert.equal((await appeler('/api/auth/sign-in/username', 'POST', { username: 'test_compte', password: 'mot de passe invalide' })).status, 401)
  const connexion = await appeler('/api/auth/sign-in/username', 'POST', { username: 'test_compte', password })
  assert.equal(connexion.status, 200)
  const entetes = connexion.headers.getSetCookie().join('\n')
  assert.match(entetes, /HttpOnly/i)
  assert.match(entetes, /Secure/i)
  assert.match(entetes, /SameSite=Strict|SameSite=Lax/i)
  assert.equal((await (await appeler('/api/auth/get-session')).json()).session.role, 'ADMIN')
  assert.equal((await appeler('/api/admin/documents')).status, 200)
  assert.equal((await appeler('/api/admin/comptes')).status, 200)

  const espaceInterne = await appeler('/api/admin/comptes', 'POST', { nom:'test', identifiant:'test blabla', role:'MANAGER' })
  assert.equal(espaceInterne.status, 400)
  const invitation = await appeler('/api/admin/comptes', 'POST', {
    nom: 'Responsable synthétique', identifiant: 'testblabla', role: 'MANAGER'
  })
  assert.equal(invitation.status, 201)
  const compte = await invitation.json()
  assert((await (await appeler('/api/admin/comptes')).json()).comptes.some(ligne => ligne.id === compte.id))
  const dates = fixture.data.session.map(session => session.createdAt)
  for (const session of fixture.data.session) session.createdAt = new Date(Date.now() - 61_000)
  assert.equal((await appeler('/api/admin/comptes')).status, 200)
  const refus = [
    await appeler('/api/admin/comptes', 'POST', { nom:'Autre profil fictif', identifiant:'autre_test', role:'MANAGER' }),
    await appeler('/api/admin/comptes/' + compte.id + '/recuperation', 'POST', {}),
    await appeler('/api/admin/comptes/' + compte.id, 'PATCH', { etat:'desactive' })
  ]
  for (const reponse of refus) {
    assert.equal(reponse.status, 403)
    assert.deepEqual(await reponse.json(), { erreur:'PREUVE_COMPTE_ANCIENNE' })
  }
  const refusRole = await appeler('/api/admin/comptes', 'POST', { nom:'Autre rôle', identifiant:'autre_role', role:'ADMIN' })
  assert.equal(refusRole.status, 403)
  assert.deepEqual(await refusRole.json(), { erreur:'ACCES_REFUSE' })
  fixture.data.session.forEach((session, index) => { session.createdAt = dates[index] })
  assert.equal((await appeler('/api/admin/comptes/' + compte.id + '/recuperation', 'POST', {})).status, 200)
  assert.equal((await appeler('/api/admin/comptes/' + compte.id, 'PATCH', { etat: 'desactive' })).status, 200)
  const journal = await (await appeler('/api/admin/journal')).json()
  assert(journal.journal.some(entree => entree.action === 'compte_cree'), JSON.stringify({ actions: journal.journal.map(e => e.action), fixture: fixture.journal, comptes: journal.comptes }))
  assert(journal.journal.some(entree => entree.action === 'compte_desactive'))

  for (const session of fixture.data.session) session.expiresAt = new Date(0)
  const expiree = await appeler('/api/admin/comptes')
  assert.equal(expiree.status, 403)
  assert.deepEqual(await expiree.json(), { erreur:'SESSION_INDISPONIBLE' })
  assert.equal((await (await appeler('/api/auth/get-session')).json()).session, null)
  assert.equal((await appeler('/api/admin/documents')).status, 403)
  assert.equal((await appeler('/api/auth/sign-in/username', 'POST', { username: 'test_compte', password })).status, 200)
  assert.equal((await appeler('/api/auth/sign-out', 'POST')).status, 200)
  assert.equal((await (await appeler('/api/auth/get-session')).json()).session, null)
})
