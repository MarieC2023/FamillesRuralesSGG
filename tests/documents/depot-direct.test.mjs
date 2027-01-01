import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { Socket } from 'node:net'
import { test } from 'node:test'
import { preparerDepotDossier } from '../../src/admin/documents/depot-dossier.js'
import { projeterVisuel } from '../../server/documents/regles.js'
import { COOKIE_SESSION } from '../../server/auth/cookies.js'
import { monterDocuments } from '../../server/documents/montage.js'
import { finaliserDossierDirect, lireOriginalCompositionDirect, releverRetourDepotDirect, reserverDepotDirect } from '../../server/documents/depot-direct.js'
import { preparerDiffusionPublique } from '../../server/documents/diffusion.js'
import { marquerObjetInutilise, supprimerObjetMarque } from '../../server/documents/nettoyage.js'
import { executerIntention } from '../../server/documents/operations.js'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

const documentId = id(1)
const categorie = 'restauration.menus'
const original = id(700)
const apercu = id(701)
const echeance = '2026-12-09T12:08:00Z'
const sha256 = octets => createHash('sha256').update(octets).digest('hex')

function environnement() {
  const etat = documentaire()
  etat.documents[documentId].draft = { title: 'Menu synthétique', altText: 'Menu de recette', fileId: null }
  const objets = new Map()
  const traces = []
  let actif = true
  let heure = maintenant
  const horloge = () => heure
  const stockage = { ...portMemoire(etat), modeCatalogue: 'v2',
    async lireDepotDirect(path, { limite }) {
      traces.push('lecture-origine')
      const objet = objets.get(path)
      if (!objet) return null
      assert(objet.octets.length <= limite)
      return { ...objet, octets: Buffer.from(objet.octets) }
    },
    async lireFichier(path, meta) {
      traces.push('diffusion')
      const objet = objets.get(path)
      return objet?.etag === meta.etag ? new Response(objet.octets).body : null
    },
    async supprimerFichier(path, { ifMatch }) {
      if (!objets.has(path)) return { etat: 'deja_absent' }
      assert.equal(ifMatch, objets.get(path).etag)
      objets.delete(path)
      traces.push('suppression')
      return { etat: 'supprime' }
    }
  }
  const contexte = {
    horloge, acteur, scopeKey: 'a'.repeat(64), autoriser: async () => actif,
    usages: { affichage: true, annexes: true, telechargementOriginal: true },
    plafonds: { fichiers: 3, fichiersDirects: 4, pagesPdf: 4, octetsDossier: 10_000_000,
      octetsParType: { 'application/pdf': 9_000_000, 'image/webp': 1_000_000 } }
  }
  const pdf = Buffer.alloc(5_000_000, 32)
  pdf.write('%PDF-1.7')
  const webp = Buffer.from('RIFF0000WEBP-fictif')
  const fichiers = new Map([[original, { octets: pdf, mediaType: 'application/pdf' }],
    [apercu, { octets: webp, mediaType: 'image/webp' }]])
  const demande = { categorie, documentId, version: 1, sources: [{ id: original, nom: 'Menu.pdf' }],
    pages: [{ fichier: original, numero: 1, apercu }], annexes: [], originauxPublics: [] }
  const options = (fileId, occupant = {}) => {
    const { octets, mediaType } = fichiers.get(fileId)
    return { ...contexte, documentId, fileId, version: 1, expiresAt: echeance,
      operationId: fileId, direct: { mediaType, sizeBytes: octets.length, sha256: sha256(octets) }, ...occupant }
  }
  const emettre = async contrainte => {
    traces.push('autorisation')
    return Object.freeze(contrainte)
  }
  const reserver = (fileId, occupant) => reserverDepotDirect(stockage, options(fileId, occupant), emettre)
  function televerser(contrainte, path, { octets, mediaType }) {
    assert.equal(contrainte.pathname, path)
    assert.equal(contrainte.access, 'private')
    assert(contrainte.allowedContentTypes.includes(mediaType))
    assert(octets.length <= contrainte.maximumSizeInBytes)
    assert(Date.parse(horloge()) < contrainte.validUntil)
    assert.equal(contrainte.allowOverwrite, false)
    assert(!objets.has(path))
    traces.push('PUT-direct')
    objets.set(path, { pathname: path, octets: Buffer.from(octets), mediaType,
      createdAt: horloge(), etag: '"fixture-' + objets.size + '"' })
  }
  const validerContenu = async octets => {
    const pdf = octets.subarray(0, 5).toString() === '%PDF-'
    const webp = octets.subarray(8, 12).toString() === 'WEBP'
    return pdf ? { mediaType: 'application/pdf', nombrePages: 1, preuve: 'pdf' } :
      webp ? { mediaType: 'image/webp', nombrePages: null, preuve: 'webp' } : null
  }
  const verifierCorrespondance = async ({ numero, original, derive }) => numero === 1 && original === 'pdf' && derive === 'webp'
  const finaliser = (modifications = {}, ports = {}) => finaliserDossierDirect(stockage, { ...demande, ...modifications },
    { ...contexte, operationId: id(710), validerContenu, verifierCorrespondance, ...ports })
  const notifier = (pathname, signature, operationId = original) => releverRetourDepotDirect(stockage,
    { pathname, signature, operationId }, async evenement => evenement.signature === 'fixture' ? evenement : null, horloge())
  const diffuser = fichierId => preparerDiffusionPublique(stockage, { documentId, fichierId, maintenant: horloge() })
  const agir = (action, version, autres = {}) => executerIntention(stockage, { ...contexte, maintenant: horloge(), operationId: id(720 + version),
    commande: { action, documentId, version, ...autres } })
  const chemin = fileId => cheminFichier(documentId, fileId)
  async function deposer(fileId, remplacement) {
    const { autorisation } = await reserver(fileId)
    televerser(autorisation, chemin(fileId), remplacement ?? fichiers.get(fileId))
    return autorisation
  }
  return { stockage, traces, fichiers, objets, reserver, deposer, finaliser, notifier, diffuser, agir, chemin,
    revoquer: () => { actif = false }, avancer: instant => { heure = instant }, validerContenu, contexte, options, televerser, verifierCorrespondance }
}

