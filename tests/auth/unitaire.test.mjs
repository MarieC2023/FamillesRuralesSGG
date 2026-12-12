import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash, randomBytes } from 'node:crypto'
import { Socket } from 'node:net'
import { creerPointEntreeAuth } from '../../server/auth/http.js'
import { ORIGINE_RECETTE } from '../../server/auth/configuration.js'
import { DUREE_SESSION_SECONDES, identifiantCanonique, plafonnerSession, sessionExisteDansLeDelai } from '../../server/auth/limites.js'
import { accesMetier, peutGererCompte, peutGererDocuments } from '../../server/auth/permissions.js'
import { cleCompteur, etatFenetre, lireIpVercel, POLITIQUE_CONNEXION, reserverTentative } from '../../server/auth/limitation.js'
import { changerMotDePasse, consommerRecuperation } from '../../server/auth/comptes.js'
import { COOKIE_DEFI, COOKIE_SESSION, cookiesReponse, headersPourBetterAuth } from '../../server/auth/cookies.js'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

const maintenant = Date.parse('2026-12-09T12:00:00Z')
const id = '00000000-0000-4000-8000-000000000001'
const profil = { user_id: id, role: 'SUPER_ADMIN', etat: 'actif', usage: 'metier',
  enrollement_requis: false, totp_verifie_le: new Date(maintenant) }

test('la limite de huit heures refuse la borne et plafonne la session de 24 heures à la création', () => {
  const session = { createdAt: new Date(maintenant), expiresAt: new Date(maintenant + 86400000),
    ipAddress: '192.0.2.1', userAgent: 'fixture' }
  const cap = maintenant + DUREE_SESSION_SECONDES * 1000
  const resultat = plafonnerSession(session, maintenant)
  assert.equal(resultat.expiresAt.getTime(), cap)
  assert.equal(resultat.ipAddress, null)
  assert.equal(resultat.userAgent, null)
  assert(sessionExisteDansLeDelai(session, cap - 1))
  assert(!sessionExisteDansLeDelai(session, cap))
  assert.equal(plafonnerSession(session, cap), false)
  assert.equal(plafonnerSession({ ...session, expiresAt: 'invalide' }, maintenant), false)
  assert.equal(plafonnerSession({ ...session, expiresAt: new Date(cap - 1000) }, maintenant).expiresAt.getTime(), cap - 1000)
  assert(!sessionExisteDansLeDelai(session, maintenant - 1))
  assert(!sessionExisteDansLeDelai({ ...session, expiresAt: null }, maintenant))
})

test('les rôles filtrent toutes les catégories et refusent le compte propre et les comptes protégés', () => {
  const manager = { ...profil, role: 'MANAGER' }
  const admin = { ...profil, role: 'ADMIN' }
  assert(!accesMetier({ ...profil, totp_verifie_le: null }))
  assert(!accesMetier({ ...profil, enrollement_requis: true }))
  assert(!accesMetier({ ...profil, usage: 'enrollement' }))
  assert(!accesMetier({ ...profil, etat: 'desactive' }))
  assert(peutGererDocuments(manager, ['restauration.menus', 'restauration.allergenes', 'restauration.fermetures']))
  assert(!peutGererDocuments(manager, ['restauration.menus', 'restauration.vacances']))
  assert(!peutGererDocuments(manager, ['restauration.autres']))
  assert(peutGererDocuments(admin, ['restauration.vacances', 'restauration.autres']))
  assert(!peutGererDocuments(manager, ['restauration.menus', 'loisirs.camps']))
  assert(!peutGererDocuments(admin, ['loisirs.inconnue']))
  assert(peutGererDocuments(admin, ['loisirs.camps', 'administratif']))
  assert(peutGererCompte(admin, { user_id: 'autre', role: 'MANAGER' }))
  assert(!peutGererCompte(admin, { ...profil, user_id: 'autre' }))
  assert(!peutGererCompte(admin, { ...manager, user_id: id }))
})

