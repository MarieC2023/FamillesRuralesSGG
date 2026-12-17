import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COOKIE_SESSION } from '../../server/auth/cookies.js'
import { monterDocuments } from '../../server/documents/montage.js'
import { composerDossierValide } from '../../server/documents/composer-dossier.js'
import { referencesFichiers, validerCatalogue } from '../../server/documents/catalogue.js'
import { creerPointEntreeDocuments } from '../../server/documents/diffusion.js'
import { marquerObjetInutilise } from '../../server/documents/nettoyage.js'
import { executerIntention, lireFluxPrevisualisation, reserverDepot } from '../../server/documents/operations.js'
import { cheminFichier, TYPE_DOCX } from '../../server/documents/referentiel.js'
import { listerPublications, projeterVisuel } from '../../server/documents/regles.js'
import { modifierCatalogue } from '../../server/documents/stockage.js'
import { acteur, documentaire, id, maintenant, portMemoire } from './fixtures.mjs'

const categorie = 'loisirs.vacances'
const original = id(201)
const coupon = id(202)
const apercu1 = id(203)
const apercu2 = id(204)
const ecarte = id(205)
const texteFixture = '#'
const plafonds = { fichiers: 20, pagesPdf: 30, octetsDossier: 60_000_000, octetsParType: {
  'application/pdf': 30_000_000, [TYPE_DOCX]: 20_000_000
} }
const profil = { plafonds, usages: { affichage: true, annexes: true, docx: true }, acteur,
  scopeKey: 'a'.repeat(64), maintenant, autoriser: async ({ categorie: demandee }) => demandee === categorie }

function preparer({ version = 2, mode = 'v2' } = {}) {
  const catalogue = documentaire({ nombre: 2 })
  catalogue.schemaVersion = version
  const document = catalogue.documents[id(1)]
  document.category = categorie
  document.draft = { title: 'Vacances', altText: 'Programme des activités', fileId: null }
  for (const [fileId, type, octet] of [
    [original, 'application/pdf', '1'], [coupon, TYPE_DOCX, '2'], [apercu1, 'image/webp', '3'],
    [apercu2, 'image/webp', '4'], [ecarte, 'application/pdf', '5']
  ]) {
    if (version === 1 && type === TYPE_DOCX) continue
    catalogue.files[fileId] = { documentId: id(1), pathname: cheminFichier(id(1), fileId),
      mediaType: type, sha256: octet.repeat(64), etag: '"fixture-'+octet+'"', sizeBytes: texteFixture.length, createdAt: maintenant }
  }
  const stockage = { ...portMemoire(catalogue), modeCatalogue: mode }
  let lectures = 0
  stockage.lireFichier = async pathname => {
    lectures++
    assert(pathname.startsWith('fichiers/' + id(1) + '/'))
    return new Response(texteFixture).body
  }
  const demande = {
    documentId: id(1), version: 1, categorie,
    fichiersVerifies: [
      { id: original, nom: 'Programme.PDF', mediaType: 'application/pdf', taille: 1, sha256: '1'.repeat(64), nombrePages: 4 },
      { id: coupon, nom: 'Coupon.DOCX', mediaType: TYPE_DOCX, taille: 1, sha256: '2'.repeat(64), nombrePages: null },
      { id: ecarte, nom: 'Archive.PDF', mediaType: 'application/pdf', taille: 1, sha256: '5'.repeat(64), nombrePages: 1 }
    ],
    pages: [{ fichier: original, numero: 3 }, { fichier: original, numero: 1 }],
    apercusVerifies: [
      { fichier: original, numero: 3, apercu: apercu2, sha256Original: '1'.repeat(64), sha256Apercu: '4'.repeat(64) },
      { fichier: original, numero: 1, apercu: apercu1, sha256Original: '1'.repeat(64), sha256Apercu: '3'.repeat(64) }
    ],
    annexes: [coupon]
  }
  if (version === 1) {
    demande.fichiersVerifies = demande.fichiersVerifies.filter(fichier => fichier.id !== coupon)
    demande.annexes = []
  }
  return { stockage, demande, lectures: () => lectures }
}

