import { lireOptionsNeonB } from './qualifier-neon-b.mjs'

const contexte = `
  SELECT pg_backend_pid() AS pid,
    current_database() = 'neondb' AND current_user = 'fr_recette_service'
      AND session_user = current_user AND current_setting('server_version_num')::integer / 10000 = 18
      AND NOT pg_is_in_recovery() AS cible,
    current_setting('transaction_read_only') = 'on' AS lecture_seule,
    current_schemas(false) = ARRAY['app_auth','pg_catalog']::name[]
      AND to_regclass('verification') IS NOT NULL
      AND to_regclass('verification') = to_regclass('app_auth.verification') AS resolution,
    has_schema_privilege(current_user, 'app_auth', 'USAGE')
      AND NOT has_schema_privilege(current_user, 'app_auth', 'CREATE, USAGE WITH GRANT OPTION')
      AND NOT has_schema_privilege(current_user, 'app_preparation', 'USAGE')
      AND NOT has_schema_privilege(current_user, 'app_alertes', 'USAGE')
      AND NOT has_database_privilege(current_user, current_database(), 'CREATE, TEMPORARY')
      AND NOT has_table_privilege(current_user, 'app_auth.journal_securite', 'SELECT')
      AND NOT has_table_privilege(current_user, 'app_auth."user"', 'DELETE') AS droits
`

class RefusSession extends Error {}

function exiger(condition, statut) {
  if (!condition) throw new RefusSession(statut)
}

function diagnostic(erreur) {
  if (erreur instanceof RefusSession) return erreur.message
  const codes = {
    '28P01':'ACCES_REFUSE', '28000':'ACCES_REFUSE', '42501':'DROITS_REFUSES', '57014':'DELAI_DEPASSE',
    CHANNEL_BINDING_REQUIRED:'SCRAM_PLUS_REFUSE', SASL_SIGNATURE_MISMATCH:'SIGNATURE_SERVEUR_REFUSEE',
    ERR_TLS_CERT_ALTNAME_INVALID:'NOM_CERTIFICAT_REFUSE', CERT_HAS_EXPIRED:'CERTIFICAT_EXPIRE',
    CONNECT_TIMEOUT:'DELAI_CONNEXION_DEPASSE'
  }
  return Object.hasOwn(codes,erreur?.code) ? codes[erreur.code] : 'ECHEC_EXPURGE'
}

// Point de passage du banc futur. Aucun lanceur connecté ne l'appelle à ce stade.
export async function verifierSessionsNeonB({ directe, pooler, postgres, journal = () => {} }) {
  let phase = 'PREFLIGHT_URI'
  try {
    const options = [
      ['DIRECT', lireOptionsNeonB('service','direct',directe)],
      ['POOLER', lireOptionsNeonB('service','pooler',pooler)]
    ]
    for (const [transport, connexion] of options) {
      phase = transport
      for (let passage = 1; passage <= 2; passage++) {
        const pool = postgres({ ...connexion, max:1, onnotice:false })
        try {
          const session = await pool.reserve()
          const executer = sql => session.unsafe(sql).simple()
          await executer('BEGIN READ ONLY')
          try {
            await executer("SET LOCAL statement_timeout TO '8s'")
            let backend
            for (let lecture = 0; lecture < 2; lecture++) {
              const [preuve] = await executer(contexte)
              exiger(preuve?.cible === true && preuve.lecture_seule === true, 'CONTEXTE_REFUSE')
              exiger(preuve.resolution === true, 'SEARCH_PATH_REFUSE')
              exiger(preuve.droits === true, 'DROITS_REFUSES')
              exiger(Number.isInteger(preuve.pid) && preuve.pid > 0 &&
                (backend === undefined || backend === preuve.pid), 'BACKEND_TRANSACTION_INATTENDU')
              backend = preuve.pid
            }
          } finally {
            const annulee = await executer('ROLLBACK')
            exiger(annulee?.command === 'ROLLBACK', 'ROLLBACK_NON_CONFIRME')
          }
          session.release()
        } finally { await pool.end({ timeout:2 }) }
        journal(transport, 'SESSION_' + passage, 'LECTURE_SEULE_OK')
      }
    }
    return true
  } catch (erreur) {
    // Le validateur d'URI connaît la position des caractères. Le journal de transport reste constant.
    journal(phase, phase === 'PREFLIGHT_URI' ? 'URI_REFUSEE' : diagnostic(erreur))
    return false
  }
}
