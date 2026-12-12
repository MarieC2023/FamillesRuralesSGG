import { randomBytes } from 'node:crypto'

export function genererCodeSecoursAdminPlus() {
  return randomBytes(32).toString('base64url')
}

// postgres est le constructeur de la distribution strictement validée, injecté par l'outil local.
export function preparerConnecteurOperateur({ postgres, cibleApprouvee, verifierIdentite, lireIdentifiants }) {
  const cible = { ...cibleApprouvee }
  return async () => {
    if (cible.environnement !== 'recette' || cible.base !== 'neondb' || !cible.idCible ||
        typeof cible.hote !== 'string' || !/^[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/i.test(cible.hote) ||
        /-pooler\./i.test(cible.hote) || !cible.roleOperateur ||
        ['fr_recette_service', 'fr_recette_migration'].includes(cible.roleOperateur) ||
        !await verifierIdentite(cible.idCible)) throw new Error('CANAL_ADMIN_PLUS_REFUSE')

    const { password, ca } = await lireIdentifiants()
    const sql = postgres({
      host: cible.hote, port: 5432, database: cible.base, user: cible.roleOperateur, password,
      ssl: { rejectUnauthorized: true, servername: cible.hote, ...(ca ? { ca } : {}) },
      channel_binding: 'require', require_auth: 'scram-sha-256', connect_timeout: 5, max: 1,
      debug: false, onnotice() {}
    })
    let reservee
    async function fermer() {
      try { await reservee?.release() } finally { await sql.end({ timeout: 1 }) }
    }
    try {
      reservee = await sql.reserve()
      // Exiger une requête réussie sur la connexion réservée avant de la déclarer prête.
      const [controle] = await reservee.unsafe(`
        SELECT pg_catalog.current_setting('log_parameter_max_length') = '0'
           AND pg_catalog.current_setting('log_parameter_max_length_on_error') = '0' AS protege
      `).simple()
      if (controle?.protege !== true) throw new Error('JOURNALISATION_PARAMETRES_ACTIVE')
    } catch {
      await fermer().catch(() => {})
      throw new Error('CANAL_ADMIN_PLUS_REFUSE')
    }
    return {
      async fermer() { await fermer() },
      attestation: { hote: cible.hote, idCible: cible.idCible, tls: 'verify-full',
        authentification: 'SCRAM-SHA-256-PLUS', identiteOperateurVerifiee: true },
      client: {
        async query(texte, valeurs) {
          const requete = reservee.unsafe(texte, valeurs ?? [], { prepare: false })
          const rows = valeurs?.length ? await requete : await requete.simple()
          return { rows, rowCount: rows.count }
        }
      }
    }
  }
}

export async function reconcilierOperationAdminPlus(ouvrir, cible, operationId) {
  if (typeof operationId !== 'string' ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(operationId)) {
    throw new Error('REFERENCE_ADMIN_PLUS_INVALIDE')
  }
  const { client, attestation, fermer } = await ouvrir()
  try {
    await client.query('BEGIN READ ONLY')
    const { rows: [contexte] } = await client.query('SELECT current_database() AS base, current_user AS role, session_user AS origine')
    if (attestation.idCible !== cible.idCible || attestation.hote !== cible.hote ||
        attestation.tls !== 'verify-full' || attestation.authentification !== 'SCRAM-SHA-256-PLUS' ||
        attestation.identiteOperateurVerifiee !== true || contexte?.base !== cible.base ||
        contexte?.role !== cible.roleOperateur || contexte?.role !== contexte?.origine) {
      throw new Error('CANAL_ADMIN_PLUS_REFUSE')
    }
    const { rows } = await client.query(`
      SELECT $1::uuid AS operation_id, cible_id, action, resultat
      FROM app_operateur.issue($1::uuid)
    `, [operationId])
    return rows[0] ?? null
  } catch {
    throw new Error('RECONCILIATION_ADMIN_PLUS_INDISPONIBLE')
  } finally {
    try { await client.query('ROLLBACK') } finally { await fermer() }
  }
}