test('la composition réutilise l’original, conserve l’ordre et sépare l’annexe dans la publication visible', async () => {
  const { stockage, demande, lectures } = preparer()
  const operationId = id(300)
  const cree = await composerDossierValide(stockage, demande, { ...profil, operationId })
  assert.equal(cree.version, 2)
  assert.deepEqual(await composerDossierValide(stockage, demande, { ...profil, operationId }), cree)
  await assert.rejects(reserverDepot(stockage, { ...profil, documentId: id(1), fileId: id(219), version: 2,
    operationId: id(320), expiresAt: '2026-12-09T14:00:00Z' }), { code: 'COMPOSITION_DOSSIER_INVALIDE' })
  let etat = stockage.lireEtat()
  assert.equal(Object.keys(etat.files).length, 7)
  assert.equal(etat.documentEvents.length, 1)
  assert.equal(stockage.traces.filter(trace => trace === 'ecriture-conditionnelle').length, 1)
  assert.equal(etat.documents[id(1)].draft.fileId, apercu2)
  assert(referencesFichiers(etat).has(ecarte))

  const origine = 'https://recette.example.invalid'
  let instant = maintenant
  const traiter = creerPointEntreeDocuments({ origine, ouvrirStockage: async () => stockage, horloge: () => instant })
  const obtenir = fichier => traiter(new Request(origine + '/api/documents/' + id(1) + '/fichiers/' + fichier))
  assert.equal((await obtenir(coupon)).status, 404)
  assert.equal(lectures(), 0)
  const apercuPrive = { ...profil, documentId: id(1), version: 2, vue: 'draft', fichierId: original }
  const flux = await lireFluxPrevisualisation(stockage, apercuPrive)
  await flux.stream.cancel()
  await assert.rejects(lireFluxPrevisualisation(stockage, { ...apercuPrive, autoriser: async () => false }),
    { code: 'DOCUMENT_INDISPONIBLE' })
  await assert.rejects(lireFluxPrevisualisation(stockage, { ...apercuPrive, version: 1 }), { code: 'CONFLIT_VERSION' })
  assert.equal(lectures(), 1)
  const piece = { ...apercuPrive, fichierId: undefined, pieceId: apercu2 }
  const apercuPiece = await lireFluxPrevisualisation(stockage, piece)
  assert.equal(apercuPiece.mediaType, 'image/webp')
  await apercuPiece.stream.cancel()
  await assert.rejects(lireFluxPrevisualisation(stockage, { ...piece, pieceId: ecarte }), { code: 'DOCUMENT_INDISPONIBLE' })
  assert.equal(lectures(), 2)
  async function agir(action, version, autres = {}) {
    return executerIntention(stockage, { ...profil, maintenant: instant, operationId: id(310 + version),
      commande: { action, version, documentId: id(1), ...autres } })
  }
  await agir('modifier', 2, { title: 'Vacances de février', altText: 'Programme et horaires' })
  const debut = '2026-12-10T12:00:00Z'
  const fin = '2026-12-11T12:00:00Z'
  await agir('publier', 3, { startAt: debut, endAt: fin })
  assert.equal((await obtenir(original)).status, 404)
  instant = debut
  etat = stockage.lireEtat()
  const [visible] = listerPublications(etat, categorie, instant)
  assert.deepEqual(visible.dossier.pages.map(page => page.numero), [3, 1])
  assert.deepEqual(visible.dossier.pages.map(page => Object.keys(page)), [['numero', 'href'], ['numero', 'href']])
  assert.equal((await obtenir(original)).status, 404)
  assert.equal(visible.dossier.annexes[0].mediaType, TYPE_DOCX)
  const visuel = projeterVisuel(etat, categorie, instant)
  assert.deepEqual(visuel.images, visible.dossier.pages.map(page => page.href))
  assert.deepEqual(visuel.annexes, visible.dossier.annexes)
  const docx = await obtenir(coupon)
  assert.equal(docx.status, 200)
  assert.equal(docx.headers.get('content-disposition'), 'attachment; filename="annexe.docx"')
  assert.equal(docx.headers.get('x-content-type-options'), 'nosniff')
  await docx.body.cancel()
  assert.equal((await obtenir(ecarte)).status, 404)
  assert.equal((await obtenir(id(102))).status, 404)
  await assert.rejects(agir('mettre_corbeille', 4), { code: 'DOCUMENT_ACTIF' })
  instant = fin
  await agir('mettre_corbeille', 4)
  assert.equal((await obtenir(coupon)).status, 404)
  await agir('restaurer', 5)
  assert.equal((await obtenir(coupon)).status, 404)
  await agir('publier', 6)
  const restaure = await obtenir(coupon)
  assert.equal(restaure.status, 200)
  await restaure.body.cancel()
  assert.equal((await obtenir(original)).status, 404)
})