test('la composition serveur relit uniquement le PDF volumineux réservé par le même acteur et la même session', async () => {
  const e = environnement()
  e.fichiers.get(original).octets.write('\n', 8)
  await e.deposer(original)
  const options = { ...e.contexte, documentId, fichierId: original, version: 1, maintenant }
  const relu = await lireOriginalCompositionDirect(e.stockage, options)
  assert.equal(relu.length, 5_000_000)
  const lectures = e.traces.length
  await assert.rejects(() => lireOriginalCompositionDirect(e.stockage, { ...options, scopeKey: 'b'.repeat(64) }), /RESERVATION_INVALIDE/)
  await assert.rejects(() => lireOriginalCompositionDirect(e.stockage, { ...options, version: 2 }), /RESERVATION_INVALIDE/)
  assert.equal(e.traces.length, lectures)
  e.objets.get(e.chemin(original)).octets[100] = 9
  await assert.rejects(() => lireOriginalCompositionDirect(e.stockage, options), /DEPOT_INCOMPLET/)
  e.revoquer()
  await assert.rejects(() => lireOriginalCompositionDirect(e.stockage, options), /RESERVATION_INVALIDE/)
})

test('un original volumineux déclaré PDF doit aussi avoir une signature PDF', async () => {
  const e = environnement()
  await e.deposer(original)
  await assert.rejects(() => lireOriginalCompositionDirect(e.stockage, {
    ...e.contexte, documentId, fichierId: original, version: 1, maintenant
  }), /TYPE_FICHIER_INVALIDE/)
})

