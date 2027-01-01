import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { liensAdministratifsPublies, pagesAdministratives } from '../../shared/emplacements-administratifs.js'
import { pdfVierge } from '../documents/fixtures-migration.mjs'
import { password } from '../auth/fixture-integration.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'

test('un PDF historique partagé change sur ses trois pages, puis retrouve sa version précédente', async t => {
  let maintenant = '2026-12-10T13:00:00Z'
  const { hote, origine } = await lancerRecetteLocale({ modeCatalogue: 'v3', cataloguePublic: true, pdfHistoriques: true,
    horloge: () => maintenant })
  t.after(() => hote.close())
  const reponse = await fetch(origine + '/api/auth/sign-in/username', {
    method: 'POST', headers: { origin: origine, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test_compte', password })
  })
  assert.equal(reponse.status, 200)
  const cookie = reponse.headers.getSetCookie().map(entree => entree.split(';', 1)[0]).join('; ')
  const appeler = (chemin, options) => fetch(origine + chemin, {
    ...options, headers: { origin: origine, cookie, ...options?.headers }
  })
  const pdf = async (chemin, prive = false) => {
    const reponse = await (prive ? appeler(chemin) : fetch(origine + chemin))
    assert.equal(reponse.status, 200, chemin)
    assert.equal(reponse.headers.get('content-type'), 'application/pdf')
    return Buffer.from(await reponse.arrayBuffer())
  }
  async function verifierTelechargements(remplacement) {
    for (const { liens } of pagesAdministratives) {
      for (const { slot, fichier } of liens) {
        const original = await readFile(new URL('../../public/docs/' + fichier, import.meta.url))
        assert.deepEqual(await pdf('/docs/' + fichier), slot === 'dossier-inscription' && remplacement || original)
      }
    }
  }
  await verifierTelechargements()

  const base = '/api/admin/documents'
  const liste = await (await appeler(base)).json()
  const dossiers = liste.filter(doc => doc.slot === 'dossier-inscription')
  assert.equal(dossiers.length, 1)
  assert.equal(pagesAdministratives.filter(page => page.liens.some(lien => lien.slot === 'dossier-inscription')).length, 3)
  const [document] = dossiers
  const rubriques = '/api/admin/rubriques'
  const associations = await (await appeler(rubriques)).json()
  assert(!Object.hasOwn(associations.emplacements, document.id))
  const deplacement = await appeler(rubriques, { method: 'POST',
    headers: { 'content-type': 'application/json', 'idempotency-key': randomUUID() },
    body: JSON.stringify({ action: 'associer_emplacements', id: document.id, revision: associations.revision,
      emplacements: ['documents-administratifs'] }) })
  assert.equal(deplacement.status, 404)
  const endpoint = base + '/' + document.id
  async function ecrire(path, method, objet) {
    const resultat = await appeler(path, { method, headers: { 'content-type': 'application/json', 'idempotency-key': randomUUID() },
      body: JSON.stringify(objet) })
    const corps = await resultat.json()
    assert.equal(resultat.status, 200, JSON.stringify(corps))
    return (await appeler(endpoint)).json()
  }
  const brouillon = await ecrire(endpoint, 'PATCH', { title: 'Version de travail', version: document.version })
  assert.equal(brouillon.title, 'Version de travail')
  assert.equal(brouillon.titrePublie, document.titrePublie)
  const nouveau = Buffer.from(pdfVierge(2))
  const depot = await appeler(endpoint + '/fichier', {
    method: 'POST', headers: { 'idempotency-key': randomUUID(), 'x-document-file-id': randomUUID(),
      'x-document-version': brouillon.version, 'content-type': 'application/pdf' }, body: nouveau
  })
  assert.equal(depot.status, 200)
  const version = (await (await appeler(endpoint)).json()).version
  const apercu = endpoint + '/previsualisation?version=' + version + '&vue=draft&fichier=1'
  assert.equal((await fetch(origine + apercu)).status, 403)
  assert.deepEqual(await pdf(apercu, true), nouveau)
  await verifierTelechargements()
  const publier = (version, dates) => ecrire(base + '/actions', 'POST', { action:'publier', documentId:document.id, version, ...dates })
  const startAt = '2026-12-11T13:00:00Z'
  const endAt = '2026-12-12T13:00:00Z'
  const expirePermanent = await appeler(base+'/actions',{
    method:'POST',headers:{ 'content-type':'application/json','idempotency-key':randomUUID() },
    body:JSON.stringify({ action:'publier', documentId:document.id, version, startAt, endAt })
  })
  assert.equal(expirePermanent.status,422)
  const publie = await publier(version,{ startAt })
  await verifierTelechargements()
  maintenant = startAt
  await verifierTelechargements(nouveau)
  assert.equal((await appeler(endpoint + '/versions')).status, 403)
  const { versionPrecedente } = await (await appeler(endpoint)).json()
  assert(versionPrecedente?.id)
  const restaure = await ecrire(base + '/actions', 'POST', { action: 'recuperer_version', documentId: document.id,
    version: publie.version, versionSource: versionPrecedente.id, remplacerBrouillon: true })
  await publier(restaure.version)
  await verifierTelechargements()
  const coupon = liste.find(doc => doc.slot === 'coupon-inscription')
  const cheminCoupon = base+'/'+coupon.id
  await ecrire(cheminCoupon,'PATCH',{ title:coupon.title, version:coupon.version })
  const couponEdite = await (await appeler(cheminCoupon)).json()
  await ecrire(base+'/actions','POST',{ action:'publier',documentId:coupon.id,version:couponEdite.version,endAt })
  assert.equal((await fetch(origine+'/docs/CouponInscription.pdf')).status,200)
  maintenant = endAt
  assert.equal((await fetch(origine+'/docs/CouponInscription.pdf')).status,404)
  assert.equal((await fetch(origine+'/docs/DossierInscription.pdf')).status,200)
})

test('le titre seul se publie sur tous les emplacements historiques avec le même fichier', async t => {
  const { hote, origine, releverCatalogue } = await lancerRecetteLocale({
    modeCatalogue:'v3', cataloguePublic:true, pdfHistoriques:true, titresMetier:true
  })
  t.after(() => hote.close())
  const connexion = await fetch(origine + '/api/auth/sign-in/username', {
    method:'POST', headers:{ origin:origine, 'content-type':'application/json' },
    body:JSON.stringify({ username:'test_compte', password })
  })
  assert.equal(connexion.status, 200)
  const cookie = connexion.headers.getSetCookie().map(entree => entree.split(';', 1)[0]).join('; ')
  const appeler = (chemin, method = 'GET', objet) => fetch(origine + chemin, {
    method, headers:{ origin:origine, cookie, ...objet && { 'content-type':'application/json', 'idempotency-key':randomUUID() } },
    body:objet && JSON.stringify(objet)
  })
  const lirePublications = async () => {
    const reponse = await fetch(origine + '/api/documents?categorie=administratif')
    assert.equal(reponse.status, 200)
    assert.equal(reponse.headers.get('cache-control'), 'no-store')
    return reponse.json()
  }
  const initiales = await lirePublications()
  const liste = await (await appeler('/api/admin/documents')).json()
  const avant = releverCatalogue()
  for (const [slot, titre, attendu] of [
    ['coupon-inscription', 'Inscriptions de Noël', 1],
    ['reglement-centre', 'Règlement commun 2027', 2],
    ['dossier-inscription', 'Dossier commun 2027', 3]
  ]) {
    const document = liste.find(doc => doc.slot === slot)
    const endpoint = '/api/admin/documents/' + document.id
    const emplacements = pagesAdministratives.flatMap(page => page.liens.filter(lien => lien.slot === slot)
      .map(lien => ({ href:'/docs/' + lien.fichier, label:lien.label })))
    assert.equal(emplacements.length, attendu)
    const href = emplacements[0].href
    assert.deepEqual(liensAdministratifsPublies(emplacements, initiales), emplacements)
    const brouillon = await appeler(endpoint, 'PATCH', { title:titre, version:document.version })
    assert.equal(brouillon.status, 200)
    const preparation = await (await appeler(endpoint)).json()
    assert.equal(preparation.title, titre)
    assert.equal(preparation.titrePublie, document.titrePublie)
    assert.equal(preparation.nomOriginalPublie, null)
    assert.equal((await lirePublications()).find(publication => publication.alias === href).title, document.titrePublie)

    const publication = await appeler('/api/admin/documents/actions', 'POST',
      { action:'publier', documentId:document.id, version:preparation.version })
    assert.equal(publication.status, 200)
    const publie = await (await appeler(endpoint)).json()
    assert.equal(publie.titrePublie, titre)
    assert.equal(publie.brouillonDistinct, false)
    assert.equal(publie.programme, false)
    const projections = await lirePublications()
    assert.deepEqual(liensAdministratifsPublies(emplacements, projections),
      emplacements.map(lien => ({ ...lien, label:titre })))
    assert.equal(releverCatalogue().documents[document.id].current.fileId, avant.documents[document.id].current.fileId)
  }
  assert.deepEqual(releverCatalogue().files, avant.files)
  assert.equal((await appeler('/api/admin/notifications')).status, 200)
  assert(!(releverCatalogue().notificationsMetier?.evenements ?? []).some(evenement =>
    ['publication','programmation'].includes(evenement.type)))
  const retirer = liste.find(doc => doc.slot === 'coupon-inscription')
  const version = releverCatalogue().documents[retirer.id].version
  assert.equal((await appeler('/api/admin/documents/actions', 'POST', {
    action:'retirer', documentId:retirer.id, version, debutPublication:releverCatalogue().documents[retirer.id].current.startAt
  })).status, 200)
  const lienRetire = [{ href:'/docs/CouponInscription.pdf', label:'Ancien libellé' }]
  assert.deepEqual(liensAdministratifsPublies(lienRetire, await lirePublications()), [])
  assert.deepEqual(liensAdministratifsPublies(lienRetire, null), lienRetire)
})
