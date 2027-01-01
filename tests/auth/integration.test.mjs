import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { Socket } from 'node:net'
import { test } from 'node:test'
import { betterAuth } from 'better-auth'
import { memoryAdapter } from 'better-auth/adapters/memory'
import { hashPassword } from 'better-auth/crypto'
import { creerPointEntreeAuth } from '../../server/auth/http.js'
import { ORIGINE_RECETTE, optionsBetterAuth } from '../../server/auth/configuration.js'
import { COOKIE_DEFI, COOKIE_SESSION } from '../../server/auth/cookies.js'

Socket.prototype.connect = () => { throw new Error('RESEAU_INTERDIT') }
globalThis.fetch = () => { throw new Error('RESEAU_INTERDIT') }

const id = '00000000-0000-4000-8000-000000000022'
const password = 'Mot de passe fictif du lot 04'
const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'develop', VERCEL_REGION: 'fra1' }

function totp(uri) {
  const contenu = new URL(uri)
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const octets = []
  let tampon = 0
  let bits = 0
  for (const lettre of contenu.searchParams.get('secret').toUpperCase().replace(/=+$/, '')) {
    tampon = (tampon << 5) | alphabet.indexOf(lettre)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      octets.push((tampon >> bits) & 255)
    }
  }
  const temps = Buffer.alloc(8)
  const periode = Number(contenu.searchParams.get('period') || 30)
  temps.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / periode)))
  const somme = createHmac('sha1', Buffer.from(octets)).update(temps).digest()
  const decalage = somme.at(-1) & 15
  const code = (somme.readUInt32BE(decalage) & 0x7fffffff) % 1000000
  return String(code).padStart(6, '0')
}

