import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { preparerMigrationSynthetique } from '../documents/fixtures-migration.mjs'
import { ouvrirJeuCatalogue, restaurerCatalogueVierge } from '../../scripts/recette/restaurer-catalogue-livraison.mjs'

test('la copie du catalogue restaure les mêmes documents et vérifie leur contenu avant toute écriture', async () => {
  const racine = await mkdtemp(join(tmpdir(), 'peri-test-restauration-'))
  try {
    const { catalogue, octets } = preparerMigrationSynthetique()
    catalogue.schemaVersion = 3
    await writeFile(join(racine, 'catalogue.json'), JSON.stringify(catalogue))
    for (const [chemin, contenu] of octets) {
      const fichier = join(racine, chemin)
      await mkdir(dirname(fichier), { recursive: true })
      await writeFile(fichier, contenu)
    }
    const { preuve } = await ouvrirJeuCatalogue(racine)
    const objets = new Map()
    let restaure
    let capacitesAppelee = 0
    const stockage = {
      lireCatalogue: async () => { capacitesAppelee++; return restaure ? { catalogue: restaure } : null },
      deposerFichier: async (chemin, contenu) => objets.set(chemin, contenu),
      verifierDepot: async (chemin, fichier) => objets.has(chemin) ? { ...fichier, etag: '"nouvel-etag"' } : null,
      initialiserCatalogueLivre: async catalogue => { restaure = catalogue }
    }
    assert.deepEqual(await restaurerCatalogueVierge(racine, stockage), preuve)
    assert.deepEqual(restaure.documents, catalogue.documents)
    assert.deepEqual(objets, new Map([...octets].map(([chemin, contenu]) => [chemin, Buffer.from(contenu)])))
    await assert.rejects(() => restaurerCatalogueVierge(racine, stockage), /CATALOGUE_CIBLE_DEJA_PRESENT/)
    const [chemin, contenu] = octets.entries().next().value
    await writeFile(join(racine, chemin), Buffer.alloc(contenu.length))
    const avant = capacitesAppelee
    await assert.rejects(() => restaurerCatalogueVierge(racine, stockage), /EMPREINTE_OBJET_DIVERGENTE/)
    assert.equal(capacitesAppelee, avant)
  } finally { await rm(racine, { recursive: true, force: true }) }
})
