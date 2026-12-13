import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertesMaintenance } from '../../src/admin/maintenance.js'

test('la maintenance distingue un état sans preuve, un nettoyage partiel ou ancien et un échec', () => {
  const releveAu = '2026-12-13T10:00:00Z'
  const journal = { comptes: true }
  assert.deepEqual(alertesMaintenance({ journal, espace: { releveAu } }).map(a => a.niveau), ['Information'])
  assert.deepEqual(alertesMaintenance({ journal, espace: { releveAu, dernierSuccesNettoyage: '2026-12-11T10:00:01Z' } }), [])
  const ancien = { releveAu, dernierSuccesNettoyage: '2026-12-11T10:00:00Z' }
  assert.deepEqual(alertesMaintenance({ journal, espace: ancien }).map(a => a.niveau), ['Avertissement'])
  assert.deepEqual(alertesMaintenance({ journal, espace: { ...ancien, nettoyage: { status: 'partiel' } } })
    .map(a => a.niveau), ['Avertissement', 'Avertissement'])
  assert.deepEqual(alertesMaintenance({ journal, espace: { ...ancien, nettoyage: { status: 'echec' } } })
    .map(a => a.niveau), ['Intervention', 'Avertissement'])
  assert.deepEqual(alertesMaintenance({ espace: null, journal: null }).map(a => a.niveau), ['Intervention', 'Avertissement'])
})
