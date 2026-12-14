import { createHash, randomBytes } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cibleNeonB, lireOptionsNeonB, verifierFichiersNeonB } from './qualifier-neon-b.mjs'

const roles = ['fr_recette_migration','fr_recette_service']
const migrations = [
  '001_app_auth.sql', '002_app_auth_integrite.sql', '003_app_auth_securite.sql',
  '004_preparations_documentaires.sql', '005_codes_activation.sql',
  '006_preuve_reauthentification.sql', '007_alertes_techniques.sql'
]
const cheminAvant = 'db/controles/neon-b-avant-001.sql'
const cheminSchemas = 'db/propositions/neon-b-schemas-qualification.sql'
const empreinteAvant = '4cbe2bf12d184b26cf33c92183a824160b6f0724b29afc03915ca9790c4dab1b'
const empreintePilote = '95e10fc6f1f581cab179fda1fe50eec396d92d9b23b1e537122e8b1ab456a3f3'
const piloteLocal = join(tmpdir(), 'familles-rurales-prototypes-38c20f09', 'scram', 'node_modules', 'postgres')

const etat = `
  SELECT rolname, rolcanlogin FROM pg_catalog.pg_roles
  WHERE rolname IN ('fr_recette_migration','fr_recette_service') ORDER BY rolname
`
const etatAmorcage = `
  SELECT
    EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'app_auth'
      AND nspowner = 'fr_recette_migration'::regrole)
    AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname NOT IN
      ('pg_catalog','pg_toast','information_schema','public','app_auth'))
    AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE relnamespace IN
      ('app_auth'::regnamespace,'public'::regnamespace))
    AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE pronamespace IN
      ('app_auth'::regnamespace,'public'::regnamespace))
    AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_type WHERE typnamespace IN
      ('app_auth'::regnamespace,'public'::regnamespace))
    AND EXISTS (SELECT 1 FROM pg_catalog.pg_roles r JOIN pg_catalog.pg_database d ON d.datdba = r.oid
      WHERE d.datname = current_database() AND r.rolname = current_user AND r.rolcreaterole
        AND NOT r.rolsuper AND pg_has_role(r.oid,'fr_recette_migration','SET')
        AND NOT pg_has_role(r.oid,'fr_recette_migration','USAGE'))
    AND (SELECT count(*) FROM pg_catalog.pg_roles WHERE rolname IN
      ('fr_recette_migration','fr_recette_service','fr_recette_preparation','fr_recette_alertes')) = 4
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_roles r WHERE rolname IN
      ('fr_recette_migration','fr_recette_service','fr_recette_preparation','fr_recette_alertes')
      AND (r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
        OR EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members m WHERE m.member = r.oid)
        OR NOT has_database_privilege(r.oid,current_database(),'CONNECT')
        OR has_database_privilege(r.oid,current_database(),'CREATE,TEMPORARY,CONNECT WITH GRANT OPTION'))
    ) AS conforme
`
const apres001 = `
  SELECT array_agg(c.relname::text ORDER BY c.relname::text COLLATE "C")
    = ARRAY['account','session','twoFactor','user','verification'] AS conforme
  FROM pg_catalog.pg_class c WHERE c.relnamespace = 'app_auth'::regnamespace
    AND c.relkind = 'r' AND c.relowner = 'fr_recette_migration'::regrole
`

class Refus extends Error {}

function exiger(condition, statut) {
  if (!condition) throw new Refus(statut)
}

function diagnostic(erreur) {
  if (erreur instanceof Refus) return erreur.message
  const codes = {
    '28P01':'ACCES_REFUSE', '28000':'ACCES_REFUSE', '42501':'PRIVILEGE_REFUSE',
    '57014':'DELAI_DEPASSE', '55P03':'VERROU_INDISPONIBLE',
    CHANNEL_BINDING_REQUIRED:'SCRAM_PLUS_REFUSE', SASL_SIGNATURE_MISMATCH:'SIGNATURE_SERVEUR_REFUSEE',
    ERR_TLS_CERT_ALTNAME_INVALID:'NOM_CERTIFICAT_REFUSE', CERT_HAS_EXPIRED:'CERTIFICAT_EXPIRE',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE:'CERTIFICAT_REFUSE', UNABLE_TO_GET_ISSUER_CERT_LOCALLY:'CERTIFICAT_REFUSE',
    DEPTH_ZERO_SELF_SIGNED_CERT:'CERTIFICAT_REFUSE', SELF_SIGNED_CERT_IN_CHAIN:'CERTIFICAT_REFUSE',
    ECONNRESET:'CONNEXION_INTERROMPUE', CONNECT_TIMEOUT:'DELAI_CONNEXION_DEPASSE'
  }
  return Object.hasOwn(codes,erreur?.code) ? codes[erreur.code] : 'ECHEC_EXPURGE'
}

