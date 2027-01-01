import assert from 'node:assert/strict'
import { test } from 'node:test'
import { referencesFichiers, validerCatalogue } from '../../server/documents/catalogue.js'
import { marquerObjetInutilise, preparerCorbeillesExpirees, preparerVersionsExpirees } from '../../server/documents/nettoyage.js'
import { executerIntention, listerVersionsDocument } from '../../server/documents/operations.js'
import { publicationVisible } from '../../server/documents/regles.js'
import { preparerDiffusionPublique } from '../../server/documents/diffusion.js'
import { exigerEcritureCatalogue, modifierCatalogue } from '../../server/documents/stockage.js'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { lireIndicateursStockage } from '../../server/documents/indicateurs-stockage.js'
import { peutGererDocuments } from '../../server/auth/permissions.js'
import { acteur, documentaire, id, maintenant, meta, portMemoire } from './fixtures.mjs'

const autoriser = async () => true
const dateRemplacement = '2026-12-10T12:00:00Z'

test('la matrice bloque les écritures incompatibles avant toute mutation', () => {
  for (const [mode, versions] of Object.entries({
    v1: [1], v2: [1, 2], v3: [1, 2, 3], 'lecture-seule': [], inconnu: []
  })) {
    for (const version of [1, 2, 3]) {
      if (versions.includes(version)) exigerEcritureCatalogue({ modeCatalogue: mode }, version)
      else assert.throws(() => exigerEcritureCatalogue({ modeCatalogue: mode }, version), { code: 'CATALOGUE_LECTURE_SEULE' })
    }
  }
})

for (const schemaVersion of [1, 2]) {
  test('la promotion depuis V' + schemaVersion + ' résiste aux interruptions et conserve les PDF et leurs références', async () => {
    const avant = documentaire({ nombre: 2 })
    avant.schemaVersion = schemaVersion
    avant.documents[id(2)].category = 'administratif'
    avant.documents[id(2)].slot = 'regles-vie'
    deposerFictivement(avant, 120)
    const stockage = { ...portMemoire(avant), modeCatalogue: 'v3' }
    const publier = () => agir(stockage, 723, 'publier', 1)
    stockage.injecter('avant')
    await assert.rejects(publier(), { code: 'ECRITURE_A_RECONCILIER' })
    assert.deepEqual(stockage.lireEtat(), avant)
    stockage.injecter('apres')
    const recu = await publier()
    assert.deepEqual(await publier(), recu)
    const apres = stockage.lireEtat()
    assert.equal(apres.schemaVersion, 3)
    assert.equal(apres.documents[id(1)].anciennesVersions.length, 1)
    assert.deepEqual(apres.documents[id(1)].anciennesVersions[0].contenu, avant.documents[id(1)].current)
    assert.deepEqual(apres.documents[id(2)], avant.documents[id(2)])
    assert.deepEqual(apres.files, avant.files)
    const secours = { ...portMemoire(apres), modeCatalogue: 'lecture-seule',
      lireFichier: async () => new Response('PDF synthétique').body }
    const publicHistorique = await preparerDiffusionPublique(secours, { nomHistorique: 'RegleDeVie.pdf', maintenant })
    assert.equal(publicHistorique.statut, 200)
    assert.equal(await new Response(publicHistorique.stream).text(), 'PDF synthétique')
    assert.equal((await listerVersionsDocument(secours, { documentId: id(1), acteur, maintenant, autoriser })).length, 1)
    await assert.rejects(agir(secours, 724, 'retirer', 2), { code: 'CATALOGUE_LECTURE_SEULE' })
    await assert.rejects(modifierCatalogue(stockage, { maintenant, preparer(copie) {
      copie.schemaVersion = schemaVersion
      return { changement: true }
    } }), { code: 'REGRESSION_VERSION_CATALOGUE' })
    assert.deepEqual(secours.lireEtat(), apres)
    assert(!secours.traces.includes('ecriture-conditionnelle'))
  })
}

function deposerFictivement(etat, n, documentId = id(1)) {
  const fichier = id(n)
  etat.files[fichier] = { ...meta, documentId, pathname: cheminFichier(documentId, fichier) }
  etat.documents[documentId].draft = { title: 'Remplacement ' + n, altText: null, fileId: fichier }
}

function agir(stockage, operation, action, version, autres = {}, instant = maintenant, documentId = id(1)) {
  return executerIntention(stockage, { commande: { action, documentId, version, ...autres }, acteur,
    autoriser, operationId: id(operation), maintenant: instant })
}