async function histoire(role, { enrollement = false, totpSecondes = 60, totpMaxIp = 10, apresPlugin } = {}) {
  const date = new Date()
  const profil = { user_id: id, role, etat: 'actif', revision_acces: 0, enrollement_requis: enrollement }
  const data = {
    user: [{ id, name: 'Compte de test', email: 'compte@example.invalid', emailVerified: false,
      username: 'test_compte', displayUsername: 'test_compte', twoFactorEnabled: false, createdAt: date, updatedAt: date }],
    account: [{ id: '00000000-0000-4000-8000-000000000023', userId: id,
      accountId: id, providerId: 'credential', password: await hashPassword(password), createdAt: date, updatedAt: date }],
    session: [], verification: [], twoFactor: []
  }
  const profils = new Map([[id, profil]])
  const jetons = new Map()
  const preuves = new Map()
  const defis = new Map()
  const traces = []
  const compteurs = new Map()
  const journal = []

  function lignes(...rows) { return { rows, rowCount: rows.length } }
  function cle(donnees) { return donnees[0] + ':' + donnees[1].toString('hex') }
  function sessionParId(identifiant) { return data.session.find(ligne => ligne.id === identifiant) }

  async function query(sql, params = []) {
    const texte = sql.trim()
    traces.push(texte)
    if (texte === 'BEGIN' || texte === 'COMMIT' || texte === 'ROLLBACK' || texte.startsWith('SET LOCAL') ||
        texte.includes('pg_advisory_xact_lock') || texte.startsWith('DELETE FROM app_auth.compteur_connexion')) return lignes()
    if (texte.includes('clock_timestamp() AS maintenant')) return lignes({ maintenant: new Date() })
    if (texte.startsWith('UPDATE app_auth.compteur_connexion SET tentatives = ARRAY(')) {
      const dates = compteurs.get(cle(params))
      const position = dates?.findIndex(date => Number(date) === Number(params[2])) ?? -1
      if (position >= 0) dates.splice(position, 1)
      return lignes()
    }
    if (texte.startsWith('SELECT tentatives')) {
      const dates = compteurs.get(cle(params))
      return dates ? lignes({ tentatives: dates }) : lignes()
    }
    if (texte.startsWith('SELECT count(*)::integer AS total')) return lignes({ total: compteurs.size })
    if (texte.startsWith('INSERT INTO app_auth.compteur_connexion')) {
      compteurs.set(cle(params), params[2])
      return { rowCount: 1, rows: [] }
    }
    if (texte.includes('WHERE u.username')) {
      const utilisateur = data.user.find(ligne => ligne.username === params[0])
      const actif = profils.get(utilisateur?.id)
      return actif ? lignes({ ...actif }) : lignes()
    }
    if (texte.includes('WHERE user_id = ANY(')) {
      return lignes(...params[0].filter(cle => profils.has(cle)).map(cle => ({ ...profils.get(cle) })))
    }
    if (texte.startsWith('INSERT INTO app_auth."user"')) {
      const [id, name, email, username] = params
      const maintenant = new Date()
      data.user.push({ id, name, email, username, displayUsername: username, emailVerified: false,
        createdAt: maintenant, updatedAt: maintenant })
      return { rowCount: 1, rows: [] }
    }
    if (texte.startsWith('INSERT INTO app_auth.profil_securite')) {
      const [user_id, role] = params
      profils.set(user_id, { user_id, role, etat: 'invite', revision_acces: 0, enrollement_requis: false })
      return { rowCount: 1, rows: [] }
    }
    if (texte.startsWith('INSERT INTO app_auth.account')) {
      const [id, accountId, userId, password] = params
      const maintenant = new Date()
      data.account.push({ id, accountId, userId, password, providerId: 'credential',
        createdAt: maintenant, updatedAt: maintenant })
      return { rowCount: 1, rows: [] }
    }
    if (texte.startsWith('INSERT INTO app_auth.jeton_recuperation')) {
      const [titulaire_id, , but, empreinte, secondes] = params
      jetons.set(empreinte.toString('hex'), { titulaire_id, but, expire: Date.now() + secondes * 1000 })
      return { rowCount: 1, rows: [] }
    }
    if (texte.includes('j.empreinte =') && texte.includes('AS valide')) {
      const jeton = jetons.get(params[0].toString('hex'))
      return lignes({ valide: Boolean(jeton && !jeton.consomme && !jeton.revoque && jeton.expire > Date.now()) })
    }
    if (texte.startsWith('SELECT titulaire_id FROM app_auth.jeton_recuperation')) {
      const jeton = jetons.get(params[0].toString('hex'))
      return jeton ? lignes(jeton) : lignes()
    }
    if (texte.startsWith('UPDATE app_auth.jeton_recuperation SET consomme_le')) {
      const jeton = jetons.get(params[0].toString('hex'))
      if (!jeton || jeton.consomme || jeton.revoque || jeton.expire <= Date.now() ||
        jeton.titulaire_id !== params[1] || jeton.but !== params[2]) return lignes()
      jeton.consomme = true
      return lignes({ id: 1 })
    }
    if (texte.startsWith("UPDATE app_auth.profil_securite SET etat = 'actif'")) {
      const cible = profils.get(params[0])
      if (cible?.etat !== 'invite') return lignes()
      cible.etat = 'actif'
      return { rowCount: 1, rows: [] }
    }
    if (texte.startsWith('SELECT a.password, u.username')) {
      const compte = data.account.find(ligne => ligne.userId === params[0] && ligne.providerId === 'credential')
      return compte ? lignes({ password: compte.password, username: data.user[0].username }) : lignes()
    }
    if (texte.startsWith('UPDATE app_auth.account SET password = $3')) {
      const compte = data.account.find(ligne => ligne.userId === params[0] && ligne.password === params[1])
      if (!compte) return lignes()
      compte.password = params[2]
      return { rowCount: 1, rows: [] }
    }
    if (texte.includes('AS disponible') && texte.includes("WHERE role = 'ADMIN'")) {
      return lignes({ disponible: [...profils.values()].every(p => p.role !== 'ADMIN' || p.user_id === params[0]) })
    }
    if (texte.startsWith("UPDATE app_auth.profil_securite SET etat = 'desactive'")) {
      profils.get(params[0]).etat = 'desactive'
      return { rowCount: 1, rows: [] }
    }
    if (texte.startsWith('UPDATE app_auth.profil_securite SET role =')) {
      profils.get(params[0]).role = params[1]
      return { rowCount: 1, rows: [] }
    }
    if (texte.startsWith('UPDATE app_auth.profil_securite SET revision_acces')) {
      profils.get(params[0]).revision_acces++
      return { rowCount: 1, rows: [] }
    }
    if (texte.startsWith('DELETE FROM app_auth.session WHERE')) {
      data.session = data.session.filter(ligne => ligne.userId !== params[0])
      return lignes()
    }
    if (texte.startsWith('DELETE FROM app_auth.defi_totp WHERE user_id')) return lignes()
    if (texte.startsWith('UPDATE app_auth.jeton_recuperation SET revoque_le')) {
      for (const jeton of jetons.values()) {
        if (jeton.titulaire_id === params[0] && (!params[1] || jeton.but === params[1]) &&
          !jeton.consomme && !jeton.revoque) jeton.revoque = true
      }
      return lignes()
    }
    if (texte.startsWith('INSERT INTO app_auth.journal_securite')) {
      journal.push(params[3])
      return { rowCount: 1, rows: [] }
    }
    if (texte.includes('WHERE user_id = $1 FOR UPDATE')) {
      const courant = profils.get(params[0])
      return courant ? lignes({ ...courant }) : lignes()
    }
    if (texte.startsWith('INSERT INTO app_auth.preuve_session')) {
      const s = sessionParId(params[0])
      if (!s || s.userId !== params[1]) return lignes()
      if (preuves.has(s.id) && !(preuves.get(s.id).usage === 'enrollement' && params[4])) return lignes()
      preuves.set(s.id, { usage: params[3], revision_acces: params[2], totp_verifie_le: params[4] ? new Date() : null })
      return { rowCount: 1, rows: [] }
    }
    if (texte.includes('FROM app_auth.session s') && texte.startsWith('SELECT s.id AS session_id')) {
      const s = sessionParId(params[0])
      const preuve = preuves.get(params[0])
      const courant = profils.get(s?.userId)
      if (!s || s.userId !== params[1] || !preuve || preuve.revision_acces !== courant?.revision_acces) return lignes()
      return lignes({ ...courant, ...preuve, session_id: s.id, session_creee_le: s.createdAt })
    }
    if (texte.startsWith('INSERT INTO app_auth.defi_totp')) {
      defis.set(params[0].toString('hex'), { user_id: params[1], revision_acces: params[2] })
      return { rowCount: 1, rows: [] }
    }
    if (texte.includes('FROM app_auth.defi_totp d')) {
      const defi = defis.get(params[0].toString('hex'))
      return defi?.revision_acces === profil.revision_acces ? lignes({ ...profil }) : lignes()
    }
    if (texte.startsWith('DELETE FROM app_auth.session s')) {
      const ligne = sessionParId(params[0])
      if (ligne && !preuves.has(ligne.id)) data.session = data.session.filter(s => s.id !== ligne.id)
      return lignes()
    }
    if (texte.startsWith('DELETE FROM app_auth.defi_totp WHERE empreinte IN')) return lignes()
    if (texte.startsWith('DELETE FROM app_auth.defi_totp')) {
      const defi = defis.get(params[0].toString('hex'))
      return { rowCount: (params.length === 1 || defi?.revision_acces === params[2]) && defis.delete(params[0].toString('hex')) ? 1 : 0 }
    }
    if (texte.includes('AS verifie')) return lignes({ verifie: data.twoFactor.some(ligne => ligne.verified) })
    if (texte.startsWith('UPDATE app_auth.profil_securite SET enrollement_requis = false')) {
      profil.enrollement_requis = false
      return { rowCount: 1, rows: [] }
    }
    assert.fail('Requête imprévue ' + texte)
  }

  let verrouEnrollement = false
  const pool = { query, connect: async () => {
    let verouille = false
    return {
      async query(sql, params) {
        if (sql.includes('pg_try_advisory_xact_lock')) {
          verouille = !verrouEnrollement
          if (verouille) verrouEnrollement = true
          return lignes({ disponible: verouille })
        }
        if (verouille && ['COMMIT', 'ROLLBACK'].includes(sql)) {
          verrouEnrollement = false
          verouille = false
        }
        return query(sql, params)
      },
      release() {}
    }
  } }
  const origine = ORIGINE_RECETTE
  const options = optionsBetterAuth({ pool, origine, authSecret: 'Secret fictif exclusivement pour cette simulation' })
  const auth = betterAuth({ ...options, database: memoryAdapter(data) })
  const config = {
    origine, limiteSecret: 'Clef de limitation fictive exclusivement pour la simulation',
    maxCompteurs: 200, fraicheurSecondes: 60,
    totpIp: { max: totpMaxIp, secondes: totpSecondes }, totpCompte: { max: 5, secondes: totpSecondes },
    recuperationIp: { max: 5, secondes: 60 }
  }
  const facadeTest = apresPlugin ? {
    api: auth.api,
    async handler(requete) {
      const reponse = await auth.handler(requete)
      await apresPlugin(new URL(requete.url).pathname, reponse, profil)
      return reponse
    }
  } : auth
  const handler = creerPointEntreeAuth(env, () => ({ auth: facadeTest, pool, config }))
  const cookies = new Map()

  async function appel(path, corps, methode = 'POST', jar = cookies) {
    const headers = { origin: origine, 'x-vercel-forwarded-for': '192.0.2.45',
      cookie: [...jar].map(([nom, valeur]) => nom + '=' + valeur).join('; ') }
    if (corps) headers['content-type'] = 'application/json'
    const reponse = await handler(new Request(origine + (path.startsWith('/api/') ? path : '/api/auth' + path), {
      method: methode, headers, body: corps ? JSON.stringify(corps) : undefined
    }))
    for (const valeur of reponse.headers.getSetCookie()) {
      const paire = valeur.split(';', 1)[0]
      const position = paire.indexOf('=')
      const [nom, contenu] = [paire.slice(0, position), paire.slice(position + 1)]
      if (!contenu) jar.delete(nom)
      else jar.set(nom, contenu)
    }
    return { code: reponse.status, corps: await reponse.json(), headers: reponse.headers }
  }

  return { data, cookies, appel, profil, preuves, defis, traces, journal, jetons }
}

