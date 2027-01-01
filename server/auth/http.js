import { Buffer } from 'node:buffer'
import { activerAvecCode } from './activation-code.js'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { environnementRecette, ORIGINE_RECETTE } from './configuration.js'
import { COOKIE_DEFI, COOKIE_SESSION, cookiesReponse, expirerCookieAuth, expirerCookiesAuth, headersPourBetterAuth, lireCookie, lireCookieEmis, sessionEmiseEnHeaders } from './cookies.js'
import { identifiantCanonique, MAX_CORPS_OCTETS, motDePasseValide } from './limites.js'
import { cleCompteur, lireIpVercel, POLITIQUE_CONNEXION, confirmerTentative, reserverTentative } from './limitation.js'
import { accesMetier } from './permissions.js'
import {
  attesterMotDePasse, attesterTotp, enregistrerDefi, executerEnrollementExclusif, lireAcces, lireDefi, lirePreuveSession,
  lireSessionBetterAuth, profilParIdentifiant, renouvelerPreuve, supprimerDefi, supprimerSessionSansPreuve
} from './sessions.js'
import {
  agirSurCompte, changerMotDePasse, consommerRecuperation, creerCompte, estJetonRecuperation,
  ConflitCompte, estUuid, jetonRecuperable, lireMotDePasseActuel, listerComptes
} from './comptes.js'

function json(etat, statut = 200, cookies = [], autresEntetes = {}) {
  const headers = new Headers({ 'Cache-Control': 'no-store', ...autresEntetes })
  for (const cookie of cookies) headers.append('Set-Cookie', cookie)
  return Response.json(etat, { status: statut, headers })
}

const introuvable = () => json({ erreur: 'INTROUVABLE' }, 404)
const refus = () => json({ erreur: 'ACCES_REFUSE' }, 403)
const identifiantsInvalides = () => json({ erreur: 'IDENTIFIANTS_INVALIDES' }, 401)
const indisponible = () => json({ erreur: 'AUTH_INDISPONIBLE' }, 503)
const enrollementOccupe = () => json({ erreur: 'ENROLLEMENT_EN_COURS' }, 409)
const saisieInvalide = () => json({ erreur: 'SAISIE_INVALIDE' }, 400)
const limite = attente => json({ erreur: 'TROP_DE_TENTATIVES' }, 429, [], { 'Retry-After': String(attente) })

class CorpsRefuse extends Error {
  constructor(statut, code) {
    super(code)
    this.statut = statut
  }
}

async function lireObjet(request, champs) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) {
    throw new CorpsRefuse(415, 'TYPE_DE_CONTENU_REFUSE')
  }
  if (Number(request.headers.get('content-length')) > MAX_CORPS_OCTETS) {
    throw new CorpsRefuse(413, 'CORPS_TROP_VOLUMINEUX')
  }
  if (!request.body) return null
  const lecteur = request.body.getReader()
  const morceaux = []
  let taille = 0
  try {
    for (;;) {
      const { done, value } = await lecteur.read()
      if (done) break
      taille += value.byteLength
      if (taille > MAX_CORPS_OCTETS) {
        void lecteur.cancel().catch(() => {})
        throw new CorpsRefuse(413, 'CORPS_TROP_VOLUMINEUX')
      }
      morceaux.push(value)
    }
    const corps = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(morceaux)))
    if (!corps || Array.isArray(corps) || typeof corps !== 'object' ||
        Object.keys(corps).some(cle => !champs.includes(cle))) return null
    return corps
  } catch (erreur) {
    if (erreur instanceof CorpsRefuse) throw erreur
    return null
  } finally {
    lecteur.releaseLock()
  }
}

function politiqueTOTP(config, ip, compte) {
  if (!config.totpIp || !config.totpCompte) return null
  return [{ dimension: 'totp_ip', valeur: ip, ...config.totpIp },
    { dimension: 'totp_compte', valeur: compte, ...config.totpCompte }]
}

