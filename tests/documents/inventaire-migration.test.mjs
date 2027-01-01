import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { simulerMigration } from '../../scripts/documents/inventaire-migration.mjs'
import { projeterVisuel } from '../../server/documents/regles.js'
import { pdfVierge } from './fixtures-migration.mjs'
import { documentaire, id, maintenant } from './fixtures.mjs'

const webpStructure = Buffer.from('524946460400000057454250', 'hex')
const lireFictif = async chemin => chemin.endsWith('.pdf') ? pdfVierge() : webpStructure
const menu = 'src/assets/menu/menu.webp'

test('l’inventaire reprend les deux visuels de janvier et le catalogue conserve les décisions dynamiques', async () => {
  const plan = await simulerMigration(chemin => readFile(new URL('../../' + chemin, import.meta.url)))
  assert.equal(plan.integrite, true)
  assert.deepEqual(plan.traitements.filter(item => item.categorie.startsWith('restauration.')).map(item => item.taille),
    [1804398, 141092])
  assert.equal(plan.publicationPossible, false)

  const catalogue = documentaire()
  catalogue.schemaVersion = 3
  const fichier = catalogue.files[catalogue.documents[id(1)].current.fileId]
  fichier.mediaType = 'image/webp'
  assert.deepEqual(projeterVisuel(catalogue, 'restauration.allergenes', maintenant), { etat: 'historique' })
  const avant = structuredClone(catalogue)
  assert.deepEqual(projeterVisuel(catalogue, 'restauration.menus', maintenant), {
    etat: 'publie', images: ['/api/documents/' + id(1)]
  })
  assert.deepEqual(catalogue, avant)
  catalogue.visuelsPublics = { 'restauration.menus': true }
  catalogue.documents[id(1)].withdrawnAt = maintenant
  assert.deepEqual(projeterVisuel(catalogue, 'restauration.menus', maintenant), { etat: 'masque' })
})

test('la simulation établit un inventaire ordonné et neuf alias sans ouvrir la publication', async () => {
  const plan = await simulerMigration(lireFictif, {})
  assert.equal(plan.mode, 'simulation')
  assert.equal(plan.publicationPossible, false)
  assert.equal(plan.integrite, true)
  assert.equal(plan.traitements.length, 17)
  const alias = plan.traitements.filter(doc => doc.alias).map(doc => doc.alias)
  assert.equal(alias.length, 9)
  assert.equal(new Set(alias).size, 9)
  assert.deepEqual(plan.traitements.filter(doc => doc.categorie === 'loisirs.vacances').map(doc => doc.rang), [0, 1, 2])
})

test('la simulation signale les erreurs indépendamment et rejette une empreinte divergente', async () => {
  const plan = await simulerMigration(async chemin => {
    if (chemin.endsWith('allergenes.webp')) throw new Error('Fixture indisponible')
    if (chemin.endsWith('merc1.webp')) return Buffer.from('autre format')
    if (chemin.endsWith('vac1.webp')) return Buffer.alloc(4_000_001)
    return lireFictif(chemin)
  }, { [menu]: 'a'.repeat(64) })
  assert.equal(plan.integrite, false)
  assert.equal(plan.publicationPossible, false)
  assert.deepEqual(plan.traitements.filter(doc => doc.etat !== 'A_VALIDER_AVANT_PUBLICATION').map(doc => doc.etat),
    ['EMPREINTE_DIFFERENTE', 'SOURCE_INDISPONIBLE', 'FORMAT_INATTENDU', 'TAILLE_INVALIDE'])
})
