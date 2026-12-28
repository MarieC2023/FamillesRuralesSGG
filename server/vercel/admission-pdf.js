import { randomUUID } from 'node:crypto'
import { dansTransaction } from '../auth/transaction.js'

export function creerAdmissionPdfPostgres({ pool, revision, deploiement }) {
  if (typeof pool?.connect !== 'function' || !/^[a-f0-9]{40}$/.test(revision ?? '') ||
      !/^dpl_[a-zA-Z0-9]{10,64}$/.test(deploiement ?? '')) {
    throw new Error('ADMISSION_PDF_INDISPONIBLE')
  }
  const requete = (sql, args) => dansTransaction(pool, async client => {
    await client.query("SET LOCAL statement_timeout = '3000ms'")
    await client.query("SET LOCAL lock_timeout = '500ms'")
    return client.query(sql, args)
  })
  async function liberer(reservation) {
    const { rows } = await requete(
      'SELECT app_pdf_qualification.liberer($1,$2,$3::uuid) AS liberee',
      [revision, deploiement, reservation]
    )
    if (rows[0]?.liberee !== true) throw new Error('ADMISSION_PDF_A_RECONCILIER')
  }
  return async ({ action, expiration }, executer) => {
    const reservation = randomUUID()
    const { rows } = await requete(
      'SELECT app_pdf_qualification.reserver($1,$2,$3,$4::uuid,$5::timestamptz) AS acquis',
      [revision, deploiement, action, reservation, new Date(expiration).toISOString()]
    )
    if (rows[0]?.acquis !== true) throw new Error('ADMISSION_PDF_REFUSEE')
    let finConfirmee = false
    try {
      return await executer(() => { finConfirmee = true })
    } finally {
      // Une échéance sert au diagnostic, elle n'autorise jamais la reprise du créneau.
      if (finConfirmee) await liberer(reservation)
    }
  }
}
