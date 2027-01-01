import { betterAuth } from 'better-auth'
import { lireConfiguration, optionsBetterAuth } from '../../server/auth/configuration.js'

export function creerPortSqlPostgresJs(solveur) {
  function executer(connexion, texte, valeurs = []) {
    const requete = connexion.unsafe(texte, valeurs, { prepare: false })
    return Promise.resolve(valeurs.length ? requete : requete.simple())
      .then(rows => ({ rows, rowCount: rows.count, command: rows.command }))
  }

  let fermeture
  function fermer() {
    fermeture ??= solveur.end({ timeout: 0 })
    return fermeture
  }

  return {
    query: (texte, valeurs) => executer(solveur, texte, valeurs),
    async connect() {
      const reservee = await solveur.reserve()
      let liberee = false
      return {
        query: (texte, valeurs) => executer(reservee, texte, valeurs),
        release(erreurAnnulation) {
          if (liberee) return
          liberee = true
          // Une connexion dont l’annulation a échoué ne retourne pas dans le pool.
          if (erreurAnnulation) void fermer().catch(() => {})
          else reservee.release()
        }
      }
    },
    end: fermer
  }
}

// Point d’entrée candidat explicite, réservé à la campagne isolée.
export function construireRuntimePostgresJs(env, { postgres, PostgresJSDialect }) {
  const config = lireConfiguration(env)
  const { host, port, database, user, password, ssl, max, connectionTimeoutMillis } = config.database
  const pilote = postgres({
    host, port, database, username: user, password, ssl, max,
    channel_binding: 'require', require_auth: 'scram-sha-256',
    connect_timeout: connectionTimeoutMillis / 1000, prepare: false, debug: false
  })
  const pool = creerPortSqlPostgresJs(pilote)
  const dialect = new PostgresJSDialect({ postgres: pilote })
  const auth = betterAuth(optionsBetterAuth({
    pool: { dialect, type: 'postgres', transaction: true },
    origine: config.origine, authSecret: config.authSecret
  }))
  return { auth, pool, config }
}
