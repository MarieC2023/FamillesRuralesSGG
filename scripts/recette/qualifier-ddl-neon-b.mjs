import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { lireOptionsNeonB } from './qualifier-neon-b.mjs'
import { verifierLotNeonB } from './migrer-neon-b.mjs'

const blocs = {
  AdminPlus: {
    nom: 'admin-plus', schema: 'app_operateur', proprietaire: 'fr_recette_operateur_owner', executant: 'fr_recette_operateur',
    empreintes: ['fe66f8757a845991abc16e4e23335b578e7bda5cd8a21d79619c3c32dc34390d',
      'e78c9b1a2dd524b05e99bdc431658bb214eab7807d239d128beaa9d868d5c7d2',
      '936b16e2dbe8b3b9e91270450417699f1ddc33df4e0cc09608725c9a52aaa4d5']
  },
  Journal: {
    nom: 'journal-comptes', schema: 'app_journal', proprietaire: 'fr_recette_journal_owner', executant: 'fr_recette_journal_lecteur',
    empreintes: ['de7c3477c6e79a70e4249762b11682b4dcb322a8f3c104c94b86492f59c2e893',
      '1bdfc541e8746305bb9079629f5ef8e8b95614f52d611382e2eb4ea988364ec0',
      'da75173eb32a7ff8331a4cc5acb284f1d4343874c0eed9458fb2373732d59735']
  }
}
const cheminMatrice = 'db/controles/qualification-neon-b.sql'

export function lireSelection(mode) {
  if (mode === '--inventaire') return []
  if (mode === '--admin-plus-approuve') return ['AdminPlus']
  if (mode === '--journal-approuve') return ['Journal']
  if (mode === '--admin-plus-et-journal-approuves') return ['AdminPlus', 'Journal']
  throw new Error('MODE_REFUSE')
}

function corps(sql, lectureSeule = false) {
  const debut = lectureSeule ? /^BEGIN READ ONLY;$/m : /^BEGIN;$/m
  const fin = lectureSeule ? 'ROLLBACK;' : 'COMMIT;'
  if (!debut.test(sql) || !sql.trimEnd().endsWith(fin)) throw new Error('TRANSACTION_SQL_REFUSEE')
  return sql.replace(debut, '').trimEnd().slice(0, -fin.length)
}

export async function verifierInventaireDdl() {
  const sources = await verifierLotNeonB()
  const inventaire = {}
  for (const [cle, bloc] of Object.entries(blocs)) {
    const fichiers = [bloc.nom + '-autorite-neon-b', bloc.nom, bloc.nom + '-controles']
    const lectures = await Promise.all(fichiers.map(async (nom, index) => {
      const fichier = new URL('../../db/propositions/' + nom + '.sql', import.meta.url)
      const sql = (await readFile(fichier, 'utf8')).replace(/\r\n/g, '\n')
      if (createHash('sha256').update(sql).digest('hex') !== bloc.empreintes[index]) throw new Error('EMPREINTE_DDL_REFUSEE')
      return sql
    }))
    const [autorite, migration, controles] = lectures
    const frontiere = controles.indexOf('\nINSERT INTO app_auth.journal_securite')
    if (cle === 'Journal' && frontiere < 0) throw new Error('FRONTIERE_JOURNAL_REFUSEE')
    inventaire[cle] = {
      autorite: corps(autorite), migration: corps(migration),
      controle: cle === 'AdminPlus' ? corps(controles, true) : controles.slice(0, frontiere).replace(/^BEGIN;$/m, '')
    }
  }
  return { inventaire, matrice: corps(sources.get(cheminMatrice), true) }
}

