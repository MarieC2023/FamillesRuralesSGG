import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { lireOptionsNeonB } from './qualifier-neon-b.mjs'
import { verifierLotNeonB } from './migrer-neon-b.mjs'
import { creerPortSqlPostgresJs } from '../auth/runtime-postgres-js.js'
import { creerPreparationsPostgres } from '../../server/documents/preparations-postgres.js'
import { planifierRemisesTechniques, traiterRemiseTechnique } from '../../server/documents/alertes-techniques.js'

const roles = ['fr_recette_alertes','fr_recette_preparation']
const dossierExact = 'acteur = $1 AND portee = $2 AND document_id = $3 AND version_document = $4'
const contexteSql = `
  SELECT current_database() = 'neondb' AND current_user = session_user
    AND current_setting('server_version_num')::integer / 10000 = 18 AND NOT pg_is_in_recovery() AS conforme,
    current_user AS role
`

class RefusPersistance extends Error {}
function exiger(ok, statut) {
  if (!ok) throw new RefusPersistance(statut)
}

function diagnostic(erreur) {
  if (erreur instanceof RefusPersistance) return erreur.message
  const codes = { '28P01':'ACCES_REFUSE', '28000':'ACCES_REFUSE','42501':'DROITS_REFUSES',
    '57014':'DELAI_DEPASSE', CHANNEL_BINDING_REQUIRED:'SCRAM_PLUS_REFUSE',
    ERR_TLS_CERT_ALTNAME_INVALID:'NOM_CERTIFICAT_REFUSE', SASL_SIGNATURE_MISMATCH:'SIGNATURE_SERVEUR_REFUSEE' }
  return Object.hasOwn(codes,erreur?.code) ? codes[erreur.code] : 'ECHEC_EXPURGE'
}

function optionsB(etape, transport, uri) {
  try { return lireOptionsNeonB(etape,transport,uri) }
  catch { throw new RefusPersistance('URI_' + etape.toUpperCase() + '_REFUSEE') }
}

async function transaction(client, operation) {
  await client.query('BEGIN')
  let commit = false
  try {
    await operation()
    commit = true
    const preuve = await client.query('COMMIT')
    exiger(preuve.command === 'COMMIT','COMMIT_INCERTAIN')
  } catch (erreur) {
    if (commit) throw new RefusPersistance('COMMIT_INCERTAIN')
    try {
      const preuve = await client.query('ROLLBACK')
      exiger(preuve.command === 'ROLLBACK','ROLLBACK_INCERTAIN')
    } catch { throw new RefusPersistance('ROLLBACK_INCERTAIN') }
    throw erreur
  }
}

async function verifierEtats(client, login) {
  const { rows } = await client.query(`
    SELECT rolname, rolcanlogin, NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)
      AND NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid) AS borne
    FROM pg_roles r WHERE rolname IN ('fr_recette_alertes','fr_recette_preparation') ORDER BY rolname
  `)
  exiger(rows.length === 2 && rows.every((ligne,index) => ligne.rolname === roles[index] &&
    ligne.rolcanlogin === login && ligne.borne === true),login ? 'LOGIN_NON_CONFIRME' : 'NOLOGIN_NON_CONFIRME')
}

async function basculer(client, login) {
  for (const role of roles) await client.query('ALTER ROLE ' + role + (login ? ' LOGIN' : ' NOLOGIN'))
  await verifierEtats(client,login)
}

async function verifierIsole(pool, schema, table) {
  const { rows:[preuve] } = await pool.query(`
    SELECT NOT EXISTS (SELECT 1 FROM ` + schema + '.' + table + `) AS vide,
      NOT has_schema_privilege(current_user,'app_auth','USAGE,CREATE') AS auth_interdite,
      NOT has_schema_privilege(current_user,$1,'USAGE,CREATE') AS autre_interdit,
      NOT has_schema_privilege(current_user,$2,'CREATE,USAGE WITH GRANT OPTION')
        AND NOT has_database_privilege(current_user,current_database(),'CREATE,TEMPORARY') AS delegation_interdite
  `,[schema === 'app_preparation' ? 'app_alertes' : 'app_preparation',schema])
  exiger(preuve?.vide === true,'SCHEMA_NON_VIDE')
  exiger(preuve.auth_interdite === true && preuve.autre_interdit === true &&
    preuve.delegation_interdite === true,'DROITS_NON_CONFORMES')
}

