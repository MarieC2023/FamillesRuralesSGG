import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cibleNeonB, lireOptionsNeonB } from './qualifier-neon-b.mjs'

const empreinteSql = 'bde28132fbb25e6324e9476f8c1ab7a90bfcb22cebadcfd8ad5f67ba247d03e0'
const empreintePilote = '95e10fc6f1f581cab179fda1fe50eec396d92d9b23b1e537122e8b1ab456a3f3'
const fichierSql = new URL('../../db/propositions/neon-b-amorcage.sql', import.meta.url)
const dossierPilote = join(tmpdir(), 'familles-rurales-prototypes-38c20f09', 'scram', 'node_modules', 'postgres')

const contexte = `
  SELECT current_database() = 'neondb' AND current_user = 'neondb_owner'
    AND session_user = current_user AND current_setting('server_version_num')::integer / 10000 = 18
    AND NOT pg_is_in_recovery() AS cible,
    r.rolcanlogin AND r.rolcreaterole AND NOT r.rolsuper AND d.datdba = r.oid
    AND current_setting('transaction_read_only') = 'off'
    AND has_database_privilege(r.oid, d.oid, 'CREATE')
    AND has_schema_privilege(r.oid, 'public', 'CREATE') AS autorite,
    NOT EXISTS (SELECT 1 FROM pg_roles WHERE left(rolname, 11) = 'fr_recette_')
    AND NOT EXISTS (SELECT 1 FROM pg_namespace
      WHERE nspname NOT IN ('pg_catalog', 'pg_toast', 'public', 'information_schema'))
    AND NOT EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace)
    AND NOT EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace = 'public'::regnamespace)
    AND NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace)
    AND NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname <> 'plpgsql')
    AND NOT EXISTS (SELECT 1 FROM pg_event_trigger)
    AND NOT EXISTS (SELECT 1 FROM pg_largeobject_metadata) AS vide
  FROM pg_database d JOIN pg_roles r ON r.rolname = current_user
  WHERE d.datname = current_database()
`

const matrice = `
  WITH roles AS (
    SELECT * FROM pg_roles WHERE rolname IN
    ('fr_recette_migration','fr_recette_service','fr_recette_preparation','fr_recette_alertes')
  ), schema_auth AS (SELECT * FROM pg_namespace WHERE nspname = 'app_auth')
  SELECT
    (SELECT count(*) FROM roles) = 4
    AND NOT EXISTS (
      SELECT 1 FROM roles r
      WHERE NOT r.rolcanlogin OR NOT r.rolinherit OR r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
        OR r.rolreplication OR r.rolbypassrls
        OR NOT has_database_privilege(r.oid, current_database(), 'CONNECT')
        OR has_database_privilege(r.oid, current_database(), 'CREATE, TEMPORARY, CONNECT WITH GRANT OPTION')
        OR EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid)
        OR EXISTS (
          SELECT 1 FROM pg_auth_members m WHERE m.roleid = r.oid
          AND (m.member <> session_user::regrole OR m.inherit_option
            OR (m.set_option AND r.rolname <> 'fr_recette_migration'))
        )
        OR EXISTS (SELECT 1 FROM pg_namespace n WHERE has_schema_privilege(r.oid, n.oid, 'CREATE')
          AND NOT (r.rolname = 'fr_recette_migration' AND n.nspname = 'app_auth'))
    ) AS roles_limites,
    pg_has_role(session_user, 'fr_recette_migration', 'SET')
      AND NOT pg_has_role(session_user, 'fr_recette_migration', 'USAGE') AS transfert_limite,
    EXISTS (SELECT 1 FROM schema_auth n WHERE n.nspowner = 'fr_recette_migration'::regrole
      AND NOT EXISTS (SELECT 1 FROM aclexplode(n.nspacl) a WHERE a.grantee <> n.nspowner)
      AND NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = n.oid)
      AND NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = n.oid)
      AND NOT EXISTS (SELECT 1 FROM roles r WHERE r.oid <> n.nspowner
        AND has_schema_privilege(r.oid, n.oid, 'USAGE'))) AS schema_limite,
    NOT EXISTS (SELECT 1 FROM pg_database d CROSS JOIN LATERAL aclexplode(d.datacl) a
      WHERE d.datname = current_database() AND a.grantee = 0)
    AND NOT EXISTS (SELECT 1 FROM pg_namespace n
      CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) a
      WHERE n.nspname = 'public' AND a.grantee = 0 AND a.privilege_type = 'CREATE') AS public_limite,
    EXISTS (SELECT 1 FROM pg_db_role_setting s JOIN pg_database d ON d.oid = s.setdatabase
      WHERE d.datname = current_database() AND s.setrole = 'fr_recette_service'::regrole
      AND s.setconfig = ARRAY['search_path=app_auth, pg_catalog']) AS service_limite
`

