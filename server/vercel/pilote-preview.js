import process from 'node:process'

export async function chargerPilotePreview() {
  if (process.versions.node.split('.')[0] !== '22') throw new Error('NODE_PREVIEW_NON_QUALIFIE')
  try {
    const [{ default: postgres }, { PostgresJSDialect }] = await Promise.all([
      import('postgres'), import('kysely-postgres-js'),
    ])
    if (typeof postgres !== 'function' || typeof PostgresJSDialect !== 'function') throw new Error('EXPORTS')
    return { postgres, PostgresJSDialect }
  } catch {
    throw new Error('PILOTE_POSTGRES_PREVIEW_INCOMPLET')
  }
}
