import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Socket } from 'node:net'
import { catalogueVide, validerCatalogue } from '../../server/documents/catalogue.js'
import { instantsParis, lireInstant } from '../../server/documents/dates.js'
import { corbeilleRestaurable, listerPublications, normaliserPublication, publicationVisible } from '../../server/documents/regles.js'
import { executerIntention, previsualiserDocument, reordonnerCategorie, reserverDepot } from '../../server/documents/operations.js'
import { marquerObjetInutilise, marquerPageOrphelins, supprimerObjetMarque } from '../../server/documents/nettoyage.js'
import { cheminFichier, EMPLACEMENTS } from '../../server/documents/referentiel.js'
import { acteur, documentaire, id, maintenant, meta, portMemoire, veille } from './fixtures.mjs'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

test('le catalogue v1 refuse une version inconnue, une catégorie inconnue et un chemin incohérent', () => {
  assert.deepEqual(validerCatalogue(catalogueVide(maintenant)).documents, {})
  const catalogue = documentaire()
  assert.equal(validerCatalogue(catalogue).revision, 0)
  assert.throws(() => validerCatalogue({ ...catalogue, schemaVersion: 4 }), { code: 'VERSION_CATALOGUE_INCONNUE' })
  catalogue.documents[id(1)].category = '__proto__'
  assert.throws(() => validerCatalogue(catalogue), { code: 'CATEGORIE_OU_EMPLACEMENT_INVALIDE' })
  catalogue.documents[id(1)].category = 'restauration.menus'
  catalogue.files[id(101)].pathname = cheminFichier(id(2), id(101))
  assert.throws(() => validerCatalogue(catalogue), { code: 'METADONNEES_FICHIER_INVALIDES' })
})

test('le format v1 refuse la table du prototype, les doublons et les acteurs non UUID', async () => {
  const source = portMemoire()
  await intention(source, 501, creation)
  const etat = source.lireEtat()
  const [operation] = etat.recentOperations
  const { id: cle, ...ancienneOperation } = operation
  const ancienCatalogue = { ...etat, recentOperations: { [cle]: ancienneOperation } }
  assert.throws(() => validerCatalogue(ancienCatalogue), { code: 'CATALOGUE_INVALIDE' })
  assert.throws(() => validerCatalogue({ ...etat, recentOperations: [operation, operation] }), { code: 'OPERATION_INVALIDE' })
  assert.throws(() => validerCatalogue({ ...etat, recentOperations: [{ ...operation, actor: 'compte-local' }] }),
    { code: 'OPERATION_INVALIDE' })
})

test('les neuf emplacements sont uniques et un document ne peut référencer le fichier d’un autre', () => {
  const catalogue = documentaire({ nombre: 2 })
  assert.equal(Object.keys(EMPLACEMENTS).length, 9)
  catalogue.documents[id(1)].current.fileId = id(102)
  assert.throws(() => validerCatalogue(catalogue), { code: 'REFERENCE_FICHIER_INVALIDE' })
  catalogue.documents[id(1)].current.fileId = id(101)
  for (const document of Object.values(catalogue.documents)) {
    document.category = 'administratif'
    document.slot = 'dossier-inscription'
  }
  assert.throws(() => validerCatalogue(catalogue), { code: 'EMPLACEMENT_DEJA_OCCUPE' })
})

test('les instants sont stricts, la suivante masque définitivement la courante et la corbeille expire à 168 h', () => {
  assert(Number.isNaN(lireInstant('2026-02-30T12:00:00Z')))
  assert(Number.isNaN(lireInstant('2026-12-09T12:00:00+01:00')))
  assert(Number.isFinite(lireInstant('2026-12-09T12:00:00.001Z')))
  const document = documentaire().documents[id(1)]
  document.next = { ...document.current, title: 'Nouvelle version', startAt: maintenant, endAt: '2026-12-09T13:00:00Z' }
  assert.equal(publicationVisible(document, '2026-12-09T11:59:59.999Z').title, 'Menu fictif 1')
  assert.equal(publicationVisible(document, maintenant).title, 'Nouvelle version')
  assert.equal(publicationVisible(document, '2026-12-09T13:00:00Z'), null)
  assert.equal(normaliserPublication(document, maintenant).current.title, 'Nouvelle version')
  document.trash = { trashedAt: maintenant }
  assert.equal(publicationVisible(document, maintenant), null)
  assert.equal(corbeilleRestaurable(document, '2026-12-16T11:59:59.999Z'), true)
  assert.equal(corbeilleRestaurable(document, '2026-12-16T12:00:00Z'), false)
})

