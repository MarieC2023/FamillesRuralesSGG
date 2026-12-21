import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contexteDocumentaire } from '../../server/auth/documentaire.js'
import { espacesAdministrables, normaliserEspaces, peutVoirCategorie, peutVoirEspace } from '../../shared/espaces-administrables.js'

test('Le catalogue filtre les espaces et conserve la restauration historique', () => {
  assert.deepEqual(normaliserEspaces(['equipe', 'loisirs']), ['loisirs', 'equipe'])
  for (const invalide of [undefined, [], ['equipe', 'equipe'], ['espace-inconnu'], ['__proto__']]) {
    assert.equal(normaliserEspaces(invalide), null)
  }
  for (const espace of Object.keys(espacesAdministrables)) {
    assert.equal(peutVoirEspace('MANAGER', undefined, espace), espace === 'restauration')
    assert(peutVoirEspace('ADMIN', [], espace))
    assert(peutVoirEspace('SUPER_ADMIN', [], espace))
  }
  assert(peutVoirCategorie('MANAGER', undefined, 'restauration.menus'))
  assert(!peutVoirCategorie('MANAGER', undefined, 'restauration.vacances'))
  assert(!peutVoirCategorie('MANAGER', [], 'restauration.menus'))
  assert(!peutVoirCategorie('MANAGER', ['loisirs'], 'administratif'))
  assert(!peutVoirEspace('MANAGER', ['equipe'], 'maintenance'))
})

test('Un Gestionnaire multi-espace ne dispose pas de la purge et une revision obsolete est refusee', async () => {
  let preuve = {
    user_id: '10000000-0000-0000-0000-000000000001', session_id: '10000000-0000-0000-0000-000000000002',
    role: 'MANAGER', etat: 'actif', usage: 'metier', revision_acces: 1, espaces_gestion: Object.keys(espacesAdministrables)
  }
  const contexte = await contexteDocumentaire(async () => preuve, new Uint8Array(32))
  assert(contexte)
  assert(await contexte.autoriser({ categorie: 'administratif', action: 'restaurer', slot: null }))
  assert(!await contexte.autoriser({ categorie: 'administratif', action: 'supprimer_definitivement', slot: null }))
  assert(await contexte.autoriserEspace('equipe'))
  assert(!await contexte.autoriserDirection())
  assert(!await contexte.autoriserMaintenance())
  preuve = { ...preuve, revision_acces: 2, espaces_gestion: ['administratif'] }
  assert(!await contexte.sessionValide())
  assert(!await contexte.autoriserEspace('equipe'))
  assert(!await contexte.autoriser({ categorie: 'administratif' }))
})
