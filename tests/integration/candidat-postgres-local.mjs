import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { betterAuth } from 'better-auth'
import { hashPassword } from 'better-auth/crypto'
import { ORIGINE_RECETTE, optionsBetterAuth } from '../../server/auth/configuration.js'
import { creerPointEntreeAuth } from '../../server/auth/http.js'
import { dansTransaction } from '../../server/auth/transaction.js'
import { ErreurDocumentaire } from '../../server/documents/catalogue.js'
import { password } from '../auth/fixture-integration.mjs'
import { id } from '../documents/fixtures.mjs'
import { creerDepotPdfLocal } from './depot-pdf-local.mjs'
import { creerCompositionPersistanteLocale } from './composition-persistante-locale.mjs'
import { lancerRecetteLocale } from './lancer-recette-locale.mjs'
import { ouvrirPoolPostgresLocal } from './ouvrir-pool-preparations-local.mjs'

export const profilsCandidat = [
  { username: 'fixture_admin_plus', role: 'SUPER_ADMIN', nom: 'Admin+ synthétique' },
  { username: 'fixture_direction', role: 'ADMIN', nom: 'Direction synthétique' },
  { username: 'fixture_restauration', role: 'MANAGER', nom: 'Restauration synthétique' }
]

export function configCandidat() {
  return { origine: ORIGINE_RECETTE, authSecret: randomBytes(32).toString('hex'),
    limiteSecret: randomBytes(32), cleActivation: randomBytes(32),
    maxCompteurs: 4096, fraicheurSecondes: 60, recuperationIp: { max: 5, secondes: 60 },
    totpIp: { max: 10, secondes: 60 }, totpCompte: { max: 5, secondes: 60 } }
}

async function installerComptes(pool) {
  const credential = await hashPassword(password)
  await dansTransaction(pool, async client => {
    await client.query("SELECT pg_catalog.pg_advisory_xact_lock(5098014)")
    const { rows: [etat] } = await client.query(`SELECT count(*)::integer AS total,
      count(*) FILTER (WHERE id = ANY($1::uuid[]))::integer AS comptes_fixture FROM app_auth."user"`,
    [profilsCandidat.map((_, index) => id(2010 + index))])
    if (etat.total) {
      assert.equal(etat.comptes_fixture, profilsCandidat.length, 'Comptes initiaux manquants')
      return
    }
    for (const [index, profil] of profilsCandidat.entries()) {
      const titulaire = id(2010 + index)
      await client.query(`INSERT INTO app_auth."user" (id, name, email, "emailVerified", username, "displayUsername")
        VALUES ($1,$2,$3,false,$4,$4)`, [titulaire, profil.nom, profil.username + '@exemple.invalid', profil.username])
      await client.query(`INSERT INTO app_auth.profil_securite (user_id, role, etat, enrollement_requis)
        VALUES ($1,$2,'actif',$3)`, [titulaire, profil.role, profil.role === 'SUPER_ADMIN'])
      await client.query(`INSERT INTO app_auth.account (id,"accountId","providerId","userId",password,"updatedAt")
        VALUES ($1,$2::uuid::text,'credential',$2::uuid,$3,clock_timestamp())`, [id(2020 + index), titulaire, credential])
    }
  })
}

