import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { ouvrirQualificationPdf } from '../../scripts/documents/qualifier-rendu-pdf-windows.mjs'
import { creerPointEntreeAuth } from '../../server/auth/http.js'
import { monterDocuments } from '../../server/documents/montage.js'
import { verifierCopieFichiersMaintenance } from '../../server/documents/sauvegarde-maintenance.js'
import { referencesFichiers } from '../../server/documents/catalogue.js'
import { EMPLACEMENTS } from '../../server/documents/referentiel.js'
import { codeFictif, password } from '../auth/fixture-integration.mjs'
import { configCandidat, initialiserEquipeSurCatalogueExistant, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

const publicEquipe = '/api/documents/equipe'
const adminEquipe = '/api/admin/equipe'
const maintenance = '/api/admin/documents/maintenance'
const maintenant = '2027-01-05T12:00:00.000Z'
const portraitTest = couleur => {
  function bloc(nom, donnees) {
    const corps = Buffer.concat([Buffer.from(nom), donnees])
    const prefixe = Buffer.alloc(4)
    prefixe.writeUInt32BE(donnees.length)
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(corps))
    return Buffer.concat([prefixe, corps, crc])
  }
  const entete = Buffer.alloc(13)
  entete.writeUInt32BE(12, 0)
  entete.writeUInt32BE(16, 4)
  entete[8] = 8
  entete[9] = 2
  const ligne = Buffer.alloc(37)
  ligne.fill(Buffer.from(couleur), 1)
  const pixels = Buffer.concat(Array.from({ length: 16 }, () => ligne))
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloc('IHDR', entete),
    bloc('IDAT', deflateSync(pixels)), bloc('IEND', Buffer.alloc(0))])
  return { mediaType: 'image/png', base64: png.toString('base64') }
}