test('le garde refuse les routes et origines inattendues avant accès au runtime', async () => {
  const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'develop', VERCEL_REGION: 'fra1' }
  const handler = creerPointEntreeAuth(env, () => { assert.fail('Le runtime ne doit pas être chargé') })
  for (const route of ['/sign-up/email', '/sign-in/email', '/reset-password', '/two-factor/disable',
    '/two-factor/verify-backup-code', '/get-session?disableRefresh=false']) {
    assert.equal((await handler(new Request(ORIGINE_RECETTE + '/api/auth' + route))).status, 404)
  }
  const comptes = ORIGINE_RECETTE + '/api/admin/comptes'
  const cible = comptes + '/00000000-0000-4000-8000-000000000003'
  const ancienneRoute = await handler(new Request(ORIGINE_RECETTE + '/api/auth/comptes'))
  assert.equal(ancienneRoute.status, 404)
  assert.equal((await handler(new Request(comptes + '/invalide', { method: 'PATCH' }))).status, 404)
  assert.equal((await handler(new Request(cible + '?id=autre', { method: 'PATCH' }))).status, 404)
  assert.equal((await handler(new Request(cible + '?id=00000000-0000-4000-8000-000000000003', { method: 'POST' }))).status, 405)
  assert.equal((await handler(new Request(cible + '?id=00000000-0000-4000-8000-000000000003&id=autre', { method: 'PATCH' }))).status, 404)
  const methode = await handler(new Request(comptes, { method: 'DELETE' }))
  assert.equal(methode.status, 405)
  assert.equal(methode.headers.get('Allow'), 'GET, POST')
  assert.equal((await handler(new Request(cible, { method: 'PATCH' }))).status, 403)
  assert.equal((await handler(new Request(cible, { method: 'PATCH', headers: { origin: 'https://autre.invalid' } }))).status, 403)
  const connexion = ORIGINE_RECETTE + '/api/auth/sign-in/username'
  assert.equal((await handler(new Request(connexion))).status, 405)
  assert.equal((await handler(new Request(connexion + '?operation=username&action=sign-in'))).status, 405)
  assert.equal((await handler(new Request(connexion + '?operation=email&action=sign-in'))).status, 404)
  assert.equal((await handler(new Request(connexion, { method: 'POST' }))).status, 403)
  assert.equal((await handler(new Request(connexion, { method: 'POST', headers: { origin: 'https://autre.invalid' } }))).status, 403)
  const headers = { origin: ORIGINE_RECETTE }
  const deploiement = 'https://deploiement-unique.example.invalid'
  const headersDeploiement = { origin: deploiement, 'x-forwarded-host': new URL(ORIGINE_RECETTE).host }
  assert.equal((await handler(new Request(deploiement + '/api/auth/sign-in/username',
    { method: 'POST', headers: headersDeploiement }))).status, 403)
  assert.equal((await handler(new Request(deploiement + '/api/admin/comptes',
    { headers: { 'x-forwarded-host': new URL(ORIGINE_RECETTE).host } }))).status, 403)
  assert.equal((await handler(new Request(comptes, { method: 'POST', headers: headersDeploiement }))).status, 403)
  assert.equal((await handler(new Request(connexion, { method: 'OPTIONS', headers }))).status, 405)
  assert.equal((await handler(new Request(connexion, { method: 'POST', headers: { origin: 'null' } }))).status, 403)
  assert.equal((await handler(new Request(connexion, { method: 'POST',
    headers: { ...headers, 'Sec-Fetch-Site': 'cross-site' } }))).status, 403)
  assert.equal((await handler(new Request(connexion.replace('https://', 'http://'), { method: 'POST', headers }))).status, 403)
  assert.equal((await handler(new Request(ORIGINE_RECETTE + '/api/auth/get-session?disableCookieCache=false',
    { headers }))).status, 404)
  env.VERCEL_GIT_COMMIT_REF = 'feature/authentification-utilisateurs'
  assert.equal((await handler(new Request(connexion, { method: 'POST', headers: { origin: ORIGINE_RECETTE } }))).status, 404)
})

