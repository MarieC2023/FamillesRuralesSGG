import { Buffer } from 'node:buffer'

export const DUREE_SESSION_SECONDES = 8 * 60 * 60
export const DUREE_DEFI_SECONDES = 10 * 60
export const DUREE_RECUPERATION_SECONDES = 30 * 60
export const ROUTE_AUTH = /^\/api\/(?:auth|admin\/comptes)(?:\/|$)/
export const MAX_CORPS_OCTETS = 4096
export const MAX_MOT_DE_PASSE_OCTETS = 128

export function motDePasseValide(valeur) {
  return typeof valeur === 'string' && valeur.length >= 8 && Buffer.byteLength(valeur) <= MAX_MOT_DE_PASSE_OCTETS
}

export { identifiantCanonique } from '../../shared/identifiant-compte.js'

export function plafonnerSession(session, maintenant = Date.now()) {
  if (session?.createdAt == null || session?.expiresAt == null) return false
  const ouverte = new Date(session.createdAt).getTime()
  const expire = new Date(session.expiresAt).getTime()
  const echeance = Math.min(expire, ouverte + DUREE_SESSION_SECONDES * 1000)
  if (!Number.isFinite(echeance) || ouverte > maintenant || echeance <= maintenant) return false
  return {
    ...session,
    expiresAt: new Date(echeance),
    ipAddress: null,
    userAgent: null
  }
}

export function sessionExisteDansLeDelai(session, maintenant = Date.now()) {
  if (session?.createdAt == null || session?.expiresAt == null) return false
  const ouverte = new Date(session?.createdAt).getTime()
  const expire = new Date(session?.expiresAt).getTime()
  return ouverte <= maintenant && maintenant < expire &&
    maintenant < ouverte + DUREE_SESSION_SECONDES * 1000
}
