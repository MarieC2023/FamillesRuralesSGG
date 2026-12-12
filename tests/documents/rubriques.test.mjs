import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preparerDiffusionPublique } from '../../server/documents/diffusion.js'
import { listerPublications, projeterEmplacement } from '../../server/documents/regles.js'
import { lireRubriques, modifierRubriques } from '../../server/documents/rubriques.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'

const autoriser = async () => true
const milieu = '2026-12-10T12:00:00Z'
const fin = '2026-12-11T12:00:00Z'
const rubrique = { titre: 'Ateliers du mercredi', rang: 0, visible: true, debut: milieu, fin }
const bloc = 'documents-administratifs'
const rubriqueId = id(201)
const definir = (stockage, revision, operation, action, cible, autres = {}, acces = autoriser) =>
  modifierRubriques(stockage, { commande: { action, revision, id: cible, ...autres }, acteur,
    maintenant, operationId: id(operation), autoriser: acces })

test('deux emplacements partagent un document, ses octets et ses dates sans repli de diffusion', async () => {
  const etat = documentaire({ nombre: 2 })
  etat.documents[id(1)].category = 'administratif'
  etat.documents[id(1)].current.endAt = fin
  etat.documents[id(2)].category = 'loisirs.mercredis'
  const stockage = { ...portMemoire(etat), modeCatalogue: 'v3',
    lireFichier: async () => new Response('PDF synthétique').body }
  await definir(stockage, 0, 301, 'enregistrer_rubrique', rubriqueId, { rubrique })
  await definir(stockage, 1, 302, 'associer_emplacements', id(1), { emplacements: [bloc, rubriqueId] })
  await definir(stockage, 2, 303, 'associer_emplacements', id(2), { emplacements: [rubriqueId] })
  let catalogue = stockage.lireEtat()
  assert.equal(projeterEmplacement(catalogue, bloc, maintenant).publications.length, 1)
  assert.deepEqual(projeterEmplacement(catalogue, 'loisirs', maintenant).rubriques, [])
  assert.deepEqual(listerPublications(catalogue, 'loisirs.mercredis', maintenant), [])
  assert.deepEqual(projeterEmplacement(catalogue, 'loisirs', milieu).rubriques[0].publications.map(p => p.id), [id(1), id(2)])
  assert.equal((await preparerDiffusionPublique(stockage, { documentId: id(2), maintenant })).statut, 404)
  const lienActif = await preparerDiffusionPublique(stockage, { documentId: id(2), maintenant: milieu })
  assert.equal(lienActif.statut, 200)
  assert.equal(await new Response(lienActif.stream).text(), 'PDF synthétique')
  assert.equal((await preparerDiffusionPublique(stockage, { documentId: id(1), maintenant: fin })).statut, 404)
  assert.equal((await preparerDiffusionPublique(stockage, { documentId: id(2), maintenant: fin })).statut, 404)
  await assert.rejects(definir(stockage, 3, 304, 'supprimer_rubrique', rubriqueId), { code: 'RUBRIQUE_UTILISEE' })
  await definir(stockage, 3, 305, 'associer_emplacements', id(2), { emplacements: [] })
  assert.equal((await preparerDiffusionPublique(stockage, { documentId: id(2), maintenant: milieu })).statut, 404)
  catalogue = stockage.lireEtat()
  assert.equal(projeterEmplacement(catalogue, bloc, milieu).publications.length, 1)
  assert.deepEqual(catalogue.files, etat.files)
  assert.deepEqual(catalogue.garbage, [])
})

test('la réorganisation des rubriques est conditionnelle, journalisée et réconciliable', async () => {
  const etat = documentaire({ nombre: 2 })
  for (const document of Object.values(etat.documents)) document.category = 'loisirs.mercredis'
  const stockage = { ...portMemoire(etat), modeCatalogue: 'v3' }
  const autre = id(202)
  await assert.rejects(lireRubriques(stockage, async () => false), { code: 'DOCUMENT_INDISPONIBLE' })
  assert.equal(stockage.traces.length, 0)
  await assert.rejects(definir(stockage, 0, 311, 'enregistrer_rubrique', rubriqueId, { rubrique }, async () => false),
    { code: 'DOCUMENT_INDISPONIBLE' })
  await definir(stockage, 0, 312, 'enregistrer_rubrique', rubriqueId, { rubrique: { ...rubrique, rang: 1 } })
  await definir(stockage, 1, 313, 'enregistrer_rubrique', autre, { rubrique: { ...rubrique, titre: 'Activités de vacances' } })
  await definir(stockage, 2, 314, 'associer_emplacements', id(1), { emplacements: [rubriqueId] })
  await definir(stockage, 3, 315, 'associer_emplacements', id(2), { emplacements: [autre] })
  assert.deepEqual(projeterEmplacement(stockage.lireEtat(), 'loisirs', milieu).rubriques.map(r => r.id), [autre, rubriqueId])
  await assert.rejects(definir(stockage, 3, 316, 'associer_emplacements', id(1), { emplacements: [] }), { code: 'CONFLIT_VERSION' })
  stockage.injecter('apres')
  const reordonner = () => definir(stockage, 4, 317, 'enregistrer_rubrique', autre, { rubrique: { ...rubrique, rang: 2 } })
  assert.deepEqual(await reordonner(), await reordonner())
  assert.deepEqual(projeterEmplacement(stockage.lireEtat(), 'loisirs', milieu).rubriques.map(r => r.id), [rubriqueId, autre])
  assert.equal(stockage.lireEtat().documentEvents.filter(event => event.id === id(317)).length, 1)
  const revision = stockage.lireEtat().revision
  const bouger = () => definir(stockage, revision, 320, 'deplacer_rubrique', autre, { voisin: rubriqueId })
  const deplacement = await bouger()
  assert.deepEqual(await bouger(), deplacement)
  assert.deepEqual(projeterEmplacement(stockage.lireEtat(), 'loisirs', milieu).rubriques.map(r => r.id), [autre, rubriqueId])
  assert.equal(stockage.lireEtat().documentEvents.filter(event => event.id === id(320)).length, 1)
  const prive = projeterEmplacement(stockage.lireEtat(), 'loisirs', milieu, { prive: true })
  assert.match(prive.rubriques[0].publications[0].href, /^\/api\/admin\/documents\/[^/]+\/previsualisation\?version=\d+&vue=current&fichier=1$/)
})