test('une configuration interrompue reprend avec une nouvelle clé puis garde le facteur validé', async () => {
  const f = await histoire('SUPER_ADMIN', { enrollement: true })
  const entree = { username: 'test_compte', password }
  assert.equal((await f.appel('/sign-in/username', entree)).corps.etape, 'enrollement')
  const premier = await f.appel('/two-factor/enable', { password })
  assert.equal(premier.code, 200)
  assert.equal((await f.appel('/api/admin/comptes', undefined, 'GET')).code, 403)
  const reprise = await f.appel('/two-factor/enable', { password })
  assert.equal(reprise.code, 200)
  assert.ok(reprise.corps.totpURI !== premier.corps.totpURI, 'Nouvelle association provisoire')
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(reprise.corps.totpURI) })).code, 200)
  assert.equal((await f.appel('/two-factor/enable', { password })).code, 403)
  await f.appel('/sign-out')
  assert.equal((await f.appel('/sign-in/username', entree)).corps.etape, 'totp')
})

const credentials = { username: ' Test_Compte ', password }

test('une authentification commencée sous l’ancienne révision ne certifie pas la session créée par Better Auth', async () => {
  let sessionCreee = false
  let f
  f = await histoire('MANAGER', { apresPlugin(path, resultat, profil) {
    if (!path.endsWith('/sign-in/username')) return
    assert.equal(resultat.status, 200)
    sessionCreee = f.data.session.length === 1
    profil.revision_acces++
  } })
  assert.equal((await f.appel('/sign-in/username', credentials)).code, 401)
  assert.equal(sessionCreee, true)
  assert.equal(f.data.session.length, 0)
  assert.equal(f.preuves.size, 0)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET')).corps, { session: null })
})