class RefusAmorcage extends Error {}

function exiger(condition, statut) {
  if (!condition) throw new RefusAmorcage(statut)
}

function corpsVerifie(source) {
  const canonique = source.replace(/\r\n/g, '\n')
  exiger(createHash('sha256').update(canonique).digest('hex') === empreinteSql, 'EMPREINTE_SQL_INATTENDUE')
  // La transaction externe englobe le SQL approuvé et sa matrice de contrôle.
  return canonique.replace('\nBEGIN;\n','\n').slice(0, -'COMMIT;\n'.length)
}

async function verifierPilote() {
  const sources = await readdir(join(dossierPilote, 'src'))
  const hash = createHash('sha256')
  for (const nom of ['package.json', ...sources.sort().map(nom => 'src/' + nom)]) {
    hash.update(nom + '\0')
    hash.update(await readFile(join(dossierPilote, nom)))
    hash.update('\0')
  }
  exiger(hash.digest('hex') === empreintePilote, 'EMPREINTE_PILOTE_INATTENDUE')
}

function matriceValide(droits) {
  return droits?.roles_limites === true && droits?.transfert_limite === true && droits?.schema_limite === true &&
    droits?.public_limite === true && droits?.service_limite === true
}

function diagnostic(erreur) {
  if (erreur instanceof RefusAmorcage) return erreur.message
  const codes = {
    '28P01':'ACCES_REFUSE', '28000':'ACCES_REFUSE', '42501':'PRIVILEGE_REFUSE',
    '57014':'DELAI_DEPASSE', '55P03':'VERROU_INDISPONIBLE',
    'CHANNEL_BINDING_REQUIRED':'SCRAM_PLUS_REFUSE',
    'AUTH_TYPE_NOT_ALLOWED':'AUTHENTIFICATION_REFUSEE', 'AUTH_TYPE_NOT_IMPLEMENTED':'AUTHENTIFICATION_REFUSEE',
    'SASL_SIGNATURE_MISMATCH':'SIGNATURE_SERVEUR_REFUSEE',
    'ERR_TLS_CERT_ALTNAME_INVALID':'NOM_CERTIFICAT_REFUSE', 'CERT_HAS_EXPIRED':'CERTIFICAT_EXPIRE',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE':'CERTIFICAT_REFUSE', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY':'CERTIFICAT_REFUSE',
    'DEPTH_ZERO_SELF_SIGNED_CERT':'CERTIFICAT_REFUSE', 'SELF_SIGNED_CERT_IN_CHAIN':'CERTIFICAT_REFUSE',
    'ECONNRESET':'CONNEXION_INTERROMPUE', 'CONNECT_TIMEOUT':'DELAI_CONNEXION_DEPASSE'
  }
  return Object.hasOwn(codes, erreur?.code) ? codes[erreur.code] : 'ECHEC_EXPURGE'
}