test('Europe/Paris signale les heures inexistantes et propose les deux décalages des heures répétées', () => {
  assert.deepEqual(instantsParis('2026-03-29', '02:30'), [])
  assert.deepEqual(instantsParis('2026-10-25', '02:30'), [
    { instant: '2026-10-25T00:30:00.000Z', decalageMinutes: 120 },
    { instant: '2026-10-25T01:30:00.000Z', decalageMinutes: 60 }
  ])
  assert.deepEqual(instantsParis('2026-12-09', '14:15'), [{ instant: '2026-12-09T13:15:00.000Z', decalageMinutes: 60 }])
})

test('le tri place le rang manuel en tête, puis la première publication et l’UUID', () => {
  const catalogue = documentaire({ nombre: 4 })
  catalogue.documents[id(4)].manualRank = 0
  catalogue.documents[id(3)].current.startAt = maintenant
  const publications = listerPublications(catalogue, 'restauration.menus', maintenant)
  assert.deepEqual(publications.map(p => p.id), [id(4), id(1), id(2), id(3)])
  assert(!('pathname' in publications[0]) && !('fileId' in publications[0]) && !('actor' in publications[0]))
  assert.deepEqual(listerPublications(catalogue, 'loisirs.camps', maintenant), [])
})

const autoriser = async ({ categorie }) => categorie === 'restauration.menus'
const scopeSession = 'b'.repeat(64)
function intention(stockage, operation, donnees, verifier = autoriser, scopeKey = scopeSession) {
  return executerIntention(stockage, { commande: donnees, acteur, operationId: id(operation), maintenant, autoriser: verifier, scopeKey })
}
const creation = { action: 'creer', documentId: id(1), category: 'restauration.menus', slot: null,
  title: 'Menu synthétique', altText: null }

test('une création se rejoue sans doublon seulement pour la même intention', async () => {
  const stockage = portMemoire()
  const resultat = await intention(stockage, 501, creation)
  assert.deepEqual(await intention(stockage, 501, creation), resultat)
  assert.equal(stockage.lireEtat().documentEvents.length, 1)
  await assert.rejects(intention(stockage, 501, { ...creation, title: 'Autre titre' }), { code: 'CLE_OPERATION_DEJA_UTILISEE' })
  await assert.rejects(intention(stockage, 501, creation, async () => false), { code: 'DOCUMENT_INDISPONIBLE' })
})

test('deux requêtes concurrentes avec la même clé produisent une seule opération', async () => {
  const stockage = portMemoire()
  const [premier, second] = await Promise.all([intention(stockage, 501, creation), intention(stockage, 501, creation)])
  assert.deepEqual(premier, second)
  assert.equal(stockage.lireEtat().revision, 1)
  assert.equal(stockage.lireEtat().recentOperations.length, 1)
  assert.equal(stockage.lireEtat().documentEvents.length, 1)
})

test('un lecteur n’accède à aucun aperçu hors périmètre ni avec une version périmée', async () => {
  const stockage = portMemoire(documentaire())
  const options = { documentId: id(1), acteur, version: 1, vue: 'current', autoriser }
  const dto = await previsualiserDocument(stockage, options)
  assert.equal(dto.title, 'Menu fictif 1')
  assert(!Object.hasOwn(dto, 'pathname'))
  await assert.rejects(previsualiserDocument(stockage, { ...options, version: 2 }), { code: 'CONFLIT_VERSION' })
  await assert.rejects(previsualiserDocument(stockage, { ...options, autoriser: async () => false }), { code: 'DOCUMENT_INDISPONIBLE' })
})

test('le fichier reste public avec son ancien contenu jusqu’à la publication du brouillon', async () => {
  const stockage = portMemoire(documentaire())
  await intention(stockage, 501, { action: 'modifier', documentId: id(1), version: 1, title: 'Nouveau titre', altText: null })
  assert.equal(listerPublications(stockage.lireEtat(), 'restauration.menus', maintenant)[0].title, 'Menu fictif 1')
  await assert.rejects(intention(stockage, 504, { action: 'publier', documentId: id(1), version: 2, endAt: maintenant }),
    { code: 'DATES_PUBLICATION_INVALIDES' })
  await intention(stockage, 502, { action: 'publier', documentId: id(1), version: 2, endAt: '2026-12-09T14:00:00Z' })
  assert.deepEqual(listerPublications(stockage.lireEtat(), 'restauration.menus', '2026-12-09T14:00:00Z'), [])
  assert.equal(listerPublications(stockage.lireEtat(), 'restauration.menus', maintenant)[0].title, 'Nouveau titre')
  await intention(stockage, 503, { action: 'retirer', documentId: id(1), version: 3 })
  assert.deepEqual(listerPublications(stockage.lireEtat(), 'restauration.menus', maintenant), [])
})