test('un enrôlement Admin+ de la révision précédente ne certifie pas une session après rotation', async () => {
  const f = await histoire('SUPER_ADMIN', { enrollement: true, apresPlugin(path, resultat, profil) {
    if (path.endsWith('/two-factor/verify-totp') && resultat.ok) profil.revision_acces++
  } })
  assert.equal((await f.appel('/sign-in/username', credentials)).code, 200)
  const facteur = await f.appel('/two-factor/enable', { password })
  assert.equal(facteur.code, 200)
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(facteur.corps.totpURI) })).code, 403)
  assert.equal(f.profil.enrollement_requis, true)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET')).corps, { session: null })
})

test('un défi natif créé pendant la rotation ne reçoit pas de preuve applicative', async () => {
  let pendantRotation = false
  const f = await histoire('SUPER_ADMIN', { enrollement: true, apresPlugin(path, resultat, profil) {
    if (pendantRotation && path.endsWith('/sign-in/username') && resultat.ok) {
      profil.revision_acces++
      profil.enrollement_requis = true
    }
  } })
  await f.appel('/sign-in/username', credentials)
  const facteur = await f.appel('/two-factor/enable', { password })
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(facteur.corps.totpURI) })).code, 200)
  const nouveauNavigateur = new Map()
  pendantRotation = true
  assert.equal((await f.appel('/sign-in/username', credentials, 'POST', nouveauNavigateur)).code, 401)
  assert(f.data.verification.some(ligne => /^2fa-[a-zA-Z0-9_-]{20}$/.test(ligne.identifier)))
  assert.equal(nouveauNavigateur.has(COOKIE_DEFI), false)
  assert.equal(f.defis.size, 0)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET', nouveauNavigateur)).corps, { session: null })
})