test('la composition client traverse le protocole de dépôt et n’alimente le carrousel qu’après publication', async () => {
  const e = environnement()
  const signal = new AbortController().signal
  const fixture = e.fichiers.get(original)
  const pdf = new File([fixture.octets], 'menu.pdf', { type: fixture.mediaType })
  const image = e.fichiers.get(apercu)
  const webp = new Blob([image.octets], { type: image.mediaType })
  let suivant = 700
  const plan = await preparerDepotDossier({ document: { id: documentId, category: categorie, version: 1 },
    pages: [{ fichier: pdf, numero: 1 }], annexes: [], profil: 'menu' }, {
    signal, plafonds: e.contexte.plafonds, limitesConversion: { pixelsPage: 100, pixelsDossier: 100, octetsDerives: 100 },
    ouvrir: async () => ({ dimensions: () => ({ largeur: 5, hauteur: 5 }), rendre: () => webp, fermer() {} }),
    source: {
      creerOperation() { const fileId = id(suivant++); return { id: fileId, fileId } },
      reserverDepotDirect(cible, direct, operation) { return e.reserver(operation.fileId, { direct, version: cible.version }) },
      finaliserDepotDirect(cible, demande, operation) {
        return e.finaliser({ ...demande, version: cible.version }, { operationId: operation.id })
      }
    },
    async transferer(reservation, fichier) {
      e.televerser(reservation.autorisation, reservation.pathname,
        { octets: Buffer.from(await fichier.arrayBuffer()), mediaType: fichier.type })
    }
  })
  assert.equal((await e.diffuser(apercu)).statut, 404)
  assert.deepEqual(await plan.envoyer(signal), { documentId, version: 2 })
  assert.equal((await e.diffuser(original)).statut, 404)
  assert.equal((await e.diffuser(apercu)).statut, 404)
  await e.agir('publier', 2)
  assert.equal((await e.diffuser(original)).statut, 404)
  const projection = projeterVisuel(e.stockage.lireEtat(), categorie, maintenant)
  assert.deepEqual(projection, { etat: 'publie', images: ['/api/documents/' + documentId + '/fichiers/' + apercu] })
  const resultat = await e.diffuser(apercu)
  assert.equal(resultat.statut, 200)
  assert.deepEqual(Buffer.from(await new Response(resultat.stream).arrayBuffer()), image.octets)
})

test('le dépôt direct est privé jusqu’à la publication et réconcilie le COMMIT perdu sans nouveau PUT', async () => {
  const e = environnement()
  e.stockage.modeCatalogue = 'v1'
  await assert.rejects(e.reserver(original), { code: 'CATALOGUE_LECTURE_SEULE' })
  assert.equal(e.traces.length, 0)
  e.stockage.modeCatalogue = 'v2'
  const autorisation = await e.deposer(original)
  await e.deposer(apercu)
  assert.throws(() => e.televerser(autorisation, e.chemin(id(702)), e.fichiers.get(original)))
  assert.throws(() => e.televerser(autorisation, e.chemin(original), e.fichiers.get(original)))
  assert.deepEqual(await e.notifier(e.chemin(original), 'fixture'), { enAttente: true })
  assert.deepEqual(await e.notifier(e.chemin(original), 'fixture'), { enAttente: true })
  assert.deepEqual(await e.notifier(e.chemin(original), 'fixture', id(2000)), { enAttente: false })
  await assert.rejects(e.notifier(e.chemin(original), 'etranger'), { code: 'RETOUR_DEPOT_REFUSE' })
  assert.equal((await e.diffuser(apercu)).statut, 404)
  assert.equal(e.traces.filter(trace => trace === 'diffusion').length, 0)
  assert(!e.stockage.lireEtat().files[original])

  e.stockage.injecter('avant')
  await assert.rejects(e.finaliser(), { code: 'ECRITURE_A_RECONCILIER' })
  assert(e.stockage.lireEtat().pendingUploads[original])
  e.stockage.injecter('apres')
  const resultat = await e.finaliser()
  assert.equal(resultat.version, 2)
  assert.deepEqual(await e.finaliser(), resultat)
  assert.equal(e.traces.filter(trace => trace === 'PUT-direct').length, 2)
  const rattache = e.stockage.lireEtat()
  assert.equal(rattache.documentEvents.length, 1)
  assert.equal(rattache.files[original].sizeBytes, 5_000_000)
  assert.deepEqual(rattache.pendingUploads, {})
  assert.deepEqual(await e.notifier(e.chemin(original), 'fixture'), { enAttente: false })
  assert.equal((await e.diffuser(apercu)).statut, 404)
  await e.agir('publier', 2)
  assert.equal((await e.diffuser(original)).statut, 404)
  const page = await e.diffuser(apercu)
  assert.equal(page.statut, 200)
  await page.stream.cancel()
})

