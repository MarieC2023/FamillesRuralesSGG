const MAX_EVENEMENTS = 100

// Le pool doit utiliser le rôle dédié au journal des comptes.
export async function lireJournalComptes(pool, { limite = MAX_EVENEMENTS } = {}) {
  if (!Number.isSafeInteger(limite) || limite < 1 || limite > MAX_EVENEMENTS) {
    throw new Error('LIMITE_JOURNAL_INVALIDE')
  }
  const { rows } = await pool.query(`
    SELECT id, at, action, acteur, cible
    FROM app_journal.comptes
    ORDER BY at DESC, id
    LIMIT $1::integer
  `, [limite])
  return rows.map(({ id, at, action, acteur, cible }) => ({
    id, at: new Date(at).toISOString(), action, acteur, cible
  }))
}