function versBetterAuth(runtime, request, corps) {
  const headers = headersPourBetterAuth(request.headers)
  if (corps) headers.set('Content-Type', 'application/json')
  const url = new URL(request.url)
  return runtime.auth.handler(new Request(new URL(url.pathname, runtime.config.origine), {
    method: request.method, headers, body: corps ? JSON.stringify(corps) : undefined
  }))
}

async function connexion(runtime, request, signalerConnexion) {
  signalerConnexion?.('LECTURE_CORPS')
  const corps = await lireObjet(request, ['username', 'password'])
  signalerConnexion?.('CORPS_LU')
  const identifiant = identifiantCanonique(corps?.username)
  if (!identifiant || !motDePasseValide(corps.password)) return identifiantsInvalides()
  const ip = lireIpVercel(request.headers)
  if (!ip) return indisponible()

  const admission = await reserverTentative(runtime.pool, runtime.config, [
    { dimension: 'connexion_ip', valeur: ip, ...POLITIQUE_CONNEXION.ip },
    { dimension: 'connexion_identifiant', valeur: identifiant, ...POLITIQUE_CONNEXION.identifiant }
  ], { tracer: true })
  signalerConnexion?.('LIMITE_VERIFIEE')
  if (!admission.admis) return limite(admission.attente)

  // La révision est relevée avant la vérification du mot de passe.
  const instantane = await profilParIdentifiant(runtime.pool, identifiant)
  const reponse = await versBetterAuth(runtime, request, {
    username: identifiant, password: corps.password, rememberMe: false
  })
  signalerConnexion?.('BETTER_AUTH_TERMINE')
  if (!reponse.ok) return reponse.status >= 500 ? indisponible() : identifiantsInvalides()
  const contenu = await reponse.json()

  if (contenu.twoFactorRedirect === true) {
    const cookie = lireCookieEmis(reponse, COOKIE_DEFI)
    const enregistre = await enregistrerDefi(runtime.pool, instantane, cookie)
    if (enregistre) await confirmerTentative(runtime.pool, admission)
    return enregistre ? json({ etape: 'totp' }, 202, [...cookiesReponse(reponse, COOKIE_SESSION), expirerCookieAuth(COOKIE_SESSION)])
      : identifiantsInvalides()
  }

  const entetes = sessionEmiseEnHeaders(reponse, runtime.config.origine)
  const session = entetes ? await lireSessionBetterAuth(runtime.auth, entetes) : null
  let usage
  try {
    usage = await attesterMotDePasse(runtime.pool, instantane, session)
  } finally {
    if (!usage) await supprimerSessionSansPreuve(runtime.pool, session)
  }
  if (!usage) return identifiantsInvalides()
  await confirmerTentative(runtime.pool, admission)
  return json({ etape: usage === 'enrollement' ? 'enrollement' : 'connecte' }, 200,
    [...cookiesReponse(reponse, COOKIE_DEFI), expirerCookieAuth(COOKIE_DEFI)])
}

async function verifierFacteur(runtime, request) {
  const corps = await lireObjet(request, ['code'])
  if (typeof corps?.code !== 'string' || !/^\d{6}$/.test(corps.code)) return saisieInvalide()
  const cookie = lireCookie(request.headers, COOKIE_DEFI)
  const entetes = headersPourBetterAuth(request.headers, { sansSession: Boolean(cookie) })
  if (cookie) {
    const instantane = await lireDefi(runtime.pool, cookie)
    return instantane ? verifierTotp(runtime, request, corps.code, entetes, instantane, cookie) : identifiantsInvalides()
  }
  if ((await lireAcces({ ...runtime, headers: entetes }))?.usage !== 'enrollement') return refus()
  const reponse = await executerEnrollementExclusif(runtime.pool, async () => {
    const instantane = await lireAcces({ ...runtime, headers: entetes })
    if (instantane?.usage !== 'enrollement') return refus()
    return verifierTotp(runtime, request, corps.code, entetes, instantane, null)
  })
  return reponse ?? enrollementOccupe()
}