test('incomplet, empreinte différente et validation réelle refusent tout rattachement', async () => {
  const e = environnement()
  const fichier = e.fichiers.get(original)
  await e.deposer(original, { ...fichier, octets: fichier.octets.subarray(0, 20) })
  await e.deposer(apercu)
  await assert.rejects(e.finaliser(), { code: 'DEPOT_INCOMPLET' })
  const objet = e.objets.get(e.chemin(original))
  objet.octets = Buffer.alloc(fichier.octets.length)
  await assert.rejects(e.finaliser(), { code: 'OBJET_MODIFIE' })
  objet.octets = fichier.octets
  await assert.rejects(e.finaliser({}, { validerContenu: async () => null }), { code: 'TYPE_FICHIER_INVALIDE' })
  await assert.rejects(e.finaliser({}, { verifierCorrespondance: async () => false }), { code: 'APERCU_NON_VERIFIE' })
  assert.equal(e.stockage.lireEtat().documentEvents.length, 0)
  assert.equal((await e.diffuser(apercu)).statut, 404)
})

test('les permissions révoquées, la version concurrente et l’expiration bloquent le rattachement et l’orphelin est nettoyé', async () => {
  const e = environnement()
  await e.deposer(original)
  await e.deposer(apercu)
  await assert.rejects(e.finaliser({}, { validerContenu: async octets => {
    e.revoquer()
    return e.validerContenu(octets)
  } }), { code: 'DOCUMENT_INDISPONIBLE' })
  assert.equal(e.traces.filter(trace => trace === 'lecture-origine').length, 1)
  await assert.rejects(e.reserver(original), { code: 'DOCUMENT_INDISPONIBLE' })
  e.avancer('2026-12-10T12:08:00Z')
  const candidat = e.objets.get(e.chemin(original))
  const marqueur = await marquerObjetInutilise(e.stockage, candidat, e.contexte.horloge())
  assert.equal(marqueur.reason, 'depot_abandonne')
  e.stockage.modeCatalogue = 'lecture-seule'
  await assert.rejects(supprimerObjetMarque(e.stockage, marqueur, e.contexte.horloge()), { code: 'CATALOGUE_LECTURE_SEULE' })
  assert(e.objets.has(e.chemin(original)))
  e.stockage.modeCatalogue = 'v2'
  assert.deepEqual(await supprimerObjetMarque(e.stockage, marqueur, e.contexte.horloge()), { etat: 'supprime' })
  assert(!e.objets.has(e.chemin(original)))

  const concurrent = environnement()
  await concurrent.deposer(original)
  await concurrent.deposer(apercu)
  await assert.rejects(concurrent.finaliser({}, { verifierCorrespondance: async () => {
    await concurrent.agir('modifier', 1, { title: 'Version concurrente', altText: 'Menu' })
    return true
  } }), { code: 'CONFLIT_VERSION' })
  assert(!concurrent.stockage.lireEtat().files[original])
  const expire = environnement()
  await expire.deposer(original)
  await expire.deposer(apercu)
  expire.avancer(echeance)
  await assert.rejects(expire.finaliser(), { code: 'RESERVATION_INVALIDE' })
  assert.equal(expire.traces.filter(trace => trace === 'lecture-origine').length, 0)
})

test('un jeton émis avant le gel ne permet aucun rattachement sur un catalogue V3', async () => {
  const e = environnement()
  await e.deposer(original)
  await e.deposer(apercu)
  const { catalogue, etag } = await e.stockage.lireCatalogue({ origine: true })
  catalogue.schemaVersion = 3
  await e.stockage.ecrireCatalogue(catalogue, { ifMatch: etag })
  for (const mode of ['lecture-seule', 'v2']) {
    e.stockage.modeCatalogue = mode
    await assert.rejects(e.finaliser(), { code: 'CATALOGUE_LECTURE_SEULE' })
  }
  assert.equal(e.traces.filter(trace => trace === 'lecture-origine').length, 0)
  assert.deepEqual(e.stockage.lireEtat(), catalogue)
})