test('Équipe, maintenance et secours connecté sur le même état PostgreSQL jetable', { timeout: 180_000 }, async t => {
  const portDb = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(portDb) && portDb > 1024 && portDb !== 59002)
  assert.equal(process.env.FR_FIXTURE_RETOUR_BACKEND, 'postgres-jetable-verifie')
  const racineSecoursHistorique = process.env.FR_SOURCE_SECOURS_BACKEND
  const racineStatique = process.env.FR_CANDIDAT_DIST
  assert(racineSecoursHistorique, 'Lecteur historique archivé requis')
  assert(racineStatique, 'Artefact statique Preview connecté requis')
  assert.match(await readFile(join(racineStatique, 'index.html'), 'utf8'), /name="catalogue-public" content="actif"/)
  const audit = ouvrirPoolPostgresLocal('postgres')
  t.after(() => audit.end())
  assert.equal((await audit.query("SELECT to_regnamespace('secours_backend_jetable') IS NOT NULL AS ok")).rows[0].ok, true)

  const qualifier = await ouvrirQualificationPdf()
  let horloge = maintenant
  let etatSonde = 'ok'
  const portsMaintenance = { sondes: { neon: async () => ({ preuve: 'controle_effectue', resultat: etatSonde }) } }
  const options = { config: configCandidat(), racineStatique, persistant: true, horloge: () => horloge, qualifier, equipe: true, portsMaintenance }
  const initial = await lancerCandidatPostgresLocal({ ...options, equipe: false })
  let documentsAvant
  try {
    const reponse = await fetch(initial.origine + publicEquipe)
    assert.equal(reponse.status, 503)
    assert.equal((await reponse.json()).erreur, 'EQUIPE_NON_INITIALISEE')
    documentsAvant = structuredClone((await initial.releverCatalogue()).documents)
  } finally { await initial.fermer() }
  assert.equal(await initialiserEquipeSurCatalogueExistant({ horloge: options.horloge }), true)
  assert.equal(await initialiserEquipeSurCatalogueExistant({ horloge: options.horloge }), false)
  let serveur = await lancerCandidatPostgresLocal(options)
  const apres = (await serveur.releverCatalogue()).documents
  for (const [id, document] of Object.entries(documentsAvant)) assert.deepEqual(apres[id], document)
  const port = Number(new URL(serveur.origine).port)
  t.after(async () => { if (serveur) await serveur.fermer() })
  async function basculer(secours) {
    const ancien = serveur
    serveur = null
    await ancien.fermer()
    serveur = await lancerCandidatPostgresLocal({ ...options, port, equipe: false, secours })
  }
  function requete(chemin, { cookie, corps, origine, cle, methode } = {}) {
    return fetch(new URL(chemin, serveur.origine), {
      method: methode ?? (corps === undefined ? 'GET' : 'POST'),
      headers: { origin: origine ?? serveur.origine, ...(cookie && { cookie }),
        ...(corps === undefined ? {} : { 'content-type': 'application/json', 'idempotency-key': cle ?? randomUUID() }) },
      body: corps === undefined ? undefined : JSON.stringify(corps)
    })
  }
  async function session(username, doubleFacteur = false) {
    const cookies = new Map()
    async function appeler(chemin, corps) {
      const reponse = await requete(chemin, { corps, cookie: [...cookies.values()].join('; ') })
      for (const ligne of reponse.headers.getSetCookie()) {
        const paire = ligne.split(';', 1)[0]
        const position = paire.indexOf('=')
        const nom = paire.slice(0, position)
        if (position === paire.length - 1) cookies.delete(nom)
        else cookies.set(nom, paire)
      }
      return reponse
    }
    const reponse = await appeler('/api/auth/sign-in/username', { username, password })
    assert.equal(reponse.status, 200)
    if (doubleFacteur) {
      const enrôlement = await appeler('/api/auth/two-factor/enable', { password })
      assert.equal(enrôlement.status, 200)
      const { totpURI } = await enrôlement.json()
      assert.equal((await appeler('/api/auth/two-factor/verify-totp', { code: codeFictif(totpURI) })).status, 200)
    }
    return [...cookies.values()].join('; ')
  }
  async function lire(chemin, cookie, statut = 200) {
    const reponse = await requete(chemin, { cookie })
    assert.equal(reponse.status, statut, await reponse.clone().text())
    return reponse.json()
  }
  async function ecrire(corps, cookie, statut = 200, options = {}) {
    const reponse = await requete(adminEquipe, { cookie, corps, ...options })
    assert.equal(reponse.status, statut, await reponse.clone().text())
    return reponse.json()
  }
  await t.test('les connexions et déconnexions de deux comptes ne saturent pas les compteurs PostgreSQL', async () => {
    for (let index = 0; index < 22; index++) {
      const cookie = await session(index % 2 ? 'fixture_direction' : 'fixture_restauration')
      assert.equal((await requete('/api/auth/sign-out', { cookie, corps: {} })).status, 200)
    }
  })
  await t.test('les réservations concurrentes respectent le plafond et un refus ne prolonge pas le délai', async () => {
    const corps = { username: 'fixture_course_isolee', password: 'mot de passe synthétique non valable' }
    const tenter = () => requete('/api/auth/sign-in/username', { corps })
    const reponses = await Promise.all(Array.from({ length: 7 }, tenter))
    assert.deepEqual(reponses.map(reponse => reponse.status).sort(), [401, 401, 401, 401, 401, 429, 429])
    const delaiInitial = Math.min(...reponses.filter(reponse => reponse.status === 429)
      .map(reponse => Number(reponse.headers.get('Retry-After'))))
    assert(delaiInitial > 0)
    await new Promise(resolve => setTimeout(resolve, 1100))
    const refus = await tenter()
    assert.equal(refus.status, 429)
    assert(Number(refus.headers.get('Retry-After')) < delaiInitial)
  })
  const direction = await session('fixture_direction')
  const restauration = await session('fixture_restauration')
  const adminPlus = await session('fixture_admin_plus', true)
  const fiche = { action: 'creer', prenom: 'Profil synthétique', fonction: 'Essai isolé',
    citation: null, visible: true, portrait: portraitTest([81, 35, 122]) }
  await lire(adminEquipe, restauration, 403)
  await lire(maintenance, direction, 403)
  await lire(maintenance, restauration, 403)
  await t.test('paramètres et contrôles Maintenance sur PostgreSQL, sans transport externe', async () => {
    const config = maintenance + '/parametres'
    await lire(config, direction, 403)
    await lire(config, restauration, 403)
    const avant = await lire(config, adminPlus)
    assert.equal(avant.revision, 0)
    const modification = { ...avant, budgetOctets: 100_000_000,
      destinataires: [{ adresse: 'maintenance@exemple.invalid', categories: ['panne','retablissement'] }] }
    const ecrireParams = (origine, corps = modification) =>
      requete(config, { cookie: adminPlus, methode: 'PUT', corps, origine })
    assert.equal((await ecrireParams('http://127.0.0.1:9')).status, 403)
    const mutations = await Promise.all([ecrireParams(), ecrireParams()])
    assert.deepEqual(mutations.map(r => r.status).sort(), [200, 409])
    const lecture = await lire(config, adminPlus)
    assert.equal(lecture.revision, 1)
    assert.equal(lecture.destinataires[0].adresse, modification.destinataires[0].adresse)
    const rapport = await lire(maintenance, adminPlus)
    assert.equal(rapport.alertesMail.nombreDestinataires, 1)
    assert.equal(rapport.stockage.reference, 'budget_catalogue')
    assert(!JSON.stringify(rapport).includes(lecture.destinataires[0].adresse))
    assert.equal((await lire(maintenance + '/nettoyage', adminPlus)).executable, false)
    const mail = await requete(maintenance + '/email-test', { cookie: adminPlus, corps: { confirmer: true, adresse: modification.destinataires[0].adresse } })
    assert.equal(mail.status, 503)
    const verifier = async cible => {
      const reponse = await requete(maintenance + '/verifier', { cookie: adminPlus, corps: { cible } })
      assert.equal(reponse.status, 200, await reponse.clone().text())
      return reponse.json()
    }
    const versions = (await verifier('misesAJour')).misesAJour
    assert(versions.inventairePaquets > 0)
    assert.equal(versions.vulnerabilites, null)
    assert.equal((await lire(maintenance, adminPlus)).misesAJour.inventairePaquets, versions.inventairePaquets)
    assert.equal((await verifier('sauvegardes')).sauvegardes.fichiers.etat, 'non_verifie')
    assert.equal((await verifier('services')).services.neon.etat, 'operationnel')
    etatSonde = 'echec'
    horloge = '2027-01-05T12:01:00.000Z'
    assert.equal((await verifier('services')).services.neon.etat, 'avertissement')
    assert.equal((await verifier('services')).services.neon.etat, 'avertissement')
    horloge = '2027-01-05T12:02:00.000Z'
    assert.equal((await verifier('services')).services.neon.etat, 'incident')
    etatSonde = 'ok'
    horloge = '2027-01-05T12:03:00.000Z'
    assert.equal((await verifier('services')).services.neon.etat, 'incident')
    horloge = '2027-01-05T12:04:00.000Z'
    assert.equal((await verifier('services')).services.neon.etat, 'operationnel')
    horloge = maintenant
    const { rows } = await audit.query("SELECT action FROM app_auth.journal_securite WHERE action LIKE 'maintenance_%' ORDER BY action")
    assert.deepEqual(rows.map(({action})=>action), ['maintenance_neon_panne','maintenance_neon_retablissement','maintenance_parametres_modifies'])
  })
  await ecrire(fiche, restauration, 403)
  await ecrire(fiche, direction, 403, { origine: 'http://127.0.0.1:9' })
  const sources = JSON.parse(await readFile(new URL('../../src/data/team.json', import.meta.url), 'utf8'))
  const historiqueInitial = (await lire(adminEquipe, direction)).membres
  assert.equal(historiqueInitial.length, sources.length)
  assert(historiqueInitial.every(({ prenom, fonction, citation, visible }, rang) =>
    prenom === sources[rang].prenom && fonction === sources[rang].fonction &&
    (citation ?? '') === sources[rang].presentation && visible), 'Reprise fidèle et ordonnée des fiches')
  await t.test('les huit fiches initialisées et leurs portraits sont diffusés dans le même ordre', async () => {
    assert.equal(sources.length, 8)
    const { membres } = await lire(publicEquipe)
    assert.deepEqual(membres.map(({ prenom, fonction, citation }) => [prenom, fonction, citation ?? '']),
      sources.map(({ prenom, fonction, presentation }) => [prenom, fonction, presentation]))
    assert.equal(new Set(membres.map(membre => membre.photo)).size, sources.length)
    for (const membre of membres) {
      assert.deepEqual(Object.keys(membre).sort(), ['citation', 'fonction', 'id', 'photo', 'prenom'])
      assert.match(membre.photo, /^\/api\/documents\/equipe\/[^/]+\/photo\/[^/]+$/)
      const reponse = await requete(membre.photo)
      assert.equal(reponse.status, 200)
      assert.equal(reponse.headers.get('content-type'), 'image/webp')
      const octets = Buffer.from(await reponse.arrayBuffer())
      assert.equal(octets.subarray(0, 4).toString('ascii'), 'RIFF')
      assert.equal(octets.subarray(8, 12).toString('ascii'), 'WEBP')
    }
  })
  for (const { id, version, prenom, fonction, citation } of historiqueInitial) {
    await ecrire({ action: 'modifier', id, version, prenom, fonction, citation, visible: false }, direction)
  }
  assert.equal((await lire(publicEquipe)).membres.length, 0)
  const stockageInitial = (await lire(maintenance, adminPlus)).stockage.repartition.photosEquipe
  const cleCreation = randomUUID()
  const cree = await ecrire(fiche, direction, 200, { cle: cleCreation })
  assert.deepEqual(await ecrire(fiche, direction, 200, { cle: cleCreation }), cree)
  await t.test('copie indépendante contrôlée des documents et portraits utilisés ou masqués', async () => {
    const { rows: [source] } = await audit.query('SELECT contenu,revision FROM recette_locale.catalogue')
    const catalogue = structuredClone(source.contenu)
    const { rows } = await audit.query('SELECT chemin,contenu FROM recette_locale.fichier')
    const copie = new Map(rows.map(({ chemin, contenu }) => [chemin, Buffer.from(contenu)]))
    const resultat = await verifierCopieFichiersMaintenance({
      stockage: { lireCatalogue: async () => {
        const { rows: [lu] } = await audit.query('SELECT contenu,revision FROM recette_locale.catalogue')
        return { catalogue: lu.contenu, etag: lu.revision }
      } }, catalogueCopie: catalogue, lireCopie: async chemin => copie.has(chemin) ? new Response(copie.get(chemin)).body : null
    })
    assert.equal(resultat.objets, referencesFichiers(catalogue).size)
    const photos = Object.values(catalogue.files).filter(fichier => catalogue.documents[fichier.documentId]?.category === 'equipe')
    assert(photos.length >= 18 && photos.every(fichier => copie.has(fichier.pathname)))
  })
  const portraitCourant = projection => projection.membres.find(membre => membre.id === cree.id)?.photo
  const photoInitiale = portraitCourant(await lire(publicEquipe))
  assert.match(photoInitiale, /^\/api\/documents\/equipe\//)
  assert.equal((await requete(photoInitiale)).headers.get('content-type'), 'image/webp')
  await t.test('La Maintenance comptabilise le nouveau portrait', async () => {
    assert(Number.isSafeInteger(stockageInitial), 'État initial du compteur photosEquipe absent')
    const fichiers = Object.values((await serveur.releverCatalogue()).files).filter(fichier => fichier.documentId === cree.id)
    assert.deepEqual(fichiers.map(fichier => fichier.mediaType).sort(), ['image/png', 'image/webp'])
    const volumeAttendu = fichiers.reduce((total, fichier) => total + fichier.sizeBytes, 0)
    assert.equal((await lire(maintenance, adminPlus)).stockage.repartition.photosEquipe - stockageInitial, volumeAttendu)
  })
  for (const { image } of sources) assert.equal((await requete('/assets/' + encodeURIComponent(image))).status, 404)

  for (const moteur of ['chrome', 'firefox']) {
    for (const largeur of [1440, 390]) {
      await t.test(moteur + ' affiche le portrait WebP à ' + largeur + ' px', async sousTest => {
        const navigateur = await ouvrir(sousTest, moteur)
        await navigateur.naviguer(serveur.origine + '/TeamAnim')
        await navigateur.taille(largeur, 850)
        await attendre(navigateur.evaluer, `document.querySelector('.teamanim-wrapper h1')?.textContent.includes('équipe salariée')
          && document.querySelector('.team-grid')?.textContent.includes('Profil synthétique')
          && [...document.querySelectorAll('.team-grid img')].some(image => image.naturalWidth > 0)`,
        'Carte et portrait attendus après chargement')
        assert.equal(await navigateur.evaluer('innerWidth'), largeur)
        assert(await navigateur.evaluer("document.querySelector('.team-grid').getBoundingClientRect().right <= document.documentElement.clientWidth"))
        await navigateur.capture('integration-equipe-' + largeur)
      })
    }
  }

  const modification = { action: 'modifier', id: cree.id, version: cree.version,
    prenom: fiche.prenom, fonction: fiche.fonction, citation: null, visible: true }
  const courses = await Promise.all(['A', 'B'].map(fonction =>
    requete(adminEquipe, { cookie: direction, corps: { ...modification, fonction } })))
  assert.deepEqual(courses.map(reponse => reponse.status).sort(), [200, 409])
  const actualise = (await lire(adminEquipe, direction)).membres.find(membre => membre.id === cree.id)
  const remplace = await ecrire({ ...modification, version: actualise.version, portrait: portraitTest([22, 111, 58]) }, direction)
  const photoRecente = portraitCourant(await lire(publicEquipe))
  assert.notEqual(photoRecente, photoInitiale)
  assert.equal((await requete(photoInitiale)).status, 404)
  const supprime = await ecrire({ action: 'supprimer', id: cree.id, version: remplace.version }, direction)
  assert.equal((await requete(photoRecente)).status, 404)
  const corbeille = (await lire(adminEquipe, direction)).membres.find(membre => membre.id === cree.id)
  assert(corbeille.corbeilleLe && corbeille.recuperable)
  assert.match(corbeille.photo, /^\/api\/admin\/equipe\//)
  assert.equal((await requete(corbeille.photo)).status, 403)
  assert.equal((await requete(corbeille.photo, { cookie: direction })).status, 200)
  const restaure = await ecrire({ action: 'restaurer', id: cree.id, version: supprime.version }, direction)
  const masque = await ecrire({ ...modification, version: restaure.version, visible: false }, direction)
  assert.equal((await requete(photoRecente)).status, 404)
  assert.equal(portraitCourant(await lire(publicEquipe)), undefined)

  const recupere = await ecrire({ action: 'recuperer_version', id: cree.id, version: masque.version }, direction)
  const ficheRecuperee = (await lire(adminEquipe, direction)).membres.find(item => item.id === cree.id)
  assert.equal(ficheRecuperee.publie, false)
  assert.equal(ficheRecuperee.brouillon, true)
  assert.equal(portraitCourant(await lire(publicEquipe)), undefined)
  assert.equal(ficheRecuperee.raccourciRecuperation, false)
  const archives = (await serveur.releverCatalogue()).documents[cree.id].anciennesVersions
  const abandon = await ecrire({ action: 'abandonner_brouillon', id: cree.id, version: recupere.version }, direction)
  for (const cookie of [direction, await session('fixture_direction')]) {
    const fiche = (await lire(adminEquipe, cookie)).membres.find(item => item.id === cree.id)
    assert.equal(fiche.brouillon, false)
    assert.equal(fiche.raccourciRecuperation, false)
    assert(fiche.versionPrecedente)
  }
  assert.deepEqual((await serveur.releverCatalogue()).documents[cree.id].anciennesVersions, archives)
  assert.equal(portraitCourant(await lire(publicEquipe)), undefined)
  const autre = await ecrire({ ...modification, fonction: 'Nouvelle version privée', version: abandon.version, visible: false }, direction)
  assert.equal((await lire(adminEquipe, direction)).membres.find(item => item.id === cree.id).raccourciRecuperation, true)
  const repris = await ecrire({ action: 'recuperer_version', id: cree.id, version: autre.version }, direction)
  const republi = await ecrire({ action: 'publier', id: cree.id, version: repris.version }, direction)
  assert(portraitCourant(await lire(publicEquipe)))
  const remasque = await ecrire({ ...modification, version: republi.version, visible: false }, direction)
  const catalogueRecent = await serveur.releverCatalogue()
  const { validerCatalogue } = await import(pathToFileURL(join(racineSecoursHistorique, 'server/documents/catalogue.js')))
  assert.throws(() => validerCatalogue(catalogueRecent), 'Le lecteur historique ne doit pas servir ce catalogue')
  await basculer({ monterDocuments, creerPointEntreeAuth })
  assert.deepEqual(await serveur.releverCatalogue(), catalogueRecent)
  assert.equal(portraitCourant(await lire(publicEquipe)), undefined)
  assert.equal((await requete(photoRecente)).status, 404)
  await ecrire({ ...modification, version: remasque.version }, direction, 503)
  assert.equal(Object.keys(EMPLACEMENTS).length, 9)
  for (const fichier of Object.values(EMPLACEMENTS)) {
    const pdf = await requete('/docs/' + fichier)
    assert.equal(pdf.status, 200, fichier)
    assert.deepEqual(Buffer.from(await pdf.arrayBuffer()), await readFile(new URL('../../public/docs/' + fichier, import.meta.url)))
  }
  assert.deepEqual(await serveur.releverCatalogue(), catalogueRecent)
})
