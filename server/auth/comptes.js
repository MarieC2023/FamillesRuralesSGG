import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { DUREE_RECUPERATION_SECONDES } from './limites.js'
import { accesMetier, peutGererCompte, ROLES } from './permissions.js'
import { lirePreuveSession } from './sessions.js'
import { dansTransaction } from './transaction.js'
import { normaliserEspaces, espacesDuGestionnaire } from '../../shared/espaces-administrables.js'
import { emettreActivation } from './activation-code.js'

const empreinteJeton = jeton => createHash('sha256').update(jeton, 'utf8').digest()
export const estJetonRecuperation = valeur => typeof valeur === 'string' && /^[a-zA-Z0-9_-]{43}$/.test(valeur)
export const estUuid = valeur => typeof valeur === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(valeur)

async function journaliser(client, acteur, cible, action, resultat = 'reussi') {
  await client.query(`
    INSERT INTO app_auth.journal_securite (operation_id, acteur_id, cible_id, action, resultat)
    VALUES ($1, $2, $3, $4, $5)
  `, [randomUUID(), acteur, cible, action, resultat])
}

async function verrouillerProfils(client, ids) {
  const { rows } = await client.query(`
    SELECT user_id, COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') AS role, etat, revision_acces, to_jsonb(p)->'espaces_gestion' AS espaces_gestion FROM app_auth.profil_securite p
    WHERE user_id = ANY($1::uuid[]) ORDER BY user_id FOR UPDATE
  `, [ids])
  return rows
}

async function revocation(client, id) {
  const { rowCount } = await client.query(`
    UPDATE app_auth.profil_securite SET revision_acces = revision_acces + 1 WHERE user_id = $1
  `, [id])
  if (rowCount !== 1) throw new Error('REVOCATION_INCOMPLETE')
  await client.query('DELETE FROM app_auth.session WHERE "userId" = $1', [id])
  await client.query('DELETE FROM app_auth.defi_totp WHERE user_id = $1', [id])
  await client.query(`
    UPDATE app_auth.jeton_recuperation SET revoque_le = clock_timestamp()
    WHERE titulaire_id = $1 AND revoque_le IS NULL AND consomme_le IS NULL
  `, [id])
}

async function emettreJeton(client, acteur, cible, but) {
  await client.query(`
    UPDATE app_auth.jeton_recuperation SET revoque_le = clock_timestamp()
    WHERE titulaire_id = $1 AND but = $2 AND revoque_le IS NULL AND consomme_le IS NULL
  `, [cible, but])

  const jeton = randomBytes(32).toString('base64url')
  const emission = await client.query(`
    INSERT INTO app_auth.jeton_recuperation (titulaire_id, initiateur_id, but, empreinte, expire_le)
    VALUES ($1, $2, $3, $4, clock_timestamp() + $5::integer * interval '1 second')
  `, [cible, acteur, but, empreinteJeton(jeton), DUREE_RECUPERATION_SECONDES])
  if (emission.rowCount !== 1) throw new Error('EMISSION_INCOMPLETE')
  return jeton
}

async function adminDisponible(client, id, personnalise) {
  // Sérialise les créations et promotions ADMIN au sein de la recette.
  await client.query('SELECT pg_catalog.pg_advisory_xact_lock(46821, 40)')
  const colonne = personnalise ? 'role_metier' : 'role'
  const { rows: [resultat] } = await client.query(`
    SELECT NOT EXISTS (
      SELECT 1 FROM app_auth.profil_securite
      WHERE ${colonne} = 'ADMIN' AND ($1::uuid IS NULL OR user_id <> $1)
    ) AS disponible
  `, [id])
  return resultat.disponible
}

export class ConflitCompte extends Error {}