test('le format et les octets reçus sont bornés avant toute opération d’authentification', async () => {
  const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'develop', VERCEL_REGION: 'fra1' }
  const intouchable = new Proxy({}, { get() { assert.fail('L’authentification ne doit pas être consultée') } })
  let tentatives = 0
  const runtime = new Proxy({}, { get() { tentatives++; return intouchable } })
  const handler = creerPointEntreeAuth(env, () => runtime)
  const connexion = ORIGINE_RECETTE + '/api/auth/sign-in/username'
  const headers = { origin: ORIGINE_RECETTE, 'content-type': 'application/json' }
  for (const [type, corps, statut] of [
    ['text/plain', '{}', 415],
    ['application/json', ' '.repeat(4097), 413],
    ['application/json', '{"username":', 401],
    ['application/json', '{"username":"fixture","password":"fictif seulement","rememberMe":true}', 401]
  ]) {
    const reponse = await handler(new Request(connexion, { method: 'POST',
      headers: { ...headers, 'content-type': type }, body: corps }))
    assert.equal(reponse.status, statut)
    assert.equal(reponse.headers.getSetCookie().length, 0)
  }
  assert.equal(tentatives, 0)
})

test('une panne de configuration est expurgée de la réponse HTTP', async () => {
  const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'develop', VERCEL_REGION: 'fra1' }
  const erreurFictive = 'Diagnostic synthétique à ne jamais renvoyer'
  const handler = creerPointEntreeAuth(env, () => { throw new Error(erreurFictive) })
  const reponse = await handler(new Request(ORIGINE_RECETTE + '/api/auth/get-session'))
  assert.equal(reponse.status, 503)
  assert.equal(reponse.headers.get('cache-control'), 'no-store')
  assert.equal(reponse.headers.getSetCookie().length, 0)
  assert.deepEqual(await reponse.json(), { erreur: 'AUTH_INDISPONIBLE' })
})

test('les cookies ambigus, de confiance ou de portée incorrecte sont éliminés', () => {
  const entrant = new Headers({
    cookie: COOKIE_SESSION + '=exemple1; ' + COOKIE_SESSION + '=exemple2; ' +
      COOKIE_DEFI + '=defi; __Secure-fr-admin.trust_device=ancien',
    host: 'autre.invalid', 'x-forwarded-host': 'autre.invalid'
  })
  const sansAmbiguite = headersPourBetterAuth(entrant)
  assert.equal(sansAmbiguite.get('cookie'), COOKIE_DEFI + '=defi')
  assert.equal(sansAmbiguite.has('host'), false)
  assert.equal(sansAmbiguite.has('x-forwarded-host'), false)
  const headers = new Headers()
  const attributs = '; Secure; HttpOnly; SameSite=Lax; Path=/'
  const securise = COOKIE_SESSION + '=exemple' + attributs
  for (const cookie of [
    securise, securise + '; Domain=autre.invalid',
    COOKIE_SESSION + '=exemple; Secure; SameSite=Lax; Path=/',
    '__Secure-fr-admin.trust_device=ancien' + attributs
  ]) headers.append('set-cookie', cookie)
  assert.deepEqual(cookiesReponse(new Response(null, { headers })), [securise])
})

test('la normalisation des compteurs rejette une liste IP et applique les bornes glissantes', () => {
  assert.equal(identifiantCanonique(' Test_Admin '), 'test_admin')
  assert.equal(identifiantCanonique('test/one'), null)
  assert.equal(lireIpVercel(new Headers({ 'x-forwarded-for': '192.0.2.1' })), null)
  assert.equal(lireIpVercel(new Headers({ 'x-vercel-forwarded-for': '192.0.2.1, 198.51.100.1' })), null)
  assert.equal(lireIpVercel(new Headers({ 'x-vercel-forwarded-for': '::ffff:192.0.2.1' })), '192.0.2.1')
  assert.equal(lireIpVercel(new Headers({ 'x-vercel-forwarded-for': 'fe80::a%2' })), null)
  const cinq = Array(5).fill(maintenant)
  const vingt = Array(20).fill(maintenant)
  assert(!etatFenetre(cinq, maintenant + 899999, POLITIQUE_CONNEXION.identifiant).admis)
  assert(etatFenetre(cinq, maintenant + 900000, POLITIQUE_CONNEXION.identifiant).admis)
  assert(!etatFenetre(vingt, maintenant + 299999, POLITIQUE_CONNEXION.ip).admis)
  assert(etatFenetre(vingt, maintenant + 300000, POLITIQUE_CONNEXION.ip).admis)
  assert(!cleCompteur('fixture', 'identifiant', 'chaine').equals(cleCompteur('fixture', 'ip', 'chaine')))
})

