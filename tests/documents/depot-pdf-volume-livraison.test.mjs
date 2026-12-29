import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { rattacherRendusLocaux } from '../../server/documents/depot-pdf.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'

test('la finalisation d’un PDF de 4,55 Mo conserve son original et son aperçu', async () => {
  const catalogue = documentaire()
  catalogue.schemaVersion = 3
  const document = catalogue.documents[id(1)]
  const { startAt: _debut, endAt: _fin, ...draft } = document.current
  document.draft = draft
  const octets = Buffer.alloc(4_550_000, 32)
  Buffer.from('%PDF-1.4\n').copy(octets)
  const derive = Buffer.from('aperçu WebP synthétique déjà validé')
  const empreinte = donnees => createHash('sha256').update(donnees).digest('hex')
  const objets = new Map()
  const stock = portMemoire(catalogue)
  const stockage = { ...stock, modeCatalogue: 'v3',
    verifierDepot: async chemin => objets.get(chemin),
    async deposerFichier(chemin, donnees, mediaType) {
      objets.set(chemin, { etag: '"octets-attestes"', sizeBytes: donnees.length, mediaType,
        sha256: empreinte(donnees), createdAt: maintenant })
    }
  }
  await rattacherRendusLocaux(stockage, {
    documentId: id(1), version: 1, operationId: id(900), horloge: () => maintenant,
    expire: '2026-12-09T12:05:00Z', acteur, scopeKey: 'b'.repeat(64), autoriser: async () => true
  }, {
    sources: [{
      id: id(200), nom: 'fiche-synthetique.pdf', octets, type: 'application/pdf', nombrePages: 1,
      sha256: empreinte(octets), derives: [{ numero: 1, octets: derive }]
    }],
    selection: [{ fichier: id(200), numero: 1 }], annexes: []
  })
  const etat = stock.lireEtat()
  assert.equal(etat.files[id(200)].sizeBytes, octets.length)
  assert.equal(etat.files[id(200)].sha256, empreinte(octets))
  assert.equal(etat.documents[id(1)].draft.dossier.pages.length, 1)
  assert.equal(objets.size, 2)
})