export async function listerComptes(pool, session) {
  // Autorisation et données issues du même instantané de lecture.
  return dansTransaction(pool, async client => {
    await verrouillerProfils(client, [session.userId])
    const acteur = await lirePreuveSession(client, session, { verrouiller: true })
    if (!accesMetier(acteur) || acteur.role === ROLES.MANAGER) return null
    const roles = acteur.role === ROLES.SUPER_ADMIN ? [ROLES.ADMIN, ROLES.MANAGER] : [ROLES.MANAGER]
    const { rows } = await client.query(`
      SELECT p.user_id AS id, u.username AS identifiant, u.name AS nom, COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') AS role, p.etat, p.revision_acces AS revision, to_jsonb(p)->'espaces_gestion' AS espaces_gestion
      FROM app_auth.profil_securite p JOIN app_auth."user" u ON u.id = p.user_id
      WHERE COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') = ANY($1::text[]) ORDER BY u.username LIMIT 100
    `, [roles])
    return rows.map(({ espaces_gestion, ...compte }) => ({ ...compte, ...(Array.isArray(espaces_gestion) && { espaces: espaces_gestion }) }))
  })
}

export async function creerCompte(pool, session, compte, cleActivation) {
  return dansTransaction(pool, async client => {
    await verrouillerProfils(client, [session.userId])
    const id = randomUUID()
    const acteur = await lirePreuveSession(client, session, { verrouiller: true })
    if (!peutGererCompte(acteur, { user_id: id, role: compte.role })) return null
    const personnalise = Array.isArray(acteur.espaces_gestion)
    if (compte.role === ROLES.ADMIN && !await adminDisponible(client, null, personnalise)) return null
    const espaces = compte.role === ROLES.MANAGER ? normaliserEspaces(compte.espaces) : []
    if (personnalise ? !espaces || (compte.role !== ROLES.MANAGER && compte.espaces !== undefined) : compte.espaces !== undefined) return null

    await client.query(`
      INSERT INTO app_auth."user" (id, name, email, "emailVerified", username, "displayUsername")
      VALUES ($1, $2, $3, false, $4, $4)
    `, [id, compte.nom, `${id}@comptes.invalid`, compte.identifiant])
    if (personnalise) await client.query(`
      INSERT INTO app_auth.profil_securite (user_id, role_metier, etat, espaces_gestion) VALUES ($1, $2, 'invite', $3)
    `, [id, compte.role, espaces])
    else await client.query(`
      INSERT INTO app_auth.profil_securite (user_id, role, etat) VALUES ($1, $2, 'invite')
    `, [id, compte.role])
    const remise = await emettreInvitation(client, acteur.user_id, id, cleActivation)
    await journaliser(client, acteur.user_id, id, 'compte_cree')
    if (personnalise && espaces.length) await journaliser(client, acteur.user_id, id, 'permissions_modifiees',
      JSON.stringify({ ajoutes: espaces, retires: [] }))
    return { id, ...remise }
  })
}

async function emettreInvitation(client, acteur, id, cleActivation) {
  if (!cleActivation) {
    return { jeton: await emettreJeton(client, acteur, id, 'invitation'), validiteSecondes: DUREE_RECUPERATION_SECONDES }
  }
  const invitation = await emettreActivation(client, cleActivation, id)
  if (!invitation) throw new Error('EMISSION_INCOMPLETE')
  return { invitation }
}

