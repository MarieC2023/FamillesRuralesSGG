import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { catalogueVide, validerCatalogue } from '../../server/documents/catalogue.js'
import { fichierPortrait, initialiserEquipe, lireEquipe, modifierEquipe } from '../../server/documents/equipe.js'
import { lireIndicateursStockage } from '../../server/documents/indicateurs-stockage.js'
import { marquerObjetInutilise, preparerCorbeillesExpirees } from '../../server/documents/nettoyage.js'
import { id, portMemoire } from './fixtures.mjs'

const instant = '2027-01-05T12:00:00.000Z'
const apres = '2027-01-13T12:00:00.000Z'
const acteur = id(80)
const source = { prenom: 'Profil synthétique', fonction: 'Direction', citation: null }
const donnees = await readFile(new URL('../../public/assets/kevin.webp', import.meta.url))
const portrait = { mediaType: 'image/webp', base64: donnees.toString('base64') }

function creerBanc() {
  const etat = portMemoire(catalogueVide(instant))
  const fichiers = new Map()
  const stockage = {
    ...etat, modeCatalogue: 'v3',
    async deposerFichier(pathname, octets) {
      assert(!fichiers.has(pathname))
      fichiers.set(pathname, octets)
    },
    async verifierDepot(pathname, attendu) {
      return fichiers.has(pathname) ? { ...attendu, etag: 'etag-' + attendu.sha256 } : null
    }
  }
  const contexte = { acteur, scopeKey: '2'.repeat(64), horloge: () => instant, autoriser: async () => true,
    optimiser: async entree => entree }
  return { stockage, contexte, lire: stockage.lireEtat, fichiers }
}

test('reprise fidèle, réexécution idempotente et anciennes URLs révoquées lors de la modification', async () => {
  const { stockage, contexte, lire } = creerBanc()
  const sources = [{ ...source, portrait }, { ...source, prenom: 'Autre', citation: 'Texte exact', portrait }]
  assert.throws(() => lireEquipe(lire(), false, instant), { code: 'EQUIPE_NON_INITIALISEE' })
  assert(await initialiserEquipe(stockage, { ...contexte, sources }))
  const initial = lireEquipe(lire(), false, instant)
  assert.deepEqual(initial.membres.map(({ prenom, fonction, citation }) => [prenom, fonction, citation]),
    [[source.prenom, source.fonction, null], ['Autre', source.fonction, 'Texte exact']])
  const [ancien] = initial.membres
  const anciennePhoto = ancien.photo.split('/').at(-1)
  const commande = { ...source, action: 'modifier', id: ancien.id, version: 1, visible: true, portrait }
  assert.deepEqual(await modifierEquipe(stockage, { ...contexte, commande, operationId: id(90) }), { id: ancien.id, version: 2 })
  assert.deepEqual(await modifierEquipe(stockage, { ...contexte, commande, operationId: id(90) }), { id: ancien.id, version: 2 })
  assert.equal(fichierPortrait(lire(), { id: ancien.id, fichier: anciennePhoto, prive: false, instant }), null)
  const nouveau = lireEquipe(lire(), false, instant).membres[0]
  assert.notEqual(nouveau.photo, ancien.photo)
  assert.equal(await initialiserEquipe(stockage, { ...contexte, sources }), false)
  assert.deepEqual(lireEquipe(lire(), false, instant).membres[0], nouveau)
  const { repartitionMaintenance, octetsConnusUniques } = await lireIndicateursStockage(stockage,
    { maintenant: instant, autoriser: () => false, autoriserMaintenance: () => true, rapportMaintenance: true })
  assert.equal(repartitionMaintenance.photosEquipe, 6 * donnees.byteLength)
  assert.equal(octetsConnusUniques, repartitionMaintenance.photosEquipe)
  assert.deepEqual(validerCatalogue(lire()).documentEvents.filter(e => e.id === id(90)).map(e => e.action), ['equipe_modifier_photo'])
})