test('ADMIN invite un MANAGER et seul le dernier code ouvre ses accès une fois', async () => {
  const f = await histoire('ADMIN')
  const candidat = new Map()
  assert.equal((await f.appel('/sign-in/username', credentials)).code, 200)
  const compte = { identifiant: 'cantine_test', nom: 'Responsable fictif', role: 'MANAGER' }
  assert.equal((await f.appel('/api/admin/comptes', { ...compte, role: 'ADMIN' })).code, 403)
  const invitation = await f.appel('/api/admin/comptes', compte)
  assert.equal(invitation.code, 201)
  assert.equal(invitation.corps.validiteSecondes, 1800)
  const reemission = await f.appel(`/api/admin/comptes/${invitation.corps.id}/recuperation`, {})
  assert.equal(reemission.code, 200)
  assert.notEqual(reemission.corps.jeton, invitation.corps.jeton)
  assert([...f.jetons.keys()].every(empreinte => /^[a-f0-9]{64}$/.test(empreinte)))
  const entree = { password: password + ' du MANAGER', jeton: invitation.corps.jeton }
  assert.equal((await f.appel('/recuperation/consommer', entree, 'POST', candidat)).code, 400)
  entree.jeton = reemission.corps.jeton
  assert.equal((await f.appel('/recuperation/consommer', entree, 'POST', candidat)).code, 200)
  assert.equal((await f.appel('/recuperation/consommer', entree, 'POST', candidat)).code, 400)
  assert.equal((await f.appel('/sign-in/username', { username: compte.identifiant, password: entree.password },
    'POST', candidat)).code, 200)
  assert.equal((await f.appel('/get-session', undefined, 'GET', candidat)).corps.session.role, 'MANAGER')
  assert.deepEqual(f.journal, ['compte_cree', 'jeton_emis', 'compte_active'])
})

