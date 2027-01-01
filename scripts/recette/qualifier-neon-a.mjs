import assert from 'node:assert/strict'
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { checkServerIdentity } from 'node:tls'
import { pathToFileURL } from 'node:url'

const empreinteHoteDirect = '315e2287f265000e2134159013fd410e1289caab1c427324f5d26a25404afd55'
const transports = ['DIRECT', 'POOLER']

class RefusRecette extends Error {}

function exiger(condition, statut) {
  if (!condition) throw new RefusRecette(statut)
}

const nomsPointsInterdits = new Map([
  [0x00,'NUL'], [0x09,'TABULATION'], [0x0a,'SAUT_LIGNE'], [0x0d,'RETOUR_CHARIOT'],
  [0x20,'ESPACE'], [0xa0,'ESPACE_INSECABLE'], [0x200b,'ESPACE_SANS_CHASSE'],
  [0x202f,'ESPACE_FINE_INSECABLE'], [0xfeff,'BOM_OU_ESPACE_SANS_CHASSE_INSECABLE']
])

function premierCaractereInterdit(chaine) {
  let position = 0
  for (const caractere of chaine) {
    position++
    if (!/[\s\p{Cc}\p{Cf}\p{Cs}]/u.test(caractere)) continue
    const point = caractere.codePointAt(0)
    const nature = nomsPointsInterdits.get(point) ?? (/\p{Cc}/u.test(caractere) ? 'CONTROLE' :
      /\p{Cf}/u.test(caractere) ? 'FORMAT_INVISIBLE' :
      /\p{Cs}/u.test(caractere) ? 'SUBSTITUT_ISOLE' : 'ESPACE_UNICODE')
    return `position=${position} unicode=U+${point.toString(16).toUpperCase().padStart(4,'0')} nature=${nature}`
  }
  return null
}

