import { Buffer } from 'node:buffer'
import { randomBytes } from 'node:crypto'

export function genererCodeSecoursAdminPlus() {
  return randomBytes(32).toString('base64url')
}

// postgres est le constructeur de la distribution strictement validée, injecté par l'outil local.
function preparerConnexionOperateur({ postgres, cibleApprouvee, verifierIdentite, lireIdentifiants }, requeteConfidentialite) {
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
    async function verifierConfidentialite() {
      const [controle] = await reservee.unsafe(requeteConfidentialite).simple()
      if (controle?.protege !== true) throw new Error('JOURNALISATION_PARAMETRES_ACTIVE')
    }
    try {
      reservee = await sql.reserve()
      // Exiger une requête réussie sur la connexion réservée avant de la déclarer prête.
      await verifierConfidentialite()
    } catch {
      await fermer().catch(() => {})
      throw new Error('CANAL_ADMIN_PLUS_REFUSE')
    }
    return {
      async fermer() { await fermer() },
      verifierConfidentialite,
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

const confidentialiteStricte = `
  SELECT pg_catalog.current_setting('log_parameter_max_length') = '0'
     AND pg_catalog.current_setting('log_parameter_max_length_on_error') = '0' AS protege
`

export function preparerConnecteurOperateur(options) {
  return preparerConnexionOperateur(options, confidentialiteStricte)
}

// Profil limité à l'amorçage Neon qualifié. Les paramètres sensibles restent
// liés par le protocole étendu et le corps SQL est celui déjà attesté.
export const confidentialiteAmorcageNeon = `
  SELECT CASE WHEN EXISTS (
    SELECT FROM pg_catalog.pg_proc AS p
    WHERE p.oid = pg_catalog.to_regprocedure('app_operateur.confidentialite_amorcage_neon()')
      AND p.prosecdef
      AND p.proowner = pg_catalog.to_regrole('neondb_owner')
      AND p.proconfig = ARRAY['search_path=pg_catalog, pg_temp']
      AND pg_catalog.md5(p.prosrc) = '9e4770d80b548f11e8dfd5cc931b3256'
      AND pg_catalog.has_function_privilege(current_user, p.oid, 'EXECUTE')
  ) THEN app_operateur.confidentialite_amorcage_neon() ELSE false END AS protege
`

const uuidOperateur = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function preparerAmorcageNeonOperateur(options) {
  const cible = { ...options.cibleApprouvee }
  const ouvrir = preparerConnexionOperateur(options, confidentialiteAmorcageNeon)
  return async ({ operationId, nom, identifiant, hachage, empreinte }) => {
    if (cible.roleOperateur !== 'fr_recette_operateur' || !uuidOperateur.test(operationId ?? '') ||
        typeof nom !== 'string' || nom.length < 1 || nom.length > 120 ||
        !/^[a-z0-9_.]{3,30}$/.test(identifiant ?? '') ||
        !/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(hachage ?? '') ||
        !Buffer.isBuffer(empreinte) || empreinte.length !== 32) throw new Error('SAISIE_ADMIN_PLUS_INVALIDE')
    const canal = await ouvrir()
    let soumise = false
    try {
      await canal.verifierConfidentialite()
      soumise = true
      const { rows } = await canal.client.query(`
        SELECT app_operateur.amorcer($1::uuid, $2::text, $3::text, $4::text, $5::bytea) AS id
      `, [operationId, nom, identifiant, hachage, empreinte])
      if (rows.length !== 1 || !uuidOperateur.test(rows[0]?.id ?? '')) throw new Error('AMORCAGE_NON_ATTESTE')
      return rows[0].id
    } catch {
      // Ne pas remonter le message du serveur, ni rejouer après une issue incertaine.
      if (!soumise) throw new Error('CANAL_ADMIN_PLUS_REFUSE')
      throw Object.assign(new Error('AMORCAGE_OPERATEUR_A_RECONCILIER'), { operationId })
    } finally {
      await canal.fermer().catch(() => {})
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
