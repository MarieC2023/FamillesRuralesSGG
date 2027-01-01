import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pagesAdministratives } from '../../shared/emplacements-administratifs.js'
import { codeFictif, password } from '../auth/fixture-integration.mjs'
import { configCandidat, lancerCandidatPostgresLocal, profilsCandidat } from './candidat-postgres-local.mjs'

test('les trois profils utilisent le même catalogue et conservent leurs sessions après le redémarrage local', async t => {
  const config = configCandidat()
  let serveur = await lancerCandidatPostgresLocal({ config })
  t.after(() => serveur.fermer())
  const clients = profilsCandidat.map(profil => {
    const cookies = new Map()
    async function appeler(path, body, entetes = {}) {
      const { origine } = serveur
      const reponse = await fetch(origine + path, { method: body ? 'POST' : 'GET',
        headers: { origin: origine, 'content-type': 'application/json', cookie: [...cookies.values()].join('; '), ...entetes },
        body: body && JSON.stringify(body) })
      for (const ligne of reponse.headers.getSetCookie()) {
        const pair = ligne.split(';', 1)[0]
        const position = pair.indexOf('=')
        const nom = pair.slice(0, position)
        if (position + 1 === pair.length) cookies.delete(nom)
        else cookies.set(nom, pair)
      }
      return reponse
    }
    return { ...profil, appeler }
  })
  const [technique, direction, restauration] = clients
  const documents = '/api/admin/documents'
  for (const profil of clients) {
    const { appeler, role, username } = profil
    assert.equal((await appeler(documents)).status, 403)
    const reponse = await appeler('/api/auth/sign-in/username', { username, password })
    assert.equal(reponse.status, 200, role)
    if (role === 'SUPER_ADMIN') {
      assert.equal((await reponse.json()).etape, 'enrollement')
      assert.equal((await appeler(documents + '/stockage')).status, 403)
      const enrôlement = await appeler('/api/auth/two-factor/enable', { password })
      assert.equal(enrôlement.status, 200)
      const { totpURI } = await enrôlement.json()
      assert.equal((await appeler('/api/auth/two-factor/verify-totp', { code: codeFictif(totpURI) })).status, 200)
    }
    const session = (await (await appeler('/api/auth/get-session')).json()).session
    assert.equal(session.role, role)
    assert.equal(session.nom, profil.nom)
  }
  const indicateurs = await (await technique.appeler(documents + '/stockage')).json()
  assert.equal(indicateurs.suppressionsLogiquesEnAttente, 0)
  const maintenance = documents + '/maintenance'
  assert.equal((await technique.appeler(maintenance)).status, 200)
  assert.equal((await direction.appeler(maintenance)).status, 403)
  assert.equal((await restauration.appeler(maintenance)).status, 403)
  const indicateursDirection = await (await direction.appeler(documents + '/stockage')).json()
  assert.equal(indicateursDirection.suppressionsLogiquesEnAttente, undefined)
  const documentId = randomUUID()
  const categorieInterdite = { documentId, title: 'Document commun synthétique', altText: null, category: 'loisirs.camps', slot: null }
  assert.equal((await restauration.appeler(documents, categorieInterdite, { 'idempotency-key': randomUUID() })).status, 404)
  const creation = await direction.appeler(documents, { ...categorieInterdite, category: 'restauration.menus' }, { 'idempotency-key': randomUUID() })
  assert.equal(creation.status, 201)
  const identifiantInvite = 'recette_' + randomUUID().replaceAll('-', '').slice(0, 15)
  const invitation = await direction.appeler('/api/admin/comptes', { identifiant: identifiantInvite, nom: 'Invitation redémarrage', role: 'MANAGER' })
  assert.equal(invitation.status, 201)
  await serveur.fermer()
  serveur = await lancerCandidatPostgresLocal({ config })
  for (const profil of clients) {
    assert.equal((await (await profil.appeler('/api/auth/get-session')).json()).session.role, profil.role)
    assert.equal((await profil.appeler(documents + '/' + documentId)).status, 200)
  }
  const listeComptes = await (await direction.appeler('/api/admin/comptes')).json()
  assert(listeComptes.comptes.some(compte => compte.identifiant === identifiantInvite && compte.etat === 'invite'))
  const liste = await (await restauration.appeler(documents)).json()
  assert(liste.every(doc => doc.category.startsWith('restauration.')))
  assert((await serveur.releverCatalogue()).documents[documentId])
  const pdf = new Set(pagesAdministratives.flatMap(({ liens }) => liens.map(({ fichier }) => fichier)))
  assert.equal(pdf.size, 9)
  for (const fichier of pdf) {
    const reponse = await fetch(serveur.origine + '/docs/' + fichier)
    assert.equal(reponse.status, 200)
    assert.deepEqual(Buffer.from(await reponse.arrayBuffer()), await readFile(new URL('../../public/docs/' + fichier, import.meta.url)))
  }
  assert.equal((await fetch(serveur.origine + '/api/route-absente')).status, 404)
})
