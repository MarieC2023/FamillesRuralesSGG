import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertesMaintenance } from '../../src/admin/maintenance.js'
import { creerRapportMaintenance } from '../../server/documents/rapport-maintenance.js'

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

test('le rapport de maintenance exclut les chaînes non autorisées, les URI et les quotas déduits', () => {
  const secretFictif = 'valeur-confidentielle-fictive'
  const instant = '2026-12-14T09:00:00Z'
  const rapport = creerRapportMaintenance({ instant, sha: secretFictif, lecture: {
    releveAu: instant, uri: secretFictif, octetsConnusUniques: 42, quotaOctets: 500,
    repartitionMaintenance: { originaux: 42, jeton: secretFictif },
    nettoyage: { status: 'echec', at: secretFictif, message: secretFictif }
  } })
  assert.equal(rapport.revisionDeployee, null)
  assert.equal(rapport.stockage.dernierNettoyage, null)
  assert.equal(rapport.stockage.quotaOctets, null)
  assert.equal(rapport.stockage.repartition.originaux, 42)
  assert.equal(rapport.services.sitePublic.etat, 'non_verifie')
  assert(!JSON.stringify(rapport).includes(secretFictif))
})