test('une publication programmée remplace la version visible à la borne, puis expire', async () => {
  const stockage = portMemoire(documentaire())
  const startAt = '2026-12-09T14:00:00Z'
  const endAt = '2026-12-09T15:00:00Z'
  await intention(stockage, 501, { action: 'modifier', documentId: id(1), version: 1, title: 'Version suivante', altText: null })
  await intention(stockage, 502, { action: 'publier', documentId: id(1), version: 2, startAt, endAt })
  const document = stockage.lireEtat().documents[id(1)]
  assert.equal(publicationVisible(document, maintenant).title, 'Menu fictif 1')
  assert.equal(publicationVisible(document, startAt).title, 'Version suivante')
  assert.equal(publicationVisible(document, endAt), null)
  await intention(stockage, 503, { action: 'annuler_programmation', documentId: id(1), version: 3 })
  assert.equal(publicationVisible(stockage.lireEtat().documents[id(1)], startAt).title, 'Menu fictif 1')
})

test('la corbeille masque le document et sa restauration laisse l’expiration applicable', async () => {
  const initial = documentaire()
  initial.documents[id(1)].current.endAt = '2026-12-10T12:00:00Z'
  const stockage = portMemoire(initial)
  await assert.rejects(intention(stockage, 501, { action: 'mettre_corbeille', documentId: id(1), version: 1 }), { code: 'DOCUMENT_ACTIF' })
  assert(publicationVisible(stockage.lireEtat().documents[id(1)], maintenant))
  await intention(stockage, 501, { action: 'retirer', documentId: id(1), version: 1 })
  await intention(stockage, 504, { action: 'mettre_corbeille', documentId: id(1), version: 2 })
  assert.equal(publicationVisible(stockage.lireEtat().documents[id(1)], maintenant), null)
  const commande = { action: 'restaurer', documentId: id(1), version: 3 }
  await assert.rejects(executerIntention(stockage, { commande, acteur, operationId: id(502),
    maintenant: '2026-12-16T12:00:00Z', autoriser }), { code: 'CORBEILLE_EXPIREE' })
  await executerIntention(stockage, { commande, acteur, operationId: id(503),
    maintenant: '2026-12-16T11:59:59.999Z', autoriser })
  const document = stockage.lireEtat().documents[id(1)]
  assert.equal(document.trash, null)
  assert.equal(publicationVisible(document, '2026-12-16T11:59:59.999Z'), null)
})

test('la création refuse une publication sans fichier et recontrôle l’accès juste avant écriture', async () => {
  const stockage = portMemoire()
  let compte = 0
  await assert.rejects(intention(stockage, 501, creation, async () => ++compte < 2), { code: 'DOCUMENT_INDISPONIBLE' })
  assert.equal(stockage.lireEtat().revision, 0)
  await intention(stockage, 501, creation)
  await assert.rejects(intention(stockage, 502, { action: 'publier', documentId: id(1), version: 1 }),
    { code: 'AUCUN_FICHIER_VALIDE' })
})

test('un seul effet lors d’éditions concurrentes du même document et aucun écrasement de documents indépendants', async () => {
  const stockage = portMemoire(documentaire({ nombre: 2 }))
  const edit = (operation, cible, version) =>
    intention(stockage, operation, { action: 'modifier', documentId: id(cible), version, title: 'Édition ' + operation, altText: null })
  const meme = await Promise.allSettled([edit(501, 1, 1), edit(502, 1, 1)])
  assert.equal(meme.filter(r => r.status === 'fulfilled').length, 1)
  assert.equal(meme.find(r => r.status === 'rejected').reason.code, 'CONFLIT_VERSION')
  await Promise.all([edit(503, 1, 2), edit(504, 2, 1)])
  assert.equal(stockage.lireEtat().documentEvents.length, 3)
  assert.equal(stockage.lireEtat().documents[id(1)].draft.title, 'Édition 503')
  assert.equal(stockage.lireEtat().documents[id(2)].draft.title, 'Édition 504')
})