async function verifierTotp(runtime, request, code, entetes, instantane, cookie) {

  const ip = lireIpVercel(request.headers)
  const criteres = ip && politiqueTOTP(runtime.config, ip, instantane.user_id)
  if (!criteres) return indisponible()
  const admission = await reserverTentative(runtime.pool, runtime.config, criteres, { tracer: true })
  if (!admission.admis) return limite(admission.attente)

  const reponse = await versBetterAuth(runtime, new Request(request.url, {
    method: request.method, headers: entetes
  }), { code })
  if (!reponse.ok) return reponse.status >= 500 ? indisponible() : identifiantsInvalides()
  const nouveauCookie = sessionEmiseEnHeaders(reponse, runtime.config.origine)
  // L'enrôlement peut remplacer le cookie alors que le corps contient l'ancien jeton.
  const session = await lireSessionBetterAuth(runtime.auth, nouveauCookie ?? entetes)
  let certifie
  try {
    certifie = session && await attesterTotp(runtime.pool, instantane, session, { cookie, enrollement: !cookie })
  } finally {
    if (!certifie && nouveauCookie) await supprimerSessionSansPreuve(runtime.pool, session)
  }
  if (!certifie) return refus()
  await confirmerTentative(runtime.pool, admission)
  return json({ etape: 'connecte' }, 200, cookiesReponse(reponse))
}

async function commencerEnrollement(runtime, request) {
  const corps = await lireObjet(request, ['password'])
  if (!motDePasseValide(corps?.password)) return saisieInvalide()
  const headers = headersPourBetterAuth(request.headers)
  if ((await lireAcces({ ...runtime, headers }))?.usage !== 'enrollement') return refus()
  const reponse = await executerEnrollementExclusif(runtime.pool, () => activerTotp(runtime, request, headers, corps.password))
  return reponse ?? enrollementOccupe()
}

async function activerTotp(runtime, request, headers, password) {
  const preuve = await lireAcces({ ...runtime, headers })
  if (preuve?.role !== 'SUPER_ADMIN' || preuve.usage !== 'enrollement' || !preuve.enrollement_requis) return refus()
  const ip = lireIpVercel(request.headers)
  const criteres = ip && politiqueTOTP(runtime.config, ip, preuve.user_id)
  if (!criteres) return indisponible()
  const admission = await reserverTentative(runtime.pool, runtime.config, criteres, { tracer: true })
  if (!admission.admis) return limite(admission.attente)
  const reponse = await versBetterAuth(runtime, request, { password })
  if (!reponse.ok) return reponse.status >= 500 ? indisponible() : refus()
  const { totpURI, backupCodes } = await reponse.json()
  if (typeof totpURI !== 'string' || !totpURI.startsWith('otpauth://totp/') ||
      !Array.isArray(backupCodes) || !backupCodes.every(code => typeof code === 'string')) return indisponible()
  await confirmerTentative(runtime.pool, admission)
  return json({ etape: 'verifier_enrollement', totpURI, backupCodes }, 200, cookiesReponse(reponse))
}

async function modifierMotDePasse(runtime, request) {
  const corps = await lireObjet(request, ['ancien', 'nouveau'])
  if (!motDePasseValide(corps?.ancien) || !motDePasseValide(corps.nouveau) ||
      corps.ancien === corps.nouveau) return saisieInvalide()

  const session = await lireSessionBetterAuth(runtime.auth, headersPourBetterAuth(request.headers))
  const preuve = session && await lirePreuveSession(runtime.pool, session)
  if (!accesMetier(preuve) || preuve.role === 'SUPER_ADMIN') return refus()

  const ip = lireIpVercel(request.headers)
  if (!ip) return indisponible()
  const compte = await lireMotDePasseActuel(runtime.pool, session)
  if (!compte) return identifiantsInvalides()
  const admission = await reserverTentative(runtime.pool, runtime.config, [
    { dimension: 'connexion_ip', valeur: ip, ...POLITIQUE_CONNEXION.ip },
    { dimension: 'connexion_identifiant', valeur: compte.username, ...POLITIQUE_CONNEXION.identifiant }
  ], { tracer: true })
  if (!admission.admis) return limite(admission.attente)
  if (!await verifyPassword({ hash: compte.password, password: corps.ancien })) return identifiantsInvalides()

  const hash = await hashPassword(corps.nouveau)
  if (!await changerMotDePasse(runtime.pool, session, compte.password, hash)) return refus()
  await confirmerTentative(runtime.pool, admission)
  return json({ ok: true }, 200, expirerCookiesAuth())
}