async function ouvrirStockage(pool, initial, octets, modeCatalogue, horloge = () => new Date().toISOString(), initialiser = true) {
  if (initialiser) await dansTransaction(pool, async client => {
    await client.query("SELECT pg_catalog.pg_advisory_xact_lock(5098015)")
    await client.query(`CREATE TABLE IF NOT EXISTS recette_locale.catalogue
      (unique_row boolean PRIMARY KEY CHECK (unique_row), revision bigint NOT NULL, contenu jsonb NOT NULL)`)
    await client.query(`CREATE TABLE IF NOT EXISTS recette_locale.fichier
      (chemin text PRIMARY KEY, contenu bytea NOT NULL, meta jsonb NOT NULL)`)
    const insertion = await client.query('INSERT INTO recette_locale.catalogue VALUES (true,0,$1) ON CONFLICT DO NOTHING', [initial])
    if (!insertion.rowCount) return
    for (const fichier of Object.values(initial.files)) {
      await client.query('INSERT INTO recette_locale.fichier VALUES ($1,$2,$3)',
        [fichier.pathname, Buffer.from(octets.get(fichier.pathname)), fichier])
    }
  })
  async function lireEtat() {
    const { rows: [ligne] } = await pool.query('SELECT contenu FROM recette_locale.catalogue')
    return ligne.contenu
  }
  return {
    modeCatalogue,
    lireEtat,
    async lireCatalogue({ origine }) {
      assert.equal(origine, true)
      const { rows: [ligne] } = await pool.query('SELECT contenu, revision FROM recette_locale.catalogue')
      return { catalogue: ligne.contenu, etag: ligne.revision }
    },
    async ecrireCatalogue(copie, { ifMatch }) {
      const resultat = await pool.query('UPDATE recette_locale.catalogue SET contenu = $1, revision = revision + 1 WHERE revision = $2', [copie, ifMatch])
      if (!resultat.rowCount) throw new ErreurDocumentaire('ETAG_CONFLIT')
    },
    async lireFichier(chemin) {
      const { rows: [ligne] } = await pool.query('SELECT contenu FROM recette_locale.fichier WHERE chemin = $1', [chemin])
      return ligne ? new Response(ligne.contenu).body : null
    },
    async lirePlageFichier(chemin, attendu, { debut, fin }) {
      const { rows: [ligne] } = await pool.query(`SELECT substring(contenu FROM $2 FOR $3) AS plage
        FROM recette_locale.fichier WHERE chemin = $1 AND meta->>'etag' = $4`,
      [chemin, debut + 1, fin - debut + 1, attendu.etag])
      if (!ligne || ligne.plage.length !== fin - debut + 1) throw new ErreurDocumentaire('FICHIER_INDISPONIBLE')
      return ligne.plage
    },
    async deposerFichier(chemin, contenu) {
      const buffer = Buffer.from(contenu)
      const sha256 = createHash('sha256').update(buffer).digest('hex')
      const meta = { pathname: chemin, sizeBytes: buffer.length, sha256, etag: '"' + sha256 + '"', createdAt: horloge() }
      const resultat = await pool.query('INSERT INTO recette_locale.fichier VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [chemin, buffer, meta])
      if (!resultat.rowCount) throw new ErreurDocumentaire('OBJET_EXISTANT')
    },
    async verifierDepot(chemin, attendu) {
      const { rows: [ligne] } = await pool.query('SELECT meta FROM recette_locale.fichier WHERE chemin = $1', [chemin])
      if (!ligne || ligne.meta.sha256 !== attendu.sha256 || ligne.meta.sizeBytes !== attendu.sizeBytes) return null
      return { ...attendu, ...ligne.meta }
    },
    async listerFichiers({ prefixe, curseur, limite }) {
      const { rows } = await pool.query(`SELECT chemin, meta FROM recette_locale.fichier
        WHERE starts_with(chemin,$1) AND ($2::text IS NULL OR chemin COLLATE "C" > $2)
        ORDER BY chemin COLLATE "C" LIMIT $3`, [prefixe, curseur, limite + 1])
      const page = rows.slice(0, limite)
      return { objets: page.map(({ meta }) => meta), suivant: rows.length > limite ? page.at(-1).chemin : null }
    },
    async supprimerFichier(chemin, { ifMatch }) {
      return dansTransaction(pool, async client => {
        const { rows: [ligne] } = await client.query('SELECT meta FROM recette_locale.fichier WHERE chemin = $1 FOR UPDATE', [chemin])
        if (!ligne) return { etat: 'deja_absent' }
        if (ligne.meta.etag !== ifMatch) throw new ErreurDocumentaire('OBJET_MODIFIE')
        await client.query('DELETE FROM recette_locale.fichier WHERE chemin = $1', [chemin])
        return { etat: 'supprime' }
      })
    }
  }
}

export async function chargerConfigCandidatPersistante(stockage) {
  const { rows: [configuration] } = await stockage.query('SELECT auth, limites, activation FROM recette_locale.configuration WHERE singleton')
  const valeurs = [configuration?.auth, configuration?.limites, configuration?.activation]
  assert(valeurs.every(valeur => /^[a-f0-9]{64}$/.test(valeur)), 'Configuration synthétique absente')
  assert.equal(new Set(valeurs).size, 3)
  return { ...configCandidat(), authSecret: valeurs[0], limiteSecret: Buffer.from(valeurs[1], 'hex'), cleActivation: Buffer.from(valeurs[2], 'hex') }
}

export async function initialiserEquipeSurCatalogueExistant({ horloge = () => new Date().toISOString(), recetteManuelle = false } = {}) {
  const pool = ouvrirPoolPostgresLocal('postgres', { recetteManuelle })
  try {
    const { rows: [preuve] } = await pool.query(
      "SELECT to_regclass('recette_locale.catalogue') IS NOT NULL AND to_regclass('recette_locale.fichier') IS NOT NULL AS fixture")
    assert.equal(preuve.fixture, true, 'Catalogue de recette existant requis')
    const stockage = await ouvrirStockage(pool, null, null, 'v3', horloge, false)
    const { initialiserEquipe } = await import('../../server/documents/equipe.js')
    const { lireSourcesEquipeHistorique, ouvrirOptimiseurPortraitLocal } = await import('../../scripts/documents/portraits-equipe-locaux.mjs')
    return await initialiserEquipe(stockage, { sources: await lireSourcesEquipeHistorique(),
      acteur: '00000000-0000-4000-8000-000000000221', scopeKey: '9'.repeat(64),
      horloge, autoriser: async () => true, optimiser: await ouvrirOptimiseurPortraitLocal() })
  } finally { await pool.end() }
}

export async function lancerCandidatPostgresLocal({ config, port = 0, persistant = false, qualifier, racineStatique, horloge, secours, equipe = false, lectureSeuleEquipe = false, portsMaintenance, optimiserPortrait, recetteManuelle = false, secoursPublic = false, baseExistante = false } = {}) {
  assert(recetteManuelle ? port === 4188 : port !== 4188, 'Le port 4188 est réservé à la recette manuelle')
  assert(!secoursPublic || persistant && !secours && !equipe, 'Secours public exclusivement sur catalogue existant')
  const pool = !secoursPublic && ouvrirPoolPostgresLocal('fr_recette_service', { schemaAuth: true, recetteManuelle })
  const stockage = ouvrirPoolPostgresLocal('postgres', { recetteManuelle, lectureSeule: secoursPublic })
  const preparations = !secoursPublic && qualifier && ouvrirPoolPostgresLocal('fr_recette_preparation', { recetteManuelle })
  async function fermerPools() { await Promise.all([pool && pool.end(), stockage.end(), preparations && preparations.end()]) }
  try {
    const preuve = await stockage.query("SELECT to_regnamespace('recette_locale') IS NOT NULL AS fixture")
    assert.equal(preuve.rows[0].fixture, true, 'Schéma dédié à la qualification locale absent')
    let fixtureAuth
    if (!secoursPublic) {
      const configuration = config ?? (persistant ? await chargerConfigCandidatPersistante(stockage) : configCandidat())
      if (!secours && !baseExistante) await installerComptes(pool)
      const auth = betterAuth(optionsBetterAuth({ pool, origine: configuration.origine, authSecret: configuration.authSecret }))
      const runtime = { auth, pool, config: configuration }
      const handler = (secours?.creerPointEntreeAuth ?? creerPointEntreeAuth)({ APP_ENV: 'recette', VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_REF: 'develop', VERCEL_REGION: 'fra1' }, () => runtime)
      fixtureAuth = { runtime, handler, journal: [] }
    }
    const modeCatalogue = persistant ? 'v3' : 'v1'
    let portsEquipe
    if (equipe) {
      assert(persistant && !secours && process.env.FR_FIXTURE_RETOUR_BACKEND === 'postgres-jetable-verifie', 'Banc équipe jetable dédié requis')
      const { initialiserEquipe } = await import('../../server/documents/equipe.js')
      const { lireSourcesEquipeHistorique, ouvrirOptimiseurPortraitLocal } = await import('../../scripts/documents/portraits-equipe-locaux.mjs')
      const optimiserPortrait = await ouvrirOptimiseurPortraitLocal()
      portsEquipe = { optimiserPortrait, lectureSeuleEquipe, preparerStockage: async portStockage => {
        if (lectureSeuleEquipe) return
        await initialiserEquipe(portStockage, { sources: await lireSourcesEquipeHistorique(),
          acteur: '00000000-0000-4000-8000-000000000221', scopeKey: '9'.repeat(64),
          horloge: horloge ?? (() => new Date().toISOString()), autoriser: async () => true, optimiser: optimiserPortrait })
      } }
    }
    const recette = await lancerRecetteLocale({ port, recetteManuelle, modeCatalogue: secours || secoursPublic ? 'lecture-seule' : modeCatalogue, racineStatique, secoursPublic,
      ...(secours && { monter: secours.monterDocuments, suspendreAuth: true }), pdfHistoriques: true, cataloguePublic: true, titresMetier: true, exigerVisuel: true,
      ...(persistant && { horloge: horloge ?? (() => new Date().toISOString()), lireJournal: async () => {
        const { rows } = await stockage.query(`SELECT id, enregistre_le AS at, action, acteur_id AS acteur, cible_id AS cible
          FROM app_auth.journal_securite ORDER BY enregistre_le DESC LIMIT 100`)
        return rows.map(({ at, ...ligne }) => ({ ...ligne, at: at.toISOString() }))
      } }),
      ...(preparations && { validateurFichier: qualifier.validerFichier,
        deposerPdfLocal: creerDepotPdfLocal(qualifier), compositionLocale: creerCompositionPersistanteLocale(qualifier, preparations) }),
      optimiserPortrait, ...portsEquipe, portsMaintenance, fixtureAuth,
      ouvrirCatalogue: (initial, octets) => ouvrirStockage(stockage, initial, octets, secoursPublic ? 'lecture-seule' : modeCatalogue, horloge, !secours && !secoursPublic && !baseExistante) })
    async function fermer() {
      await new Promise((resolve, reject) => recette.hote.close(erreur => erreur ? reject(erreur) : resolve()))
      await fermerPools()
    }
    return { ...recette, fermer }
  } catch (erreur) {
    await fermerPools()
    throw erreur
  }
}
