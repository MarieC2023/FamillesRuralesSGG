import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bilanCorbeille, correspondAuStatut } from '../../src/admin/documents/etatDocuments.js'
import { executerIntention } from '../../server/documents/operations.js'
import { listerPublications } from '../../server/documents/regles.js'
import { acteur, documentaire, id, maintenant, portMemoire } from '../documents/fixtures.mjs'

test('les filtres distinguent l’état publié, le brouillon et le périmètre hors corbeille', () => {
  const brouillon = { brouillonDistinct: true }
  assert(correspondAuStatut(brouillon, ''))
  assert(correspondAuStatut(brouillon, 'brouillonDistinct'))
  assert(!correspondAuStatut(brouillon, 'publie'))
  assert(correspondAuStatut({ publie: true, brouillonDistinct: true }, 'publie'))
  assert(!correspondAuStatut({ publie: true, trashedAt: maintenant }, 'publie'))
  assert.deepEqual(bilanCorbeille([brouillon, { trashedAt: maintenant, recuperable: true },
    { trashedAt: maintenant, recuperable: false }]), { recuperables: 1, enAttente: 1 })
})

test('le titre sert de libellé aux images sans écraser une alternative de catalogue existante', async () => {
  for (const altText of [null, 'Description éditoriale existante']) {
    const catalogue = documentaire()
    catalogue.files[id(101)].mediaType = 'image/webp'
    catalogue.documents[id(1)].current = null
    catalogue.documents[id(1)].draft = { title: 'Menu initial', fileId: id(101), altText }
    const stockage = portMemoire(catalogue)
    const agir = (commande, operationId) => executerIntention(stockage, {
      acteur, maintenant, autoriser: async () => true, operationId, commande: { documentId: id(1), ...commande }
    })
    await agir({ action: 'modifier', version: 1, title: 'Menu corrigé' }, id(210))
    await agir({ action: 'publier', version: 2 }, id(211))
    assert.equal(listerPublications(stockage.lireEtat(), 'restauration.menus', maintenant)[0].altText,
      altText ?? 'Menu corrigé')
    assert.deepEqual(stockage.lireEtat().documents[id(1)].draft, {
      title: 'Menu corrigé', fileId: id(101), altText: altText ?? 'Menu corrigé'
    })
  }
})
