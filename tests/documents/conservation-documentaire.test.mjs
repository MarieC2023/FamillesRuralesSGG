import assert from 'node:assert/strict'
import { test } from 'node:test'
import { simulerConservation, politiqueConservationCible } from '../../server/documents/conservation-documentaire.js'
import { versionPrecedenteRecuperable } from '../../server/documents/operations.js'

const maintenant = '2026-12-10T12:00:00Z'
const ancien = '2026-10-01T12:00:00Z'
const proche = '2026-12-09T12:00:00Z'
const futur = '2026-12-12T12:00:00Z'
const category = 'restauration.menus'
const archive = (id, fileId, remplaceeLe = ancien, dossier) => ({
  id, remplaceeLe, contenu: { title: id, fileId, startAt: '2026-09-10T12:00:00Z', endAt: null, ...(dossier && { dossier }) }
})

test('la simulation protège toutes les références et déduplique les annexes, originaux, rendus et archives', () => {
  const versions = [
    archive('ancienne', 'partage', ancien, { originaux: [{ id: 'pdf' }, { id: 'annexe' }], pages: [{ apercu: 'partage' }] }),
    archive('autre', 'pdf'),
    archive('recente', 'recente', proche)
  ]
  const catalogue = { schemaVersion: 3, pendingUploads: { pdf: {} },
    files: Object.fromEntries(['pdf', 'partage', 'annexe', 'recente', 'sensible', 'termine'].map(id => [id, { sizeBytes: 120 }])),
    documents: {
      menu: { category, version: 5, current: { startAt: proche, endAt: null, fileId: 'partage' },
        next: { startAt: futur, endAt: null, fileId: 'annexe' }, draft: { fileId: 'recente' }, anciennesVersions: versions, trash: null, withdrawnAt: null },
      allergenes: { category: 'restauration.allergenes', version: 4, anciennesVersions: [archive('sensible', 'sensible')], trash: null, withdrawnAt: null },
      termine: { category, version: 2, current: { title: 'Expiré', startAt: ancien, endAt: ancien, fileId: 'termine' }, trash: null, withdrawnAt: null },
      corbeille: { category, version: 2, trash: { trashedAt: proche }, draft: { fileId: 'pdf' } }
    }
  }
  const original = structuredClone(catalogue)
  const simulation = simulerConservation(catalogue, maintenant)
  assert.deepEqual(simulation.simulation, { archivesEligibles: 2, expiresEligibles: 1, octetsSansAutreReference: 0 })
  assert.equal(simulation.octetsArchivesUniques, 5 * 120)
  assert.equal(simulation.archives.find(v => v.id === 'ancienne').octets, 360)
  assert.equal(simulation.archives.find(v => v.id === 'sensible').nettoyage, 'validation_particuliere')
  assert.deepEqual(catalogue, original)
  delete catalogue.documents.corbeille
  delete catalogue.pendingUploads.pdf
  assert.equal(simulerConservation(catalogue, maintenant).simulation.octetsSansAutreReference, 120)
  const raccourcie = { ...politiqueConservationCible, categories: { ...politiqueConservationCible.categories, [category]: { jours: { precedente: 0 } } } }
  assert.equal(simulerConservation(catalogue, maintenant, raccourcie).archives.find(v => v.id === 'recente').nettoyage, 'conserve')
})

test('la version précédente est la dernière archive de publication distincte encore récupérable', () => {
  const actuelle = archive('même version', 'actuel', proche).contenu
  const ancienne = archive('ancienne', 'ancienne', '2026-12-08T12:00:00.500Z')
  const encoreAvant = archive('encore avant', 'autre', '2026-12-08T12:00:00Z')
  const document = { current: actuelle, draft: { ...ancienne.contenu, title: 'Préparation sans publication' },
    anciennesVersions: [archive('trop vieille', 'supprime'), ancienne, encoreAvant, archive('même version', 'actuel', proche)],
    trash: null, withdrawnAt: null }
  assert.equal(versionPrecedenteRecuperable(document, maintenant, true).id, ancienne.id)
  assert.equal(versionPrecedenteRecuperable({ ...document, trash: { trashedAt: proche } }, maintenant, true), null)
})