test('l’écriture incertaine relit son résultat et ne réémet aucune écriture à l’aveugle', async () => {
  const stockage = portMemoire()
  stockage.injecter('avant')
  await assert.rejects(intention(stockage, 501, creation), { code: 'ECRITURE_A_RECONCILIER' })
  assert.equal(stockage.traces.filter(t => t === 'ecriture-conditionnelle').length, 1)
  assert.equal(stockage.lireEtat().revision, 0)
  stockage.injecter('apres')
  assert.equal((await intention(stockage, 501, creation)).version, 1)
  assert.equal(stockage.lireEtat().documentEvents.length, 1)
})

test('le classement manuel est atomique, idempotent et limité à sa catégorie', async () => {
  const catalogue = documentaire({ nombre: 3 })
  catalogue.documents[id(3)].category = 'loisirs.camps'
  const stockage = portMemoire(catalogue)
  const options = { categorie: 'restauration.menus', categoryRevision: 0, documentIds: [id(2), id(1)],
    acteur, operationId: id(550), maintenant, autoriser }
  await assert.rejects(reordonnerCategorie(stockage, { ...options, documentIds: [id(2), id(3)] }),
    { code: 'DOCUMENT_INDISPONIBLE' })
  assert.equal(stockage.lireEtat().revision, 0)
  const resultat = await reordonnerCategorie(stockage, options)
  assert.equal(resultat.categoryRevision, 1)
  assert.deepEqual(await reordonnerCategorie(stockage, options), resultat)
  assert.equal(stockage.lireEtat().documentEvents.length, 1)
  assert.deepEqual(listerPublications(stockage.lireEtat(), options.categorie, maintenant).map(p => p.id), [id(2), id(1)])
  await assert.rejects(reordonnerCategorie(stockage, { ...options, operationId: id(551) }), { code: 'CONFLIT_ORDRE' })
})

function optionsDepot(file, operation, date = maintenant) {
  return { documentId: id(1), fileId: id(file), acteur, operationId: id(operation), scopeKey: scopeSession,
    version: 1, maintenant: date, expiresAt: '2026-12-09T12:02:00Z', autoriser }
}

test('deux réservations actives par session et rattachement seulement de la réservation exacte', async () => {
  const stockage = portMemoire()
  await intention(stockage, 501, creation)
  const reserves = await Promise.allSettled([
    reserverDepot(stockage, optionsDepot(101, 510)),
    reserverDepot(stockage, optionsDepot(102, 511)),
    reserverDepot(stockage, optionsDepot(103, 512))
  ])
  assert.equal(reserves.filter(r => r.status === 'fulfilled').length, 2)
  assert.equal(reserves.find(r => r.status === 'rejected').reason.code, 'CONFLIT_CATALOGUE')
  await assert.rejects(reserverDepot(stockage, optionsDepot(104, 513)), { code: 'PLAFOND_DEPOTS_ATTEINT' })
  await assert.rejects(reserverDepot(stockage, optionsDepot(104, 510)), { code: 'RESERVATION_INVALIDE' })
  const attacher = { action: 'rattacher', documentId: id(1), fileId: id(101), version: 1,
    meta: { ...meta, createdAt: maintenant } }
  await assert.rejects(intention(stockage, 520, attacher), { code: 'RESERVATION_INVALIDE' })
  await assert.rejects(intention(stockage, 510, { ...attacher, scopeKey: scopeSession }, autoriser, 'c'.repeat(64)),
    { code: 'RESERVATION_INVALIDE' })
  assert.equal((await intention(stockage, 510, attacher)).version, 2)
  assert.equal((await intention(stockage, 510, attacher)).version, 2)
  await assert.rejects(intention(stockage, 510, attacher, autoriser, 'c'.repeat(64)), { code: 'CLE_OPERATION_DEJA_UTILISEE' })
  assert.equal(stockage.lireEtat().documents[id(1)].draft.fileId, id(101))
  assert(!Object.hasOwn(stockage.lireEtat().pendingUploads, id(101)))
})

