import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projeterVisuel } from '../../server/documents/regles.js'
import { memoriserVisuel } from '../../server/documents/visuels-publics.js'
import { documentaire, id, maintenant } from './fixtures.mjs'

test('les visuels publics distinguent une référence historique, une programmation et un retrait durable', () => {
  const catalogue = documentaire()
  catalogue.schemaVersion = 3
  const categorie = 'restauration.menus'
  const document = catalogue.documents[id(1)]
  const publication = document.current
  const fichier = catalogue.files[publication.fileId]
  const projeter = () => projeterVisuel(catalogue, categorie, maintenant)
  assert.deepEqual(projeter(), { etat: 'historique' })
  fichier.mediaType = 'image/webp'
  document.current = null
  document.next = { ...publication, startAt: '2026-12-10T12:00:00Z' }
  assert.deepEqual(projeter(), { etat: 'historique' })
  document.next = { ...publication }
  assert.deepEqual(projeter(), { etat: 'publie', images: ['/api/documents/' + id(1)] })
  document.next.endAt = maintenant
  assert.deepEqual(projeter(), { etat: 'masque' })
  document.withdrawnAt = maintenant
  memoriserVisuel(catalogue, id(1), document, maintenant)
  delete catalogue.documents[id(1)]
  delete catalogue.files[publication.fileId]
  assert.deepEqual(projeter(), { etat: 'masque' })
  assert.throws(() => projeterVisuel(catalogue, 'administratif', maintenant), { code: 'CATEGORIE_INCONNUE' })
})
