import { PREFIXE_COOKIE } from './configuration.js'

const debut = `__Secure-${PREFIXE_COOKIE}.`
export const COOKIE_DEFI = debut + 'two_factor'
export const COOKIE_SESSION = debut + 'session_token'
const cookiesAdmis = new Set([COOKIE_SESSION, COOKIE_DEFI, debut + 'dont_remember'])

function lireEntree(texte) {
  const position = texte.indexOf('=')
  if (position < 1) return null
  return [texte.slice(0, position).trim(), texte.slice(position + 1).trim()]
}

export function lireCookie(headers, nom) {
  const valeurs = (headers.get('cookie') ?? '').split(';')
    .map(lireEntree).filter(entree => entree?.[0] === nom)
  return valeurs.length === 1 && valeurs[0][1] ? valeurs[0][1] : null
}

export function headersPourBetterAuth(headers, { sansSession = false } = {}) {
  const propres = new Headers()
  const origine = headers.get('origin')
  if (origine) propres.set('origin', origine)
  const valeurs = [...cookiesAdmis].filter(nom => !sansSession || nom !== COOKIE_SESSION)
    .map(nom => [nom, lireCookie(headers, nom)])
    .filter(([, valeur]) => valeur).map(([nom, valeur]) => `${nom}=${valeur}`)
  if (valeurs.length) propres.set('cookie', valeurs.join('; '))
  return propres
}

export function cookiesReponse(reponse, cookieExclu) {
  return reponse.headers.getSetCookie().filter(texte => {
    const [paire, ...attributs] = texte.split(';')
    const entree = lireEntree(paire)
    const options = attributs.map(attribut => attribut.trim().toLowerCase())
    return entree && entree[0] !== cookieExclu && cookiesAdmis.has(entree[0]) &&
      options.includes('secure') && options.includes('httponly') &&
      options.includes('path=/') && options.includes('samesite=lax') &&
      options.every(attribut => !/^domain\s*=/.test(attribut))
  })
}

export function lireCookieEmis(reponse, nom) {
  const correspondances = cookiesReponse(reponse).map(texte => lireEntree(texte.split(';', 1)[0]))
    .filter(entree => entree?.[0] === nom)
  return correspondances.at(-1)?.[1] || null
}

export function expirerCookieAuth(nom) {
  return `${nom}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`
}

export function expirerCookiesAuth() {
  return [...cookiesAdmis].map(expirerCookieAuth)
}

export function sessionEmiseEnHeaders(reponse, origine) {
  const valeur = lireCookieEmis(reponse, COOKIE_SESSION)
  return valeur ? new Headers({ cookie: `${COOKIE_SESSION}=${valeur}`, origin: origine }) : null
}