async function reauthentifier(runtime, request) {
  const corps = await lireObjet(request, ['password', 'code'])
  if (!motDePasseValide(corps?.password)) return saisieInvalide()
  const headers = headersPourBetterAuth(request.headers)
  const session = await lireSessionBetterAuth(runtime.auth, headers)
  const preuve = session && await lirePreuveSession(runtime.pool, session)
  if (!accesMetier(preuve)) return json({ erreur:'SESSION_INDISPONIBLE' }, 403)
  const adminPlus = preuve.role === 'SUPER_ADMIN'
  if (adminPlus ? typeof corps.code !== 'string' || !/^[0-9]{6}$/.test(corps.code) : corps.code !== undefined) return saisieInvalide()
  const ip = lireIpVercel(request.headers)
  if (!ip) return indisponible()
  const compte = await lireMotDePasseActuel(runtime.pool, session)
  if (!compte) return identifiantsInvalides()

  const criteres = [
    { dimension:'connexion_ip', valeur:ip, ...POLITIQUE_CONNEXION.ip },
    { dimension:'connexion_identifiant', valeur:compte.username, ...POLITIQUE_CONNEXION.identifiant }
  ]
  if (adminPlus) {
    const totp = politiqueTOTP(runtime.config, ip, preuve.user_id)
    if (!totp) return indisponible()
    criteres.push(...totp)
  }
  const admettre = await reserverTentative(runtime.pool, runtime.config, criteres, { tracer: true })
  if (!admettre.admis) return limite(admettre.attente)
  if (!await verifyPassword({ hash:compte.password, password:corps.password })) return identifiantsInvalides()

  let empreinteTotp
  if (adminPlus) {
    const cookie = lireCookie(headers, COOKIE_SESSION)
    if (!cookie) return refus()
    const facteur = await versBetterAuth(runtime, new Request(new URL('/api/auth/two-factor/verify-totp', request.url), {
      method:'POST', headers:{ cookie:COOKIE_SESSION + '=' + cookie, origin:runtime.config.origine }
    }), { code:corps.code })
    if (!facteur.ok) return facteur.status >= 500 ? indisponible() : identifiantsInvalides()
    // La vérification d'une session active ne doit pas créer de nouvelle session.
    const cookieEmis = sessionEmiseEnHeaders(facteur, runtime.config.origine)
    if (cookieEmis) {
      const sessionEmise = await lireSessionBetterAuth(runtime.auth, cookieEmis)
      if (sessionEmise?.id !== session.id) await supprimerSessionSansPreuve(runtime.pool, sessionEmise)
      return refus()
    }
    empreinteTotp = cleCompteur(runtime.config.limiteSecret, 'reauthentification_totp', preuve.user_id + ':' + corps.code)
  }

  if (!await renouvelerPreuve(runtime.pool, preuve, session, { hash:compte.password, empreinteTotp })) return identifiantsInvalides()
  await confirmerTentative(runtime.pool, admettre)
  return json({ ok:true })
}

async function consommerAcces(runtime, request) {
  const corps = await lireObjet(request, ['jeton', 'password'])
  if (!estJetonRecuperation(corps?.jeton) || !motDePasseValide(corps.password)) return saisieInvalide()
  const ip = lireIpVercel(request.headers)
  if (!ip || !runtime.config.recuperationIp) return indisponible()
  const admission = await reserverTentative(runtime.pool, runtime.config, [
    { dimension: 'recuperation_ip', valeur: ip, ...runtime.config.recuperationIp }
  ])
  if (!admission.admis) return limite(admission.attente)
  const autoriserInvitation = !runtime.config.cleActivation
  if (!await jetonRecuperable(runtime.pool, corps.jeton, autoriserInvitation)) return json({ erreur: 'JETON_INVALIDE' }, 400)
  const hash = await hashPassword(corps.password)
  return await consommerRecuperation(runtime.pool, corps.jeton, hash, autoriserInvitation)
    ? json({ ok: true }) : json({ erreur: 'JETON_INVALIDE' }, 400)
}