test('les routes directes de rôle et désactivation invalident les anciennes sessions', async () => {
  const f = await histoire('SUPER_ADMIN', { enrollement: true })
  const titulaire = new Map()
  assert.equal((await f.appel('/sign-in/username', credentials)).code, 200)
  const { corps: facteur } = await f.appel('/two-factor/enable', { password })
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(facteur.totpURI) })).code, 200)

  const invitation = await f.appel('/api/admin/comptes', { identifiant: 'gestion_test', nom: 'Profil fictif', role: 'MANAGER' })
  assert.equal(invitation.code, 201)
  const cible = invitation.corps.id
  assert.equal((await f.appel(`/api/admin/comptes/${cible}`, { role: 'ADMIN', etat: 'desactive' }, 'PATCH')).code, 400)
  assert.equal((await f.appel(`/api/admin/comptes/${cible}`, { role: 'ADMIN', id }, 'PATCH')).code, 400)
  assert.equal((await f.appel('/recuperation/consommer', { jeton: invitation.corps.jeton, password },
    'POST', titulaire)).code, 200)
  const connexion = { username: 'gestion_test', password }
  assert.equal((await f.appel('/sign-in/username', connexion, 'POST', titulaire)).code, 200)
  assert.equal((await f.appel(`/api/admin/comptes/${cible}`, { role: 'ADMIN' }, 'PATCH', titulaire)).code, 403)
  assert.equal((await f.appel(`/api/admin/comptes/${cible}`, { role: 'ADMIN' }, 'PATCH')).code, 200)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET', titulaire)).corps, { session: null })

  assert.equal((await f.appel('/sign-in/username', connexion, 'POST', titulaire)).code, 200)
  assert.equal((await f.appel('/get-session', undefined, 'GET', titulaire)).corps.session.role, 'ADMIN')
  assert.equal((await f.appel(`/api/admin/comptes/${id}`, { etat: 'desactive' }, 'PATCH', titulaire)).code, 403)
  assert.equal((await f.appel(`/api/admin/comptes/${cible}`, { etat: 'desactive' }, 'PATCH')).code, 200)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET', titulaire)).corps, { session: null })
  assert.equal((await f.appel('/sign-in/username', connexion, 'POST', titulaire)).code, 401)
  assert.deepEqual(f.journal, ['double_authentification_configuree', 'compte_cree', 'compte_active', 'role_modifie', 'compte_desactive'])
})

test('le changement du mot de passe coupe deux sessions et le moteur accepte le nouveau hachage', async () => {
  const f = await histoire('MANAGER')
  const autre = new Map()
  assert.equal((await f.appel('/sign-in/username', credentials)).code, 200)
  assert.equal((await f.appel('/sign-in/username', credentials, 'POST', autre)).code, 200)
  assert.equal((await f.appel('/api/admin/comptes', undefined, 'GET')).code, 403)
  const nouveau = password + ' changé'
  assert.equal((await f.appel('/mot-de-passe/modifier', { ancien: password, nouveau })).code, 200)
  assert.deepEqual(f.journal, ['mot_de_passe_modifie'])
  assert.equal(f.cookies.size, 0)
  assert.equal(f.data.session.length, 0)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET', autre)).corps, { session: null })
  assert.equal((await f.appel('/sign-in/username', credentials)).code, 401)
  assert.equal((await f.appel('/sign-in/username', { ...credentials, password: nouveau })).code, 200)
})

test('Better Auth réel avec mémoire ouvre une session username, sans jeton JSON et plafonnée à huit heures', async () => {
  const f = await histoire('MANAGER')
  const connexion = await f.appel('/sign-in/username', credentials)
  assert.deepEqual(connexion.corps, { etape: 'connecte' })
  assert.equal(connexion.code, 200)
  assert.equal(f.data.session.length, 1)
  const session = f.data.session[0]
  assert.equal(new Date(session.expiresAt).getTime() - new Date(session.createdAt).getTime(), 8 * 60 * 60 * 1000)
  assert.equal(session.ipAddress, null)
  assert.equal(session.userAgent, null)
  assert(connexion.headers.getSetCookie().some(ligne => /HttpOnly/i.test(ligne) && /Secure/i.test(ligne)))
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET')).corps,
    { session: { role: 'MANAGER', utilisateur: id } })
  session.createdAt = new Date(Date.now() - 8 * 60 * 60 * 1000 - 20)
  session.expiresAt = new Date(Date.now() + 16 * 60 * 60 * 1000)
  const expiree = await f.appel('/get-session', undefined, 'GET')
  assert.deepEqual(expiree.corps, { session: null })
  assert.equal(expiree.headers.getSetCookie().length, 0)
  session.createdAt = new Date()
  f.profil.revision_acces++
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET')).corps, { session: null })
})