const sha = texte => createHash('sha256').update(texte).digest('hex')

export async function verifierLotNeonB() {
  const sources = new Map()
  async function lire(chemin) {
    const texte = (await readFile(new URL('../../' + chemin,import.meta.url), 'utf8')).replace(/\r\n/g,'\n')
    sources.set(chemin,texte)
    return texte
  }
  try { await verifierFichiersNeonB({ lire }) }
  catch { throw new Refus('INVENTAIRE_SQL_REFUSE') }
  exiger(sha(await lire(cheminAvant)) === empreinteAvant, 'EMPREINTE_AVANT_001_REFUSEE')
  const hash = createHash('sha256')
  const fichiers = (await readdir(join(piloteLocal,'src'))).sort()
  for (const nom of ['package.json', ...fichiers.map(fichier => 'src/' + fichier)]) {
    hash.update(nom + '\0')
    hash.update(await readFile(join(piloteLocal,nom)))
    hash.update('\0')
  }
  exiger(hash.digest('hex') === empreintePilote, 'EMPREINTE_PILOTE_REFUSEE')
  return sources
}

function optionsDirectes(mode, uri) {
  const cles = mode === 'INITIALISER' ? ['autorite'] : ['autorite','migration','service']
  return new Map(cles.map(cle => {
    try { return [cle,lireOptionsNeonB(cle,'direct',uri[cle])] }
    catch {
      throw new Refus('URI_' + cle.toUpperCase() + '_REFUSEE')
    }
  }))
}

async function verifierEtat(autorite, attendu) {
  const lignes = await autorite(etat)
  exiger(lignes.length === 2 && lignes.every((ligne,index) => ligne.rolname === roles[index] &&
    ligne.rolcanlogin === attendu), attendu ? 'LOGIN_NON_CONFIRME' : 'NOLOGIN_NON_CONFIRME')
}

function matriceIntermediaire(resultats) {
  const lignes = resultats.flat()
  const contexte = lignes.find(x => x.lecture_seule === 'on')
  const donnees = lignes.find(x => Object.hasOwn(x,'identifiants_incompatibles'))
  const contraintes = lignes.find(x => Object.hasOwn(x,'username_obligatoire'))
  const permissions = lignes.filter(x => Object.hasOwn(x,'ecarts_table'))
  return contexte?.service_usage === true && contexte.service_schema_interdit === false &&
    contexte.service_base_interdite === false && donnees && ['identifiants_incompatibles',
      'credentials_doubles','facteurs_doubles'].every(cle => String(donnees[cle]) === '0') &&
    contraintes?.username_obligatoire === true && contraintes.index_credential_present === true &&
    contraintes.contrainte_facteur_presente === true && permissions.length === 6 &&
    permissions.every(x => x.table_presente === true && x.proprietaire_attendu === true &&
      String(x.ecarts_table) === '0' && String(x.ecarts_colonnes) === '0')
}

function corpsMigration(sql) {
  exiger(typeof sql === 'string' && /^BEGIN;$/m.test(sql) && sql.trimEnd().endsWith('COMMIT;'),
    'TRANSACTION_SQL_NON_CONFORME')
  return sql.replace(/^BEGIN;$/m,'').trimEnd().slice(0,-'COMMIT;'.length)
}

async function controleMarque(executer, sql, marque) {
  const resultats = await executer(sql)
  exiger(resultats.flat().some(ligne => Object.values(ligne).includes(marque)), 'PREUVE_SQL_ABSENTE')
}

