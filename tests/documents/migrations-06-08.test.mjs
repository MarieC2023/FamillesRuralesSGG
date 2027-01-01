import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { Socket } from 'node:net'
import { test } from 'node:test'
import { validerCatalogue } from '../../server/documents/catalogue.js'
import { executerIntention, reserverDepot } from '../../server/documents/operations.js'
import { listerPublications, publicationVisible } from '../../server/documents/regles.js'
import { EMPLACEMENTS } from '../../server/documents/referentiel.js'
import { acteur, id, maintenant, portMemoire } from './fixtures.mjs'
import { contratsMigration, expireLe, pdfVierge, preparerMigrationSynthetique, publieLe } from './fixtures-migration.mjs'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

const aliasParPage = {
  'index.jsx': ['DossierInscription.pdf', 'FicheSanitaire.pdf', 'BulletinInscriptionCantine.pdf', 'ReglementInterieur.pdf'],
  'RestaurantScolaire.jsx': ['FormulaireAdhesionFamillesRurales.pdf', 'BulletinInscriptionCantine.pdf',
    'ReglementInterieur.pdf', 'RegleDeVie.pdf', 'DroitALimage.pdf'],
  'AccueilDeLoisirs.jsx': ['CouponInscription.pdf', 'DossierInscription.pdf', 'FicheSanitaire.pdf', 'ReglementInterieurCentre.pdf'],
  'Periscolaire.jsx': ['DossierInscription.pdf', 'FicheSanitaire.pdf', 'ReglementInterieurCentre.pdf']
}

test('les neuf alias constituent le contrat exact des seize liens statiques', async () => {
  const publicDocs = await readdir(new URL('../../public/docs/', import.meta.url))
  const attendus = Object.values(EMPLACEMENTS).sort()
  assert.deepEqual(publicDocs.sort(), attendus)
  assert.deepEqual([...new Set(Object.values(aliasParPage).flat())].sort(), attendus)
  for (const [page, alias] of Object.entries(aliasParPage)) {
    const source = await readFile(new URL('../../src/pages/' + page, import.meta.url), 'utf8')
    const lus = [...source.matchAll(/\/docs\/([^"'\s]+\.pdf)/g)].map(([, nom]) => nom)
    assert.deepEqual(lus, alias, page)
  }
})

test('restauration et loisirs conservent ordre, bornes de publication et confidentialité des brouillons', () => {
  const { catalogue } = preparerMigrationSynthetique()
  assert.equal(Object.keys(validerCatalogue(catalogue).documents).length, contratsMigration.length)
  assert.deepEqual(listerPublications(catalogue, 'loisirs.mercredis', maintenant).map(p => p.title),
    ['Planning des mercredis B', 'Planning des mercredis A'])
  assert.deepEqual(listerPublications(catalogue, 'loisirs.camps', maintenant), [])
  assert.deepEqual(listerPublications(catalogue, 'restauration.vacances', maintenant), [])
  assert.deepEqual(listerPublications(catalogue, 'restauration.fermetures', maintenant), [])
  const fermeture = listerPublications(catalogue, 'restauration.fermetures', publieLe)[0]
  assert.equal(fermeture.title, 'Fermeture synthétique')
  assert(fermeture.altText && !('pathname' in fermeture) && !('fileId' in fermeture) && !('actor' in fermeture))
  assert.deepEqual(listerPublications(catalogue, 'restauration.fermetures', expireLe), [])
})

test('un alias administratif conserve l’ancienne publication jusqu’au remplacement validé', async () => {
  const { catalogue, octets } = preparerMigrationSynthetique()
  const stockage = portMemoire(catalogue)
  const [documentId, document] = Object.entries(catalogue.documents).find(([, doc]) => doc.slot === 'dossier-inscription')
  const fileId = id(400)
  const scopeKey = 'c'.repeat(64)
  const autoriser = async ({ categorie }) => categorie === 'administratif'
  const operation = { acteur, maintenant, autoriser, scopeKey }
  const appliquer = (n, commande) => executerIntention(stockage, {
    ...operation, operationId: id(n), commande: { documentId, ...commande }
  })
  await appliquer(860, { action: 'modifier', version: 1, title: 'Modèle de remplacement synthétique', altText: null })
  await reserverDepot(stockage, {
    ...operation, documentId, fileId, operationId: id(861), version: 2, expiresAt: '2026-12-09T12:02:00Z'
  })
  const pdf = pdfVierge(2)
  const meta = { mediaType: 'application/pdf', sizeBytes: pdf.length,
    sha256: createHash('sha256').update(pdf).digest('hex'), etag: '"fixture-remplacement"', createdAt: maintenant }
  await appliquer(861, { action: 'rattacher', version: 2, fileId, meta })
  const pendant = stockage.lireEtat()
  assert.equal(publicationVisible(pendant.documents[documentId], maintenant).fileId, document.current.fileId)
  assert(!pdf.equals(octets.get(catalogue.files[document.current.fileId].pathname)))
  await appliquer(862, { action: 'publier', version: 3 })
  const apres = stockage.lireEtat()
  assert.equal(EMPLACEMENTS[apres.documents[documentId].slot], 'DossierInscription.pdf')
  assert.equal(publicationVisible(apres.documents[documentId], maintenant).fileId, fileId)
  assert.equal(apres.files[fileId].sha256, meta.sha256)
})

test('le retrait d’un PDF laisse son alias sans publication alors que les octets existent encore', async () => {
  const { catalogue, octets } = preparerMigrationSynthetique()
  const candidats = Object.values(catalogue.documents).filter(doc => doc.slot !== null)
  assert.equal(candidats.length, 9)
  for (const document of candidats) {
    assert(Object.hasOwn(EMPLACEMENTS, document.slot))
    const { fileId } = publicationVisible(document, maintenant)
    const fichier = catalogue.files[fileId]
    assert.equal(octets.get(fichier.pathname).subarray(0, 5).toString('ascii'), '%PDF-')
  }
  const [documentId, document] = Object.entries(catalogue.documents).find(([, doc]) => doc.slot === 'fiche-sanitaire')
  const stockage = portMemoire(catalogue)
  const requete = { commande: { action: 'retirer_urgence', confirmer: true, documentId, version: document.version },
    acteur, operationId: id(850), maintenant }
  await assert.rejects(executerIntention(stockage, { ...requete, autoriser: async ({ categorie }) =>
    categorie.startsWith('restauration.') }), { code: 'DOCUMENT_INDISPONIBLE' })
  const autoriser = async ({ categorie }) => categorie === 'administratif'
  for (const action of ['retirer','mettre_corbeille']) {
    await assert.rejects(executerIntention(stockage, { ...requete, commande:{ action, documentId, version:document.version }, autoriser }),
      { code:'DOCUMENT_PERMANENT_PROTEGE' })
  }
  await assert.rejects(executerIntention(stockage, { ...requete, commande:{ ...requete.commande, confirmer:false }, autoriser }),
    { code:'INTENTION_INVALIDE' })
  assert.equal(stockage.lireEtat().documentEvents.length, catalogue.documentEvents.length)
  await executerIntention(stockage, { ...requete, autoriser })
  assert.equal(stockage.lireEtat().documentEvents.at(-1).action, 'retirer_urgence')
  assert.equal(publicationVisible(stockage.lireEtat().documents[documentId], maintenant), null)
  assert(octets.has(catalogue.files[document.current.fileId].pathname))
  assert.equal(listerPublications(stockage.lireEtat(), 'administratif', maintenant).length, 8)
})