async function activerInvitation(runtime, request) {
  const { config, pool } = runtime
  if (!config.cleActivation) return introuvable()
  const corps = await lireObjet(request, ['reference', 'code', 'password'])
  if (!motDePasseValide(corps?.password)) return saisieInvalide()
  const ip = lireIpVercel(request.headers)
  if (!ip) return indisponible()
  const resultat = await activerAvecCode(pool, {
    config, ip, cle: config.cleActivation, reference: corps.reference, code: corps.code,
    choisirMotDePasse: () => hashPassword(corps.password)
  })
  if (resultat.etat === 'limite') return limite(resultat.attente)
  if (resultat.etat === 'active') return json({ ok: true, identifiant: resultat.identifiant })
  return json({ erreur: resultat.motif ?? 'ACTIVATION_INVALIDE' }, 401)
}

async function sessionPublique(runtime, request) {
  const preuve = await lireAcces({ ...runtime, headers: headersPourBetterAuth(request.headers) })
  if (!accesMetier(preuve)) return json({ session: null })
  return json({ session: { role: preuve.role, utilisateur: preuve.user_id, nom: preuve.nom, ...(Array.isArray(preuve.espaces_gestion) && { espaces: preuve.espaces_gestion }) } })
}

async function deconnexion(runtime, request) {
  const reponse = await versBetterAuth(runtime, request)
  if (!reponse.ok) return indisponible()
  await supprimerDefi(runtime.pool, lireCookie(request.headers, COOKIE_DEFI))
  return json({ ok: true }, 200, expirerCookiesAuth())
}

async function comptes(runtime, request, action, id) {
  const session = await lireSessionBetterAuth(runtime.auth, headersPourBetterAuth(request.headers))
  if (!session) return json({ erreur:'SESSION_INDISPONIBLE' }, 403)

  if (action === 'liste') {
    const resultat = await listerComptes(runtime.pool, session)
    return resultat ? json({ comptes: resultat }) : refus()
  }
  if (action === 'creer') {
    const corps = await lireObjet(request, ['identifiant', 'nom', 'role', 'espaces'])
    const identifiant = identifiantCanonique(corps?.identifiant)
    const nom = typeof corps?.nom === 'string' && corps.nom.length <= 120 ? corps.nom.trim() : null
    if (!identifiant || !nom || !['ADMIN', 'MANAGER'].includes(corps.role)) return saisieInvalide()
    const resultat = await creerCompte(runtime.pool, session,
      { identifiant, nom, role: corps.role, espaces: corps.espaces }, runtime.config.cleActivation)
    return resultat ? json(resultat, 201) : refus()
  }
  let role, nom
  const corps = await lireObjet(request, action === 'modifier' ? ['role', 'etat', 'nom', 'revision', 'espaces'] : ['revision'])
  if (!corps || corps.revision !== undefined && (!Number.isSafeInteger(corps.revision) || corps.revision < 0)) return saisieInvalide()
  if (action === 'modifier') {
    const champs = Object.keys(corps).filter(champ => champ !== 'revision')
    if (champs.length !== 1 && !(champs.length === 2 && champs.includes('role') && champs.includes('espaces'))) return saisieInvalide()
    if (corps.etat === 'desactive') action = 'desactiver'
    else if (corps.etat === 'actif') action = 'reactiver'
    else if (typeof corps.nom === 'string' && corps.nom.length <= 120 && corps.nom.trim()) {
      action = 'nom'
      nom = corps.nom.trim()
    } else if (['ADMIN', 'MANAGER'].includes(corps.role)) {
      action = 'role'
      role = corps.role
    } else if (champs.length === 1 && champs[0] === 'espaces') action = 'permissions'
    else return saisieInvalide()
  }
  const resultat = await agirSurCompte(runtime.pool, session, { action, id, role, nom,
    espaces: corps.espaces, revision: corps.revision, cleActivation: runtime.config.cleActivation })
  return resultat ? json(resultat) : refus()
}