test('récupération historique et édition préservent la fiche publique jusqu’à la publication', async () => {
  const { stockage, contexte, lire } = creerBanc()
  await initialiserEquipe(stockage, { ...contexte, sources: [{ ...source, portrait }] })
  const ancien = lireEquipe(lire(), false, instant).membres[0]
  const agir = (operation, commande) => modifierEquipe(stockage, { ...contexte, commande: { ...commande, id: ancien.id },
    operationId: id(operation) })
  await agir(91, { ...source, action: 'modifier', fonction: 'Direction en exercice', portrait, version: 1, visible: true })
  const publie = lireEquipe(lire(), false, instant).membres[0]
  assert.notEqual(publie.photo, ancien.photo)
  await agir(92, { action: 'recuperer_version', version: 2 })
  const recupere = lireEquipe(lire(), true, instant).membres[0]
  assert.equal(recupere.brouillon, true)
  assert.equal(recupere.publie, true)
  assert.equal(recupere.fonction, source.fonction)
  assert(recupere.versionPrecedente)
  assert.deepEqual(lireEquipe(lire(), false, instant).membres[0], publie)
  assert.equal(fichierPortrait(lire(), { id: ancien.id, fichier: ancien.photo.split('/').at(-1), prive: false, instant }), null)
  await agir(93, { ...source, action: 'modifier', fonction: 'Version revue', version: 3, visible: true })
  assert.deepEqual(lireEquipe(lire(), false, instant).membres[0], publie)
  await agir(94, { action: 'publier', version: 4 })
  assert.equal(lireEquipe(lire(), true, instant).membres[0].brouillon, false)
  assert.equal(lireEquipe(lire(), false, instant).membres[0].fonction, 'Version revue')
  assert.equal(lireEquipe(lire(), false, instant).membres[0].photo, ancien.photo)
  assert.equal(fichierPortrait(lire(), { id: ancien.id, fichier: publie.photo.split('/').at(-1), prive: false, instant }), null)
})

test('abandon du brouillon récupéré sans publication ni changement de visibilité', async () => {
  const { stockage, contexte, lire } = creerBanc()
  await initialiserEquipe(stockage, { ...contexte, sources: [{ ...source, portrait }] })
  const { id: membre } = lireEquipe(lire(), false, instant).membres[0]
  const agir = (operation, commande) => modifierEquipe(stockage, { ...contexte, commande: { ...commande, id: membre }, operationId: id(operation) })
  for (const [index, visible] of [true, false].entries()) {
    const avant = lireEquipe(lire(), true, instant).membres[0]
    const version = (await agir(91 + index * 3, { ...source, action: 'modifier', fonction: 'Version de référence ' + index,
      visible, version: avant.version })).version
    const publique = lireEquipe(lire(), false, instant)
    const brouillon = await agir(92 + index * 3, { action: 'recuperer_version', version })
    assert.deepEqual(lireEquipe(lire(), false, instant), publique)
    assert(lireEquipe(lire(), true, instant).membres[0].abandonPossible)
    await agir(93 + index * 3, { action: 'abandonner_brouillon', version: brouillon.version })
    const retour = lireEquipe(lire(), true, instant).membres[0]
    assert.equal(retour.fonction, 'Version de référence ' + index)
    assert.equal(retour.brouillon, false)
    assert.equal(retour.visible, visible)
    assert.deepEqual(lireEquipe(lire(), false, instant), publique)
  }
})

