import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contexteDocumentaire } from '../../server/auth/documentaire.js'
import { id } from '../documents/fixtures.mjs'

const cle = new Uint8Array(32).fill(7)
const initial = { user_id: id(1), session_id: id(2), revision_acces: 1, etat: 'actif', role: 'MANAGER', usage: 'metier' }

test('l’empreinte dépend de la preuve serveur et change pour une autre session du même acteur', async () => {
  const premier = await contexteDocumentaire(async () => initial, cle)
  const second = await contexteDocumentaire(async () => ({ ...initial, session_id: id(3) }), cle)
  assert.equal(premier.acteur, second.acteur)
  assert.match(premier.scopeKey, /^[a-f0-9]{64}$/)
  assert.notEqual(premier.scopeKey, second.scopeKey)
  assert.equal(await premier.autoriser({ categorie: 'restauration.menus' }), true)
  assert.equal(await premier.autoriser({ categorie: 'administratif' }), false)
  assert.equal(await premier.autoriser({ categorie: 'restauration.vacances' }), false)
  assert.equal(await premier.autoriser({ categorie: 'restauration.menus', action: 'supprimer_definitivement' }), false)
  assert.equal(await contexteDocumentaire(async () => ({ ...initial, role: 'SUPER_ADMIN' }), cle), null)
  for (const role of ['ADMIN', 'SUPER_ADMIN']) {
    const maintenant = new Date().toISOString()
    const direction = await contexteDocumentaire(async () => ({ ...initial, role,
      totp_verifie_le: maintenant, session_creee_le: maintenant }), cle, 60)
    assert.equal(await direction.autoriser({ categorie: 'restauration.menus', action: 'supprimer_definitivement' }), true)
    assert.equal(await direction.autoriserMaintenance(), role === 'SUPER_ADMIN')
    const ancienne = await contexteDocumentaire(async () => ({ ...initial, role,
      totp_verifie_le: '2020-12-09T12:00:00Z', session_creee_le: '2020-12-09T12:00:00Z' }), cle, 60)
    assert.equal(await ancienne.autoriser({ categorie: 'restauration.menus', action: 'supprimer_definitivement' }), false)
    assert.equal(await ancienne.autoriser({ categorie:'restauration.menus', action:'supprimer_definitivement', slot:null }), role === 'ADMIN')
    assert.equal(await ancienne.autoriser({ categorie:'administratif', action:'supprimer_definitivement', slot:'coupon-inscription' }), false)
  }
})

test('la relecture des droits bloque une session révoquée ou un profil qui change de révision', async () => {
  let preuve = { ...initial }
  const contexte = await contexteDocumentaire(async () => preuve, cle)
  preuve = { ...initial, revision_acces: 2, role: 'ADMIN' }
  assert.equal(await contexte.autoriser({ categorie: 'restauration.menus' }), false)
  preuve = null
  assert.equal(await contexte.autoriser({ categorie: 'restauration.menus' }), false)
  assert.equal(await contexteDocumentaire(async () => preuve, cle), null)
})
