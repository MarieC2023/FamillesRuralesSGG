import { createHmac } from 'node:crypto'
import assert from 'node:assert/strict'
import { betterAuth } from 'better-auth'
import { memoryAdapter } from 'better-auth/adapters/memory'
import { hashPassword } from 'better-auth/crypto'
import { creerPointEntreeAuth } from '../../server/auth/http.js'
import { ORIGINE_RECETTE, optionsBetterAuth } from '../../server/auth/configuration.js'

export const id = '00000000-0000-4000-8000-000000000022'
export const password = 'Mot de passe fictif du lot 04'
const env = { APP_ENV: 'recette', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'develop', VERCEL_REGION: 'fra1' }

export async function histoire(role, { enrollement = false, totpSecondes = 60, totpMaxIp = 10, apresPlugin, comptesExemple = false, permissionsPersonnalisees = false } = {}) {
  const date = new Date()
  const profil = { user_id: id, nom: 'Compte de qualification', role, etat: 'actif', revision_acces: 0, enrollement_requis: enrollement }
  if (permissionsPersonnalisees) Object.assign(profil, { espaces_gestion: [], permissions_v2: true })
  const data = {
    user: [{ id, name: 'Compte de test', email: 'compte@example.invalid', emailVerified: false,
      username: 'test_compte', displayUsername: 'test_compte', twoFactorEnabled: false, createdAt: date, updatedAt: date }],
    account: [{ id: '00000000-0000-4000-8000-000000000023', userId: id,
      accountId: id, providerId: 'credential', password: await hashPassword(password), createdAt: date, updatedAt: date }],
    session: [], verification: [], twoFactor: []
  }
  const profils = new Map([[id, profil]])
  if (comptesExemple) {
    for (const [index, etat, nom] of [[41, 'actif', 'Responsable restauration'], [42, 'invite', 'Invitation restauration'], [43, 'desactive', 'Ancien compte restauration']]) {
      const exemple = '00000000-0000-4000-8000-0000000000' + index
      const username = 'restauration_' + index
      data.user.push({ id: exemple, name: nom, username, displayUsername: username, createdAt: date, updatedAt: date })
      profils.set(exemple, { user_id: exemple, role: 'MANAGER', etat, revision_acces: 0, enrollement_requis: false })
    }
  }
  const jetons = new Map()
  const preuves = new Map()
  const defis = new Map()
  const confirmationsTotp = new Set()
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
    if (texte.startsWith('SELECT pg_catalog.clock_timestamp() AS maintenant')) return lignes({ maintenant: new Date() })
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
    if (texte.startsWith('SELECT 1 FROM app_auth.account')) {
      return lignes(...data.account.filter(ligne => ligne.userId === params[0] && ligne.password === params[1]))
    }
    if (texte.startsWith('DELETE FROM app_auth.reauthentification_totp')) return lignes()
    if (texte.startsWith('INSERT INTO app_auth.reauthentification_totp')) {
      const cle = params[0] + ':' + params[1].toString('hex')
      if (confirmationsTotp.has(cle)) return lignes()
      confirmationsTotp.add(cle)
      return { rowCount:1, rows:[] }
    }
    if (texte.includes('UPDATE app_auth.preuve_session p SET mot_de_passe_verifie_le')) {
      const preuve = preuves.get(params[0])
      if (preuve?.revision_acces !== params[1]) return lignes()
      preuve.mot_de_passe_verifie_le = new Date()
      if (params[2]) preuve.totp_verifie_le = preuve.mot_de_passe_verifie_le
      return { rowCount:1, rows:[] }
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
    if (texte.startsWith('SELECT p.user_id AS id')) {
      const [roles] = params
      return lignes(...data.user.flatMap(compte => {
        const profil = profils.get(compte.id)
        return roles.includes(profil?.role) ? [{
          id: compte.id, nom: compte.name, identifiant: compte.username, role: profil.role, etat: profil.etat, revision:profil.revision_acces
        }] : []
      }))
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

  return { data, cookies, appel, profil, preuves, defis, traces, journal, jetons, handler, runtime: { auth: facadeTest, pool, config } }
}

export function codeFictif(uri) {
  const secret = new URL(uri).searchParams.get('secret').replace(/=+$/,'')
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const bits = [...secret].map(lettre=>alphabet.indexOf(lettre).toString(2).padStart(5,'0')).join('')
  const octets = Buffer.from((bits.match(/.{8}/g) ?? []).map(octet=>parseInt(octet,2)))
  const temps = Buffer.alloc(8)
  temps.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30_000)))
  const somme = createHmac('sha1',octets).update(temps).digest()
  return String((somme.readUInt32BE(somme.at(-1)&15)&0x7fffffff)%1_000_000).padStart(6,'0')
}
