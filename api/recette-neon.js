import { createHash } from 'node:crypto'
import { env } from 'node:process'
import { checkServerIdentity } from 'node:tls'
import pg from 'pg'
import { sondeRecette, verifier } from '../server/recette/sonde.js'
import { verifierEcritureAnnulee } from '../server/recette/ecriture-neon.js'

const empreinteHoteDirect = '315e2287f265000e2134159013fd410e1289caab1c427324f5d26a25404afd55'

function connexionRecette() {
  verifier(env.DATABASE_URL?.trim(), 'DATABASE_URL_ABSENTE')
  const url = new URL(env.DATABASE_URL)
  const direct = url.hostname.replace(/-pooler\./, '.')
  const empreinte = createHash('sha256').update(direct).digest('hex')
  verifier(url.protocol === 'postgresql:' && url.username === 'fr_recette_service' &&
    url.password && url.pathname === '/neondb' && (!url.port || url.port === '5432') &&
    !url.hash && url.hostname === direct.replace('.', '-pooler.') &&
    empreinte === empreinteHoteDirect && url.searchParams.size === 2 &&
    url.searchParams.get('sslmode') === 'verify-full' &&
    url.searchParams.get('channel_binding') === 'require', 'DATABASE_URL_INATTENDUE')

  return {
    host: url.hostname, port: 5432, database: 'neondb', user: 'fr_recette_service',
    password: decodeURIComponent(url.password), enableChannelBinding: true,
    connectionTimeoutMillis: 5000, query_timeout: 5000,
    ssl: { rejectUnauthorized: true, servername: url.hostname,
      minVersion: 'TLSv1.2', checkServerIdentity }
  }
}

// Instrumentation du protocole pg 8.23.1 réservée à cette sonde temporaire.
class ClientSonde extends pg.Client {
  _handleAuthCleartextPassword() {
    this.connection.emit('error', new Error('AUTHENTIFICATION_REFUSEE'))
  }

  _handleAuthMD5Password() {
    this.connection.emit('error', new Error('AUTHENTIFICATION_REFUSEE'))
  }

  _handleAuthSASL(message) {
    const socket = this.connection.stream
    if (!socket.encrypted || !socket.authorized ||
        !message.mechanisms.includes('SCRAM-SHA-256-PLUS')) {
      this.connection.emit('error', new Error('TLS_OU_SCRAM_PLUS_REFUSE'))
      return
    }
    super._handleAuthSASL(message)
  }

  _handleAuthSASLFinal(message) {
    const plus = this.saslSession?.mechanism === 'SCRAM-SHA-256-PLUS'
    super._handleAuthSASLFinal(message)
    this.scramPlusVerifie = plus && this.saslSession === null
  }

  _handleReadyForQuery(message) {
    if (!this.scramPlusVerifie) {
      this.connection.emit('error', new Error('SCRAM_PLUS_NON_VERIFIE'))
      return
    }
    super._handleReadyForQuery(message)
  }
}

async function toutes(promesses) {
  const resultats = await Promise.allSettled(promesses)
  const erreur = resultats.find(resultat => resultat.status === 'rejected')
  if (erreur) throw erreur.reason
  return resultats.map(resultat => resultat.value)
}

export default sondeRecette(async () => {
  const pool = new pg.Pool({ ...connexionRecette(), Client: ClientSonde, max: 2 })
  let erreurInactive = false
  pool.on('error', () => { erreurInactive = true })
  const clients = []
  const backends = new Set()

  try {
    await toutes(Array.from({ length: 2 }, async () => { clients.push(await pool.connect()) }))
    for (let serie = 0; serie < 2; serie++) {
      try {
        await toutes(clients.map(client => client.query('BEGIN READ ONLY')))
        const resultats = await toutes(clients.map(client => client.query(`
          SELECT pg_backend_pid() AS pid,
                 current_database() = 'neondb' AND current_user = 'fr_recette_service'
                   AND session_user = current_user AS identite,
                 current_setting('search_path') = 'app_auth' AND current_schema() = 'app_auth'
                   AND (SELECT bool_and(
                     to_regclass(format('%I', t)) IS NOT NULL AND
                     to_regclass(format('%I', t)) = to_regclass(format('app_auth.%I', t))
                   ) FROM unnest(ARRAY['user','account','session','twoFactor','verification']) AS t)
                   AS schema,
                 NOT EXISTS (SELECT 1 FROM "user") AS table_vide
        `)))
        const pids = new Set()
        for (const { rows: [ligne] } of resultats) {
          verifier(ligne.identite && ligne.schema && ligne.table_vide, 'CONTROLE_NEON_ECHOUE')
          pids.add(ligne.pid)
          backends.add(ligne.pid)
        }
        verifier(pids.size === 2, 'BACKENDS_DISTINCTS_NON_VERIFIES')
      } finally {
        await toutes(clients.map(client => client.query('ROLLBACK')))
      }
    }
    const tls = [...new Set(clients.map(client => client.connection.stream.getProtocol()))]
    verifier(!erreurInactive && tls.every(version => /^TLSv1\.[23]$/.test(version)), 'CONTROLE_TLS_ECHOUE')
    const ecritureAnnulee = await verifierEcritureAnnulee(clients[0], clients[1])
    return { tls, scram: 'SCRAM-SHA-256-PLUS', transactions: 4, backends: backends.size, ecritureAnnulee }
  } finally {
    for (const client of clients) client.release(true)
    await pool.end()
  }
})
