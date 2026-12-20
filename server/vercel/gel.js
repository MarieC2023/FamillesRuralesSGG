import { dansTransaction } from '../auth/transaction.js'

export const CLE_GEL_PREVIEW = 5098016
const refus = () => Response.json({ erreur: 'ECRITURES_SUSPENDUES' },
  { status: 503, headers: { 'cache-control': 'no-store' } })

// Le pool est distinct du pool métier. Le verrou transactionnel reste compatible
// avec un pooler en mode transaction et couvre toute la promesse de la mutation.
export function creerGelPostgres({ pool, revision, deploiement }) {
  if (!/^[a-f0-9]{40}$/.test(revision) || !/^dpl_[a-z\d]{1,80}$/i.test(deploiement)) {
    throw new TypeError('DEPLOIEMENT_PREVIEW_INVALIDE')
  }
  return async (executer, enLectureSeule = refus) => {
    let admise = false
    let resultat
    try {
      resultat = await dansTransaction(pool, async client => {
        await client.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED')
        const { rows: [verrou] } = await client.query(
          'SELECT pg_catalog.pg_try_advisory_xact_lock_shared($1::bigint) AS acquis', [CLE_GEL_PREVIEW])
        if (verrou?.acquis !== true) return
        const { rows: [etat] } = await client.query(
          'SELECT revision, deploiement FROM app_preview.admission WHERE singleton AND ouvert')
        if (etat?.revision !== revision || etat.deploiement !== deploiement) return
        admise = true
        return executer()
      })
    } catch {
      // Après admission, un résultat inconnu exige une relecture métier à l’origine.
      if (admise) return Response.json({ erreur: 'ECRITURE_A_RECONCILIER' },
        { status: 503, headers: { 'cache-control': 'no-store' } })
    }
    return admise ? resultat : enLectureSeule()
  }
}
