import { lireOptionsNeonB } from './qualifier-neon-b.mjs'
import { creerPortSqlPostgresJs } from '../auth/runtime-postgres-js.js'

const tables = [
  '"user"', 'account', 'session', '"twoFactor"', 'verification', 'profil_securite',
  'preuve_session', 'defi_totp', 'jeton_recuperation', 'compteur_connexion', 'journal_securite',
  'code_activation', 'reauthentification_totp'
]
const dimensions = new Set(['connexion_ip','connexion_identifiant','activation_ip',
  'activation_globale','activation_invitation','recuperation_ip'])

function exiger(condition, statut) {
  if (!condition) throw new Error(statut)
}

function portProprietaire(postgres, options) {
  const pilote = postgres({ ...options, max:1, onnotice:false })
  return creerPortSqlPostgresJs(pilote)
}

async function verifierContexte(client) {
  const { rows:[preuve] } = await client.query(`
    SELECT current_database() = 'neondb' AND current_user = 'fr_recette_migration'
      AND session_user = current_user AND current_setting('server_version_num')::integer / 10000 = 18
      AND NOT pg_is_in_recovery() AND EXISTS (SELECT 1 FROM pg_catalog.pg_namespace
        WHERE nspname = 'app_auth' AND nspowner = current_user::regrole) AS conforme
  `)
  exiger(preuve?.conforme === true, 'CONTEXTE_NETTOYAGE_REFUSE')
}

async function vide(client) {
  const { rows:[preuve] } = await client.query('SELECT ' +
    tables.map(nom => 'NOT EXISTS (SELECT 1 FROM app_auth.' + nom + ')').join(' AND ') + ' AS vide')
  return preuve?.vide === true
}

function validerInventaire(inventaire) {
  const { prefixe, admin, manager, compteurs } = inventaire
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
  exiger(/^nb[0-9a-f]{20}$/.test(prefixe) && uuid.test(admin) &&
    (manager === null || (manager !== admin && uuid.test(manager))) &&
    Array.isArray(compteurs) && compteurs.length <= 8 && compteurs.every(cle =>
      Array.isArray(cle) && cle.length === 2 && dimensions.has(cle[0]) && /^[0-9a-f]{64}$/.test(cle[1])),
    'INVENTAIRE_NETTOYAGE_REFUSE')
}

