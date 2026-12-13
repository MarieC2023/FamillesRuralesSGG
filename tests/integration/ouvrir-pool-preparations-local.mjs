import assert from 'node:assert/strict'
import pg from 'pg'

export function ouvrirPoolPostgresLocal(user = 'fr_recette_preparation', { schemaAuth = false } = {}) {
  const port = Number(process.env.FR_PREPARATIONS_PG_PORT)
  assert(Number.isInteger(port) && port > 1024 && port <= 65535)
  assert(['fr_recette_preparation', 'fr_recette_service', 'fr_recette_alertes', 'postgres'].includes(user))
  const password = user === 'postgres' ? process.env.FR_PG_AUDIT_LOCAL_FIXTURE : process.env.FR_PREPARATIONS_PG_FIXTURE
  assert(password, 'Configurer uniquement le mot de passe de la fixture locale')
  return new pg.Pool({ host:'127.0.0.1', port, user,
    database:'neondb', password, connectionTimeoutMillis:1500, max:2,
    options: schemaAuth ? '-c search_path=app_auth,pg_catalog' : undefined })
}