test('la version programmée démarre la conservation à son entrée en vigueur, même sans passage de maintenance', async () => {
  const initial = documentaire()
  deposerFictivement(initial, 120)
  const stockage = { ...portMemoire(initial), modeCatalogue: 'v3' }
  await agir(stockage, 730, 'publier', 1, { startAt: dateRemplacement })
  let etat = stockage.lireEtat()
  assert.equal(etat.schemaVersion, 3)
  assert.equal(etat.documents[id(1)].anciennesVersions, undefined)
  assert.equal(publicationVisible(etat.documents[id(1)], maintenant).fileId, id(101))
  assert.equal(publicationVisible(etat.documents[id(1)], dateRemplacement).fileId, id(120))
  const options = { documentId: id(1), acteur, maintenant: dateRemplacement, autoriser }
  const [disponible] = await listerVersionsDocument(stockage, options)
  assert.equal(disponible.remplaceeLe, dateRemplacement)
  await assert.rejects(listerVersionsDocument(stockage, { ...options, autoriser: async () => false }),
    { code: 'DOCUMENT_INDISPONIBLE' })
  assert.equal(await marquerObjetInutilise(stockage, etat.files[id(101)], dateRemplacement), null)
  const resultat = await agir(stockage, 731, 'recuperer_version', 2, { versionSource: disponible.id }, dateRemplacement)
  assert.deepEqual(await agir(stockage, 731, 'recuperer_version', 2, { versionSource: disponible.id }, dateRemplacement), resultat)
  etat = stockage.lireEtat()
  assert.equal(etat.documents[id(1)].draft.fileId, id(101))
  assert.equal(etat.documents[id(1)].current.fileId, id(120))
  assert.equal(etat.documentEvents.filter(event => event.action === 'recuperer_version').length, 1)
  assert.equal((await listerVersionsDocument(stockage, { ...options, maintenant: '2026-12-17T12:00:00Z' })).length, 0)
  assert(referencesFichiers(etat).has(id(101)))
  const { notificationsMetier, ...sansNotifications } = etat
  assert.equal(notificationsMetier.evenements[0].type, 'programmation')
  assert.throws(() => validerCatalogue({ ...sansNotifications, schemaVersion: 2 }), { code: 'DOCUMENT_INVALIDE' })
})

test('plusieurs remplacements gardent leurs références jusqu’à leur propre échéance', async () => {
  const initial = documentaire()
  deposerFictivement(initial, 120)
  let stockage = { ...portMemoire(initial), modeCatalogue: 'v3' }
  await agir(stockage, 740, 'publier', 1)
  const premier = stockage.lireEtat()
  deposerFictivement(premier, 121)
  stockage = { ...portMemoire(premier), modeCatalogue: 'v3' }
  await agir(stockage, 741, 'publier', 2, {}, dateRemplacement)
  const datePurge = '2026-12-16T12:00:00Z'
  assert.equal((await preparerVersionsExpirees(stockage, { maintenant: datePurge, limite: 4 })).archives, 1)
  const etat = stockage.lireEtat()
  assert.equal(etat.documents[id(1)].anciennesVersions[0].contenu.fileId, id(120))
  assert.equal(etat.garbage[0].pathname, cheminFichier(id(1), id(101)))
  assert(!etat.garbage.some(marqueur => marqueur.pathname === cheminFichier(id(1), id(120))))
  assert.equal(etat.documents[id(1)].current.fileId, id(121))
})

test('la purge anticipée ferme la restauration et l’annuel conserve le fichier', async () => {
  const initial = documentaire({ nombre: 2 })
  initial.documents[id(2)].category = 'administratif'
  const stockage = { ...portMemoire(initial), modeCatalogue: 'v3' }
  await agir(stockage, 742, 'confirmer_validite', 1, {}, maintenant, id(2))
  assert.equal(stockage.lireEtat().documents[id(2)].verifiedAt, maintenant)
  assert.deepEqual(stockage.lireEtat().files[id(102)], initial.files[id(102)])
  await agir(stockage, 743, 'retirer', 1)
  const versionCorbeille = stockage.lireEtat().documents[id(1)].anciennesVersions[0].id
  await assert.rejects(agir(stockage, 744, 'supprimer_definitivement', 2, { versionCorbeille }), { code: 'INTENTION_INVALIDE' })
  await agir(stockage, 744, 'supprimer_definitivement', 2, { confirmer: true, versionCorbeille })
  await assert.rejects(agir(stockage, 745, 'restaurer', 3, { versionCorbeille }), { code: 'CORBEILLE_EXPIREE' })
  const apres = stockage.lireEtat()
  assert.equal(apres.documents[id(1)].anciennesVersions.length, 0)
  assert(apres.files[id(101)])
  assert(apres.files[id(102)])
})

test('les agrégats dédupliquent les versions et excluent les catégories hors périmètre', async () => {
  const initial = documentaire({ nombre: 3 })
  initial.documents[id(2)].category = 'restauration.autres'
  initial.documents[id(3)].category = 'administratif'
  initial.documents[id(1)].draft = { title: 'Brouillon', altText: null, fileId: id(101) }
  const stockage = portMemoire(initial)
  const manager = { etat: 'actif', role: 'MANAGER', usage: 'metier' }
  const obtenu = await lireIndicateursStockage(stockage, { maintenant,
    autoriser: async ({ categorie }) => peutGererDocuments(manager, [categorie]) })
  assert.equal(obtenu.groupes.utiles.documents, 1)
  assert.equal(obtenu.groupes.utiles.octetsLogiques, 2 * meta.sizeBytes)
  assert.equal(obtenu.octetsConnusUniques, meta.sizeBytes)
  assert.equal(obtenu.octetsPartages, meta.sizeBytes)
  assert.deepEqual(obtenu.stockagePhysiqueObserve, { etat: 'indisponible' })
  assert.deepEqual(obtenu.octetsEffectivementLiberes, { etat: 'indisponible' })
})
