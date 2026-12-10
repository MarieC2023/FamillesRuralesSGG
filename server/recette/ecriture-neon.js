import { randomUUID } from 'node:crypto'
import { verifier } from './sonde.js'

// Les deux clients sont déjà authentifiés et seront fermés par la sonde.
export async function verifierEcritureAnnulee(ecriture, lecture) {
  const id = randomUUID()
  const identifiant = `sonde-lot-03:${id}`
  const valeurs = [id, identifiant]
  const presence = `
    SELECT EXISTS (
      SELECT 1 FROM app_auth.verification WHERE id = $1 AND identifier = $2
    ) AS presente
  `

  try {
    await ecriture.query('BEGIN')
    await ecriture.query("SET LOCAL statement_timeout = '4s'")
    await ecriture.query("SET LOCAL lock_timeout = '2s'")
    const { rows: [session] } = await ecriture.query(`
      SELECT current_database() = 'neondb' AND current_user = 'fr_recette_service'
             AND session_user = current_user AND current_schema() = 'app_auth' AS conforme
    `)
    verifier(session?.conforme, 'CONTEXTE_ECRITURE_NEON_INATTENDU')
    const insertion = await ecriture.query(`
      INSERT INTO app_auth.verification (id, identifier, value, "expiresAt")
      VALUES ($1, $2, 'sonde-synthetique', CURRENT_TIMESTAMP + INTERVAL '1 minute')
    `, valeurs)
    verifier(insertion.rowCount === 1, 'INSERTION_NEON_NON_VERIFIEE')
    const { rows: [avant] } = await ecriture.query(presence, valeurs)
    verifier(avant?.presente === true, 'LECTURE_TRANSACTION_NEON_ECHOUEE')
  } finally {
    await ecriture.query('ROLLBACK')
  }

  // La seconde connexion observe l'état après le ROLLBACK dans une nouvelle transaction.
  const { rows: [apres] } = await lecture.query(presence, valeurs)
  verifier(apres?.presente === false, 'ANNULATION_NEON_NON_VERIFIEE')
  return true
}
