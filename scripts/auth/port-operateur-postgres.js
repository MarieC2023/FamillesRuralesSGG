import { randomUUID } from 'node:crypto'

function erreur(code, operationId) {
  return Object.assign(new Error(code), operationId ? { operationId } : {})
}

function verifierUneLigne(resultat) {
  if (resultat.rowCount !== 1) throw erreur('ECRITURE_ADMIN_PLUS_INCOMPLETE')
}

function creerOperations(client, canal, operationId) {
  async function requete(sql, valeurs) {
    try {
      return await client.query(sql, valeurs)
    } catch {
      throw erreur('REQUETE_ADMIN_PLUS_REFUSEE')
    }
  }

  return {
    async attesterCanal() {
      const { rows } = await requete(`
        SELECT current_database() AS base, current_user AS role, session_user AS "roleSession"
      `)
      return { ...canal, ...rows[0] }
    },
    async verrouillerAdminPlus() {
      // Même verrou que l’enrôlement TOTP afin de sérialiser la remise à zéro avec le plugin.
      await requete('SELECT pg_catalog.pg_advisory_xact_lock(46821, 41)')
    },
    async lireProfilsAdminPlus() {
      const { rows } = await requete(`
        SELECT p.user_id AS id, u.username, p.etat, p.revision_acces AS revision
        FROM app_auth.profil_securite p JOIN app_auth."user" u ON u.id = p.user_id
        WHERE COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') = 'SUPER_ADMIN' ORDER BY p.user_id FOR UPDATE OF p, u
      `)
      return rows
    },
    async creerProfilEnEnrolement({ id, username, nom, email, passwordHash }) {
      verifierUneLigne(await requete(`
        INSERT INTO app_auth."user" (id, name, email, "emailVerified", username, "displayUsername", "twoFactorEnabled")
        VALUES ($1, $2, $3, false, $4, $4, false)
      `, [id, nom, email, username]))
      verifierUneLigne(await requete(`
        INSERT INTO app_auth.account ("accountId", "providerId", "userId", password, "updatedAt")
        VALUES ($1::uuid::text, 'credential', $1::uuid, $2, clock_timestamp())
      `, [id, passwordHash]))
      const { rows: [schema] } = await requete(`
        SELECT EXISTS (
          SELECT 1 FROM pg_catalog.pg_attribute
          WHERE attrelid = 'app_auth.profil_securite'::regclass
            AND attname = 'role_metier' AND NOT attisdropped
        ) AS permissions
      `)
      const colonneRole = schema.permissions ? 'role_metier' : 'role'
      verifierUneLigne(await requete(`
        INSERT INTO app_auth.profil_securite (user_id, ${colonneRole}, etat, enrollement_requis)
        VALUES ($1, 'SUPER_ADMIN', 'actif', true)
      `, [id]))
    },
    async enregistrerCode(id, revision, empreinte) {
      // Table dédiée proposée, à créer et habiliter seulement après validation du modèle opérateur.
      verifierUneLigne(await requete(`
        INSERT INTO app_auth.secours_admin_plus (titulaire_id, revision_acces, empreinte)
        VALUES ($1, $2, $3)
      `, [id, revision, empreinte]))
    },
    async consommerCode(id, revision, empreinte) {
      const resultat = await requete(`
        UPDATE app_auth.secours_admin_plus SET consomme_le = clock_timestamp()
        WHERE titulaire_id = $1 AND revision_acces = $2 AND empreinte = $3 AND consomme_le IS NULL
      `, [id, revision, empreinte])
      if (resultat.rowCount > 1) throw erreur('CODE_SECOURS_INCOHERENT')
      return resultat.rowCount === 1
    },
    async reinitialiserPourEnrolement({ id, revision, passwordHash }) {
      verifierUneLigne(await requete(`
        UPDATE app_auth.profil_securite p SET revision_acces = $2, enrollement_requis = true
        WHERE user_id = $1 AND revision_acces = $2::integer - 1 AND COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') = 'SUPER_ADMIN' AND etat = 'actif'
      `, [id, revision]))
      verifierUneLigne(await requete(`
        UPDATE app_auth.account SET password = $2, "updatedAt" = clock_timestamp()
        WHERE "userId" = $1 AND "providerId" = 'credential'
      `, [id, passwordHash]))
      verifierUneLigne(await requete(`
        UPDATE app_auth."user" SET "twoFactorEnabled" = false, "updatedAt" = clock_timestamp() WHERE id = $1
      `, [id]))
      await requete('DELETE FROM app_auth.session WHERE "userId" = $1', [id])
      await requete('DELETE FROM app_auth.defi_totp WHERE user_id = $1', [id])
      await requete('DELETE FROM app_auth."twoFactor" WHERE "userId" = $1', [id])
      await requete(`
        UPDATE app_auth.secours_admin_plus SET consomme_le = clock_timestamp()
        WHERE titulaire_id = $1 AND consomme_le IS NULL
      `, [id])
    },
    async auditer(action, id) {
      verifierUneLigne(await requete(`
        INSERT INTO app_auth.journal_securite (operation_id, cible_id, action, resultat)
        VALUES ($1, $2, $3, 'succes')
      `, [operationId, id, action]))
    }
  }
}

// Le connecteur opérateur doit livrer le même client que celui dont il atteste le canal direct.
// Le client est dédié à l’intervention et fermé même si l’issue du COMMIT reste incertaine.
export function creerPortOperateurPostgres(ouvrirCanalOperateur) {
  return {
    async transaction(travail) {
      const operationId = randomUUID()
      let connexion
      try {
        connexion = await ouvrirCanalOperateur()
      } catch {
        throw erreur('CANAL_ADMIN_PLUS_REFUSE')
      }
      const { client, attestation, fermer } = connexion
      const annuler = () => client.query('ROLLBACK').catch(() => {})
      try {
        try {
          await client.query('BEGIN')
          await client.query("SET LOCAL search_path TO pg_catalog")
          await client.query("SET LOCAL lock_timeout = '2s'")
          await client.query("SET LOCAL statement_timeout = '5s'")
        } catch {
          await annuler()
          throw erreur('TRANSACTION_ADMIN_PLUS_REFUSEE')
        }

        let resultat
        try {
          resultat = await travail(creerOperations(client, attestation, operationId))
        } catch (echec) {
          await annuler()
          throw echec
        }

        try {
          await client.query('COMMIT')
        } catch {
          throw erreur('COMMIT_ADMIN_PLUS_INCERTAIN', operationId)
        }
        return resultat
      } finally {
        await Promise.resolve().then(fermer).catch(() => {})
      }
    }
  }
}
