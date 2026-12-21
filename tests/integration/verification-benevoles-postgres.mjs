import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { password } from '../auth/fixture-integration.mjs'
import { pageBenevolesHistorique } from '../../shared/benevoles-historiques.js'
import { ouvrirOptimiseurPortraitLocal } from '../../scripts/documents/portraits-equipe-locaux.mjs'
import { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

test('Bénévoles et incompatibilité du backend administratif sur PostgreSQL jetable', { timeout: 120_000 }, async t => {
  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(port) && port > 1024 && port !== 59002)
  assert.equal(process.env.FR_FIXTURE_RETOUR_BACKEND, 'postgres-jetable-verifie')
  assert(process.env.FR_SOURCE_SECOURS_BACKEND)
  const config = configCandidat()
  const racineStatique = process.env.FR_CANDIDAT_DIST
  const optimiserPortrait = await ouvrirOptimiseurPortraitLocal()
  let serveur = await lancerCandidatPostgresLocal({ config, racineStatique, persistant: true, optimiserPortrait })
  t.after(() => serveur.fermer())
  const admin = '/api/admin/benevoles'
  const publique = '/api/documents/benevoles'
  const comptes = '/api/admin/comptes'

  async function requete(chemin, { corps, cookie = '', methode, statut = 200 } = {}) {
    const reponse = await fetch(serveur.origine + chemin, {
      method: methode ?? (corps ? 'POST' : 'GET'),
      headers: { origin: serveur.origine, cookie, 'content-type': 'application/json', 'idempotency-key': randomUUID() },
      body: corps ? JSON.stringify(corps) : undefined
    })
    assert.equal(reponse.status, statut, chemin + (reponse.ok ? '' : ' ' + (await reponse.clone().json()).erreur))
    return reponse
  }
  async function lire(chemin, cookie, statut) {
    return (await requete(chemin, { cookie, statut })).json()
  }
  async function session(username) {
    const reponse = await requete('/api/auth/sign-in/username', { corps: { username, password } })
    return reponse.headers.getSetCookie().map(ligne => ligne.split(';', 1)[0]).join('; ')
  }

  const direction = await session('fixture_direction')
  const avant = await session('fixture_restauration')
  const compte = (await lire(comptes, direction)).comptes.find(compte => compte.identifiant === 'fixture_restauration')
  assert.deepEqual(compte.espaces, ['restauration'])
  await lire(admin, avant, 403)
  await lire(admin, '', 403)
  assert.equal((await lire(publique)).page, null)
  const inscription = await requete(comptes, { cookie: direction, statut: 201, corps: {
    identifiant: 'fixture_benevoles', nom: 'Bénévoles synthétique', role: 'MANAGER', espaces: ['benevoles']
  } })
  const nouveau = (await inscription.json()).id
  assert.deepEqual((await lire(comptes, direction)).comptes.find(compte => compte.id === nouveau).espaces, ['benevoles'])
  const chemin = comptes + '/' + compte.id
  await requete(chemin, { methode: 'PATCH', cookie: direction, corps: { revision: compte.revision, espaces: ['benevoles'] } })
  await lire(admin, avant, 403)
  const benevole = await session('fixture_restauration')

  await t.test('l’ancien lecteur de preuve échoue sur le schéma qui porte les permissions', async sousTest => {
    const pool = ouvrirPoolPostgresLocal('fr_recette_service', { schemaAuth: true })
    sousTest.after(() => pool.end())
    const calendrier = await pool.query('SELECT s.id, s."userId" FROM app_auth.session s JOIN app_auth."user" u ON u.id = s."userId" WHERE u.username = $1 ORDER BY s."createdAt" DESC LIMIT 1', ['fixture_restauration'])
    assert.equal(calendrier.rowCount, 1)
    const ancien = await import(pathToFileURL(join(process.env.FR_SOURCE_SECOURS_BACKEND, 'server/auth/sessions.js')))
    await assert.rejects(ancien.lirePreuveSession(pool, calendrier.rows[0]), { code: '42703' })
    const historique = await pool.query(`SELECT count(*)::integer AS revoques FROM app_auth.preuve_session s
      JOIN app_auth.session conn ON conn.id = s.session_id
      JOIN app_auth.profil_securite p ON p.user_id = conn."userId" WHERE s.revision_acces < p.revision_acces`)
    assert(historique.rows[0].revoques > 0)
    assert.equal((await lire('/api/auth/get-session', benevole)).session.role, 'MANAGER')
  })
  for (const [chemin, statut] of [[comptes, 403], ['/api/admin/equipe', 403], ['/api/admin/rubriques', 403], ['/api/admin/documents/maintenance', 403]]) {
    await lire(chemin, benevole, statut)
  }
  const action = (corps, statut = 200, cookie = benevole) => requete(admin, { cookie, corps, statut })
  await action({ action: 'initialiser', version: 0 })
  await action({ action: 'initialiser', version: 0 })
  assert.deepEqual((await lire(publique)).page, pageBenevolesHistorique())
  await t.test('La reprise historique conserve le titre, les illustrations et le contact', async sousTest => {
    const navigateur = await ouvrir(sousTest, 'chrome')
    for (const largeur of [1440, 390]) {
      await navigateur.taille(largeur, 850)
      await navigateur.naviguer(serveur.origine + '/Benevoles')
      await attendre(navigateur.evaluer, `document.querySelector('.equipe-page h1')?.textContent.includes('Rejoignez') &&
        [...document.querySelectorAll('.equipe-page img')].length === 2 &&
        [...document.querySelectorAll('.equipe-page img')].every(image => image.naturalWidth > 0)`, 'Contenu historique affiché')
      assert(await navigateur.evaluer(`document.querySelector('.equipe-page a[href="/Contact"]').textContent.includes('Nous contacter')`))
      assert(await navigateur.evaluer('document.documentElement.scrollWidth <= innerWidth'))
      await navigateur.capture('benevoles-historique-' + largeur)
    }
  })
  const brouillon = await lire(admin, benevole)
  const page = brouillon.page
  page.titre = 'Bienvenue aux bénévoles de recette'
  page.sections.push({ id: 'recette', visible: true, blocs: [{ type: 'p', fragments: [{ texte: 'Édition de recette', gras: true, italique: true }] }],
    images: [], bouton: null })
  await action({ action: 'enregistrer', version: brouillon.version, page })
  await action({ action: 'enregistrer', version: brouillon.version, page }, 409)

  await t.test('le brouillon survit au redémarrage du serveur et les images restent privées', async () => {
    const portHttp = Number(new URL(serveur.origine).port)
    await serveur.fermer()
    serveur = await lancerCandidatPostgresLocal({ config, port: portHttp, racineStatique, persistant: true, optimiserPortrait })
    const actuel = await lire(admin, benevole)
    assert.equal(actuel.page.titre, page.titre)
    const webp = await readFile(new URL('../../src/assets/benevoles2.webp', import.meta.url))
    await requete(admin + '/image', { cookie: benevole, corps: { version: actuel.version, sectionId: 'recette', alt: 'Photo de recette',
      source: { mediaType: 'image/webp', base64: webp.toString('base64') } } })
    const apres = await lire(admin, benevole)
    const image = apres.page.sections.at(-1).images[0].reference
    await requete(publique + '/image/' + image, { statut: 404 })
    const privee = await requete(admin + '/image/' + image, { cookie: benevole })
    assert.equal(privee.headers.get('content-type'), 'image/webp')
    await privee.arrayBuffer()
    assert.equal((await lire(publique)).page.titre, pageBenevolesHistorique().titre)
    await action({ action: 'publier', version: apres.version })
    const publiee = await requete(publique + '/image/' + image)
    assert.equal(publiee.headers.get('content-type'), 'image/webp')
    await publiee.arrayBuffer()
  })
  const publie = await lire(admin, benevole)
  await action({ action: 'supprimer', version: publie.version, section: 'recette' })
  const apresSuppression = await lire(admin, benevole)
  const archive = apresSuppression.archives.find(archive => archive.corbeille)
  await action({ action: 'purger', version: apresSuppression.version, archive: archive.id }, 403)
  await action({ action: 'publier', version: apresSuppression.version })
  await action({ action: 'restaurer', version: apresSuppression.version + 1, archive: archive.id })
  const apresSuppressionPublic = (await lire(publique)).page.sections.find(section => section.id === 'recette')
  assert.equal(apresSuppressionPublic.blocs.length, 0)
  assert.equal(apresSuppressionPublic.images.length, 1)
  await requete(publique + '/image/' + apresSuppressionPublic.images[0].reference)
  assert.equal((await lire(admin, benevole)).page.sections.find(section => section.id === 'recette').visible, false)
  const journal = await lire('/api/admin/journal', benevole)
  assert(journal.journal.length > 0 && journal.journal.every(event => event.categorie === 'benevoles'))

  await t.test('les écrans public et gestion Bénévoles sur ordinateur et mobile', async sousTest => {
    const navigateur = await ouvrir(sousTest, 'chrome')
    for (const largeur of [1440, 390]) {
      await navigateur.taille(largeur, 850)
      await navigateur.naviguer(serveur.origine + '/Benevoles')
      await attendre(navigateur.evaluer, 'document.querySelector("h1")?.textContent.includes("Bienvenue aux bénévoles de recette")', 'Titre public publié')
      assert(await navigateur.evaluer('document.documentElement.scrollWidth <= innerWidth'))
      await navigateur.capture('benevoles-public-' + largeur)
    }
    const corps = JSON.stringify({ username: 'fixture_restauration', password })
    assert.equal(await navigateur.evaluer(
      'fetch("/api/auth/sign-in/username",{method:"POST",headers:{"Content-Type":"application/json"},body:' + JSON.stringify(corps) + '}).then(r=>r.status)', true), 200)
    await navigateur.taille(1440, 850)
    await navigateur.naviguer(serveur.origine + '/administration')
    const boutons = '[...document.querySelectorAll("nav[aria-label=Administration] .gestion-entree-nav button")]'
    await attendre(navigateur.evaluer, boutons + '.some(b => b.textContent.trim() === "Bénévoles")', 'Menu Bénévoles')
    assert.deepEqual(await navigateur.evaluer(boutons + '.map(b=>b.textContent.trim())'), ['Tableau de bord', 'Bénévoles', 'Corbeille'])
    await navigateur.evaluer(boutons + '.find(b => b.textContent.trim() === "Bénévoles").click()')
    await attendre(navigateur.evaluer, 'document.querySelector("main")?.textContent.includes("Enregistrer le brouillon")', 'Éditeur chargé')
    for (const largeur of [1440, 390]) {
      await navigateur.taille(largeur, 850)
      assert(await navigateur.evaluer('document.documentElement.scrollWidth <= innerWidth'))
      await navigateur.capture('benevoles-administration-' + largeur)
    }
    await navigateur.evaluer('document.querySelector(".editorial-page-en-place .texte-col .editorial-crayon button").click()')
    await attendre(navigateur.evaluer, `document.querySelector('dialog[open] h2')?.textContent === 'Modifier la section'`, 'Éditeur de section')
    for (const largeur of [1440, 390]) {
      await navigateur.taille(largeur, 850)
      assert(await navigateur.evaluer("document.querySelector('dialog[open]').getBoundingClientRect().right <= innerWidth"))
      assert(await navigateur.evaluer("document.querySelector('dialog[open] footer button[type=submit]').getBoundingClientRect().bottom <= innerHeight"))
      await navigateur.capture('benevoles-editeur-' + largeur)
    }
  })

  const revision = (await lire(comptes, direction)).comptes.find(courant => courant.id === compte.id).revision
  await requete(chemin, { methode: 'PATCH', cookie: direction, corps: { espaces: ['restauration'], revision } })
  await lire(admin, benevole, 403)
})