test('le nettoyage attend la borne des 24 h et conserve les fichiers éditoriaux référencés', async () => {
  const catalogue = documentaire()
  const fichier = catalogue.files[id(101)]
  const orphelin = { pathname: cheminFichier(id(1), id(102)), etag: '"fac-simile-2"', createdAt: veille }
  const stockage = portMemoire(catalogue, [orphelin, fichier])
  assert.equal(await marquerObjetInutilise(stockage, fichier, maintenant), null)
  assert.equal(await marquerObjetInutilise(stockage, orphelin, '2026-12-09T11:59:59.999Z'), null)
  assert.deepEqual(await supprimerObjetMarque(stockage, orphelin, maintenant), { etat: 'non_marque' })
  const marqueur = await marquerObjetInutilise(stockage, orphelin, maintenant)
  assert.equal(marqueur.reason, 'orphelin')
  assert.deepEqual(await supprimerObjetMarque(stockage, marqueur, maintenant), { etat: 'supprime' })
  assert.equal(stockage.lireEtat().garbage.length, 0)
})

test('le balayage paginé reprend son curseur et redémarre quand le fournisseur l’expire', async () => {
  const catalogue = documentaire()
  catalogue.maintenance.scanCursor = 'expire'
  const fichier = catalogue.files[id(101)]
  const objets = [fichier, ...[102, 103].map(numero => ({
    pathname: cheminFichier(id(1), id(numero)), etag: '"fixture-' + numero + '"', createdAt: veille
  }))]
  const stockage = portMemoire(catalogue, objets)
  assert.deepEqual(await marquerPageOrphelins(stockage, { limite: 2, maintenant }),
    { examines: 2, marques: 1, ignores: 0, suite: true })
  assert.equal(stockage.lireEtat().maintenance.scanCursor, objets[1].pathname)
  assert.equal(stockage.traces.filter(trace => trace === 'ecriture-conditionnelle').length, 1)
  assert.deepEqual(await marquerPageOrphelins(stockage, { limite: 2, maintenant }),
    { examines: 1, marques: 1, ignores: 0, suite: false })
  assert.equal(stockage.lireEtat().maintenance.scanCursor, null)
  assert.equal(stockage.lireEtat().garbage.length, 2)
  assert(!stockage.traces.includes('suppression-conditionnelle'))
})

test('un remplacement conserve l’ancien fichier jusqu’à sa dernière référence', async () => {
  const catalogue = documentaire()
  const original = catalogue.files[id(101)]
  const stockage = portMemoire(catalogue, [original])
  await intention(stockage, 501, { action: 'modifier', documentId: id(1), version: 1, title: 'Remplacement', altText: null })
  await reserverDepot(stockage, { ...optionsDepot(102, 502), version: 2 })
  await intention(stockage, 502, { action: 'rattacher', documentId: id(1), fileId: id(102), version: 2,
    meta: { ...meta, createdAt: maintenant, etag: '"nouvelle-version"' } })
  assert.equal(await marquerObjetInutilise(stockage, original, maintenant), null)
  await intention(stockage, 503, { action: 'publier', documentId: id(1), version: 3 })
  assert.equal((await marquerObjetInutilise(stockage, original, maintenant)).reason, 'version_sans_reference')
})

test('deux nettoyages concurrents suppriment une seule version et réconcilient le même marqueur', async () => {
  const pathname = cheminFichier(id(1), id(102))
  const objet = { pathname, etag: '"version"', createdAt: veille }
  const stockage = portMemoire(documentaire(), [objet])
  const marqueur = await marquerObjetInutilise(stockage, objet, maintenant)
  const resultats = await Promise.all([
    supprimerObjetMarque(stockage, marqueur, maintenant),
    supprimerObjetMarque(stockage, marqueur, maintenant)
  ])
  assert.equal(resultats.filter(resultat => resultat.etat === 'supprime').length, 1)
  assert(resultats.some(resultat => ['deja_absent', 'non_marque'].includes(resultat.etat)))
  assert.deepEqual(stockage.lireEtat().garbage, [])
  assert.equal((await supprimerObjetMarque(stockage, marqueur, maintenant)).etat, 'non_marque')
})

test('un ETag inattendu conserve le marqueur pour réconciliation', async () => {
  const pathname = cheminFichier(id(1), id(102))
  const stockage = portMemoire(documentaire(), [{ pathname, etag: '"nouveau"', createdAt: veille }])
  const marqueur = await marquerObjetInutilise(stockage, { pathname, etag: '"ancien"', createdAt: veille }, maintenant)
  await assert.rejects(supprimerObjetMarque(stockage, marqueur, maintenant), { code: 'OBJET_MODIFIE' })
  assert.equal(stockage.lireEtat().garbage.length, 1)
})
