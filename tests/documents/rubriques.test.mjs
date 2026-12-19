import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preparerDiffusionPublique } from '../../server/documents/diffusion.js'
import { listerPublications, projeterEmplacement } from '../../server/documents/regles.js'
import { lireRubriques, modifierRubriques } from '../../server/documents/rubriques.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'
import { executerIntention } from '../../server/documents/operations.js'
import { preparerVersionsExpirees } from '../../server/documents/nettoyage.js'
import { standardsLoisirs } from '../../shared/espaces-loisirs.js'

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
  await definir(stockage, 3, 304, 'supprimer_rubrique', rubriqueId)
  assert.equal((await preparerDiffusionPublique(stockage, { documentId: id(2), maintenant: milieu })).statut, 404)
  catalogue = stockage.lireEtat()
  assert.equal(projeterEmplacement(catalogue, bloc, milieu).publications.length, 1)
  assert.deepEqual(catalogue.documents[id(1)].emplacements, [bloc])
  assert.deepEqual(catalogue.documents[id(1)].current, etat.documents[id(1)].current)
  assert.equal(catalogue.documents[id(1)].trash, null)
  assert.equal(catalogue.documents[id(2)].trash.trashedAt, maintenant)
  assert.deepEqual(catalogue.documents[id(2)].emplacements, [])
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

test('supprimer deux espaces en une écriture protège les destinations et conserve les versions privées', async () => {
  const etat = documentaire({ nombre: 4 })
  const deuxieme = id(202)
  const destination = id(203)
  const ancienneVersion = 'a'.repeat(64)
  etat.schemaVersion = 3
  etat.rubriques = {
    [rubriqueId]: { ...rubrique, debut: null, fin: null },
    [deuxieme]: { ...rubrique, debut: null, fin: null, rang: 1 },
    [destination]: { ...rubrique, debut: null, fin: null, rang: 2 }
  }
  for (const document of Object.values(etat.documents)) document.category = 'loisirs.ponctuel'
  etat.documents[id(1)].emplacements = [rubriqueId, deuxieme]
  etat.documents[id(1)].next = { ...etat.documents[id(1)].current, title: 'Version programmée', startAt: fin }
  etat.documents[id(2)].emplacements = [rubriqueId, destination]
  etat.documents[id(3)].category = 'administratif'
  etat.documents[id(3)].emplacements = [rubriqueId, bloc]
  etat.documents[id(4)].emplacements = [deuxieme]
  etat.documents[id(4)].anciennesVersions = [{
    id: ancienneVersion, remplaceeLe: etat.updatedAt, contenu: etat.documents[id(4)].current
  }]
  etat.documents[id(4)].current = null
  const stockage = { ...portMemoire(etat), modeCatalogue: 'v3', lireFichier: async () => new Response('PDF de test').body }
  const espaces = [...Object.keys(standardsLoisirs).map(id => ({ id, actif: true })),
    { id: destination, actif: true, titre: rubrique.titre, debut: null, fin: null }]
  const commande = { action: 'configurer_espaces', revision: 0, espaces, suppressions: [rubriqueId, deuxieme] }
  const modifier = (operationId, changement = commande) => modifierRubriques(stockage, {
    commande: changement, acteur, operationId, maintenant, autoriser
  })
  await assert.rejects(modifier(id(340), { ...commande, suppressions: [rubriqueId, id(204)] }),
    { code: 'DOCUMENT_INDISPONIBLE' })
  assert.deepEqual(stockage.lireEtat(), etat)

  stockage.injecter('apres')
  const resultat = await modifier(id(341))
  assert.deepEqual(await modifier(id(341)), resultat)
  const final = stockage.lireEtat()
  assert.equal(final.revision, etat.revision + 1)
  assert.deepEqual(final.files, etat.files)
  assert.equal(final.documents[id(1)].trash.trashedAt, maintenant)
  assert.equal(final.documents[id(1)].current, null)
  assert.equal(final.documents[id(1)].next, null)
  assert.deepEqual(final.documents[id(1)].anciennesVersions.map(archive => archive.contenu),
    [etat.documents[id(1)].current, etat.documents[id(1)].next])
  assert.equal(final.documentEvents.filter(event => event.documentId === id(1) && event.action === 'mettre_corbeille').length, 1)
  assert.deepEqual(final.documents[id(2)].emplacements, [destination])
  assert.deepEqual(final.documents[id(2)].current, etat.documents[id(2)].current)
  assert.equal((await preparerDiffusionPublique(stockage, { documentId: id(2), maintenant })).statut, 200)
  assert.deepEqual(final.documents[id(3)].emplacements, [bloc])
  assert.equal((await preparerDiffusionPublique(stockage, { documentId: id(3), maintenant })).statut, 200)
  assert.equal(final.documents[id(4)].trash, null)
  const [retiree] = final.documents[id(4)].anciennesVersions
  assert.equal(retiree.corbeilleLe, maintenant)
  assert.equal(retiree.id, ancienneVersion)
  await executerIntention(stockage, {
    commande: { action: 'restaurer', documentId: id(4), version: final.documents[id(4)].version, versionCorbeille: ancienneVersion },
    acteur, operationId: id(342), maintenant, autoriser
  })
  assert.equal(stockage.lireEtat().documents[id(4)].draft.title, retiree.contenu.title)
  assert.equal((await preparerDiffusionPublique(stockage, { documentId: id(4), maintenant })).statut, 404)
  assert.equal((await preparerVersionsExpirees(stockage, { maintenant: '2026-12-16T11:59:59Z', limite: 10 })).archives, 0)
  assert.equal((await preparerVersionsExpirees(stockage, { maintenant: '2026-12-16T12:00:00Z', limite: 10 })).archives, 2)
})