const routes = new Map([
  ['/api/auth/sign-in/username', ['POST', connexion]],
  ['/api/auth/get-session', ['GET', sessionPublique]],
  ['/api/auth/sign-out', ['POST', deconnexion]],
  ['/api/auth/mot-de-passe/modifier', ['POST', modifierMotDePasse]],
  ['/api/auth/reauthentifier', ['POST', reauthentifier]],
  ['/api/auth/two-factor/enable', ['POST', commencerEnrollement]],
  ['/api/auth/two-factor/verify-totp', ['POST', verifierFacteur]],
  ['/api/auth/recuperation/consommer', ['POST', consommerAcces]],
  ['/api/auth/invitation/activer', ['POST', activerInvitation]]
])

const ROUTE_COMPTES = '/api/admin/comptes'

function routesAutorisees(pathname) {
  const route = routes.get(pathname)
  if (route) return [route]
  if (pathname === ROUTE_COMPTES) return [
    ['GET', (rt, req) => comptes(rt, req, 'liste')],
    ['POST', (rt, req) => comptes(rt, req, 'creer')]
  ]
  const cible = /^\/api\/admin\/comptes\/([^/]+)(\/recuperation)?$/.exec(pathname)
  if (!cible || !estUuid(cible[1])) return []
  const id = cible[1].toLowerCase()
  return cible[2]
    ? [['POST', (rt, req) => comptes(rt, req, 'emettre', id)]]
    : [['PATCH', (rt, req) => comptes(rt, req, 'modifier', id)]]
}

function parametresRouteConformes(url) {
  if (!url.search) return true
  const auth = /^\/api\/auth\/([^/]+)(?:\/([^/]+))?$/.exec(url.pathname)
  const compte = /^\/api\/admin\/comptes\/([^/]+)(?:\/recuperation)?$/.exec(url.pathname)
  // Vercel peut exposer ses captures dans la query. Seul le chemin détermine l'action et la cible.
  const attendus = auth
    ? [['action', auth[1]], ...(auth[2] ? [['operation', auth[2]]] : [])]
    : compte ? [['id', compte[1]]] : []
  return attendus.length === url.searchParams.size &&
    attendus.every(([nom, valeur]) => url.searchParams.get(nom) === valeur)
}

export function creerPointEntreeAuth(env, chargerRuntime, {
  origine: origineAttendue = ORIGINE_RECETTE, environnementAutorise = environnementRecette,
  signalerConnexion,
} = {}) {
  return async request => {
    const url = new URL(request.url)
    if (!environnementAutorise(env) || !parametresRouteConformes(url)) return introuvable()
    const autorisees = routesAutorisees(url.pathname)
    if (!autorisees.length) return introuvable()
    const route = autorisees.find(([methode]) => methode === request.method)
    if (!route) return json({ erreur: 'METHODE_REFUSEE' }, 405, [], { Allow: autorisees.map(([methode]) => methode).join(', ') })
    const [methode, executer] = route

    const origine = request.headers.get('origin')
    if (url.origin !== origineAttendue || (origine || methode !== 'GET') && origine !== origineAttendue ||
        request.headers.get('sec-fetch-site') === 'cross-site') return refus()
    try {
      return await executer(chargerRuntime(), request, executer === connexion ? signalerConnexion : undefined)
    } catch (erreur) {
      if (erreur instanceof CorpsRefuse) return json({ erreur: erreur.message }, erreur.statut)
      if (erreur instanceof ConflitCompte) return json({ erreur:'CONFLIT' }, 409)
      if (url.pathname === ROUTE_COMPTES && methode === 'POST' && erreur?.code === '23505') {
        return json({ erreur: 'CONFLIT' }, 409)
      }
      return indisponible()
    }
  }
}