export async function executerFenetreNeonB({ mode, uri, rotations, preparer = verifierLotNeonB, chargerPilote, journal = () => {} }) {
  const ressources = []
  let phase = 'EMPREINTES'
  let dernierCommit = 'AUCUN_DANS_CE_PASSAGE'
  let aReconcilier = false
  let securiserAcces = false
  let autorite
  let succes = false

  async function fermer(ressource) {
    const index = ressources.indexOf(ressource)
    await ressource.end({ timeout:2 })
    if (index >= 0) ressources.splice(index,1)
  }

  async function ouvrir(postgres, options) {
    const pool = postgres({ ...options, max:1, onnotice:false })
    ressources.push(pool)
    const reserve = await pool.reserve()
    const executer = sql => reserve.unsafe(sql).simple()
    const contexte = await executer(`
      SELECT current_database() = 'neondb' AND current_user = '` + options.username + `'
        AND current_user = session_user AND current_setting('server_version_num')::integer / 10000 = 18
        AND current_setting('transaction_read_only') = 'off' AND NOT pg_is_in_recovery() AS conforme
    `)
    exiger(contexte[0]?.conforme === true, 'CONTEXTE_SERVEUR_REFUSE')
    await executer("SET search_path TO pg_catalog, pg_temp; SET statement_timeout TO '15s'; SET lock_timeout TO '3s'; SET idle_in_transaction_session_timeout TO '30s'")
    journal('TLS_PLUS_' + options.username.toUpperCase(),'OK')
    return { executer, pool }
  }

  async function transaction(executer, appliquer) {
    await executer('BEGIN')
    try { await appliquer() }
    catch (erreur) {
      try { await executer('ROLLBACK') }
      catch { aReconcilier = true }
      throw erreur
    }
    aReconcilier = true
    const resultat = await executer('COMMIT')
    exiger(resultat?.command === 'COMMIT', 'COMMIT_NON_CONFIRME')
    dernierCommit = phase
    aReconcilier = false
    journal(phase,'COMMIT_OK')
  }

  async function basculer(attendu) {
    for (const role of roles) await autorite('ALTER ROLE ' + role + (attendu ? ' LOGIN' : ' NOLOGIN'))
    await verifierEtat(autorite,attendu)
  }

  try {
    exiger(mode === 'INITIALISER' || (mode === 'MIGRER' && rotations === true), 'MODE_OU_ROTATIONS_REFUSES')
    const fichiers = await preparer()
    const postgres = await chargerPilote()
    journal(phase,'OK')
    phase = 'PREFLIGHT_URI'
    const options = optionsDirectes(mode,uri)
    journal(phase,'OK')
    phase = 'AUTORITE'
    autorite = (await ouvrir(postgres,options.get('autorite'))).executer
    exiger((await autorite('SELECT pg_try_advisory_lock(46821,20261214) AS acquis'))[0]?.acquis === true,
      'FENETRE_DEJA_OUVERTE')
    phase = 'ETAT_AMORCAGE'
    exiger((await autorite(etatAmorcage))[0]?.conforme === true, 'ETAT_AMORCAGE_REFUSE')
    await verifierEtat(autorite,mode === 'INITIALISER')
    journal(phase,'OK')

    if (mode === 'INITIALISER') {
      phase = 'NOLOGIN'
      await transaction(autorite,() => basculer(false))
      await verifierEtat(autorite,false)
      journal(phase,'PERSISTE')
      phase = 'VALEURS_JETABLES'
      await transaction(autorite,async () => {
        await verifierEtat(autorite,false)
        const temporaires = roles.map(() => randomBytes(32).toString('base64url') + 'aA9!')
        exiger(temporaires[0] !== temporaires[1], 'VALEURS_NON_DISTINCTES')
        for (const [index,role] of roles.entries()) {
          await autorite("ALTER ROLE " + role + " WITH NOLOGIN PASSWORD '" + temporaires[index] + "'")
        }
        await verifierEtat(autorite,false)
      })
      await verifierEtat(autorite,false)
      journal('NOLOGIN','PERSISTE')
    } else {
      phase = 'ACTIVATION'
      securiserAcces = true
      await transaction(autorite,() => basculer(true))
      await verifierEtat(autorite,true)
      phase = 'ACCES_ROTATIONS'
      const migration = await ouvrir(postgres,options.get('migration'))
      const service = await ouvrir(postgres,options.get('service'))
      phase = 'AVANT_001'
      await controleMarque(migration.executer,fichiers.get(cheminAvant),'NEON_B_AVANT_001_OK')
      journal(phase,'OK')
      securiserAcces = false

      async function appliquer(fichier) {
        phase = fichier.slice(0,3)
        await transaction(migration.executer,() => migration.executer(corpsMigration(fichiers.get('db/migrations/' + fichier))))
      }

      await appliquer(migrations[0])
      phase = 'STRUCTURE_001'
      exiger((await migration.executer(apres001))[0]?.conforme === true, 'STRUCTURE_001_REFUSEE')
      journal(phase,'OK')
      for (const fichier of migrations.slice(1,3)) await appliquer(fichier)
      phase = 'MATRICE_003'
      exiger(matriceIntermediaire(await migration.executer(fichiers.get('db/controles/lot04_auth.sql'))),
        'MATRICE_003_REFUSEE')
      journal(phase,'OK')
      phase = 'REFUS_SERVICE_003'
      const refus = await service.executer(fichiers.get('db/controles/lot04_refus_service.sql'))
      exiger(refus.at(-1)?.command === 'ROLLBACK', 'ROLLBACK_SERVICE_NON_CONFIRME')
      journal(phase,'OK')
      await fermer(service.pool)

      phase = 'SCHEMAS_COMPLEMENTAIRES'
      await transaction(autorite,async () => {
        await autorite("SET LOCAL fr.neon_b_projet_atteste TO '" + cibleNeonB.idProjet + "'")
        await autorite(corpsMigration(fichiers.get(cheminSchemas)))
      })
      for (const fichier of migrations.slice(3)) await appliquer(fichier)
      const sqlMatrice = fichiers.get('db/controles/qualification-neon-b.sql')
      phase = 'MATRICE_007'
      await controleMarque(migration.executer,sqlMatrice,'MATRICE_NEON_B_OK')
      journal(phase,'OK')
      await fermer(migration.pool)
      phase = 'ETAT_PERSISTE'
      const fraiche = await ouvrir(postgres,options.get('migration'))
      await controleMarque(fraiche.executer,sqlMatrice,'MATRICE_NEON_B_OK')
      journal(phase,'OK_CONNEXION_FRAICHE')
    }
    succes = true
  } catch (erreur) {
    journal(phase,diagnostic(erreur))
    if (securiserAcces && !aReconcilier) {
      try {
        phase = 'BLOCAGE_ACCES'
        await transaction(autorite,() => basculer(false))
        await verifierEtat(autorite,false)
        journal('NOLOGIN','PERSISTE')
      } catch {
        journal('NOLOGIN','A_RECONCILIER')
      }
    }
    journal('DERNIER_COMMIT',dernierCommit)
    if (aReconcilier) journal('ETAT','COMMIT_INCERTAIN_A_RECONCILIER')
  } finally {
    const fermetures = await Promise.allSettled(ressources.map(pool => pool.end({ timeout:2 })))
    if (fermetures.some(resultat => resultat.status === 'rejected')) {
      journal('FERMETURE','A_VERIFIER')
      succes = false
    }
  }
  return succes
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv.length === 3 ? process.argv[2] : null
  const journal = (...champs) => console.log('NEON_B MIGRATIONS',...champs)
  if (mode === '--inventaire') {
    try {
      await verifierLotNeonB()
      journal('EMPREINTES','OK_HORS_RESEAU')
    } catch (erreur) {
      journal('EMPREINTES',diagnostic(erreur))
      process.exitCode = 1
    }
  } else {
    const uri = {}
    for (const cle of ['autorite','migration','service']) {
      const nom = 'FR_NEON_B_URI_' + cle.toUpperCase()
      uri[cle] = process.env[nom]
      delete process.env[nom]
    }
    const ok = await executerFenetreNeonB({
      mode:mode === '--valeurs-jetables-b' ? 'INITIALISER' : mode === '--rotations-confirmees-b' ? 'MIGRER' : null,
      rotations:mode === '--rotations-confirmees-b', uri, journal,
      chargerPilote:async () => (await import(pathToFileURL(join(piloteLocal,'src','index.js')).href)).default
    })
    journal('PASSAGE',ok ? (mode === '--valeurs-jetables-b' ? 'ROTATION_CONSOLE_ATTENDUE' : 'OK') : 'ARRET_NE_PAS_RELANCER')
    if (!ok) process.exitCode = 1
  }
}
