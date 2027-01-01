import assert from 'node:assert/strict'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { validerCatalogue } from '../../server/documents/catalogue.js'
import { preparerDiffusionPublique } from '../../server/documents/diffusion.js'
import { modifierRubriques } from '../../server/documents/rubriques.js'
import { lireCatalogueOrigine, modifierCatalogue } from '../../server/documents/stockage.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'
import { inscriptionsLoisirs, standardsLoisirs } from '../../shared/espaces-loisirs.js'

const racineHistorique = process.env.FR_CATALOGUE_HISTORIQUE
const racineRepli = process.env.FR_CATALOGUE_REPLI
assert(racineHistorique && racineRepli, 'Fournir les deux copies isolées du lecteur')
const charger = (racine, fichier) => import(pathToFileURL(join(racine, 'server/documents', fichier)))
const standard = 'loisirs.mercredis'
const personnalise = id(201)
const gestion = { acteur, maintenant, autoriser: async () => true }

test('le lecteur historique et le lecteur du lot 02 lisent les catalogues sans configuration', async () => {
  const { validerCatalogue: historique } = await charger(racineHistorique, 'catalogue.js')
  const { validerCatalogue: repli } = await charger(racineRepli, 'catalogue.js')
  for (const schemaVersion of [1, 2, 3]) {
    const catalogue = { ...documentaire(), schemaVersion }
    if (schemaVersion === 3) catalogue.rubriques = {
      [personnalise]: { titre: 'Atelier existant', rang: 0, visible: true, debut: null, fin: null }
    }
    const avant = structuredClone(catalogue)
    for (const valider of [historique, repli, validerCatalogue]) assert.deepEqual(valider(catalogue), avant)
  }
})

test('après enregistrement, la version de repli compatible conserve la configuration, les octets et les écritures ultérieures', async () => {
  const ancienStockage = await charger(racineHistorique, 'stockage.js')
  const ancienneDiffusion = await charger(racineHistorique, 'diffusion.js')
  const repliStockage = await charger(racineRepli, 'stockage.js')
  const repliDiffusion = await charger(racineRepli, 'diffusion.js')
  const etat = { ...documentaire({ nombre: 2 }), schemaVersion: 3,
    rubriques: { [personnalise]: { titre: 'Atelier', rang: 0, visible: true, debut: null, fin: null } } }
  etat.documents[id(1)].category = standard
  const contenu = 'Octets de qualification'
  const stockage = { ...portMemoire(etat), modeCatalogue: 'v3',
    lireFichier: async () => new Response(contenu).body }

  const { lireRubriques } = await import('../../server/documents/rubriques.js')
  const { espaces } = await lireRubriques(stockage, gestion.autoriser)
  const demande = espaces.map(({ id: cle, standard: fixe, titre, debut, fin }) => ({
    id: cle, actif: cle !== standard, ...(fixe ? {} : { titre, debut, fin })
  }))
  const ordre = [demande.pop(), ...demande]
  await modifierRubriques(stockage, { ...gestion, operationId: id(331), commande: {
    action: 'configurer_espaces', revision: etat.revision, espaces: ordre, suppressions: []
  } })
  const configurationSauvee = structuredClone(stockage.lireEtat().espacesLoisirs)

  await modifierCatalogue(stockage, { maintenant,
    preparer(catalogue) {
      catalogue.documents[id(2)].current.title = 'Publication modifiée après la configuration'
      catalogue.documents[id(2)].version++
      return { changement: true }
    }
  })
  const dernier = structuredClone(stockage.lireEtat())
  const tracesAvant = stockage.traces.length
  await assert.rejects(ancienStockage.lireCatalogueOrigine(stockage), { code: 'CATALOGUE_INVALIDE' })
  assert.equal((await ancienneDiffusion.preparerDiffusionPublique(stockage, { maintenant, documentId: id(2) })).statut, 503)
  assert.deepEqual(stockage.traces.slice(tracesAvant), ['lecture-origine', 'lecture-origine'])
  assert.deepEqual(stockage.lireEtat(), dernier)

  const sansConfiguration = structuredClone(dernier)
  delete sansConfiguration.espacesLoisirs
  const copieSansConfiguration = { ...portMemoire(sansConfiguration), lireFichier: stockage.lireFichier }
  const republiable = await ancienneDiffusion.preparerDiffusionPublique(copieSansConfiguration, { maintenant, documentId: id(1) })
  assert.equal(republiable.statut, 200)
  assert.equal(await new Response(republiable.stream).text(), contenu)

  const repris = await repliStockage.lireCatalogueOrigine(stockage)
  assert.deepEqual(repris.catalogue, dernier)
  assert.deepEqual(repris.catalogue.espacesLoisirs, configurationSauvee)
  assert.equal(repris.catalogue.documents[id(2)].current.title, 'Publication modifiée après la configuration')
  for (const lire of [preparerDiffusionPublique, repliDiffusion.preparerDiffusionPublique]) {
    assert.equal((await lire(stockage, { maintenant, documentId: id(1) })).statut, 404)
    const fichier = await lire(stockage, { maintenant, documentId: id(2) })
    assert.equal(fichier.statut, 200)
    assert.equal(await new Response(fichier.stream).text(), contenu)
  }

  await repliStockage.modifierCatalogue(stockage, { maintenant,
    preparer(catalogue) {
      catalogue.documents[id(2)].current.title = 'Publication modifiée pendant le repli'
      catalogue.documents[id(2)].version++
      return { changement: true }
    }
  })
  const retour = await lireCatalogueOrigine(stockage)
  assert.deepEqual(retour.catalogue.espacesLoisirs, configurationSauvee)
  assert.deepEqual(retour.catalogue.files, dernier.files)
  assert.equal(retour.catalogue.revision, dernier.revision + 1)
  assert.equal(retour.catalogue.documents[id(2)].current.title, 'Publication modifiée pendant le repli')
})

