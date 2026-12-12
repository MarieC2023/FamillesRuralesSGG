import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creerPointEntreeDocuments, preparerDiffusionPublique } from '../../server/documents/diffusion.js'
import { id, maintenant } from './fixtures.mjs'
import { preparerMigrationSynthetique, expireLe } from './fixtures-migration.mjs'

test('la réponse HTTP publique applique le contrôle de visibilité aux téléchargements et aux HEAD', async () => {
  const { catalogue, octets } = preparerMigrationSynthetique()
  const origine = 'https://documents.example.invalid'
  const alias = '/docs/DossierInscription.pdf'
  let lectures = 0
  let usages = 0
  const traiter = creerPointEntreeDocuments({
    origine, horloge: () => maintenant,
    ouvrirStockage: () => {
      usages++
      return {
        lireCatalogue: async () => ({ catalogue, etag: '"fixture"' }),
        lireFichier: async chemin => {
          lectures++
          const corps = octets.get(chemin)
          return corps ? new Response(corps).body : null
        }
      }
    }
  })
  assert.equal((await traiter(new Request(origine + alias, { method: 'POST' }))).status, 405)
  assert.equal((await traiter(new Request(origine + '/docs/autre.pdf'))).status, 404)
  assert.equal(usages, 0)
  const head = await traiter(new Request(origine + alias, { method: 'HEAD' }))
  assert.equal(head.status, 200)
  assert.equal(head.headers.get('Cache-Control'), 'no-store')
  assert.equal(head.body, null)
  const get = await traiter(new Request(origine + alias))
  assert.equal(get.status, 200)
  assert.equal(get.headers.get('Content-Disposition'), 'attachment')
  assert.equal(get.headers.get('Cache-Control'), 'no-store')
  assert.match(await get.text(), /^%PDF-/)
  assert.equal(lectures, 2)
  const doc = Object.values(catalogue.documents).find(document => document.slot === 'dossier-inscription')
  doc.withdrawnAt = maintenant
  const absent = await traiter(new Request(origine + alias, { method: 'HEAD' }))
  assert.equal(absent.status, 404)
  assert.equal(absent.headers.get('Cache-Control'), 'no-store')
  const conditionnel = await traiter(new Request(origine + alias, { headers: { 'If-None-Match': '"fixture"' } }))
  assert.equal(conditionnel.status, 404)
  assert.equal(conditionnel.headers.get('Cache-Control'), 'no-store')
  assert.equal(lectures, 2)
})

test('une publication absente, expirée, retirée ou en corbeille ne lit jamais les octets', async () => {
  const { catalogue } = preparerMigrationSynthetique()
  const retrait = Object.values(catalogue.documents).find(doc => doc.slot === 'fiche-sanitaire')
  retrait.withdrawnAt = maintenant
  const corbeille = Object.values(catalogue.documents).find(doc => doc.slot === 'coupon-inscription')
  corbeille.trash = { trashedAt: maintenant }
  const stockage = {
    lireCatalogue: async () => ({ etag: '"fixture"', catalogue }),
    lireFichier: async () => assert.fail('Octets privés consultés pour une publication invisible')
  }
  for (const demande of [{ documentId: id(990), maintenant }, { documentId: id(3), maintenant: expireLe },
    { nomHistorique: 'FicheSanitaire.pdf', maintenant }, { nomHistorique: 'ficheSanitaire.pdf', maintenant },
    { nomHistorique: 'CouponInscription.pdf', maintenant }]) {
    assert.deepEqual(await preparerDiffusionPublique(stockage, demande), { statut: 404 })
  }
})

test('le fichier publié manquant et l’indisponibilité du catalogue renvoient 503 sans repli', async () => {
  const { catalogue, octets } = preparerMigrationSynthetique()
  const demande = { nomHistorique: 'DossierInscription.pdf', maintenant }
  const lireCatalogue = async () => ({ etag: '"fixture"', catalogue })
  assert.deepEqual(await preparerDiffusionPublique({ lireCatalogue, lireFichier: async () => null }, demande), { statut: 503 })
  assert.deepEqual(await preparerDiffusionPublique({ lireCatalogue: async () => { throw new Error('PANNE') } }, demande),
    { statut: 503 })
  const reponse = await preparerDiffusionPublique({
    lireCatalogue, lireFichier: async pathname => new Response(octets.get(pathname)).body
  }, demande)
  assert.equal(reponse.statut, 200)
  assert.equal(reponse.mediaType, 'application/pdf')
  assert.equal((await new Response(reponse.stream).text()).slice(0, 5), '%PDF-')
  assert(!('pathname' in reponse) && !('url' in reponse))
})

test('une demande d’alias ambiguë ou de nom non canonique est refusée avant le catalogue', async () => {
  const stockage = { lireCatalogue: () => assert.fail('L’alias invalide doit échouer sans accès fournisseur') }
  for (const demande of [
    { nomHistorique: 'DossierInscription.pdf', documentId: id(1), maintenant },
    { nomHistorique: 'DossierInscription.PDF', maintenant },
    { nomHistorique: 'DossierInscription.pdf?version=1', maintenant }
  ]) {
    assert.deepEqual(await preparerDiffusionPublique(stockage, demande), { statut: 404 })
  }
})

test('après une panne, un alias historique retiré reste absent même si son fichier redevient lisible', async () => {
  const { catalogue } = preparerMigrationSynthetique()
  const demande = { nomHistorique: 'DossierInscription.pdf', maintenant }
  const doc = Object.values(catalogue.documents).find(document => document.slot === 'dossier-inscription')
  const panne = { lireCatalogue: async () => { throw new Error('PANNE') } }
  assert.deepEqual(await preparerDiffusionPublique(panne, demande), { statut: 503 })
  doc.withdrawnAt = maintenant
  const stockage = {
    lireCatalogue: async () => ({ etag: '"apres-retrait"', catalogue }),
    lireFichier: async () => assert.fail('Le retrait doit empêcher la lecture dès le retour du service')
  }
  assert.deepEqual(await preparerDiffusionPublique(stockage, demande), { statut: 404 })
})