test('le refus d’une dimension ne valide aucune tentative ni ne prolonge sa durée', async () => {
  const appels = []
  const pool = {
    connect: async () => ({
      async query(sql, params) {
        const texte = sql.trim()
        appels.push(texte)
        if (texte.includes('clock_timestamp() AS maintenant')) return { rows: [{ maintenant: new Date(maintenant) }] }
        if (texte.startsWith('SELECT tentatives')) {
          assert.equal(params[1].length, 32)
          return { rows: params[0] === 'connexion_identifiant'
            ? [{ tentatives: Array(5).fill(new Date(maintenant)) }] : [] }
        }
        assert(!texte.startsWith('INSERT INTO'))
        return { rows: [] }
      },
      release() { appels.push('release') }
    })
  }
  const resultat = await reserverTentative(pool, { limiteSecret: 'fixture', maxCompteurs: 128 }, [
    { dimension: 'connexion_identifiant', valeur: 'identifiant', ...POLITIQUE_CONNEXION.identifiant },
    { dimension: 'connexion_ip', valeur: '192.0.2.1', ...POLITIQUE_CONNEXION.ip }
  ])
  assert.deepEqual(resultat, { admis: false, attente: 900 })
  assert(appels.some(sql => sql.includes('pg_advisory_xact_lock')))
  assert.deepEqual(appels.slice(-2), ['COMMIT', 'release'])
})

test('une IP partagée saturée refuse la 21e opération TOTP sans prolonger la fenêtre ni débiter le compte', async () => {
  const traces = []
  const pool = {
    connect: async () => ({
      async query(sql, params) {
        const texte = sql.trim()
        traces.push(texte)
        if (texte.includes('clock_timestamp() AS maintenant')) return { rows: [{ maintenant: new Date(maintenant) }] }
        if (texte.startsWith('SELECT tentatives')) {
          return { rows: params[0] === 'totp_ip' ? [{ tentatives: Array(20).fill(new Date(maintenant)) }] : [] }
        }
        assert(!texte.startsWith('INSERT INTO'))
        return { rows: [] }
      },
      release() {}
    })
  }
  const compte = { dimension: 'totp_compte', valeur: id, max: 5, secondes: 600 }
  const ip = { dimension: 'totp_ip', valeur: '192.0.2.10', max: 20, secondes: 600 }
  assert.deepEqual(await reserverTentative(pool, { limiteSecret: 'fixture', maxCompteurs: 128 }, [ip, compte]),
    { admis: false, attente: 600 })
  assert.equal(traces.filter(texte => texte.startsWith('SELECT tentatives')).length, 2)
  assert.equal(etatFenetre(Array(20).fill(maintenant), maintenant + 600000, ip).admis, true)
})