async function essaisPreparation(a,b,contexte) {
  const premier = creerPreparationsPostgres(a)
  const second = creerPreparationsPostgres(b)
  const octets = Buffer.from('Fixture binaire synthétique de persistance Neon B')
  const piece = {
    id:randomUUID(), nom:'fixture.pdf', usage:'visuel', type:'application/pdf', nombrePages:2, octets,
    sha256:createHash('sha256').update(octets).digest('hex'),
    derives:[{ numero:1,octets:Buffer.from('page synthétique A') },
      { numero:2,octets:Buffer.from('page synthétique B') }]
  }
  const doubles = await Promise.all([premier,second].map(port => port.enregistrerPiece(contexte,piece)))
  exiger(doubles.every(etat => etat.revision === 1),'REJEU_PREPARATION_REFUSE')
  const etat = await second.lire(contexte)
  exiger(etat.fichiers.length === 1 && etat.pages.length === 2 &&
    (await premier.lirePage(contexte,piece.id,2)).equals(piece.derives[1].octets),'PERSISTANCE_PREPARATION_REFUSEE')
  const autre = { ...contexte,scopeKey:randomBytes(32).toString('hex') }
  exiger((await second.lire(autre)).fichiers.length === 0,'PORTEE_ETRANGERE_ACCEPTEE')
  const demande = { revision:etat.revision,fichiers:[piece.id],pages:[...etat.pages].reverse(),annexes:[] }
  const courses = await Promise.allSettled([premier,second].map(port => port.ordonner(contexte,demande)))
  exiger(courses.filter(resultat => resultat.status === 'fulfilled').length === 1 &&
    courses.find(resultat => resultat.status === 'rejected')?.reason?.code === 'CONFLIT_VERSION','CONCURRENCE_PREPARATION_REFUSEE')
  const suite = await second.lire(contexte)
  exiger(suite.pages[0]?.numero === 2,'ORDRE_PREPARATION_REFUSE')
  const operation = { ...contexte,operationId:randomUUID() }
  const commande = await second.figer(operation,suite.revision)
  const originaux = await premier.sources(operation,commande)
  exiger(originaux.length === 1 && originaux[0].octets.equals(octets),'ORIGINAL_NON_CONSERVE')
}

function preparerAlertes(reference) {
  const maintenant = new Date().toISOString()
  const jour = maintenant.slice(0,10)
  const reprises = new Date(Date.parse(maintenant) + 15 * 60_000 + 1000).toISOString()
  const destinataires = [reference + 'a',reference + 'b']
  const code = 'conversion_echec'
  const ids = destinataires.map(id => createHash('sha256').update(JSON.stringify([code,jour,id])).digest('hex'))
  return { maintenant,reprises,destinataires,ids,code }
}

async function essaisAlertes(a,b,plan) {
  const parametres = { code:plan.code, maintenant:plan.maintenant,
    destinatairesAutorises:plan.destinataires.map(id => ({ id,niveaux:['avertissement'] })) }
  const planifications = await Promise.all([a,b].map(pool => planifierRemisesTechniques(pool,parametres)))
  exiger(planifications.map(Number).sort().join(',') === '0,2','DEDUPLICATION_ALERTES_REFUSEE')
  const { rows } = await b.query('SELECT id FROM app_alertes.remise ORDER BY id')
  exiger(rows.length === 2 && rows.every(ligne => plan.ids.includes(ligne.id)),'REMISE_ETRANGERE')
  const recus = new Set()
  let perdu = false
  const transportFictif = {
    async consulter(id) {
      exiger(plan.ids.includes(id),'REMISE_ETRANGERE')
      return recus.has(id) ? 'remis' : 'absent'
    },
    async envoyer(remise) {
      exiger(plan.ids.includes(remise.id) && !recus.has(remise.id),'REJEU_REMISE')
      recus.add(remise.id)
      if (!perdu) { perdu = true; throw new Error('Retour fictif perdu') }
      return 'remis'
    }
  }
  const etats = await Promise.all([a,b].map(pool => traiterRemiseTechnique(pool,transportFictif,{ maintenant:plan.maintenant })))
  exiger(etats.sort().join(',') === 'differe,remis','FILE_ALERTES_INATTENDUE')
  exiger(await traiterRemiseTechnique(b,transportFictif,{ maintenant:plan.reprises }) === 'remis' &&
    recus.size === 2,'REPRISE_ALERTES_REFUSEE')
  exiger(await traiterRemiseTechnique(a,transportFictif,{ maintenant:plan.reprises }) === 'vide','REMISE_RESIDUELLE')
}