export async function amorcerNeonB({ uri, lireSql, chargerPilote, journal = () => {} }) {
  let phase = 'EMPREINTES'
  let pilote
  let connexion
  let transaction = false
  let sqlTente = false
  let commitTente = false
  let commitConfirme = false
  let resultat = false
  try {
    const corps = corpsVerifie(await lireSql())
    const postgres = await chargerPilote()
    journal(phase, 'OK')
    phase = 'PREFLIGHT_URI'
    // Le même validateur que le lanceur hors réseau, limité au rôle d'autorité en direct.
    let options
    try { options = lireOptionsNeonB('autorite', 'direct', uri) }
    catch (erreur) {
      // Le validateur peut décrire la position d'un caractère. Le mode connecté se limite au statut.
      const statut = erreur?.message?.split(' ')[0]
      exiger(false, ['URI_ABSENTE','URI_CARACTERE_INTERDIT','URI_FORMAT_INVALIDE','CIBLE_NEON_B_REFUSEE',
        'ROLE_OU_ACCES_INATTENDU','PARAMETRES_TLS_OU_PLUS_INATTENDUS','ENCODAGE_ACCES_INVALIDE'].includes(statut)
        ? statut : 'URI_REFUSEE')
    }
    journal(phase, 'OK')
    phase = 'CONNEXION_TLS_PLUS'
    pilote = postgres({ ...options, max:1, onnotice:false })
    connexion = await pilote.reserve()
    const executer = sql => connexion.unsafe(sql).simple()
    await executer('BEGIN')
    transaction = true
    journal(phase, 'OK')
    phase = 'CIBLE_VACUITE_DROITS'
    await executer("SET LOCAL search_path TO pg_catalog, pg_temp; SET LOCAL statement_timeout TO '15s'; SET LOCAL lock_timeout TO '3s'; SET LOCAL idle_in_transaction_session_timeout TO '30s'; SET LOCAL createrole_self_grant TO ''")
    const [verrou] = await executer('SELECT pg_try_advisory_xact_lock(46821, 20261213) AS acquis')
    exiger(verrou?.acquis === true, 'AUTRE_AMORCAGE_EN_COURS')
    const [initial] = await executer(contexte)
    exiger(initial?.cible === true, 'CONTEXTE_SERVEUR_REFUSE')
    exiger(initial?.autorite === true, 'AUTORITE_INITIALE_REFUSEE')
    exiger(initial?.vide === true, 'CIBLE_NON_VIDE')
    journal(phase, 'OK')
    phase = 'AMORCAGE_SQL'
    await executer("SET LOCAL fr.neon_b_projet_atteste TO '" + cibleNeonB.idProjet + "'")
    sqlTente = true
    await executer(corps)
    journal(phase, 'OK_DANS_TRANSACTION')
    phase = 'MATRICE'
    const [droits] = await executer(matrice)
    exiger(matriceValide(droits), 'MATRICE_AMORCAGE_REFUSEE')
    journal(phase, 'OK_DANS_TRANSACTION')
    phase = 'COMMIT'
    commitTente = true
    const confirmation = await executer('COMMIT')
    exiger(confirmation?.command === 'COMMIT', 'COMMIT_NON_CONFIRME')
    commitConfirme = true
    transaction = false
    journal(phase, 'OK')
    phase = 'MATRICE_APRES_COMMIT'
    const [confirme] = await executer(matrice)
    exiger(matriceValide(confirme), 'MATRICE_APRES_COMMIT_REFUSEE')
    journal(phase, 'OK')
    resultat = true
  } catch (erreur) {
    journal(phase, diagnostic(erreur))
    if (commitConfirme) journal('ETAT', 'COMMIT_CONFIRME_VERIFICATION_INCOMPLETE')
    else if (commitTente) journal('ETAT', 'COMMIT_INCERTAIN_A_RECONCILIER')
    else if (transaction) {
      try {
        const annulation = await connexion.unsafe('ROLLBACK').simple()
        exiger(annulation?.command === 'ROLLBACK', 'ROLLBACK_NON_CONFIRME')
        transaction = false
        journal('ETAT', sqlTente ? 'TRANSACTION_ANNULEE' : 'AUCUN_SQL_AMORCAGE')
      } catch {
        journal('ETAT', sqlTente ? 'ETAT_A_RECONCILIER' : 'AUCUN_SQL_AMORCAGE')
      }
    } else journal('ETAT', 'AUCUN_SQL_AMORCAGE')
  } finally {
    try {
      if (!transaction) connexion?.release()
      await pilote?.end({ timeout:2 })
    } catch {
      journal('FERMETURE', 'A_VERIFIER')
      resultat = false
    }
  }
  return resultat
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv.length === 3 && process.argv[2]
  const journal = (...champs) => console.log('NEON_B DIRECT', ...champs)
  const lireSql = () => readFile(fichierSql, 'utf8')
  if (mode === '--verifier-amorcage') {
    try {
      corpsVerifie(await lireSql())
      await verifierPilote()
      journal('EMPREINTES', 'OK_HORS_RESEAU')
    } catch (erreur) {
      journal('EMPREINTES', diagnostic(erreur))
      process.exitCode = 1
    }
  } else if (mode === '--amorcage-neon-b-odd-king-71032936') {
    const uri = process.env.FR_NEON_B_DIRECT
    delete process.env.FR_NEON_B_DIRECT
    const ok = await amorcerNeonB({ uri, journal, lireSql, async chargerPilote() {
      await verifierPilote()
      return (await import(pathToFileURL(join(dossierPilote,'src','index.js')).href)).default
    } })
    journal('PASSAGE', ok ? 'OK' : 'ARRET_NE_PAS_RELANCER')
    if (!ok) process.exitCode = 1
  } else {
    journal('LANCEUR', 'MODE_REFUSE')
    process.exitCode = 1
  }
}