test('le compte invité ou désactivé ne reçoit aucun cookie métier même avec le bon mot de passe', async () => {
  const f = await histoire('ADMIN')
  for (const etat of ['invite', 'desactive']) {
    f.profil.etat = etat
    const connexion = await f.appel('/sign-in/username', credentials)
    assert.equal(connexion.code, 401, JSON.stringify(connexion.corps))
    assert.equal(f.cookies.size, 0)
    assert.equal(f.preuves.size, 0)
    assert.equal(f.data.session.length, 0)
  }
})

test('ADMIN+ obtient la preuve uniquement après TOTP et pour la session émise lors de la vérification', async () => {
  const f = await histoire('SUPER_ADMIN', { enrollement: true })
  assert.deepEqual((await f.appel('/sign-in/username', credentials)).corps, { etape: 'enrollement' })
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET')).corps, { session: null })
  const provisoire = f.data.session[0]
  const avant = provisoire.id
  // La rotation native doit conserver la date d’ouverture, même tard dans l’enrôlement.
  provisoire.createdAt = new Date(Date.now() - 7 * 60 * 60 * 1000)
  const ancienneEcheance = provisoire.createdAt.getTime() + 8 * 60 * 60 * 1000
  provisoire.expiresAt = new Date(ancienneEcheance)
  const cookieProvisoire = new Map(f.cookies)
  assert.equal((await f.appel('/api/admin/comptes', undefined, 'GET', cookieProvisoire)).code, 403)
  const amorcage = await f.appel('/two-factor/enable', { password })
  assert.equal(amorcage.code, 200, JSON.stringify(amorcage.corps))
  const uri = amorcage.corps.totpURI
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(uri), trustDevice: true })).code, 400)
  const [verification, concurrent] = await Promise.all([
    f.appel('/two-factor/verify-totp', { code: totp(uri) }),
    f.appel('/two-factor/enable', { password }, 'POST', new Map(f.cookies))
  ])
  assert.equal(verification.code, 200, JSON.stringify(verification.corps))
  assert.equal(concurrent.code, 409)
  assert.equal((await f.appel('/two-factor/enable', { password })).code, 403)
  assert.equal(f.profil.enrollement_requis, false)
  const finale = f.data.session.at(-1)
  assert.notEqual(finale.id, avant)
  assert.equal(finale.expiresAt.getTime(), ancienneEcheance)
  assert.equal((await f.appel('/api/admin/comptes', undefined, 'GET', cookieProvisoire)).code, 403)
  assert.equal(f.preuves.get(finale.id).usage, 'metier')
  assert(f.preuves.get(finale.id).totp_verifie_le)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET')).corps,
    { session: { role: 'SUPER_ADMIN', utilisateur: id } })

  assert.equal((await f.appel('/sign-out')).code, 200)
  const connexion = await f.appel('/sign-in/username', credentials)
  assert.deepEqual(connexion.corps, { etape: 'totp' })
  // Contrat de révocation SQL utilisé par app_operateur.secourir.
  const defiNatif = f.data.verification.find(ligne => /^2fa-[a-zA-Z0-9_-]{20}$/.test(ligne.identifier))
  assert.equal(defiNatif?.value, id)
  assert(f.data.verification.some(ligne => ligne.identifier === '2fa-attempts-' + defiNatif.identifier && ligne.value === '0'))
  assert(!f.data.verification.some(ligne => ligne.identifier.startsWith('trust-device-')))
  assert.equal(f.cookies.has(COOKIE_SESSION), false)
  assert.equal(connexion.headers.getSetCookie().filter(cookie => cookie.startsWith(COOKIE_SESSION + '=')).length, 1)
  assert.equal(f.cookies.has(COOKIE_DEFI), true)
  assert.equal(f.defis.size, 1)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET')).corps, { session: null })
  const fauxCode = String((Number(totp(uri)) + 1) % 1000000).padStart(6, '0')
  assert.equal((await f.appel('/two-factor/verify-totp', { code: fauxCode })).code, 401)
  const rejeu = new Map(f.cookies)
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(uri) })).code, 200)
  assert.equal(f.defis.size, 0)
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(uri) }, 'POST', rejeu)).code, 401)
  assert.equal((await f.appel('/get-session', undefined, 'GET')).corps.session.role, 'SUPER_ADMIN')

  await f.appel('/sign-out')
  assert.equal((await f.appel('/sign-in/username', credentials)).corps.etape, 'totp')
  f.profil.revision_acces++
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(uri) })).code, 401)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET')).corps, { session: null })
})

