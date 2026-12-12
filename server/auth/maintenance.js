import { dansTransaction } from './transaction.js'

const LIMITE_MAX = 100

// Connexion de maintenance dédiée. La fonction ne se raccorde pas au service HTTP.
export async function purgerJournalSecurite(pool, { maintenant, limite = LIMITE_MAX }) {
  const borne = typeof maintenant === 'string' ? new Date(maintenant) : null
  const normalisee = borne && Number.isFinite(borne.getTime()) ? borne.toISOString() : null
  if (!normalisee || (maintenant !== normalisee && maintenant !== normalisee.replace(/\.000Z$/, 'Z')) ||
      !Number.isSafeInteger(limite) || limite < 1 || limite > LIMITE_MAX) {
    throw new Error('PURGE_SECURITE_PARAMETRES_INVALIDES')
  }

  return dansTransaction(pool, async client => {
    await client.query("SET LOCAL statement_timeout = '4s'")
    const { rows: [verrou] } = await client.query('SELECT pg_catalog.pg_try_advisory_xact_lock(46821, 90) AS disponible')
    if (!verrou?.disponible) return { supprimes: 0, suite: true, occupe: true }
    const { rowCount } = await client.query(`
      WITH candidats AS (
        SELECT id FROM app_auth.journal_securite
        WHERE (enregistre_le AT TIME ZONE 'UTC') + interval '3 months'
              <= ($1::timestamptz AT TIME ZONE 'UTC')
        ORDER BY enregistre_le, id
        LIMIT $2::integer
      )
      DELETE FROM app_auth.journal_securite WHERE id IN (SELECT id FROM candidats)
    `, [normalisee, limite])
    return { supprimes: rowCount, suite: rowCount === limite, occupe: false }
  })
}