export async function agirSurCompte(pool, session, { action, id, role, nom, espaces, revision, cleActivation }) {
  return dansTransaction(pool, async client => {
    const profils = await verrouillerProfils(client, [session.userId, id])
    const cible = profils.find(profil => profil.user_id === id)
    const acteur = await lirePreuveSession(client, session, { verrouiller: true })
    if (!peutGererCompte(acteur, cible)) return null
    if (revision !== undefined && cible.revision_acces !== revision) throw new ConflitCompte()

    if (action === 'nom') {
      const resultat = await client.query('UPDATE app_auth."user" SET name = $2, "updatedAt" = clock_timestamp() WHERE id = $1', [id, nom])
      if (resultat.rowCount !== 1) throw new Error('MODIFICATION_COMPTE_INCOMPLETE')
      await journaliser(client, acteur.user_id, id, 'nom_modifie')
      return { ok: true }
    }
    if (action === 'emettre' && cible.etat === 'invite') {
      const remise = await emettreInvitation(client, acteur.user_id, id, cleActivation)
      await journaliser(client, acteur.user_id, id, 'jeton_emis')
      return remise
    }
    if ((action === 'reactiver' && cible.etat === 'desactive') ||
        (action === 'emettre' && cible.etat === 'actif')) {
      if (!cleActivation) throw new Error('CLE_ACTIVATION_INDISPONIBLE')
      const resultat = await client.query("UPDATE app_auth.profil_securite SET etat = 'invite' WHERE user_id = $1", [id])
      if (resultat.rowCount !== 1) throw new Error('MODIFICATION_COMPTE_INCOMPLETE')
      await revocation(client, id)
      const remise = await emettreInvitation(client, acteur.user_id, id, cleActivation)
      await journaliser(client, acteur.user_id, id, action === 'reactiver' ? 'compte_reactive' : 'acces_reinitialise')
      return remise
    }

    let modification
    let delta
    const personnalise = Array.isArray(cible.espaces_gestion)
    if (action === 'permissions') {
      const nouveaux = normaliserEspaces(espaces)
      if (!personnalise || cible.role !== ROLES.MANAGER || !nouveaux || revision === undefined) return null
      const anciens = espacesDuGestionnaire(cible.espaces_gestion)
      delta = { ajoutes: nouveaux.filter(e => !anciens.includes(e)), retires: anciens.filter(e => !nouveaux.includes(e)) }
      if (!delta.ajoutes.length && !delta.retires.length) return { ok: true }
      modification = await client.query('UPDATE app_auth.profil_securite SET espaces_gestion = $2 WHERE user_id = $1', [id, nouveaux])
    } else if (action === 'desactiver') {
      if (cible.etat === 'desactive') return null
      modification = await client.query("UPDATE app_auth.profil_securite SET etat = 'desactive' WHERE user_id = $1", [id])
    } else if (action === 'role') {
      if (acteur.role !== ROLES.SUPER_ADMIN || !['actif', 'invite'].includes(cible.etat) ||
          ![ROLES.ADMIN, ROLES.MANAGER].includes(role) || role === cible.role ||
          (role === ROLES.ADMIN && !await adminDisponible(client, id, personnalise))) return null
      if (personnalise) {
        const nouveaux = role === ROLES.MANAGER ? normaliserEspaces(espaces) : []
        if (!nouveaux || revision === undefined || (role === ROLES.ADMIN && espaces !== undefined)) return null
        delta = { ajoutes: nouveaux, retires: cible.espaces_gestion }
        modification = await client.query('UPDATE app_auth.profil_securite SET role_metier = $2, espaces_gestion = $3 WHERE user_id = $1', [id, role, nouveaux])
      } else {
        if (espaces !== undefined) return null
        modification = await client.query('UPDATE app_auth.profil_securite SET role = $2 WHERE user_id = $1', [id, role])
      }
    } else {
      return null
    }

    if (modification.rowCount !== 1) throw new Error('MODIFICATION_COMPTE_INCOMPLETE')
    await revocation(client, id)
    if (action !== 'permissions') await journaliser(client, acteur.user_id, id, action === 'role' ? 'role_modifie' : 'compte_desactive')
    if (delta) await journaliser(client, acteur.user_id, id, 'permissions_modifiees', JSON.stringify(delta))
    return { ok: true }
  })
}

export async function lireMotDePasseActuel(pool, session) {
  const { rows: [compte] } = await pool.query(`
    SELECT a.password, u.username FROM app_auth.account a
    JOIN app_auth."user" u ON u.id = a."userId"
    WHERE a."userId" = $1 AND a."providerId" = 'credential'
  `, [session.userId])
  return compte?.password && compte.username ? compte : null
}