test('le montage HTTP optionnel sépare autorisation de session et notification signée', async () => {
  const e = environnement()
  const origine = 'https://recette.example.invalid'
  const reservation = '/api/admin/documents/' + documentId + '/depot-direct'
  const validation = '/api/admin/documents/' + documentId + '/finaliser-depot-direct'
  const notification = '/api/documents/retour-depot-direct'
  const cookie = COOKIE_SESSION + '=fixture'
  const appel = (chemin, corps, headers = {}) => new Request(origine + chemin, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(corps)
  })
  let autorisations = 0
  let actif = true
  e.stockage.emettreAutorisationDepotDirect = async (contraintes, callback) => {
    autorisations++
    assert.equal(callback, origine + notification)
    return contraintes
  }
  e.stockage.authentifierRetourDepotDirect = async ({ request, body }) =>
    request.headers.get('x-vercel-signature') === 'fixture' ? body.payload : null
  const runtime = {
    auth: { api: { async getSession({ headers }) {
      if (headers.get('cookie') !== cookie) return null
      return { user: { id: acteur }, session: { id: id(51), userId: acteur,
        createdAt: new Date(Date.now() - 10_000), expiresAt: new Date(Date.now() + 60_000) } }
    } } },
    pool: { async query() { return { rows: actif ? [{ user_id: acteur, session_id: id(51), revision_acces: 1,
      etat: 'actif', role: 'MANAGER', usage: 'metier' }] : [] } } }
  }
  const options = { origine, ouvrirStockage: () => e.stockage, chargerAuth: () => runtime,
    cleSession: new Uint8Array(32).fill(7), horloge: e.contexte.horloge }
  const depotsDirects = { plafonds: e.contexte.plafonds, usages: e.contexte.usages,
    validerContenu: e.validerContenu, verifierCorrespondance: e.verifierCorrespondance }
  const traiter = monterDocuments({ ...options, depotsDirects: { ...depotsDirects, notifications: true } })
  const traiterSansNotification = monterDocuments({ ...options, depotsDirects })
  const corps = fileId => ({ fileId, version: 1, direct: e.options(fileId).direct })
  const autorise = fileId => ({ origin: origine, cookie, 'idempotency-key': fileId })
  assert.equal((await monterDocuments(options)(appel(reservation, corps(original), autorise(original)))).status, 404)
  assert.equal((await traiter(appel(reservation, corps(original)))).status, 403)
  assert.equal((await traiter(appel(reservation, corps(original), { ...autorise(original), cookie: '' }))).status, 403)
  for (const fileId of [original, apercu]) {
    const reponse = await traiter(appel(reservation, corps(fileId), autorise(fileId)))
    assert.equal(reponse.status, 200)
    assert.equal(reponse.headers.get('cache-control'), 'no-store')
    const { autorisation } = await reponse.json()
    e.televerser(autorisation, e.chemin(fileId), e.fichiers.get(fileId))
  }
  assert.equal(autorisations, 2)
  const evenement = { type: 'blob.upload-completed', payload: { pathname: e.chemin(original), operationId: original } }
  assert.equal((await traiter(appel(notification, evenement))).status, 403)
  assert.equal((await traiterSansNotification(appel(notification, evenement, { 'x-vercel-signature': 'fixture' }))).status, 404)
  for (let repetition = 0; repetition < 2; repetition++) {
    const recu = await traiter(appel(notification, evenement, { 'x-vercel-signature': 'fixture' }))
    assert.equal(recu.status, 200)
    assert.deepEqual(await recu.json(), { statut: 'RECU' })
  }
  assert.equal((await e.diffuser(apercu)).statut, 404)
  const finalisation = { categorie, version: 1, sources: [{ id: original, nom: 'Menu.pdf' }],
    pages: [{ fichier: original, numero: 1, apercu }], annexes: [] }
  actif = false
  assert.equal((await traiter(appel(validation, finalisation, autorise(id(711))))).status, 403)
  actif = true
  const valide = await traiterSansNotification(appel(validation, finalisation, autorise(id(711))))
  assert.equal(valide.status, 200)
  assert.deepEqual(await valide.json(), { documentId, version: 2 })
  assert.equal((await e.diffuser(apercu)).statut, 404)
})

