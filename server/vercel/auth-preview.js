import { Buffer } from 'node:buffer'
import { checkServerIdentity } from 'node:tls'
import { betterAuth } from 'better-auth'
import { optionsBetterAuth } from '../auth/configuration.js'
import { creerPointEntreeAuth } from '../auth/http.js'
import { creerPortSqlPostgresJs } from '../../scripts/auth/runtime-postgres-js.js'
import { originePreview } from './preview.js'

const refuse = () => new Error('CONFIGURATION_AUTH_PREVIEW_REFUSEE')
const motifDirect = /^ep-[a-z\d-]+\.c-\d+\.eu-central-1\.aws\.neon\.tech$/

function entier(valeur, min, max) {
  const nombre = typeof valeur === 'string' && /^\d+$/.test(valeur) ? Number(valeur) : NaN
  if (!Number.isSafeInteger(nombre) || nombre < min || nombre > max) throw refuse()
  return nombre
}

function secret(valeur) {
  if (typeof valeur !== 'string' || valeur.trim() !== valeur || Buffer.byteLength(valeur) < 32) throw refuse()
  return valeur
}

export function lireOptionsPostgresPreview(cible, transport, saisie, role = 'fr_recette_service') {
  if (role !== 'fr_recette_service' && (!['fr_recette_preparation', 'fr_recette_pdf', 'fr_recette_journal_lecteur', 'fr_recette_journal_purge'].includes(role) || transport !== 'pooler')) throw refuse()
  const { direct, pooler } = cible?.neon ?? {}
  if (!motifDirect.test(direct) || direct.includes('-pooler.') || pooler !== direct.replace('.', '-pooler.') ||
      !['direct', 'pooler'].includes(transport)) throw refuse()
  let uri
  try { uri = new URL(saisie) } catch { throw refuse() }
  if (uri.protocol !== 'postgresql:' || uri.hostname !== (transport === 'direct' ? direct : pooler) ||
      (uri.port && uri.port !== '5432') || uri.pathname !== '/neondb' || uri.hash ||
      uri.username !== role || !uri.password || uri.searchParams.size !== 2 ||
      uri.searchParams.get('sslmode') !== 'verify-full' || uri.searchParams.get('channel_binding') !== 'require') throw refuse()
  let password
  try { password = decodeURIComponent(uri.password) } catch { throw refuse() }
  if (!password || Array.from(password).some(caractere => caractere.charCodeAt(0) < 32)) throw refuse()
  return {
    host: uri.hostname, port: 5432, database: 'neondb', username: uri.username, password,
    ssl: { rejectUnauthorized: true, servername: uri.hostname, minVersion: 'TLSv1.2', checkServerIdentity },
    channel_binding: 'require', require_auth: 'scram-sha-256',
    connect_timeout: 5, max: 2, prepare: false, debug: false,
  }
}

export function preparerPortsAuthPreview({ env, cible, postgres, PostgresJSDialect, signalerConnexion }) {
  const origine = originePreview(env, cible)
  if (!origine || (!cible.identiteVercel && env.BETTER_AUTH_URL !== origine) ||
      typeof postgres !== 'function' || typeof PostgresJSDialect !== 'function') throw refuse()
  const options = lireOptionsPostgresPreview(cible, 'pooler', env.DATABASE_URL)
  const authSecret = secret(env.BETTER_AUTH_SECRET)
  const limiteSecret = secret(env.AUTH_RATE_LIMIT_SECRET)
  const activation = env.AUTH_ACTIVATION_KEY
  if (authSecret === limiteSecret || !/^[a-f0-9]{64}$/.test(activation) ||
      [authSecret, limiteSecret].includes(activation)) throw refuse()
  const politique = nom => ({ max: entier(env['AUTH_' + nom + '_MAX'], 1, 100),
    secondes: entier(env['AUTH_' + nom + '_FENETRE_SECONDES'], 1, 3600) })
  const config = {
    origine, authSecret, limiteSecret, cleActivation: Buffer.from(activation, 'hex'),
    maxCompteurs: entier(env.AUTH_MAX_COMPTEURS, 128, 100000),
    fraicheurSecondes: entier(env.AUTH_FRAICHEUR_SECONDES, 30, 1800),
    totpIp: politique('TOTP_IP'), totpCompte: politique('TOTP_COMPTE'), recuperationIp: politique('RECUPERATION_IP'),
  }
  let runtime
  let gel
  function chargerRuntime() {
    if (!runtime) {
      const pilote = postgres({ ...options })
      const pool = creerPortSqlPostgresJs(pilote)
      const dialect = new PostgresJSDialect({ postgres: pilote })
      const auth = betterAuth(optionsBetterAuth({
        pool: { dialect, type: 'postgres', transaction: true }, origine, authSecret,
      }))
      runtime = { auth, pool, config }
    }
    return runtime
  }
  const traiter = creerPointEntreeAuth(env, chargerRuntime, {
    origine, environnementAutorise: courant => originePreview(courant, cible) === origine,
    signalerConnexion,
  })
  return {
    preparerAuth: () => ({ traiter, chargerRuntime }),
    ouvrirPoolGel: () => { gel ??= creerPortSqlPostgresJs(postgres({ ...options })); return gel },
  }
}