export async function ouvrirNettoyageNeonB({ uri, postgres, matrice }) {
  const options = lireOptionsNeonB('migration','direct',uri)
  const pool = portProprietaire(postgres,options)
  let client
  try {
    client = await pool.connect()
    await client.query("SET statement_timeout TO '8s'; SET lock_timeout TO '2s'; SET search_path TO pg_catalog, pg_temp")
    await verifierContexte(client)
    const { rows:[verrou] } = await client.query('SELECT pg_try_advisory_lock(46821,20261215) AS acquis')
    exiger(verrou?.acquis === true, 'CAMPAGNE_DEJA_OUVERTE')
    // Contrôle de droits existant, vérifié par empreinte. Il ouvre sa propre transaction de lecture.
    exiger(typeof matrice === 'string', 'MATRICE_ABSENTE')
    const { rows:preuves } = await client.query(matrice)
    exiger(preuves.flat().some(ligne => ligne.resultat === 'MATRICE_NEON_B_OK'), 'MATRICE_AVANT_PARCOURS_REFUSEE')
    exiger(await vide(client), 'BASE_APPLICATION_NON_VIDE')
  } catch (erreur) {
    await pool.end()
    throw erreur
  }

  return {
    fermer: () => pool.end(),
    async nettoyer(inventaire) {
      validerInventaire(inventaire)
      const { prefixe, admin, manager, compteurs } = inventaire
      const noms = [prefixe + '_admin',prefixe + '_resto']
      let commitTente = false
      await client.query('BEGIN')
      try {
        const { rows:comptes } = await client.query(`
          SELECT u.id::text, u.username, u.name, u.email, p.role
          FROM app_auth."user" u LEFT JOIN app_auth.profil_securite p ON p.user_id = u.id
          WHERE u.username = ANY($1::text[]) OR u.id = ANY($2::uuid[]) FOR UPDATE OF u
        `,[noms,manager ? [admin,manager] : [admin]])
        exiger(comptes.length <= 2 && comptes.every(compte =>
          compte.email === compte.id + '@comptes.invalid' && (
            compte.username === noms[0] && compte.id === admin && compte.name === 'Fixture Neon B direction' && compte.role === 'ADMIN' ||
            compte.username === noms[1] && compte.id !== admin && (!manager || compte.id === manager) &&
              compte.name === 'Fixture Neon B restauration' && compte.role === 'MANAGER'
          )), 'IDENTITE_FIXTURE_INATTENDUE')
        const ids = comptes.map(compte => compte.id)
        const { rowCount:compteursSupprimes } = await client.query(`
          DELETE FROM app_auth.compteur_connexion c USING unnest($1::text[], $2::text[]) AS exact(dimension, hex)
          WHERE (c.dimension,c.empreinte) = (exact.dimension,decode(exact.hex,'hex'))
        `,[compteurs.map(cle => cle[0]),compteurs.map(cle => cle[1])])
        // Les deux extrémités d'une relation doivent rester dans la campagne.
        await client.query(`
          DELETE FROM app_auth.journal_securite WHERE
            (acteur_id = ANY($1::uuid[]) OR cible_id = ANY($1::uuid[]))
             AND (acteur_id IS NULL OR acteur_id = ANY($1::uuid[]))
             AND (cible_id IS NULL OR cible_id = ANY($1::uuid[]))
        `,[ids])
        await client.query(`
          DELETE FROM app_auth.jeton_recuperation
          WHERE titulaire_id = ANY($1::uuid[]) AND initiateur_id = ANY($1::uuid[])
        `,[ids])
        for (const [table,colonne] of [
          ['reauthentification_totp','utilisateur_id'],['defi_totp','user_id'],
          ['code_activation','titulaire_id'],['profil_securite','user_id']
        ]) {
          await client.query('DELETE FROM app_auth.' + table + ' WHERE ' + colonne + ' = ANY($1::uuid[])',[ids])
        }
        const { rowCount:comptesSupprimes } = await client.query(
          'DELETE FROM app_auth."user" WHERE id = ANY($1::uuid[]) AND username = ANY($2::text[])',[ids,noms])
        // Les clés étrangères de 001/003 suppriment account, session, twoFactor et preuve_session.
        exiger(comptesSupprimes === ids.length && await vide(client), 'RESIDU_OU_DONNEE_ETRANGERE')
        commitTente = true
        const resultat = await client.query('COMMIT')
        exiger(resultat.command === 'COMMIT', 'COMMIT_NETTOYAGE_INCERTAIN')
        return { comptesSupprimes, compteursSupprimes }
      } catch (erreur) {
        if (commitTente) throw new Error('COMMIT_NETTOYAGE_INCERTAIN')
        try {
          const resultat = await client.query('ROLLBACK')
          exiger(resultat.command === 'ROLLBACK', 'ROLLBACK_NETTOYAGE_INCERTAIN')
        } catch { throw new Error('ROLLBACK_NETTOYAGE_INCERTAIN') }
        if (['IDENTITE_FIXTURE_INATTENDUE','RESIDU_OU_DONNEE_ETRANGERE'].includes(erreur.message)) throw erreur
        throw new Error('NETTOYAGE_ANNULE')
      }
    },
    async verifierApresFermeture() {
      client.release()
      await pool.end()
      const neuf = portProprietaire(postgres,options)
      try {
        await verifierContexte(neuf)
        exiger(await vide(neuf), 'ABSENCE_NON_CONFIRMEE')
      } finally { await neuf.end() }
    }
  }
}