export async function changerMotDePasse(pool, session, precedent, nouveau) {
  return dansTransaction(pool, async client => {
    await verrouillerProfils(client, [session.userId])
    const acteur = await lirePreuveSession(client, session, { verrouiller: true })
    if (!accesMetier(acteur) || acteur.role === ROLES.SUPER_ADMIN) return false
    const changement = await client.query(`
      UPDATE app_auth.account SET password = $3, "updatedAt" = clock_timestamp()
      WHERE "userId" = $1 AND "providerId" = 'credential' AND password = $2
    `, [acteur.user_id, precedent, nouveau])
    if (changement.rowCount !== 1) return false

    await revocation(client, acteur.user_id)
    await journaliser(client, acteur.user_id, acteur.user_id, 'mot_de_passe_modifie')
    return true
  })
}

export async function jetonRecuperable(pool, jeton, autoriserInvitation = true) {
  if (!estJetonRecuperation(jeton)) return false
  const { rows: [resultat] } = await pool.query(`
    SELECT EXISTS (
      SELECT 1 FROM app_auth.jeton_recuperation j JOIN app_auth.profil_securite p ON p.user_id = j.titulaire_id
      WHERE j.empreinte = $1 AND j.consomme_le IS NULL AND j.revoque_le IS NULL
        AND clock_timestamp() < j.expire_le AND COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') <> 'SUPER_ADMIN'
        AND (($2::boolean AND j.but = 'invitation' AND p.etat = 'invite') OR (j.but = 'recuperation' AND p.etat = 'actif'))
    ) AS valide
  `, [empreinteJeton(jeton), autoriserInvitation])
  return resultat?.valide === true
}

export async function consommerRecuperation(pool, jeton, hash, autoriserInvitation = true) {
  if (!estJetonRecuperation(jeton)) return false
  const empreinte = empreinteJeton(jeton)
  return dansTransaction(pool, async client => {
    const { rows: [indice] } = await client.query(`
      SELECT titulaire_id FROM app_auth.jeton_recuperation WHERE empreinte = $1
    `, [empreinte])
    if (!indice) return false
    const [profil] = await verrouillerProfils(client, [indice.titulaire_id])
    if (!profil || profil.role === ROLES.SUPER_ADMIN || !['actif', 'invite'].includes(profil.etat)) return false

    const invitation = profil.etat === 'invite'
    if (invitation && !autoriserInvitation) return false
    const { rows: [consomme] } = await client.query(`
      UPDATE app_auth.jeton_recuperation SET consomme_le = clock_timestamp()
      WHERE empreinte = $1 AND titulaire_id = $2 AND but = $3
        AND consomme_le IS NULL AND revoque_le IS NULL AND clock_timestamp() < expire_le
      RETURNING id
    `, [empreinte, profil.user_id, invitation ? 'invitation' : 'recuperation'])
    if (!consomme) return false

    const ecriture = invitation ? await client.query(`
      INSERT INTO app_auth.account (id, "accountId", "providerId", "userId", password, "updatedAt")
      VALUES ($1, $2, 'credential', $3, $4, clock_timestamp())
      ON CONFLICT ("userId") WHERE "providerId" = 'credential'
      DO UPDATE SET password = EXCLUDED.password, "updatedAt" = EXCLUDED."updatedAt"
    `, [randomUUID(), profil.user_id, profil.user_id, hash]) : await client.query(`
      UPDATE app_auth.account SET password = $2, "updatedAt" = clock_timestamp()
      WHERE "userId" = $1 AND "providerId" = 'credential'
    `, [profil.user_id, hash])
    if (ecriture.rowCount !== 1) throw new Error('CREDENTIAL_INATTENDU')

    if (invitation) {
      const activation = await client.query(`
        UPDATE app_auth.profil_securite SET etat = 'actif' WHERE user_id = $1 AND etat = 'invite'
      `, [profil.user_id])
      if (activation.rowCount !== 1) throw new Error('ACTIVATION_INCOMPLETE')
    }
    await revocation(client, profil.user_id)
    await journaliser(client, profil.user_id, profil.user_id, invitation ? 'compte_active' : 'acces_recupere')
    return true
  })
}