function baseRecuperation(jeton, panne = false) {
  const empreinte = createHash('sha256').update(jeton).digest()
  let etat = { consomme: false, passe: 'ancien', revision: 0, sessions: 2, defis: 1, journal: [] }
  let verrou = Promise.resolve()
  const traces = []
  const pool = {
    connect: async () => {
      let copie
      let rendre
      return {
        async query(sql, donnees) {
          const texte = sql.trim()
          traces.push(texte)
          if (texte === 'BEGIN') {
            const attente = verrou
            verrou = new Promise(resolve => { rendre = resolve })
            await attente
            copie = structuredClone(etat)
          } else if (texte === 'COMMIT') { etat = copie; rendre() }
          else if (texte === 'ROLLBACK') rendre()
          else if (texte.startsWith('SELECT titulaire_id')) {
            assert(donnees[0].equals(empreinte))
            return { rows: [{ titulaire_id: id }] }
          } else if (texte.startsWith('SELECT s.id AS session_id')) {
            return { rows: copie.sessions ? [{ user_id: id, etat: 'actif', role: 'ADMIN', usage: 'metier' }] : [] }
          } else if (texte.startsWith('SELECT user_id')) {
            assert.match(texte, /FOR UPDATE/)
            return { rows: [{ user_id: id, etat: 'actif', role: 'ADMIN' }] }
          } else if (texte.includes('SET consomme_le')) {
            assert.match(texte, /clock_timestamp\(\) < expire_le/)
            if (copie.consomme) return { rows: [] }
            copie.consomme = true
            return { rows: [{ id }] }
          } else if (texte.startsWith('UPDATE app_auth.account')) {
            if (texte.includes('password = $3')) {
              if (copie.passe !== donnees[1]) return { rowCount: 0 }
              copie.passe = donnees[2]
            } else copie.passe = donnees[1]
            return { rowCount: 1 }
          } else if (texte.includes('revision_acces = revision_acces + 1')) {
            copie.revision++
            return { rowCount: 1 }
          } else if (texte.startsWith('DELETE FROM app_auth.session')) copie.sessions = 0
          else if (texte.startsWith('DELETE FROM app_auth.defi_totp')) copie.defis = 0
          else if (texte.includes('SET revoque_le')) {}
          else if (texte.startsWith('INSERT INTO app_auth.journal_securite')) {
            if (panne) throw new Error('PANNE_JOURNAL')
            copie.journal.push(donnees[3])
          } else assert.fail(texte)
          return { rows: [] }
        },
        release() { traces.push('release') }
      }
    }
  }
  return { pool, traces, etat: () => etat }
}

test('deux consommations concurrentes aboutissent à un seul changement avec révocation et audit', async () => {
  const jeton = randomBytes(32).toString('base64url')
  const { pool, etat } = baseRecuperation(jeton)
  const resultats = await Promise.all([
    consommerRecuperation(pool, jeton, 'nouveau-hash'),
    consommerRecuperation(pool, jeton, 'autre-hash')
  ])
  assert.deepEqual(resultats, [true, false])
  assert.deepEqual(etat(), {
    consomme: true, passe: 'nouveau-hash', revision: 1, sessions: 0, defis: 0, journal: ['acces_recupere']
  })
})

test('une panne du journal annule la consommation, le mot de passe et la révocation', async () => {
  const jeton = randomBytes(32).toString('base64url')
  const { pool, etat, traces } = baseRecuperation(jeton, true)
  await assert.rejects(consommerRecuperation(pool, jeton, 'nouveau-hash'), /PANNE_JOURNAL/)
  assert.deepEqual(etat(), { consomme: false, passe: 'ancien', revision: 0, sessions: 2, defis: 1, journal: [] })
  assert.deepEqual(traces.slice(-2), ['ROLLBACK', 'release'])
})

test('le changement de mot de passe compare la version lue puis révoque toutes les sessions', async () => {
  const { pool, etat } = baseRecuperation(randomBytes(32).toString('base64url'))
  const session = { id, userId: id }
  assert.equal(await changerMotDePasse(pool, session, 'hash-obsolète', 'nouveau'), false)
  assert.equal(etat().passe, 'ancien')
  assert.equal(await changerMotDePasse(pool, session, 'ancien', 'nouveau'), true)
  assert.deepEqual(etat(), {
    consomme: false, passe: 'nouveau', revision: 1, sessions: 0, defis: 0, journal: ['mot_de_passe_modifie']
  })
  assert.equal(await changerMotDePasse(pool, session, 'nouveau', 'autre'), false)
})

test('un échec d’audit annule également le changement de mot de passe authentifié', async () => {
  const { pool, etat } = baseRecuperation(randomBytes(32).toString('base64url'), true)
  await assert.rejects(changerMotDePasse(pool, { id, userId: id }, 'ancien', 'nouveau'), /PANNE_JOURNAL/)
  assert.deepEqual(etat(), {
    consomme: false, passe: 'ancien', revision: 0, sessions: 2, defis: 1, journal: []
  })
})