test('HTTP privé : un original exige une session active, le bon rôle et une référence exacte', async () => {
  const { stockage, demande, lectures } = preparer()
  await composerDossierValide(stockage, demande, { ...profil, operationId: id(321) })

  const origine = 'https://recette.example.invalid'
  const headers = { cookie: COOKIE_SESSION + '=gestion-synthetique' }
  let role = 'ADMIN'
  let active = true
  let revoquerPendantLecture = false
  let plages = 0
  stockage.lirePlageFichier = async (_chemin, _meta, intervalle) => {
    plages++
    assert.deepEqual(intervalle, { debut: 0, fin: 0 })
    if (revoquerPendantLecture) active = false
    return new TextEncoder().encode(texteFixture)
  }
  const traiter = monterDocuments({
    origine, cleSession: new Uint8Array(32).fill(7), ouvrirStockage: () => stockage,
    chargerAuth: () => ({
      auth: { api: { async getSession({ headers }) {
        if (!headers.has('cookie')) return null
        return { user: { id: acteur }, session: { id: id(123), userId: acteur,
          createdAt: new Date(Date.now() - 10_000), expiresAt: new Date(Date.now() + 60_000) } }
      } } },
      pool: { async query() {
        return { rows: active ? [{ user_id: acteur, session_id: id(123), revision_acces: 1,
          etat: 'actif', role, usage: 'metier' }] : [] }
      } }
    })
  })
  const piece = origine + '/api/admin/documents/' + id(1) + '/previsualisation?version=2&vue=draft&piece=' + coupon
  assert.equal((await traiter(new Request(piece))).status, 403)
  const annexe = await traiter(new Request(piece, { headers }))
  assert.equal(annexe.status, 200)
  assert.equal(annexe.headers.get('content-disposition'), 'attachment')
  await annexe.body.cancel()
  const chemin = origine + '/api/admin/documents/' + id(1) + '/previsualisation?version=2&vue=draft&original='
  assert.equal((await traiter(new Request(chemin + original))).status, 403)
  const valide = await traiter(new Request(chemin + original, { headers }))
  assert.equal(valide.status, 200)
  assert.equal(valide.headers.get('cache-control'), 'no-store')
  assert.equal(valide.headers.get('content-disposition'), 'attachment')
  await valide.body.cancel()
  assert.equal((await traiter(new Request(chemin + id(102), { headers }))).status, 404)
  assert.equal((await traiter(new Request(chemin + original + '&fichier=1', { headers }))).status, 400)
  const tete = await traiter(new Request(chemin + original, { method: 'HEAD', headers }))
  assert.equal(tete.status, 200)
  assert.equal(tete.headers.get('accept-ranges'), 'bytes')
  assert.equal(tete.body, null)
  const etag = tete.headers.get('etag')
  const plage = (range, condition = etag) => traiter(new Request(chemin + original, {
    headers: { ...headers, range, 'if-match': condition }
  }))
  assert.equal((await plage('bytes=0-0', '"périmé"')).status, 412)
  assert.equal((await plage('bytes=1-9')).status, 416)
  assert.equal((await plage('bytes=0-0,1-2')).status, 416)
  assert.equal(plages, 0)
  const partielle = await plage('bytes=0-4')
  assert.equal(partielle.status, 206)
  assert.equal(partielle.headers.get('cache-control'), 'private, no-store')
  assert.equal(partielle.headers.get('content-range'), 'bytes 0-0/1')
  assert.equal(await partielle.text(), texteFixture)
  revoquerPendantLecture = true
  assert.equal((await plage('bytes=0-0')).status, 404)
  assert.equal((await plage('bytes=0-0')).status, 403)
  assert.equal(plages, 2)
  active = true
  role = 'MANAGER'
  assert.equal((await traiter(new Request(chemin + original, { headers }))).status, 404)
  active = false
  assert.equal((await traiter(new Request(chemin + original, { headers }))).status, 403)
  assert.equal(lectures(), 2)
})

