import { randomUUID } from 'node:crypto'
import { dansTransaction } from '../auth/transaction.js'

export function creerAdmissionPdfLivraison({ pool, deploiement }) {
  if (typeof pool?.connect !== 'function' || !/^dpl_[a-zA-Z0-9]{10,64}$/.test(deploiement ?? '')) {
    throw new Error('ADMISSION_PDF_INDISPONIBLE')
  }
  async function requete(sql, parametres) {
    return dansTransaction(pool, async client => {
      await client.query("SET LOCAL statement_timeout = '3000ms'")
      await client.query("SET LOCAL lock_timeout = '500ms'")
      const { rows } = await client.query(sql, parametres)
      return rows[0]?.ok === true
    })
  }
  return async (court, executer) => {
    const reservation = randomUUID()
    if (!await requete('SELECT app_pdf_livraison.reserver($1,$2::uuid,$3) AS ok', [deploiement, reservation, court])) {
      throw new Error('ADMISSION_PDF_REFUSEE')
    }
    let fini = false
    let resultat
    let echec
    try {
      resultat = await executer(() => { fini = true })
    } catch (erreur) {
      echec = { erreur }
    }
    if (fini && !await requete('SELECT app_pdf_livraison.liberer($1,$2::uuid) AS ok', [deploiement, reservation])) {
      throw new Error('ADMISSION_PDF_A_RECONCILIER')
    }
    if (echec) throw echec.erreur
    return resultat
  }
}
