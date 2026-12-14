import { Buffer } from 'node:buffer'
import { betterAuth } from 'better-auth'
import { ORIGINE_RECETTE, optionsBetterAuth } from '../../server/auth/configuration.js'
import { lireOptionsNeonB } from '../recette/qualifier-neon-b.mjs'
import { creerPortSqlPostgresJs } from './runtime-postgres-js.js'

// Banc de qualification hors Vercel. L'origine logique sert uniquement aux requêtes HTTP en mémoire.
export function construireRuntimeQualificationNeonB({ directe, pooler, transport, config }, { postgres, PostgresJSDialect }) {
  if (!['direct','pooler'].includes(transport) || config?.origine !== ORIGINE_RECETTE ||
      typeof config.authSecret !== 'string' || Buffer.byteLength(config.authSecret) < 32) {
    throw new Error('RUNTIME_NEON_B_REFUSE')
  }
  const options = {
    direct:lireOptionsNeonB('service','direct',directe),
    pooler:lireOptionsNeonB('service','pooler',pooler)
  }
  const pilote = postgres(options[transport])
  const pool = creerPortSqlPostgresJs(pilote)
  const dialect = new PostgresJSDialect({ postgres:pilote })
  const auth = betterAuth(optionsBetterAuth({
    pool:{ dialect, type:'postgres', transaction:true },
    origine:config.origine, authSecret:config.authSecret
  }))
  return { auth,pool,config }
}