function optionsRecette(chaine, transport, signalerCaractere = () => {}) {
  exiger(chaine, 'URI_ABSENTE')
  exiger(!/^["']|["']$/.test(chaine) && !/^psql\b/i.test(chaine), 'URI_ENVELOPPE_COLLAGE')
  const interdit = premierCaractereInterdit(chaine)
  if (interdit) signalerCaractere(interdit)
  exiger(!interdit, 'URI_CARACTERE_BLANC_OU_CONTROLE')
  let cible
  try { cible = new URL(chaine) } catch { throw new RefusRecette('URI_FORMAT_INVALIDE') }
  exiger(cible.protocol === 'postgresql:', 'URI_PROTOCOLE_INATTENDU')
  exiger(cible.username === 'fr_recette_service' && cible.password, 'URI_ROLE_OU_ACCES_INATTENDU')
  exiger(cible.pathname === '/neondb' && (!cible.port || cible.port === '5432') && !chaine.includes('#'), 'URI_BASE_PORT_OU_FRAGMENT_INATTENDU')
  const direct = cible.hostname.replace(/-pooler\./, '.')
  exiger(createHash('sha256').update(direct).digest('hex') === empreinteHoteDirect &&
    cible.hostname === (transport === 'POOLER' ? direct.replace('.', '-pooler.') : direct), 'URI_CIBLE_INATTENDUE')
  exiger(cible.searchParams.size === 2 && cible.searchParams.get('sslmode') === 'verify-full' &&
    cible.searchParams.get('channel_binding') === 'require', 'URI_PARAMETRES_TLS_OU_PLUS_INATTENDUS')
  let password
  try { password = decodeURIComponent(cible.password) } catch { throw new RefusRecette('URI_ENCODAGE_ACCES_INVALIDE') }
  return {
    host:cible.hostname, port:5432, database:'neondb', username:cible.username, password,
    channel_binding:'require', require_auth:'scram-sha-256',
    ssl:{ servername:cible.hostname, rejectUnauthorized:true, minVersion:'TLSv1.2', checkServerIdentity },
    connect_timeout:5, idle_timeout:3, max:2, prepare:false, fetch_types:false
  }
}

const erreursPilote = new Map([
  ['ENOTFOUND','DNS_ECHEC'], ['EAI_AGAIN','DNS_ECHEC'],
  ['CONNECT_TIMEOUT','DELAI_CONNEXION'], ['ETIMEDOUT','DELAI_CONNEXION'], ['ECONNREFUSED','CONNEXION_REFUSEE'],
  ['ECONNRESET','CONNEXION_INTERROMPUE'], ['CONNECTION_CLOSED','CONNEXION_INTERROMPUE'],
  ['CONNECTION_DESTROYED','CONNEXION_INTERROMPUE'],
  ['ERR_TLS_CERT_ALTNAME_INVALID','TLS_NOM_HOTE_REFUSE'], ['CERT_HAS_EXPIRED','TLS_CERTIFICAT_EXPIRE'],
  ['CERT_NOT_YET_VALID','TLS_CERTIFICAT_NON_VALIDE'], ['DEPTH_ZERO_SELF_SIGNED_CERT','TLS_CERTIFICAT_REFUSE'],
  ['SELF_SIGNED_CERT_IN_CHAIN','TLS_CERTIFICAT_REFUSE'], ['UNABLE_TO_VERIFY_LEAF_SIGNATURE','TLS_CERTIFICAT_REFUSE'],
  ['UNABLE_TO_GET_ISSUER_CERT_LOCALLY','TLS_CERTIFICAT_REFUSE'], ['SSL_NOT_SUPPORTED','TLS_INDISPONIBLE'],
  ['CHANNEL_BINDING_REQUIRED','SCRAM_PLUS_REFUSE'], ['SASL_SIGNATURE_MISMATCH','SCRAM_SIGNATURE_REFUSEE'],
  ['SASL_MECHANISM_NOT_SUPPORTED','AUTH_MECANISME_REFUSE'], ['AUTH_METHOD_REFUSED','AUTH_MECANISME_REFUSE'],
  ['AUTH_TYPE_NOT_IMPLEMENTED','AUTH_MECANISME_REFUSE'], ['AUTHENTICATION_INCOMPLETE','AUTH_INCOMPLETE'],
  ['SASL_NONCE_MISMATCH','SCRAM_NONCE_REFUSE'],
  ['28P01','AUTH_IDENTIFIANTS_REFUSES'], ['28000','AUTH_ACCES_REFUSE'],
  ['42501','PERMISSIONS_REFUSEES'], ['57014','REQUETE_INTERROMPUE'], ['ERR_ASSERTION','CONTROLE_INATTENDU'],
  ['42P01','RELATION_INDISPONIBLE'], ['3F000','SCHEMA_INDISPONIBLE']
])

function diagnostic(erreur) {
  if (erreur instanceof RefusRecette) return erreur.message
  return erreursPilote.get(erreur?.code) ?? 'ERREUR_NON_CLASSEE'
}

async function chargerPilote() {
  const resolution = createRequire(join(process.cwd(), 'package.json'))
  const charger = nom => import(pathToFileURL(resolution.resolve(nom)).href)
  const [{ default:postgres }, { Kysely, sql }, { PostgresJSDialect }] =
    await Promise.all(['postgres', 'kysely', 'kysely-postgres-js'].map(charger))
  return { sql, ouvrir:options => new Kysely({ dialect:new PostgresJSDialect({ postgres:postgres(options) }) }) }
}

function verifierTransmission(chaine, { cle, empreinte } = {}) {
  if (!chaine || !cle || !empreinte) return 'INDEMONTRABLE'
  const attendu = Buffer.from(empreinte,'base64')
  const recu = createHmac('sha256',Buffer.from(cle,'base64')).update(chaine,'utf16le').digest()
  return attendu.length === recu.length && timingSafeEqual(attendu, recu) ? 'IDENTIQUE' : 'DIFFERENTE'
}

export async function executerNeonA({ mode, lireUri, journal, preuveTransmission, charger = chargerPilote }) {
  async function etape(transport, phase, travail) {
    journal(transport, phase, 'DEBUT')
    try {
      const resultat = await travail()
      journal(transport, phase, 'OK')
      return resultat
    } catch (erreur) {
      journal(transport, phase, diagnostic(erreur))
      throw erreur
    }
  }

  try {
    exiger(['--prevol-local', '--diagnostic-direct-local', '--recette-approuvee'].includes(mode), 'CAMPAGNE_NON_AUTORISEE')
  } catch (erreur) {
    journal('LOCAL', 'MODE', diagnostic(erreur))
    return false
  }

  try {
    const options = []
    const comparaison = mode === '--diagnostic-direct-local'
    let transmission
    for (const transport of comparaison ? ['DIRECT'] : transports) {
      const chaine = lireUri(transport)
      if (comparaison) {
        transmission = verifierTransmission(chaine, preuveTransmission)
        journal(transport, 'TRANSMISSION', transmission)
      }
      const signaler = mode === '--recette-approuvee' ? undefined :
        detail => journal(transport,'CARACTERE_RECU',detail)
      options.push(await etape(transport, 'PREFLIGHT_URI', () => optionsRecette(chaine, transport, signaler)))
    }
    if (mode !== '--recette-approuvee') {
      journal('LOCAL', 'PREFLIGHT', 'TERMINE_SANS_CONNEXION')
      return !comparaison || transmission === 'IDENTIQUE'
    }

    const { sql, ouvrir } = await etape('LOCAL', 'CHARGER_PILOTE', charger)
    async function avecPool(configuration, travail) {
      const db = ouvrir(configuration)
      try { return await travail(db) } finally { await db.destroy() }
    }

    async function verifierContexte(db, configuration, signalerConnexion = () => {}) {
      const { rows:[contexte] } = await sql`
        SELECT current_database() AS base, current_user AS role, session_user AS session,
          current_setting('server_version_num')::integer AS version,
          to_regclass('app_auth.verification') IS NOT NULL AS schema_present
      `.execute(db)
      exiger(contexte.base === 'neondb' && contexte.role === configuration.username &&
        contexte.session === configuration.username && contexte.version >= 180000 && contexte.version < 190000,
      'CONTEXTE_SQL_INATTENDU')
      exiger(contexte.schema_present, 'RELATION_INDISPONIBLE')
      signalerConnexion()
      const { rows:[droits] } = await sql`
        SELECT has_schema_privilege(current_user, 'app_auth', 'USAGE') AS lecture_schema,
          has_schema_privilege(current_user, 'app_auth', 'CREATE') AS creation_schema,
          has_table_privilege(current_user, 'app_auth.verification', 'SELECT') AS lire,
          has_table_privilege(current_user, 'app_auth.verification', 'INSERT') AS ajouter,
          has_table_privilege(current_user, 'app_auth.verification', 'DELETE') AS supprimer,
          has_any_column_privilege(current_user, 'app_auth.verification', 'UPDATE') AS modifier,
          has_any_column_privilege(current_user, 'app_auth."user"', 'SELECT') AS lire_utilisateur,
          has_table_privilege(current_user, 'app_auth."user"', 'DELETE') AS supprimer_utilisateur
      `.execute(db)
      exiger(droits.lecture_schema && !droits.creation_schema && droits.lire && droits.ajouter && droits.supprimer &&
        !droits.modifier && droits.lire_utilisateur && !droits.supprimer_utilisateur, 'MATRICE_PERMISSIONS_INATTENDUE')
    }

    async function verifierAbsenceFixtureAnterieure(db) {
      const { rows:[controle] } = await sql`
        SELECT EXISTS (
          SELECT 1 FROM app_auth.verification
          WHERE identifier LIKE 'recette-pg-%'
            AND identifier = 'recette-pg-' || id::text
            AND value = 'fixture'
        ) AS residu
      `.execute(db)
      exiger(typeof controle?.residu === 'boolean', 'CONTROLE_RESIDU_INDEMONTRABLE')
      exiger(!controle.residu, 'RESIDU_ANTERIEUR_DETECTE')
    }

    for (const [index, transport] of transports.entries()) {
      const configuration = options[index]
      await etape(transport, 'PREFLIGHT_CONNECTE', () => avecPool(configuration, async db => {
        journal(transport, 'CONNEXION_TLS_PLUS', 'TENTATIVE')
        await verifierContexte(db, configuration, () => journal(transport, 'CONNEXION_TLS_PLUS', 'OK'))
        await etape(transport, 'VERIFIER_RESIDU_ANTERIEUR', () => verifierAbsenceFixtureAnterieure(db))
      }))
    }

    async function tester(transport, configuration) {
      const id = randomUUID()
      const identifiant = 'recette-pg-' + id
      const annulation = new Error('ANNULATION_FIXTURE')
      let insertionTentee = false

      async function absence(db) {
        const { rows } = await sql`SELECT id FROM app_auth.verification WHERE id = ${id}::uuid`.execute(db)
        return rows.length === 0
      }

      try {
        await avecPool(configuration, async db => {
          await etape(transport, 'DROITS_AVANT_INSERT', () => verifierContexte(db, configuration))
          await etape(transport, 'TRANSACTION_ANNULEE', async () => {
            assert(await absence(db))
            try {
              await db.transaction().execute(async trx => {
                await sql`SET LOCAL statement_timeout = '4s'`.execute(trx)
                const { rows:[contexte] } = await sql`
                  SELECT current_database() AS base, current_user AS role, session_user AS session,
                    current_setting('server_version_num')::integer AS version,
                    to_regclass('verification')::oid AS verification, 'app_auth.verification'::regclass::oid AS attendu
                `.execute(trx)
                exiger(contexte.base === 'neondb' && contexte.role === configuration.username &&
                  contexte.session === configuration.username && contexte.version >= 180000 && contexte.version < 190000 &&
                  contexte.attendu !== null, 'CONTEXTE_SQL_INATTENDU')
                if (contexte.verification !== contexte.attendu) journal(transport,'RESOLUTION_SCHEMA','QUALIFICATION_PALIER_B')
                await etape(transport, 'RESIDU_JUSTE_AVANT_INSERT', () => verifierAbsenceFixtureAnterieure(trx))
                const expiry = new Date(Date.now() + 120_000)
                insertionTentee = true
                journal(transport, 'INSERT_SYNTHETIQUE', 'TENTATIVE')
                const { rows } = await sql`
                  INSERT INTO app_auth.verification (id, identifier, value, "expiresAt")
                  VALUES (${id}::uuid, ${identifiant}, 'fixture', ${expiry}) RETURNING id, "expiresAt"
                `.execute(trx)
                assert.equal(rows[0].id, id)
                assert.equal(rows[0].expiresAt.toISOString(), expiry.toISOString())
                assert(await absence(db))
                throw annulation
              })
              throw new RefusRecette('ANNULATION_NON_CONFIRMEE')
            } catch (erreur) {
              if (erreur !== annulation) throw erreur
            }
            assert(await absence(db))
          })

          await etape(transport, 'TYPES_ET_TRANSACTIONS_CONCURRENTES', async () => {
            const { rows:[type] } = await sql`
              SELECT 9223372036854775807::bigint AS entier, decode('0102','hex') AS octets
            `.execute(db)
            assert.equal(type.entier, '9223372036854775807')
            assert.equal(Buffer.from(type.octets).toString('hex'), '0102')
            await Promise.all([0, 1].map(() => db.transaction().execute(async trx => {
              const session = () => sql`
                SELECT pg_backend_pid() AS pid, to_regclass('verification')::oid AS verification,
                  'app_auth.verification'::regclass::oid AS attendu
              `.execute(trx).then(r => r.rows[0])
              const a = await session()
              const b = await session()
              assert.deepEqual(a,b)
            })))
          })
        })
      } finally {
        if (insertionTentee) {
          try {
            await etape(transport, 'ABSENCE_CONNEXION_FRAICHE', () => avecPool(configuration, async db => {
              await verifierContexte(db, configuration)
              if (await absence(db)) return
              await etape(transport, 'NETTOYAGE_FIXTURE_BORNE', () =>
                sql`DELETE FROM app_auth.verification WHERE id = ${id}::uuid AND identifier = ${identifiant}`.execute(db))
              exiger(await absence(db), 'NETTOYAGE_FIXTURE_A_VERIFIER')
              throw new RefusRecette('ECRITURE_RESIDUELLE_NETTOYEE')
            }))
          } catch (erreur) {
            if (diagnostic(erreur) !== 'ECRITURE_RESIDUELLE_NETTOYEE') {
              journal(transport, 'FIXTURE_SYNTHETIQUE_A_RECONCILIER', id)
            }
            throw erreur
          }
        }
      }
    }

    async function testerPreparees(configuration, prepare) {
      await avecPool({ ...configuration, prepare }, db => Promise.all([10, 20].map(base =>
        db.transaction().execute(async trx => {
          await sql`SET LOCAL statement_timeout = '4s'`.execute(trx)
          for (let i = 0; i < 3; i++) {
            const { rows } = await sql`SELECT (${base + i}::integer + 1) AS valeur`.execute(trx)
            assert.equal(rows[0].valeur, base + i + 1)
          }
        }))))
    }

    for (const [index, transport] of transports.entries()) {
      const configuration = options[index]
      await etape(transport, 'PASSAGE', async () => {
        await tester(transport, configuration)
        await etape(transport, 'RECONNEXIONS', async () => {
          for (let passage = 0; passage < 2; passage++) {
            await avecPool(configuration, db => verifierContexte(db, configuration))
          }
        })
        if (transport === 'POOLER') {
          await etape(transport, 'REQUETES_SANS_PREPARATION', () => testerPreparees(configuration,false))
          await etape(transport, 'REQUETES_AVEC_PREPARATION', () => testerPreparees(configuration,true))
        }
      })
    }
    return true
  } catch {
    return false
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ok = await executerNeonA({
    mode:process.argv.length === 3 ? process.argv[2] : null,
    lireUri:transport => process.env['FR_RECETTE_PG_' + transport],
    preuveTransmission:{ cle:process.env.FR_RECETTE_DIAG_CLE, empreinte:process.env.FR_RECETTE_DIAG_PREUVE },
    journal:(transport, phase, resultat) => console.log('NEON_A', transport, phase, resultat)
  })
  if (!ok) process.exitCode = 1
}