test('une réservation seule ne rend ni original ni aperçu disponible dans un dossier', async () => {
  const { stockage, demande, lectures } = preparer()
  const fileId = id(219)
  await reserverDepot(stockage, { ...profil, documentId: id(1), fileId, version: 1,
    operationId: id(323), expiresAt: '2026-12-09T14:00:00Z' })
  const avant = stockage.lireEtat()
  const convertir = (candidat, operationId) => composerDossierValide(stockage, candidat, { ...profil, operationId })
  await assert.rejects(convertir({
    ...demande, fichiersVerifies: [{ ...demande.fichiersVerifies[0], id: fileId }, ...demande.fichiersVerifies.slice(1)]
  }, id(324)), { code: 'REFERENCE_FICHIER_INVALIDE' })
  await assert.rejects(convertir({
    ...demande, apercusVerifies: [{ ...demande.apercusVerifies[0], apercu: fileId }, demande.apercusVerifies[1]]
  }, id(325)), { code: 'APERCU_NON_VERIFIE' })
  assert.deepEqual(stockage.lireEtat(), avant)
  assert.equal(lectures(), 0)
})

test('la promotion v1 vers v2 est atomique, reprenable et interdite par défaut', async () => {
  const { stockage, demande } = preparer({ version: 1, mode: 'v1' })
  const avant = stockage.lireEtat()
  assert.equal(validerCatalogue(avant).schemaVersion, 1)
  const operationId = id(401)
  const composer = () => composerDossierValide(stockage, demande, { ...profil, operationId })
  await assert.rejects(composer(), { code: 'CATALOGUE_LECTURE_SEULE' })
  assert.deepEqual(stockage.lireEtat(), avant)

  stockage.modeCatalogue = 'v2'
  stockage.injecter('avant')
  await assert.rejects(composer(), { code: 'ECRITURE_A_RECONCILIER' })
  assert.deepEqual(stockage.lireEtat(), avant)
  stockage.injecter('apres')
  const resultat = await composer()
  const apres = stockage.lireEtat()
  assert.equal(apres.schemaVersion, 2)
  assert.deepEqual(apres.files, avant.files)
  assert.deepEqual(apres.documents[id(1)].current, avant.documents[id(1)].current)
  assert.throws(() => validerCatalogue({ ...apres, schemaVersion: 1 }), { code: 'COMPOSITION_DOSSIER_INVALIDE' })

  const reprise = { ...portMemoire(apres), modeCatalogue: 'lecture-seule', lireFichier: stockage.lireFichier }
  assert.deepEqual(await composerDossierValide(reprise, demande, { ...profil, operationId }), resultat)
  const origine = 'https://recette.example.invalid'
  const traiter = creerPointEntreeDocuments({ origine, ouvrirStockage: async () => reprise, horloge: () => maintenant })
  const publication = await traiter(new Request(origine + '/api/documents/' + id(1)))
  assert.equal(publication.status, 200)
  await publication.body.cancel()
  await assert.rejects(executerIntention(reprise, { ...profil, operationId: id(402),
    commande: { action: 'retirer', documentId: id(1), version: 2 } }), { code: 'CATALOGUE_LECTURE_SEULE' })
  assert.deepEqual(reprise.lireEtat(), apres)
  assert(!reprise.traces.includes('ecriture-conditionnelle'))

  await assert.rejects(modifierCatalogue(stockage, { maintenant, preparer(catalogue) {
    catalogue.schemaVersion = 1
    return { changement: true }
  } }), { code: 'REGRESSION_VERSION_CATALOGUE' })
  assert.deepEqual(stockage.lireEtat(), apres)
})

