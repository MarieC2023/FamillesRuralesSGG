import { createHash } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { checkServerIdentity } from 'node:tls'
import { twoFactor, username } from 'better-auth/plugins'
import { DUREE_DEFI_SECONDES, DUREE_SESSION_SECONDES, plafonnerSession } from './limites.js'

export const ORIGINE_RECETTE = 'https://familles-rurales-sgg-git-develop-maries-projects-c8af82d2.vercel.app'
export const PREFIXE_COOKIE = 'fr-admin'
const EMPREINTE_HOTE_RECETTE = '315e2287f265000e2134159013fd410e1289caab1c427324f5d26a25404afd55'

export function environnementRecette(env) {
  return env.APP_ENV === 'recette' && env.VERCEL_ENV === 'preview' &&
    env.VERCEL_GIT_COMMIT_REF === 'develop' && env.VERCEL_REGION === 'fra1'
}

function erreurConfiguration() {
  return new Error('CONFIGURATION_AUTH_INCOMPLETE')
}

function secret(candidat) {
  if (typeof candidat !== 'string' || Buffer.byteLength(candidat) < 32 || candidat !== candidat.trim()) {
    throw erreurConfiguration()
  }
  return candidat
}

function entier(candidat, min, max) {
  if (typeof candidat !== 'string' || !/^\d+$/.test(candidat)) return null
  const valeur = Number(candidat)
  return Number.isSafeInteger(valeur) && valeur >= min && valeur <= max ? valeur : null
}

function politique(env, prefixe) {
  const max = entier(env[`AUTH_${prefixe}_MAX`], 1, 100)
  const secondes = entier(env[`AUTH_${prefixe}_FENETRE_SECONDES`], 1, 3600)
  return max && secondes ? { max, secondes } : null
}

export function lireConfiguration(env) {
  if (!environnementRecette(env) || env.BETTER_AUTH_URL !== ORIGINE_RECETTE) throw erreurConfiguration()
  const authSecret = secret(env.BETTER_AUTH_SECRET)
  const limiteSecret = secret(env.AUTH_RATE_LIMIT_SECRET)
  const maxCompteurs = entier(env.AUTH_MAX_COMPTEURS, 128, 100000)
  if (authSecret === limiteSecret || !maxCompteurs) throw erreurConfiguration()
  const configurationActivation = env.AUTH_ACTIVATION_KEY
  if (configurationActivation !== undefined &&
      (!/^[0-9a-f]{64}$/.test(configurationActivation) || [authSecret, limiteSecret].includes(configurationActivation))) {
    throw erreurConfiguration()
  }
  const cleActivation = configurationActivation && Buffer.from(configurationActivation, 'hex')

  let url
  try {
    url = new URL(env.DATABASE_URL)
  } catch {
    throw erreurConfiguration()
  }
  const direct = url.hostname.replace(/-pooler\./, '.')
  if (url.protocol !== 'postgresql:' || url.username !== 'fr_recette_service' || !url.password ||
      url.pathname !== '/neondb' || (url.port && url.port !== '5432') || url.hash ||
      url.hostname !== direct.replace('.', '-pooler.') ||
      createHash('sha256').update(direct).digest('hex') !== EMPREINTE_HOTE_RECETTE ||
      url.searchParams.size !== 2 || url.searchParams.get('sslmode') !== 'verify-full' ||
      url.searchParams.get('channel_binding') !== 'require') throw erreurConfiguration()

  return {
    authSecret, limiteSecret, cleActivation, maxCompteurs, origine: ORIGINE_RECETTE,
    fraicheurSecondes: entier(env.AUTH_FRAICHEUR_SECONDES, 30, 1800),
    totpIp: politique(env, 'TOTP_IP'), totpCompte: politique(env, 'TOTP_COMPTE'),
    recuperationIp: politique(env, 'RECUPERATION_IP'),
    database: {
      host: url.hostname, port: 5432, database: 'neondb', user: 'fr_recette_service',
      password: decodeURIComponent(url.password),
      connectionTimeoutMillis: 5000, query_timeout: 8000, max: 2,
      ssl: { rejectUnauthorized: true, servername: url.hostname, minVersion: 'TLSv1.2', checkServerIdentity }
    }
  }
}

export function optionsBetterAuth({ pool, origine, authSecret }) {
  return {
    database: pool,
    baseURL: origine,
    basePath: '/api/auth',
    secret: authSecret,
    trustedOrigins: [origine],
    telemetry: { enabled: false },
    logger: { disabled: true },
    emailAndPassword: {
      enabled: true, disableSignUp: true,
      minPasswordLength: 8, maxPasswordLength: 128
    },
    disabledPaths: ['/sign-up/email', '/sign-in/email', '/forget-password', '/reset-password',
      '/two-factor/disable', '/two-factor/verify-backup-code'],
    session: { expiresIn: DUREE_SESSION_SECONDES, disableSessionRefresh: true, cookieCache: { enabled: false } },
    // Les compteurs persistants sont appliqués par le seul point d'entrée HTTP.
    rateLimit: { enabled: false },
    advanced: {
      useSecureCookies: true, cookiePrefix: PREFIXE_COOKIE,
      ipAddress: { disableIpTracking: true }, database: { generateId: 'uuid' }
    },
    databaseHooks: {
      session: { create: { before: async session => {
        const data = plafonnerSession(session)
        return data ? { data } : false
      } } }
    },
    plugins: [username(), twoFactor({
      skipVerificationOnEnable: false, twoFactorCookieMaxAge: DUREE_DEFI_SECONDES,
      backupCodeOptions: { storeBackupCodes: 'encrypted' }
    })]
  }
}