test('le plafond TOTP de cinq opérations suit le compte après émission d’un nouveau défi', async () => {
  const f = await histoire('SUPER_ADMIN', { enrollement: true, totpSecondes: 600, totpMaxIp: 20 })
  assert.equal((await f.appel('/sign-in/username', credentials)).code, 200)
  const { corps: facteur } = await f.appel('/two-factor/enable', { password })
  assert.equal((await f.appel('/two-factor/verify-totp', { code: totp(facteur.totpURI) })).code, 200)
  assert.equal((await f.appel('/sign-out')).code, 200)
  const autre = new Map()
  assert.equal((await f.appel('/sign-in/username', credentials)).code, 202)
  const invalide = () => ({ code: String((Number(totp(facteur.totpURI)) + 1) % 1000000).padStart(6, '0') })
  for (let n = 0; n < 2; n++) assert.equal((await f.appel('/two-factor/verify-totp', invalide())).code, 401)
  const premierDefi = f.cookies.get(COOKIE_DEFI)
  assert.equal((await f.appel('/sign-in/username', credentials, 'POST', autre)).code, 202)
  assert.notEqual(autre.get(COOKIE_DEFI), premierDefi)
  for (let n = 0; n < 3; n++) assert.equal((await f.appel('/two-factor/verify-totp', invalide(), 'POST', autre)).code, 401)
  const refus = await f.appel('/two-factor/verify-totp', { code: totp(facteur.totpURI) }, 'POST', autre)
  assert.equal(refus.code, 429)
  assert(Number(refus.headers.get('Retry-After')) > 0)
  assert.deepEqual((await f.appel('/get-session', undefined, 'GET', autre)).corps, { session: null })
})

test('la sixième tentative par identifiant est refusée avant la consultation du compte', async () => {
  const f = await histoire('MANAGER')
  for (let i = 0; i < 5; i++) {
    assert.equal((await f.appel('/sign-in/username', { ...credentials, password: password + '!' })).code, 401)
  }
  const precedent = f.traces.filter(texte => texte.includes('WHERE u.username')).length
  const refus = await f.appel('/sign-in/username', credentials)
  assert.equal(refus.code, 429)
  assert.equal(f.traces.filter(texte => texte.includes('WHERE u.username')).length, precedent)
  assert.equal(Number(refus.headers.get('retry-after')) > 0, true)
})

test('la vingt et unième tentative d’une IP est refusée même si elle change d’identifiant', async () => {
  const f = await histoire('MANAGER')
  for (let i = 0; i < 20; i++) {
    assert.equal((await f.appel('/sign-in/username', { username: 'inconnu_' + i, password })).code, 401)
  }
  const precedent = f.traces.filter(texte => texte.includes('WHERE u.username')).length
  const refus = await f.appel('/sign-in/username', credentials)
  assert.equal(refus.code, 429)
  assert.equal(f.traces.filter(texte => texte.includes('WHERE u.username')).length, precedent)
})
test('un succès puis une déconnexion ne suppriment aucun des échecs précédents', async () => {
  const f = await histoire('MANAGER')
  for (let index = 0; index < 4; index++) {
    assert.equal((await f.appel('/sign-in/username', { ...credentials, password: password + '!' })).code, 401)
  }
  for (let index = 0; index < 8; index++) {
    assert.equal((await f.appel('/sign-in/username', credentials)).code, 200)
    assert.equal((await f.appel('/sign-out')).code, 200)
  }
  assert.equal((await f.appel('/sign-in/username', { ...credentials, password: password + '!' })).code, 401)
  const blocage = await f.appel('/sign-in/username', credentials)
  assert.equal(blocage.code, 429)
  assert(Number(blocage.headers.get('Retry-After')) > 0)
})