test('le téléchargement choisi se termine quand la version suivante garde le même original privé', async () => {
  const { stockage, demande, lectures } = preparer()
  const fichiers = stockage.lireEtat().files
  const avecLien = { ...demande, originauxPublics: [original] }
  const avecDroit = { ...profil, usages: { ...profil.usages, telechargementOriginal: true } }
  await assert.rejects(composerDossierValide(stockage, avecLien, { ...profil, operationId: id(410) }),
    { code: 'USAGE_FICHIER_REFUSE' })
  await composerDossierValide(stockage, avecLien, { ...avecDroit, operationId: id(410) })

  const origine = 'https://recette.example.invalid'
  const debut = '2026-12-10T12:00:00Z'
  const fin = '2026-12-11T12:00:00Z'
  let instant = maintenant
  const traiter = creerPointEntreeDocuments({ origine, ouvrirStockage: async () => stockage, horloge: () => instant })
  const chemin = origine + '/api/documents/' + id(1) + '/fichiers/' + original
  const obtenir = () => traiter(new Request(chemin))
  assert.equal((await obtenir()).status, 404)
  const agir = (action, version, autres = {}) => executerIntention(stockage, {
    ...profil, maintenant: instant, operationId: id(420 + version),
    commande: { action, version, documentId: id(1), ...autres }
  })
  await agir('publier', 2)
  const publicInitial = await obtenir()
  assert.equal(publicInitial.status, 200)
  assert.equal(publicInitial.headers.get('content-disposition'), 'attachment')
  await publicInitial.body.cancel()
  const [visible] = listerPublications(stockage.lireEtat(), categorie, instant)
  assert.deepEqual(visible.dossier.originaux, [
    { href: new URL(chemin).pathname, mediaType: 'application/pdf' }
  ])

  await assert.rejects(agir('mettre_corbeille', 3), { code: 'DOCUMENT_ACTIF' })
  const encorePublic = await obtenir()
  assert.equal(encorePublic.status, 200)
  await encorePublic.body.cancel()
  await agir('modifier', 3, { title: 'Nouvelle version', altText: 'Programme' })
  await composerDossierValide(stockage, { ...demande, version: 4 }, { ...profil, operationId: id(411) })
  await agir('publier', 5, { startAt: debut, endAt: fin })
  const partage = stockage.lireEtat()
  assert(partage.documents[id(1)].current.dossier.originaux.some(source => source.id === original))
  assert(partage.documents[id(1)].next.dossier.originaux.some(source => source.id === original))
  assert.deepEqual(partage.files, fichiers)
  assert.equal(await marquerObjetInutilise(stockage, partage.files[original], maintenant), null)
  const lues = lectures()
  instant = debut
  assert.equal((await obtenir()).status, 404)
  assert.equal(lectures(), lues)
  assert.equal(await marquerObjetInutilise(stockage, partage.files[original], instant), null)
  instant = fin
  assert.equal((await obtenir()).status, 404)
})

test('les preuves, les droits et la version bloquent une composition divergente', async () => {
  const { stockage, demande } = preparer()
  await assert.rejects(composerDossierValide(stockage, demande, { ...profil, autoriser: async () => false, operationId: id(301) }),
    { code: 'DOCUMENT_INDISPONIBLE' })
  assert.equal(stockage.traces.length, 0)
  const incorrect = { ...demande, apercusVerifies: [{ ...demande.apercusVerifies[0], sha256Apercu: 'f'.repeat(64) }, demande.apercusVerifies[1]] }
  await assert.rejects(composerDossierValide(stockage, incorrect, { ...profil, operationId: id(302) }), { code: 'APERCU_NON_VERIFIE' })
  const concurrence = await Promise.allSettled([
    composerDossierValide(stockage, demande, { ...profil, operationId: id(303) }),
    composerDossierValide(stockage, { ...demande, pages: [...demande.pages].reverse() }, { ...profil, operationId: id(304) })
  ])
  assert.equal(concurrence.filter(r => r.status === 'fulfilled').length, 1)
  assert.equal(concurrence.find(r => r.status === 'rejected')?.reason.code, 'CONFLIT_VERSION')
  assert.equal(stockage.lireEtat().documentEvents.length, 1)
})
