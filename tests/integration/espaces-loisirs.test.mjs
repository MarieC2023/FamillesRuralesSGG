import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { codeFictif, password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { ajouterInscriptionHistorique } from './fixtures-inscriptions.mjs'
import { inscriptionsLoisirs, standardsLoisirs } from '../../shared/espaces-loisirs.js'
import { creerDepotPdfLocal } from './depot-pdf-local.mjs'
import { pdfVierge } from '../documents/fixtures-migration.mjs'

const route = '/api/admin/rubriques'
const api = '/api/admin/documents'
const publicDocuments = '/api/documents'
const plans = 'loisirs.mercredis'
const webp = await readFile(new URL('../../src/assets/planning/merc1.webp', import.meta.url))
const avant = '2026-12-10T12:00:00Z'
const debut = '2026-12-10T13:00:00Z'
const fin = '2026-12-10T15:00:00Z'

async function ouvrir(t, role = 'ADMIN', preparerCatalogue, deposerPdfLocal) {
  let instant = avant
  const { hote, origine, releverCatalogue } = await lancerRecetteLocale({
    role, modeCatalogue: 'v3', pdfHistoriques: true, horloge: () => instant, preparerCatalogue, deposerPdfLocal,
    validateurFichier: octets => ({ octets, mediaType: 'image/webp' })
  })
  t.after(() => hote.close())
  const session = await fetch(origine + '/api/auth/sign-in/username', { method: 'POST',
    headers: { origin: origine, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test_compte', password }) })
  assert.equal(session.status, 200)
  const cookies = new Map()
  function suivreSession(reponse) {
    for (const valeur of reponse.headers.getSetCookie()) {
      const cookie = valeur.split(';', 1)[0]
      cookies.set(cookie.slice(0, cookie.indexOf('=')), cookie)
    }
    return reponse
  }
  suivreSession(session)
  const appeler = (chemin, objet, headers = {}) => fetch(origine + chemin, {
    method: objet === undefined ? 'GET' : 'POST',
    headers: { origin: origine, cookie: [...cookies.values()].join('; '), 'idempotency-key': randomUUID(),
      ...(Buffer.isBuffer(objet) ? {} : { 'content-type': 'application/json' }), ...headers },
    body: Buffer.isBuffer(objet) || objet === undefined ? objet : JSON.stringify(objet)
  }).then(suivreSession)
  const lire = async () => (await appeler(route)).json()
  async function creerEspace(titre) {
    const id = randomUUID()
    const { revision } = await lire()
    const res = await appeler(route, { action: 'enregistrer_rubrique', id, revision,
      rubrique: { titre, rang: revision, visible: true, debut: null, fin: null } })
    assert.equal(res.status, 200, await res.clone().text())
    return id
  }
  async function deposer(category, title, rubrique) {
    const documentId = randomUUID()
    assert.equal((await appeler(api, { category, title, documentId, rubrique, slot: null })).status, 201)
    const rep = await appeler(api + '/' + documentId + '/fichier', webp, {
      'x-document-version': '1', 'x-document-file-id': randomUUID(), 'x-document-nom-original': 'fixture.webp'
    })
    assert.equal(rep.status, 200, await rep.clone().text())
    return { documentId, version: (await rep.json()).version }
  }
  async function configurer(transformer = espaces => espaces, suppressions = [], associations = [], revisionFixe) {
    const { revision, espaces } = await lire()
    const entrees = transformer(espaces).map(({ id, actif, standard, titre, debut, fin }) => ({
      id, actif, ...(standard ? {} : { titre, debut, fin })
    }))
    return appeler(route, { action: 'configurer_espaces', revision: revisionFixe ?? revision,
      espaces: entrees, suppressions, associations })
  }
  return { appeler, lire, creerEspace, deposer, configurer, releverCatalogue, horloge: valeur => { instant = valeur } }
}

test('désactiver un espace standard masque sa diffusion sans altérer ses versions ni ses échéances', async t => {
  const { appeler, lire, deposer, configurer, releverCatalogue, horloge } = await ouvrir(t)
  const document = await deposer(plans, 'Programme en cours')
  const futur = await deposer(plans, 'Programme daté')
  const brouillon = await deposer(plans, 'Projet de planning')
  for (const [objet, periode] of [[document, {}], [futur, { startAt: debut, endAt: fin }]]) {
    assert.equal((await appeler(api + '/actions', { ...objet, ...periode, action: 'publier' })).status, 200)
  }
  const anciens = releverCatalogue().documents
  const activer = actif => configurer(espaces => espaces.map(espace => espace.id === plans ? { ...espace, actif } : espace))
  assert.equal((await lire()).espaces.filter(espace => espace.standard).length, 4)
  assert.equal((await appeler(publicDocuments + '/' + document.documentId)).status, 200)
  assert.equal((await activer(false)).status, 200)
  assert.equal((await lire()).espaces.find(espace => espace.id === plans).actif, false)
  assert.deepEqual(await (await appeler(publicDocuments + '?visuel=' + plans)).json(), { etat: 'masque' })
  assert.deepEqual(await (await appeler(publicDocuments + '?categorie=' + plans)).json(), [])
  horloge(debut)
  assert.equal((await appeler(publicDocuments + '/' + document.documentId)).status, 404)
  assert.equal((await appeler(publicDocuments + '/' + futur.documentId)).status, 404)
  for (const { documentId } of [document, futur, brouillon]) {
    assert.deepEqual(releverCatalogue().documents[documentId], anciens[documentId])
  }
  assert.equal((await activer(true)).status, 200)
  assert.deepEqual(Buffer.from(await (await appeler(publicDocuments + '/' + futur.documentId)).arrayBuffer()), webp)
  assert.equal((await activer(false)).status, 200)
  horloge(fin)
  assert.equal((await activer(true)).status, 200)
  assert.equal((await appeler(publicDocuments + '/' + futur.documentId)).status, 404)
  assert.equal((await appeler(publicDocuments + '/' + document.documentId)).status, 200)
})

test('l’ordre mêle les espaces et leur suppression conserve les échéances de la corbeille', async t => {
  const { appeler, lire, creerEspace, deposer, configurer, releverCatalogue, horloge } = await ouvrir(t)
  const occupe = await creerEspace('Scénario occupé')
  const suivant = await creerEspace('Scénario vide')
  const document = await deposer('loisirs.ponctuel', 'Document à réaffecter', occupe)
  const depart = await lire()
  const enlever = id => espaces => espaces.filter(espace => espace.id !== id)
  const placer = espaces => [espaces.find(espace => espace.id === suivant), ...espaces.filter(espace => espace.id !== suivant)]
  assert.equal((await configurer(placer)).status, 200)
  assert.equal((await lire()).espaces[0].id, suivant)
  assert.equal((await (await appeler(publicDocuments + '?espaces=loisirs')).json()).ordre[0], suivant)
  assert.equal((await configurer(enlever(plans), [plans])).status, 400)
  const espacesAvant = releverCatalogue().espacesLoisirs
  assert.equal((await configurer(enlever(occupe), [occupe], [{ document: document.documentId, emplacements: [suivant] }],
    depart.revision)).status, 409)
  assert.deepEqual(releverCatalogue().espacesLoisirs, espacesAvant)
  assert.equal((await configurer(enlever(occupe), [occupe], [{ document: document.documentId, emplacements: [suivant] }])).status, 200)
  assert.deepEqual(releverCatalogue().documents[document.documentId].emplacements, [suivant])
  const version = releverCatalogue().documents[document.documentId].version
  assert.equal((await appeler(api + '/actions', { action: 'mettre_corbeille', documentId: document.documentId, version })).status, 200)
  horloge(debut)
  assert.equal((await configurer(enlever(suivant), [suivant])).status, 200)
  assert.equal(releverCatalogue().documents[document.documentId].trash.trashedAt, avant)
  assert.deepEqual(releverCatalogue().documents[document.documentId].emplacements, [])
  const libre = await creerEspace('Scénario à supprimer')
  assert.equal((await configurer(enlever(libre), [libre])).status, 200)
  assert(!(await lire()).espaces.some(espace => espace.id === libre))
  const archive = await creerEspace('Scénario archivé')
  const aRetirer = await deposer('loisirs.ponctuel', 'Publication à retirer', archive)
  const publication = await appeler(api + '/actions', { ...aRetirer, action: 'publier' })
  assert.equal(publication.status, 200)
  assert.equal((await appeler(api + '/actions', { documentId: aRetirer.documentId,
    version: (await publication.json()).version, action: 'retirer' })).status, 200)
  assert(releverCatalogue().documents[aRetirer.documentId].anciennesVersions.some(version => version.corbeille))
  const versionEnCorbeille = releverCatalogue().documents[aRetirer.documentId].anciennesVersions[0]
  horloge(fin)
  assert.equal((await configurer(enlever(archive), [archive])).status, 200)
  assert.deepEqual(releverCatalogue().documents[aRetirer.documentId].anciennesVersions, [versionEnCorbeille])
})

test('la gestion des espaces est refusée au responsable restauration', async t => {
  const { appeler } = await ouvrir(t, 'MANAGER')
  assert.equal((await appeler(route)).status, 403)
  assert.equal((await appeler(route, { action: 'configurer_espaces', revision: 0, espaces: [], suppressions: [] })).status, 403)
})

test('Admin+ doit terminer son enrôlement avant de gérer les espaces', async t => {
  const { appeler, lire, configurer } = await ouvrir(t, 'SUPER_ADMIN')
  assert.equal((await appeler(route)).status, 403)
  const remise = await appeler('/api/auth/two-factor/enable', { password })
  assert.equal(remise.status, 200, await remise.clone().text())
  const { totpURI } = await remise.json()
  const verification = await appeler('/api/auth/two-factor/verify-totp', { code: codeFictif(totpURI) })
  assert.equal(verification.status, 200, await verification.clone().text())
  assert.equal((await lire()).espaces.length, 4)
  assert.equal((await configurer(espaces => espaces.map(espace => espace.id === plans ? { ...espace, actif: false } : espace))).status, 200)
})

test('Inscriptions conserve l’identifiant, les rattachements et les états de toutes ses versions', async t => {
  const documents = new Map()
  const { appeler, lire, configurer, releverCatalogue, horloge } = await ouvrir(t, 'ADMIN', (catalogue, objets) => {
    catalogue.schemaVersion = 3
    catalogue.espacesLoisirs = { ordre: [plans, inscriptionsLoisirs, ...Object.keys(standardsLoisirs).slice(1)],
      inactifs: [inscriptionsLoisirs] }
    for (const etat of ['publie', 'brouillon', 'programme', 'expire', 'archive', 'corbeille']) {
      documents.set(etat, ajouterInscriptionHistorique(catalogue, objets, { titre: 'Inscription ' + etat, etat, octets: webp }))
    }
  })
  const lireEspace = async () => (await lire()).espaces.find(espace => espace.id === inscriptionsLoisirs)
  const avantModification = releverCatalogue()
  assert.deepEqual(await lireEspace(), { id: inscriptionsLoisirs, titre: 'Inscriptions au centre de loisirs',
    standard: false, actif: false, debut: null, fin: null })
  assert.equal((await lire()).espaces[1].id, inscriptionsLoisirs)
  assert.deepEqual(releverCatalogue(), avantModification)
  const supprimer = espaces => espaces.filter(espace => espace.id !== inscriptionsLoisirs)
  const refus = await configurer(supprimer, [inscriptionsLoisirs, plans])
  assert.equal(refus.status, 400)
  assert.deepEqual(releverCatalogue(), avantModification)

  const modifier = (actif, dates = {}) => configurer(espaces => espaces.map(espace => espace.id === inscriptionsLoisirs ?
    { ...espace, titre: 'Ancien espace – inscriptions', actif, ...dates } : espace))
  assert.equal((await modifier(false)).status, 200)
  assert.equal((await lireEspace()).titre, 'Ancien espace – inscriptions')
  const statut = async etat => (await appeler(publicDocuments + '/' + documents.get(etat))).status
  for (const etat of documents.keys()) assert.equal(await statut(etat), 404, etat)
  assert.deepEqual(await (await appeler(publicDocuments + '?categorie=' + inscriptionsLoisirs)).json(), [])
  assert.equal((await modifier(true, { debut, fin })).status, 200)
  assert.equal(await statut('publie'), 404)
  horloge(debut)
  assert.equal(await statut('publie'), 200)
  assert.equal(await statut('programme'), 200)
  for (const etat of ['brouillon', 'expire', 'corbeille']) assert.equal(await statut(etat), 404, etat)
  const projection = await (await appeler(publicDocuments + '?espaces=loisirs')).json()
  assert.equal(projection.ordre[1], inscriptionsLoisirs)
  assert.equal(projection.titreInscriptions, 'Ancien espace – inscriptions')
  horloge(fin)
  for (const etat of documents.keys()) assert.equal(await statut(etat), 404, etat)
  const apresModification = releverCatalogue()
  for (const champ of ['documents', 'files', 'pendingUploads', 'garbage']) {
    assert.deepEqual(apresModification[champ], avantModification[champ])
  }
  assert.equal((await configurer(supprimer, [inscriptionsLoisirs])).status, 200)
  const apresSuppression = releverCatalogue()
  assert.deepEqual(apresSuppression.files, avantModification.files)
  assert.equal(apresSuppression.espacesLoisirs.inscriptions, null)
  for (const [etat, documentId] of documents) {
    const doc = apresSuppression.documents[documentId]
    assert.equal(doc.current, null)
    assert.equal(doc.next, null)
    assert.deepEqual(doc.emplacements, [])
    assert.equal(doc.trash.trashedAt, avantModification.documents[documentId].trash?.trashedAt ?? fin)
    assert.equal(await statut(etat), 404, etat)
  }
  const programme = documents.get('programme')
  const version = apresSuppression.documents[programme].version
  assert.deepEqual(apresSuppression.documents[programme].anciennesVersions[0].contenu, avantModification.documents[programme].next)
  assert.equal((await appeler(api + '/actions', { action: 'restaurer', documentId: programme, version })).status, 200)
  const restaure = releverCatalogue().documents[programme]
  assert.equal(restaure.draft.title, avantModification.documents[programme].next.title)
  assert.equal(restaure.trash, null)
  assert.equal(await statut('programme'), 404)
  const publier = await appeler(api + '/actions', { action: 'publier', documentId: programme, version: restaure.version })
  assert.equal(publier.status, 422)
  assert.equal((await publier.json()).erreur, 'DESTINATION_PUBLIQUE_REQUISE')
  assert(!(await lire()).espaces.some(espace => espace.id === inscriptionsLoisirs))
})

test('Inscriptions vide est supprimable, même après redémarrage, sans toucher aux formulaires', async t => {
  const premier = await ouvrir(t, 'ADMIN', catalogue => {
    catalogue.schemaVersion = 3
    catalogue.espacesLoisirs = { ordre: [...Object.keys(standardsLoisirs), inscriptionsLoisirs], inactifs: [] }
  })
  assert.equal((await premier.lire()).espaces.at(-1).standard, false)
  const avant = premier.releverCatalogue()
  assert.equal((await premier.configurer(espaces => espaces.filter(espace => espace.id !== inscriptionsLoisirs),
    [inscriptionsLoisirs])).status, 200)
  const sauve = premier.releverCatalogue()
  assert.equal(sauve.espacesLoisirs.inscriptions, null)
  assert.deepEqual(sauve.documents, avant.documents)
  const redemarre = await ouvrir(t, 'ADMIN', catalogue => Object.assign(catalogue, sauve))
  assert.deepEqual((await redemarre.lire()).espaces.map(espace => espace.id), Object.keys(standardsLoisirs))
  for (const nom of ['CouponInscription.pdf', 'DossierInscription.pdf', 'FicheSanitaire.pdf', 'ReglementInterieurCentre.pdf']) {
    const lien = '/docs/' + nom
    const reponse = await redemarre.appeler(lien)
    assert.equal(reponse.status, 200, lien)
    assert.deepEqual(Buffer.from(await reponse.arrayBuffer()), await readFile(new URL('../../public' + lien, import.meta.url)))
  }
  assert.equal((await redemarre.appeler(api, { category: inscriptionsLoisirs, title: 'Création refusée',
    documentId: randomUUID(), slot: null })).status, 400)
  assert.equal((await redemarre.configurer()).status, 200)
  assert.equal(redemarre.releverCatalogue().espacesLoisirs.inscriptions, null)
})

test('la réaffectation d’un brouillon existant permet de supprimer Inscriptions sans publier le brouillon', async t => {
  let documentId
  const { appeler, lire, creerEspace, configurer, releverCatalogue } = await ouvrir(t, 'ADMIN', (catalogue, objets) => {
    documentId = ajouterInscriptionHistorique(catalogue, objets, { titre: 'Inscription à déplacer', etat: 'brouillon', octets: webp })
  })
  const cible = await creerEspace('Nouvelle destination')
  const avant = releverCatalogue().documents[documentId]
  assert.deepEqual((await lire()).emplacements[documentId].emplacements, [inscriptionsLoisirs])
  const enlever = espaces => espaces.filter(espace => espace.id !== inscriptionsLoisirs)
  assert.equal((await configurer(enlever, [inscriptionsLoisirs], [{ document: documentId, emplacements: [cible] }])).status, 200)
  const apres = releverCatalogue().documents[documentId]
  assert.equal(apres.category, avant.category)
  assert.deepEqual(apres.draft, avant.draft)
  assert.deepEqual(apres.emplacements, [cible])
  assert.equal(apres.version, avant.version + 1)
  assert.equal((await appeler(publicDocuments + '/' + documentId)).status, 404)
  assert(!(await lire()).espaces.some(espace => espace.id === inscriptionsLoisirs))
})

test('la relecture et la reprise d’une préparation sans nom laissent le nom original indisponible', async t => {
  let documentId
  const { appeler, releverCatalogue } = await ouvrir(t, 'ADMIN', (catalogue, objets) => {
    documentId = ajouterInscriptionHistorique(catalogue, objets, { titre: 'Titre du brouillon repris', etat: 'brouillon', octets: webp })
  }, creerDepotPdfLocal(octets => ({
    type: 'application/pdf', nombrePages: 1, sha256: createHash('sha256').update(octets).digest('hex'),
    derives: [{ numero: 1, octets: webp }]
  })))
  const chemin = api + '/' + documentId
  const operation = randomUUID()
  const pdf = pdfVierge()
  const entetes = { 'idempotency-key': operation, 'x-document-version': '1', 'x-document-file-id': randomUUID() }
  const premier = await appeler(chemin + '/fichier', pdf, entetes)
  assert.equal(premier.status, 200, await premier.clone().text())
  const version = (await premier.json()).version
  const reprise = await appeler(chemin + '/fichier', pdf, { ...entetes, 'x-document-reprise': 'lecture' })
  assert.equal(reprise.status, 200, await reprise.clone().text())
  assert.equal((await reprise.json()).version, version)
  const fiche = await (await appeler(chemin)).json()
  assert.equal(fiche.title, 'Titre du brouillon repris')
  assert.equal(fiche.nomOriginal, null)
  const apercu = await (await appeler(chemin + '/previsualisation?version=' + version + '&vue=draft')).json()
  assert.deepEqual(apercu.bilanFichiers.nomsOriginaux, [])
  assert.equal(apercu.dossier.pages.length, 1)
  const { documents, files } = releverCatalogue()
  assert(!Object.hasOwn(files[documents[documentId].draft.dossier.originaux[0].id], 'nomOriginal'))
})