export async function executerDdlNeonB({ selection, saisies, ouvrir, inventaire, matrice, journal }) {
  let phase = 'PREFLIGHT_URI'
  let dernierCommit = 'AUCUN'
  let engagement = false
  let habilitation = null
  let autorite
  let migration
  let verrouille = false
  async function transaction(connexion, commande, lireSeulement = false, nomCommit = phase) {
    await connexion.executer(lireSeulement ? 'BEGIN READ ONLY' : 'BEGIN')
    try { await commande() }
    catch (erreur) {
      try { await connexion.executer('ROLLBACK') }
      catch { engagement = true }
      throw erreur
    }
    if (lireSeulement) {
      await connexion.executer('ROLLBACK')
      return
    }
    engagement = true
    const resultat = await connexion.executer('COMMIT')
    if (resultat?.command !== 'COMMIT') throw new Error('COMMIT_NON_CONFIRME')
    dernierCommit = nomCommit
    engagement = false
    journal(nomCommit, 'COMMIT_OK')
  }
  function revoquer() {
    return transaction(autorite, () => autorite.executer('REVOKE ' + habilitation + ' FROM fr_recette_migration'),
      false, phase)
  }
  try {
    if (!Array.isArray(selection) || !selection.length || new Set(selection).size !== selection.length ||
        selection.some(cle => !Object.hasOwn(blocs, cle))) throw new Error('SELECTION_REFUSEE')
    const optionsAutorite = lireOptionsNeonB('autorite', 'direct', saisies.autorite)
    const optionsMigration = lireOptionsNeonB('migration', 'direct', saisies.migration)
    journal(phase, 'OK')
    phase = 'CONNEXION_TLS_PLUS'
    autorite = await ouvrir(optionsAutorite)
    migration = await ouvrir(optionsMigration)
    journal(phase, 'OK')
    phase = 'VERROU_ET_PREFLIGHT'
    const verrou = await autorite.executer('SELECT pg_try_advisory_lock(81614072) AS acquis')
    if (verrou[0]?.acquis !== true) throw new Error('CAMPAGNE_DEJA_OUVERTE')
    verrouille = true
    await transaction(migration, async () => {
      const preuve = await migration.executer(matrice)
      if (![...preuve].flat().some(ligne => ligne?.resultat === 'MATRICE_NEON_B_OK')) throw new Error('MATRICE_REFUSEE')
      for (const cle of selection) {
        const { schema, proprietaire, executant } = blocs[cle]
        const lignes = await migration.executer(`SELECT to_regnamespace('${schema}') IS NULL AND
          NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('${proprietaire}','${executant}')) AS absent`)
        if (lignes[0]?.absent !== true) throw new Error('INSTALLATION_DEJA_PRESENTE')
      }
    }, true)
    journal(phase, 'OK')
    for (const cle of selection) {
      const bloc = inventaire[cle]
      phase = cle + '_AUTORITE'
      await transaction(autorite, async () => {
        await autorite.executer("SET LOCAL fr.neon_b_projet_atteste='odd-king-71032936'")
        await autorite.executer(bloc.autorite)
      })
      habilitation = blocs[cle].proprietaire
      phase = cle + '_DDL'
      await transaction(migration, () => migration.executer(bloc.migration))
      phase = cle + '_REVOCATION'
      await revoquer()
      habilitation = null
      phase = cle + '_MATRICE'
      const frais = await ouvrir(optionsMigration)
      try { await transaction(frais, () => frais.executer(bloc.controle), true) }
      finally { await frais.fermer() }
      journal(phase, 'OK_CONNEXION_FRAICHE')
    }
    journal('PASSAGE', 'DDL_ET_MATRICES_OK')
    return true
  } catch {
    journal(phase, engagement ? 'ETAT_A_RECONCILIER' : 'ARRET_EXPURGE', 'dernier_commit=' + dernierCommit)
    if (habilitation && !engagement && phase.endsWith('_DDL')) {
      phase = 'REVOCATION_DE_SECURITE'
      try { await revoquer() }
      catch { journal(phase, 'ETAT_A_RECONCILIER') }
    }
    return false
  } finally {
    if (verrouille) await autorite.executer('SELECT pg_advisory_unlock(81614072)').catch(() => {})
    await Promise.allSettled([autorite?.fermer(), migration?.fermer()])
  }
}

async function ouvrirPostgres(options) {
  const source = join(tmpdir(), 'familles-rurales-prototypes-38c20f09', 'scram', 'node_modules', 'postgres', 'src', 'index.js')
  const postgres = (await import(pathToFileURL(source).href)).default
  const pool = postgres({ ...options, max: 1, onnotice: false })
  try {
    const connexion = await pool.reserve()
    const executer = sql => connexion.unsafe(sql).simple()
    const [preuve] = await connexion`SELECT current_database() = 'neondb' AND current_user = ${options.username}
      AND current_user = session_user AND current_setting('server_version_num')::integer / 10000 = 18
      AND NOT pg_is_in_recovery() AND current_setting('transaction_read_only') = 'off' AS conforme`
    if (preuve?.conforme !== true) throw new Error('CONTEXTE_REFUSE')
    await executer("SET search_path TO pg_catalog, pg_temp; SET statement_timeout TO '18s'; SET lock_timeout TO '3s'; SET idle_in_transaction_session_timeout TO '30s'")
    return { executer, fermer: () => pool.end({ timeout: 2 }) }
  } catch (erreur) {
    await pool.end({ timeout: 2 }).catch(() => {})
    throw erreur
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const journal = (...champs) => console.log('NEON_B DDL', ...champs)
  try {
    const selection = lireSelection(process.argv.length === 3 && process.argv[2])
    const preuves = await verifierInventaireDdl()
    journal('INVENTAIRE', 'EMPREINTES_OK_HORS_RESEAU')
    if (selection.length) {
      const saisies = { autorite: process.env.FR_NEON_B_DDL_AUTORITE, migration: process.env.FR_NEON_B_DDL_MIGRATION }
      delete process.env.FR_NEON_B_DDL_AUTORITE
      delete process.env.FR_NEON_B_DDL_MIGRATION
      if (!await executerDdlNeonB({ selection, saisies, ouvrir: ouvrirPostgres, ...preuves, journal })) process.exitCode = 1
    }
  } catch {
    journal('INVENTAIRE', 'REFUS_EXPURGE')
    process.exitCode = 1
  }
}