async function nettoyerPreparation(pool,identite) {
  const client = await pool.connect()
  try {
    await transaction(client,async () => {
      await client.query('DELETE FROM app_preparation.dossier WHERE ' + dossierExact,identite)
      await verifierIsole(client,'app_preparation','dossier')
      const { rows:[reste] } = await client.query('SELECT EXISTS (SELECT 1 FROM app_preparation.piece) AS present')
      exiger(reste?.present === false,'PIECE_RESIDUELLE')
    })
  } finally { client.release() }
}

async function nettoyerAlertes(pool,plan) {
  const client = await pool.connect()
  try {
    await transaction(client,async () => {
      await client.query(`
        DELETE FROM app_alertes.remise WHERE id = ANY($1::text[]) AND code = $2 AND destinataire = ANY($3::text[])
      `,[plan.ids,plan.code,plan.destinataires])
      await verifierIsole(client,'app_alertes','remise')
    })
  } finally { client.release() }
}

export async function qualifierPersistanceNeonB({ mode, uri, rotations, postgres, journal = () => {} }) {
  const ressources = []
  let phase = 'PREFLIGHT_URI'
  let accesARefermer = false
  let autorite
  let succes = false
  let dernierCommit = 'AUCUN_DANS_CE_PASSAGE'
  async function ouvrir(options) {
    const pool = creerPortSqlPostgresJs(postgres({ ...options,max:1,onnotice:false }))
    ressources.push(pool)
    const { rows:[preuve] } = await pool.query(contexteSql)
    exiger(preuve?.conforme === true && preuve.role === options.username,'CONTEXTE_SERVEUR_REFUSE')
    return pool
  }
  const confirmer = () => { dernierCommit = phase; journal(phase,'COMMIT_OK') }
  try {
    exiger(mode === 'INITIALISER' || (mode === 'PARCOURS' && rotations === true),'ROTATIONS_NON_CONFIRMEES')
    const optAutorite = optionsB('autorite','direct',uri.autorite)
    const optPrep = mode === 'PARCOURS' && optionsB('preparation','pooler',uri.preparation)
    const optAlertes = mode === 'PARCOURS' && optionsB('alertes','pooler',uri.alertes)
    phase = 'AUTORITE_TLS_PLUS'
    const poolAutorite = await ouvrir(optAutorite)
    autorite = await poolAutorite.connect()
    const { rows:[verrou] } = await autorite.query('SELECT pg_try_advisory_lock(46821,20261216) AS acquis')
    exiger(verrou?.acquis === true,'FENETRE_DEJA_OUVERTE')
    journal(phase,'OK')
    phase = 'ETAT_ROLES'
    await verifierEtats(autorite,mode === 'INITIALISER')
    if (mode === 'INITIALISER') {
      phase = 'NOLOGIN'
      await transaction(autorite,() => basculer(autorite,false))
      confirmer()
      await verifierEtats(autorite,false)
      journal(phase,'PERSISTE')
      phase = 'VALEURS_JETABLES'
      await transaction(autorite,async () => {
        await verifierEtats(autorite,false)
        const valeurs = roles.map(() => randomBytes(32).toString('base64url') + 'aA9!')
        exiger(valeurs[0] !== valeurs[1],'VALEURS_NON_DISTINCTES')
        for (const [index,role] of roles.entries()) {
          await autorite.query("ALTER ROLE " + role + " WITH NOLOGIN PASSWORD '" + valeurs[index] + "'")
        }
        await verifierEtats(autorite,false)
      })
      confirmer()
      await verifierEtats(autorite,false)
      journal('NOLOGIN','PERSISTE')
    } else {
      phase = 'ACTIVATION'
      accesARefermer = true
      await transaction(autorite,() => basculer(autorite,true))
      confirmer()
      await verifierEtats(autorite,true)
      phase = 'PREFLIGHT_PERSISTANCE'
      const a = await ouvrir(optPrep)
      const b = await ouvrir(optPrep)
      const c = await ouvrir(optAlertes)
      const d = await ouvrir(optAlertes)
      await verifierIsole(a,'app_preparation','dossier')
      await verifierIsole(c,'app_alertes','remise')
      accesARefermer = false
      journal(phase,'DROITS_ET_SCHEMAS_VIDES_OK')
      const identite = { acteur:randomUUID(),documentId:randomUUID(),version:1,scopeKey:randomBytes(32).toString('hex') }
      const cle = [identite.acteur,identite.scopeKey,identite.documentId,identite.version]
      const reference = 'nb' + randomBytes(10).toString('hex')
      const plan = preparerAlertes(reference)
      journal('FIXTURES',identite.acteur,identite.documentId,reference)
      let essaisOk = false
      try {
        phase = 'PREPARATIONS'
        await essaisPreparation(a,b,identite)
        journal(phase,'CONCURRENCE_ORDRE_ORIGINAL_OK')
        phase = 'ALERTES'
        await essaisAlertes(c,d,plan)
        journal(phase,'DEUX_REMISES_TRANSPORT_FICTIF_OK')
        essaisOk = true
      } catch (erreur) { journal(phase,diagnostic(erreur)) }

      phase = 'NETTOYAGE_PREPARATIONS'
      await nettoyerPreparation(a,cle)
      confirmer()
      phase = 'NETTOYAGE_ALERTES'
      await nettoyerAlertes(c,plan)
      confirmer()
      await Promise.all([a,b,c,d].map(pool => pool.end()))
      phase = 'ABSENCE'
      const nouvellePreparation = await ouvrir(optPrep)
      await verifierIsole(nouvellePreparation,'app_preparation','dossier')
      const { rows:[pieces] } = await nouvellePreparation.query('SELECT EXISTS (SELECT 1 FROM app_preparation.piece) AS present')
      exiger(pieces?.present === false,'PIECE_RESIDUELLE')
      await verifierIsole(await ouvrir(optAlertes),'app_alertes','remise')
      journal(phase,'OK_CONNEXIONS_FRAICHES')
      return essaisOk
    }
    succes = true
  } catch (erreur) {
    journal(phase,diagnostic(erreur))
    if (accesARefermer && !['COMMIT_INCERTAIN','ROLLBACK_INCERTAIN'].includes(erreur?.message)) {
      try {
        phase = 'BLOCAGE_ACCES'
        await transaction(autorite,() => basculer(autorite,false))
        confirmer()
        await verifierEtats(autorite,false)
        journal('NOLOGIN','PERSISTE')
      } catch { journal('NOLOGIN','A_RECONCILIER') }
    }
    journal('DERNIER_COMMIT',dernierCommit)
  } finally {
    await Promise.allSettled(ressources.map(port => port.end()))
  }
  return succes
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const journal = (...champs) => console.log('NEON_B PERSISTANCE',...champs)
  try {
    await verifierLotNeonB()
    journal('EMPREINTES','OK_HORS_RESEAU')
    const mode = process.argv.length === 3 ? process.argv[2] : null
    if (mode !== '--inventaire') {
      const uri = {}
      for (const cle of ['autorite','preparation','alertes']) {
        const nom = 'FR_NEON_B_PERSISTANCE_' + cle.toUpperCase()
        uri[cle] = process.env[nom]
        delete process.env[nom]
      }
      const chemin = join(tmpdir(),'familles-rurales-prototypes-38c20f09','scram','node_modules','postgres','src','index.js')
      const { default:postgres } = await import(pathToFileURL(chemin))
      const ok = await qualifierPersistanceNeonB({
        mode:mode === '--initialiser' ? 'INITIALISER' : mode === '--rotations-confirmees' ? 'PARCOURS' : null,
        rotations:mode === '--rotations-confirmees',uri,postgres,journal
      })
      journal('PASSAGE',ok ? (mode === '--initialiser' ? 'ROTATION_CONSOLE_ATTENDUE' : 'OK') : 'ARRET_NE_PAS_RELANCER')
      if (!ok) process.exitCode = 1
    }
  } catch {
    journal('LANCEUR','ECHEC_EXPURGE')
    process.exitCode = 1
  }
}
