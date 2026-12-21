import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { password } from '../auth/fixture-integration.mjs'
import { configCandidat, lancerCandidatPostgresLocal } from './candidat-postgres-local.mjs'
import { attendre, ouvrir } from './navigateur-local.mjs'

test('Migration additive et revocation des espaces de gestion sur PostgreSQL jetable', { timeout: 60_000 }, async t => {
  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(port) && port > 1024 && port !== 59002)
  assert.equal(process.env.FR_FIXTURE_RETOUR_BACKEND, 'postgres-jetable-verifie')
  const serveur = await lancerCandidatPostgresLocal({
    config: configCandidat(), racineStatique: process.env.FR_CANDIDAT_DIST, persistant: true
  })
  t.after(() => serveur.fermer())
  const comptes = '/api/admin/comptes'
  const equipe = '/api/admin/equipe'
  const rubriques = '/api/admin/rubriques'
  const options = cookie => ({ cookie, origin: serveur.origine, 'content-type': 'application/json' })
  async function appeler(chemin, { cookie = '', corps, methode, statut = 200 } = {}) {
    const reponse = await fetch(serveur.origine + chemin, {
      method: methode ?? (corps ? 'POST' : 'GET'), headers: { ...options(cookie), 'idempotency-key': randomUUID() },
      body: corps ? JSON.stringify(corps) : undefined
    })
    assert.equal(reponse.status, statut, chemin + ' ' + (reponse.ok ? '' : (await reponse.clone().json()).erreur))
    return reponse
  }
  async function session(username) {
    const connexion = await appeler('/api/auth/sign-in/username', { corps: { username, password } })
    return connexion.headers.getSetCookie().map(ligne => ligne.split(';', 1)[0]).join('; ')
  }

  const direction = await session('fixture_direction')
  const ancienGestionnaire = await session('fixture_restauration')
  const lireGestionnaire = async () => {
    const resultat = await (await appeler(comptes, { cookie: direction })).json()
    return resultat.comptes.find(compte => compte.identifiant === 'fixture_restauration')
  }
  for (const [identifiant, espaces, statut] of [
    ['fixture_sans_espace', [], 403], ['fixture_une_permission', ['equipe'], 201],
    ['fixture_deux_permissions', ['loisirs', 'equipe'], 201]
  ]) {
    await appeler(comptes, { cookie: direction, statut, corps: { identifiant, nom: 'Gestionnaire de test', role: 'MANAGER', espaces } })
  }
  const historique = await lireGestionnaire()
  assert.deepEqual(historique.espaces, ['restauration'])
  await appeler(equipe, { cookie: ancienGestionnaire, statut: 403 })
  await appeler(rubriques, { cookie: ancienGestionnaire, statut: 403 })
  const chemin = comptes + '/' + historique.id
  const modifier = (espaces, revision, statut) =>
    appeler(chemin, { cookie: direction, methode: 'PATCH', corps: { espaces, revision }, statut })
  await modifier([], historique.revision, 403)
  await modifier(['equipe', 'equipe'], historique.revision, 403)
  await modifier(['espace-inconnu'], historique.revision, 403)
  await modifier(['equipe', 'loisirs'], historique.revision, 200)
  await modifier(['restauration'], historique.revision, 409)
  await appeler(equipe, { cookie: ancienGestionnaire, statut: 403 })

  const gestionnaire = await session('fixture_restauration')
  const actualise = await lireGestionnaire()
  assert.deepEqual(actualise.espaces, ['loisirs', 'equipe'])
  await appeler(equipe, { cookie: gestionnaire })
  await appeler(rubriques, { cookie: gestionnaire })
  const { journal } = await (await appeler('/api/admin/journal', { cookie: gestionnaire })).json()
  assert(journal.every(event => event.source === 'documents' &&
    (event.categorie === 'equipe' || event.categorie.startsWith('loisirs.'))))
  await appeler(comptes, { cookie: gestionnaire, statut: 403 })
  await appeler('/api/admin/documents/maintenance', { cookie: gestionnaire, statut: 403 })
  await modifier(['administratif'], actualise.revision, 200)
  await appeler(equipe, { cookie: gestionnaire, statut: 403 })
  const administratif = await session('fixture_restauration')
  const projections = await (await appeler(rubriques, { cookie: administratif })).json()
  assert.deepEqual(projections.espaces, [])
  assert.deepEqual(projections.rubriques, {})
  assert(Object.values(projections.emplacements).every(document => document.categorie === 'administratif'))
  const rubrique = randomUUID()
  await appeler(rubriques, { cookie: direction, corps: {
    action: 'enregistrer_rubrique', id: rubrique, revision: projections.revision,
    rubrique: { titre: 'Rubrique de test privee', rang: 0, visible: true, debut: null, fin: null }
  } })
  const document = { documentId: randomUUID(), title: 'Document prive de test', category: 'administratif', slot: null }
  await appeler('/api/admin/documents', { cookie: administratif, corps: { ...document, category: 'loisirs.ponctuel', rubrique }, statut: 404 })
  await appeler('/api/admin/documents', { cookie: administratif, corps: document, statut: 201 })
  const revision = (await (await appeler(rubriques, { cookie: administratif })).json()).revision
  await appeler(rubriques, { cookie: administratif, statut: 404,
    corps: { action: 'associer_emplacements', id: document.documentId, revision, emplacements: [rubrique] } })
  await appeler(rubriques, { cookie: direction,
    corps: { action: 'associer_emplacements', id: document.documentId, revision, emplacements: [rubrique] } })
  await appeler('/api/admin/documents/' + document.documentId, { cookie: administratif, methode: 'PATCH', statut: 404,
    corps: { title: 'Titre modifie', version: 2 } })
  await t.test('La direction peut consulter les permissions sur ordinateur et mobile', async sousTest => {
    const navigateur = await ouvrir(sousTest, 'chrome')
    await navigateur.naviguer(serveur.origine)
    const corps = JSON.stringify({ username: 'fixture_direction', password })
    assert.equal(await navigateur.evaluer(`fetch('/api/auth/sign-in/username', {
      method:'POST', headers:{ 'Content-Type':'application/json' }, body: ${JSON.stringify(corps)}
    }).then(reponse => reponse.status)`, true), 200)
    await navigateur.naviguer(serveur.origine + '/administration')
    const utilisateur = `[...document.querySelectorAll('nav[aria-label="Administration"] button')].find(b => b.textContent.trim() === 'Utilisateurs')`
    await attendre(navigateur.evaluer, `Boolean(${utilisateur})`, 'Navigation de direction')
    await navigateur.evaluer(`(${utilisateur}).click()`)
    const editer = `Array.from([...document.querySelectorAll('tr')].find(ligne => ligne.textContent.includes('fixture_restauration'))
      ?.querySelectorAll('button') ?? []).find(bouton => bouton.textContent.trim() === 'Modifier les espaces')`
    await attendre(navigateur.evaluer, `Boolean(${editer})`, 'Compte de gestionnaire visible')
    await navigateur.evaluer(`(${editer}).click()`)
    await attendre(navigateur.evaluer, `document.querySelectorAll('dialog[open] input[type=checkbox]').length === 5`, 'Cases des espaces')
    assert.equal(await navigateur.evaluer(`[...document.querySelectorAll('dialog[open] input:checked')].map(caseDroit => caseDroit.value).join(',')`), 'administratif')
    for (const largeur of [320, 390, 768, 1024, 1440]) {
      await navigateur.taille(largeur, 850)
      assert(await navigateur.evaluer(`document.querySelector('dialog[open]').getBoundingClientRect().right <= document.documentElement.clientWidth`))
      assert(await navigateur.evaluer(`document.querySelector('.gestion-table-defilement').scrollWidth <= document.querySelector('.gestion-table-defilement').clientWidth + 1`))
      await navigateur.capture('permissions-direction-' + largeur)
    }
  })
  const revisionCompte = (await lireGestionnaire()).revision
  await modifier(['restauration'], revisionCompte, 200)
  await appeler('/api/documents/equipe')
})
