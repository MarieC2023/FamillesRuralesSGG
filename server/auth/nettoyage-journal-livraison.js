import { dansTransaction } from './transaction.js'

export function creerPortNettoyageJournal(pool) {
  return (instant, revision = null) => dansTransaction(pool, async client => {
    await client.query("SET LOCAL statement_timeout = '4s'")
    const { rows: [bilan] } = await client.query(
      'SELECT * FROM app_auth.nettoyer_journal_livraison($1::timestamptz,$2::text)', [instant, revision]
    )
    if (!bilan || !/^[a-f0-9]{64}$/.test(bilan.revision) || !Number.isSafeInteger(bilan.eligibles) ||
        bilan.eligibles < 0 || bilan.eligibles > 100 || typeof bilan.suite !== 'boolean' ||
        bilan.supprimes !== (revision === null ? 0 : bilan.eligibles)) throw new Error('BILAN_JOURNAL_INVALIDE')
    return bilan
  })
}