test('le lecteur du lot 02 accepte le catalogue avant reclassement et signale le nouveau champ', async () => {
  const repli = await charger(racineRepli, 'catalogue.js')
  const etat = { ...documentaire(), schemaVersion: 3, espacesLoisirs: {
    ordre: [...Object.keys(standardsLoisirs), inscriptionsLoisirs], inactifs: [inscriptionsLoisirs]
  } }
  etat.documents[id(1)].category = inscriptionsLoisirs
  assert.deepEqual(repli.validerCatalogue(etat), etat)
  assert.deepEqual(validerCatalogue(etat), etat)
  const stockage = { ...portMemoire(etat), modeCatalogue: 'v3', lireFichier: async () => new Response('fixture').body }
  const { lireRubriques } = await import('../../server/documents/rubriques.js')
  const { espaces } = await lireRubriques(stockage, gestion.autoriser)
  await modifierRubriques(stockage, { ...gestion, operationId: id(331), commande: {
    action: 'configurer_espaces', revision: etat.revision, suppressions: [], espaces: espaces.map(espace => {
      const { id, actif, standard, titre, debut, fin } = espace
      return { id, actif, ...(standard ? {} : { titre, debut, fin }) }
    })
  } })
  const reclasser = stockage.lireEtat()
  assert.throws(() => repli.validerCatalogue(reclasser), { code: 'RUBRIQUES_INVALIDES' })
  assert.deepEqual(validerCatalogue(reclasser), reclasser)
  assert.deepEqual(reclasser.documents, etat.documents)
  assert.deepEqual(reclasser.files, etat.files)
  assert.equal((await preparerDiffusionPublique(stockage, { maintenant, documentId: id(1) })).statut, 404)
})

test('une suppression avec versions datées exige le backend compatible mais préserve les fichiers', async () => {
  const { validerCatalogue: repli } = await charger(racineRepli, 'catalogue.js')
  const avant = { ...documentaire(), schemaVersion: 3, rubriques: {
    [personnalise]: { titre: 'Atelier à supprimer', rang: 0, visible: true, debut: null, fin: null }
  } }
  const documentId = id(1)
  avant.documents[documentId].category = 'loisirs.ponctuel'
  avant.documents[documentId].emplacements = [personnalise]
  assert.deepEqual(repli(avant), avant)
  const stockage = { ...portMemoire(avant), modeCatalogue: 'v3' }
  await modifierRubriques(stockage, { ...gestion, operationId: id(333), commande: {
    action: 'supprimer_rubrique', id: personnalise, revision: avant.revision
  } })
  const apres = stockage.lireEtat()
  assert.throws(() => repli(apres), { code: 'VERSION_REMPLACEE_INVALIDE' })
  assert.deepEqual(validerCatalogue(apres), apres)
  assert.deepEqual(apres.files, avant.files)
  assert.equal((await preparerDiffusionPublique(stockage, { maintenant, documentId })).statut, 404)
})