test('ancien brouillon masqué sans origine récupérable : sortie explicite sans aucune exposition', async () => {
  const { stockage, contexte, lire } = creerBanc()
  await initialiserEquipe(stockage, { ...contexte, sources: [{ ...source, portrait }] })
  const { id: membre } = lireEquipe(lire(), false, instant).membres[0]
  const agir = (operation, commande, date = instant) => modifierEquipe(stockage, { ...contexte, horloge: () => date,
    commande: { ...commande, id: membre }, operationId: id(operation) })
  await agir(98, { ...source, action: 'modifier', fonction: 'Version masquée', visible: false, version: 1 })
  await agir(99, { action: 'recuperer_version', version: 2 })
  const { catalogue, etag } = await stockage.lireCatalogue({ origine: true })
  catalogue.documents[membre].current = null
  catalogue.documents[membre].equipe.publiee = null
  await stockage.ecrireCatalogue(catalogue, { ifMatch: etag })
  assert.equal(lireEquipe(lire(), true, instant).membres[0].abandonPossible, true)
  assert.equal(lireEquipe(lire(), true, apres).membres[0].abandonPossible, false)
  const prive = lireEquipe(lire(), true, apres).membres[0]
  await assert.rejects(agir(100, { action: 'abandonner_brouillon', version: 3 }, apres), { code: 'DOCUMENT_INDISPONIBLE' })
  assert.deepEqual(lireEquipe(lire(), true, apres).membres[0], prive)
  const ancienne = await stockage.lireCatalogue({ origine: true })
  delete ancienne.catalogue.documents[membre].anciennesVersions
  await stockage.ecrireCatalogue(ancienne.catalogue, { ifMatch: ancienne.etag })
  assert.equal(lireEquipe(lire(), true, apres).membres[0].abandonPossible, false)
  await agir(101, { action: 'conserver_masque', version: 3 }, apres)
  const conserve = lireEquipe(lire(), true, apres).membres[0]
  assert.equal(conserve.fonction, prive.fonction)
  assert.equal(conserve.photo, prive.photo)
  assert.equal(conserve.brouillon, false)
  assert.equal(conserve.visible, false)
  assert.deepEqual(lireEquipe(lire(), false, apres).membres, [])
  assert.equal(fichierPortrait(lire(), { id: membre, fichier: prive.photo.split('/').at(-1), prive: false, instant: apres }), null)
})

test('mesures concurrentes, retrait public, protection de la corbeille et restauration masquée', async () => {
  const { stockage, contexte, lire } = creerBanc()
  await initialiserEquipe(stockage, { ...contexte, sources: [{ ...source, portrait }] })
  const { id: membre, photo } = lireEquipe(lire(), false, instant).membres[0]
  const fichier = photo.split('/').at(-1)
  const commande = { action: 'modifier', id: membre, version: 1, ...source, visible: false }
  const paralleles = await Promise.allSettled([id(91), id(92)].map(operationId =>
    modifierEquipe(stockage, { ...contexte, commande, operationId })))
  assert.deepEqual(paralleles.map(p => p.status === 'fulfilled' ? 'ok' : p.reason.code).sort(), ['CONFLIT_VERSION', 'ok'])
  assert.deepEqual(lireEquipe(lire(), false, instant).membres, [])
  assert.equal(fichierPortrait(lire(), { id: membre, fichier, prive: false, instant }), null)
  await modifierEquipe(stockage, { ...contexte, commande: { action: 'supprimer', id: membre, version: 2 }, operationId: id(93) })
  assert.equal(await marquerObjetInutilise(stockage, lire().files[fichier], instant), null)
  assert(fichierPortrait(lire(), { id: membre, fichier, prive: true, instant }))
  assert.equal(fichierPortrait(lire(), { id: membre, fichier, prive: true, instant: apres }), null)
  await modifierEquipe(stockage, { ...contexte, commande: { action: 'restaurer', id: membre, version: 3 }, operationId: id(94) })
  assert.equal(lireEquipe(lire(), true, instant).membres[0].visible, false)
  await assert.rejects(modifierEquipe(stockage, { ...contexte, autoriser: async () => false,
    commande: { action: 'supprimer', id: membre, version: 4 }, operationId: id(95) }), { code: 'ACCES_EQUIPE_REFUSE' })
  await modifierEquipe(stockage, { ...contexte, commande: { action: 'supprimer', id: membre, version: 4 }, operationId: id(95) })
  await modifierEquipe(stockage, { ...contexte, commande: { action: 'purger', id: membre, version: 5 }, operationId: id(96) })
  assert.deepEqual(lireEquipe(lire(), true, instant).membres, [])
  assert.equal((await preparerCorbeillesExpirees(stockage, { maintenant: instant, limite: 10 })).objets, 2)
  assert.equal(await initialiserEquipe(stockage, { ...contexte, sources: [{ ...source, portrait }] }), false)
  assert.deepEqual(lireEquipe(lire(), false, instant).membres, [])
})