test('une réservation refusée ou interrompue avant écriture laisse le catalogue V1', async () => {
  const e = environnement()
  e.stockage.modeCatalogue = 'v1'
  await assert.rejects(e.reserver(original), { code: 'CATALOGUE_LECTURE_SEULE' })
  assert.equal(e.stockage.lireEtat().schemaVersion, 1)
  e.stockage.modeCatalogue = 'v2'
  await assert.rejects(e.reserver(original, { autoriser: async () => false }), { code: 'DOCUMENT_INDISPONIBLE' })
  assert.equal(e.stockage.lireEtat().schemaVersion, 1)
  e.stockage.injecter('avant')
  await assert.rejects(e.reserver(original), { code: 'ECRITURE_A_RECONCILIER' })
  assert.equal(e.stockage.lireEtat().schemaVersion, 1)
  assert.deepEqual(e.stockage.lireEtat().pendingUploads, {})
  assert.equal(e.traces.length, 0)
})

test('le gel bloque une réservation autorisée en cours et distingue une écriture déjà durable', async () => {
  const e = environnement()
  e.stockage.modeCatalogue = 'v1'
  await assert.rejects(e.reserver(original), { code: 'CATALOGUE_LECTURE_SEULE' })
  e.stockage.modeCatalogue = 'v2'
  const attente = Promise.withResolvers()
  const reprendre = Promise.withResolvers()
  let controles = 0
  const reservation = e.reserver(original, { autoriser: async () => {
    if (++controles === 2) {
      attente.resolve()
      await reprendre.promise
    }
    return true
  } })
  await attente.promise
  e.stockage.modeCatalogue = 'lecture-seule'
  reprendre.resolve()
  await assert.rejects(reservation, { code: 'CATALOGUE_LECTURE_SEULE' })
  assert.equal(e.stockage.lireEtat().schemaVersion, 1)
  assert.deepEqual(e.stockage.lireEtat().pendingUploads, {})

  e.stockage.modeCatalogue = 'v2'
  const ecrire = e.stockage.ecrireCatalogue
  e.stockage.ecrireCatalogue = async (...args) => {
    await ecrire(...args)
    e.stockage.modeCatalogue = 'lecture-seule'
  }
  await assert.rejects(e.reserver(original), { code: 'CATALOGUE_LECTURE_SEULE' })
  assert.equal(e.stockage.lireEtat().schemaVersion, 2)
  assert(e.stockage.lireEtat().pendingUploads[original])
  assert.equal(e.traces.length, 0)

  const signatureEnCours = environnement()
  await assert.rejects(reserverDepotDirect(signatureEnCours.stockage,
    signatureEnCours.options(original), async () => {
      signatureEnCours.stockage.modeCatalogue = 'lecture-seule'
      return 'signature-fixture'
    }), { code: 'CATALOGUE_LECTURE_SEULE' })
  assert.equal(signatureEnCours.stockage.lireEtat().schemaVersion, 2)
})

test('la taille cumulée et la déclaration liée à une réservation bornent toute réémission', async () => {
  const e = environnement()
  const { plafonds } = e.contexte
  await e.reserver(original)
  const apercuDeclare = e.options(apercu).direct
  await assert.rejects(e.reserver(apercu, { plafonds: { ...plafonds, octetsDossier: 5_000_000 } }),
    { code: 'PLAFOND_DEPOTS_ATTEINT' })
  await e.reserver(apercu)
  await assert.rejects(e.reserver(apercu, { direct: { ...apercuDeclare, sha256: '0'.repeat(64) } }),
    { code: 'RESERVATION_INVALIDE' })
  assert.equal(e.traces.filter(trace => trace === 'autorisation').length, 2)
})
