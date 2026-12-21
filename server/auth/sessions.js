import { createHash, randomUUID } from 'node:crypto'
import { DUREE_DEFI_SECONDES, sessionExisteDansLeDelai } from './limites.js'
import { dansTransaction } from './transaction.js'
import { accesMetier, profilActif, ROLES } from './permissions.js'

const empreinteDefi = valeur => createHash('sha256').update(valeur).digest()

export async function executerEnrollementExclusif(pool, operation) {
  // Le plugin lit puis modifie le facteur en plusieurs requêtes.
  // Une transaction distincte conserve le verrou pendant ces appels au plugin.
  return dansTransaction(pool, async client => {
    const { rows: [resultat] } = await client.query(
      'SELECT pg_catalog.pg_try_advisory_xact_lock(46821, 41) AS disponible'
    )
    return resultat.disponible ? await operation() : null
  })
}

export async function supprimerDefi(pool, cookie) {
  if (cookie) await pool.query('DELETE FROM app_auth.defi_totp WHERE empreinte = $1', [empreinteDefi(cookie)])
}

export async function supprimerSessionSansPreuve(pool, session) {
  if (!session) return
  await pool.query(`
    DELETE FROM app_auth.session s WHERE s.id = $1 AND s."userId" = $2
      AND NOT EXISTS (SELECT 1 FROM app_auth.preuve_session p WHERE p.session_id = s.id)
  `, [session.id, session.userId])
}

export async function profilParIdentifiant(pool, identifiant) {
  const { rows: [profil] } = await pool.query(`
    SELECT p.user_id, COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') AS role, p.etat, p.enrollement_requis, p.revision_acces
    FROM app_auth.profil_securite p JOIN app_auth."user" u ON u.id = p.user_id
    WHERE u.username = $1
  `, [identifiant])
  return profil ?? null
}

export async function lireSessionBetterAuth(auth, headers) {
  const resultat = await auth.api.getSession({
    headers, query: { disableCookieCache: true, disableRefresh: true }
  })
  return sessionExisteDansLeDelai(resultat?.session) &&
    resultat.user?.id === resultat.session.userId ? resultat.session : null
}

export async function lirePreuveSession(executeur, session, { verrouiller = false } = {}) {
  const { rows: [preuve] } = await executeur.query(`
    SELECT s.id AS session_id, s."createdAt" AS session_creee_le,
           p.user_id, u.name AS nom, COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') AS role, p.etat, p.enrollement_requis, p.revision_acces, a.usage, a.mot_de_passe_verifie_le,
           to_jsonb(p)->'espaces_gestion' AS espaces_gestion, to_jsonb(p) ? 'role_metier' AS permissions_v2,
           CASE WHEN a.totp_verifie_le >= s."createdAt" AND a.totp_verifie_le <= clock_timestamp()
             AND u."twoFactorEnabled" = true AND EXISTS (
             SELECT 1 FROM app_auth."twoFactor" t WHERE t."userId" = u.id AND t.verified = true
           ) THEN a.totp_verifie_le END AS totp_verifie_le
    FROM app_auth.session s
    JOIN app_auth.preuve_session a ON a.session_id = s.id
    JOIN app_auth.profil_securite p ON p.user_id = s."userId"
    JOIN app_auth."user" u ON u.id = p.user_id
    WHERE s.id = $1 AND s."userId" = $2 AND a.revision_acces = p.revision_acces
      AND s."createdAt" <= clock_timestamp()
      AND clock_timestamp() < LEAST(s."expiresAt", s."createdAt" + interval '8 hours')
    ${verrouiller ? 'FOR UPDATE OF p, s' : ''}
  `, [session.id, session.userId])
  return profilActif(preuve) && (preuve.permissions_v2 === true) === Array.isArray(preuve.espaces_gestion) ? preuve : null
}

export async function lireAcces({ auth, pool, headers }) {
  const session = await lireSessionBetterAuth(auth, headers)
  return session ? lirePreuveSession(pool, session) : null
}

export function sessionFraiche(preuve, secondes, maintenant = Date.now()) {
  if (!accesMetier(preuve) || !secondes) return false
  const preuveLe = preuve.role === ROLES.SUPER_ADMIN ? preuve.totp_verifie_le :
    preuve.mot_de_passe_verifie_le ?? preuve.session_creee_le
  const date = new Date(preuveLe).getTime()
  return preuveLe != null && date <= maintenant && maintenant < date + secondes * 1000
}

async function verrouillerProfil(client, instantane) {
  const { rows: [profil] } = await client.query(`
    SELECT user_id, COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') AS role, etat, enrollement_requis, revision_acces
    FROM app_auth.profil_securite p WHERE user_id = $1 FOR UPDATE
  `, [instantane.user_id])
  return profilActif(profil) && profil.revision_acces === instantane.revision_acces &&
    profil.role === instantane.role ? profil : null
}

export async function renouvelerPreuve(pool, instantane, session, { hash, empreinteTotp }) {
  return dansTransaction(pool, async client => {
    const profil = await verrouillerProfil(client, instantane)
    if (!profil || (profil.role === ROLES.SUPER_ADMIN) !== Boolean(empreinteTotp)) return false
    const preuve = await lirePreuveSession(client, session, { verrouiller:true })
    if (!accesMetier(preuve) || preuve.user_id !== profil.user_id) return false
    const { rows:[credential] } = await client.query(`
      SELECT 1 FROM app_auth.account
      WHERE "userId" = $1 AND "providerId" = 'credential' AND password = $2
    `, [profil.user_id, hash])
    if (!credential) return false
    if (empreinteTotp) {
      await client.query(`
        DELETE FROM app_auth.reauthentification_totp WHERE (utilisateur_id, empreinte) IN (
          SELECT utilisateur_id, empreinte FROM app_auth.reauthentification_totp
          WHERE expiration <= clock_timestamp() ORDER BY expiration LIMIT 32
        )
      `)
      const insertion = await client.query(`
        INSERT INTO app_auth.reauthentification_totp (utilisateur_id, empreinte, expiration)
        VALUES ($1, $2, clock_timestamp() + interval '2 minutes')
        ON CONFLICT DO NOTHING
      `, [profil.user_id, empreinteTotp])
      if (insertion.rowCount !== 1) return false
    }
    const maj = await client.query(`
      WITH date AS (SELECT clock_timestamp() AS maintenant)
      UPDATE app_auth.preuve_session p SET mot_de_passe_verifie_le = date.maintenant,
        totp_verifie_le = CASE WHEN $3::boolean THEN date.maintenant ELSE p.totp_verifie_le END
      FROM date, app_auth.session s WHERE p.session_id = $1 AND s.id = p.session_id
        AND p.revision_acces = $2 AND p.usage = 'metier'
        AND date.maintenant < least(s."expiresAt", s."createdAt" + interval '8 hours')
    `, [session.id, profil.revision_acces, Boolean(empreinteTotp)])
    if (maj.rowCount !== 1) throw new Error('PREUVE_SESSION_NON_RENOUVELEE')
    return true
  })
}

async function inscrirePreuve(client, profil, session, usage, avecTotp) {
  const inscription = await client.query(`
    INSERT INTO app_auth.preuve_session (session_id, revision_acces, usage, totp_verifie_le)
    SELECT s.id, $3, $4, CASE WHEN $5::boolean THEN clock_timestamp() END
    FROM app_auth.session s
    WHERE s.id = $1 AND s."userId" = $2 AND s."createdAt" <= clock_timestamp()
      AND clock_timestamp() < LEAST(
      s."expiresAt", s."createdAt" + interval '8 hours'
    )
    ON CONFLICT (session_id) DO UPDATE SET usage = excluded.usage,
      totp_verifie_le = excluded.totp_verifie_le
    WHERE preuve_session.usage = 'enrollement' AND $5::boolean
      AND preuve_session.revision_acces = excluded.revision_acces
  `, [session.id, profil.user_id, profil.revision_acces, usage, avecTotp])
  return inscription.rowCount === 1
}

export async function attesterMotDePasse(pool, instantane, session) {
  if (!profilActif(instantane) || session?.userId !== instantane.user_id) return null
  return dansTransaction(pool, async client => {
    const profil = await verrouillerProfil(client, instantane)
    if (!profil) return null
    if (profil.role === ROLES.SUPER_ADMIN && !profil.enrollement_requis) return null
    const usage = profil.role === ROLES.SUPER_ADMIN ? 'enrollement' : 'metier'
    const inscrit = await inscrirePreuve(client, profil, session, usage, false)
    return inscrit ? usage : null
  })
}

export async function enregistrerDefi(pool, instantane, cookie) {
  if (!cookie || instantane?.role !== ROLES.SUPER_ADMIN || !profilActif(instantane) ||
      instantane.enrollement_requis) return false
  return dansTransaction(pool, async client => {
    const profil = await verrouillerProfil(client, instantane)
    if (!profil || profil.enrollement_requis) return false
    await client.query(`
      DELETE FROM app_auth.defi_totp WHERE empreinte IN (
        SELECT empreinte FROM app_auth.defi_totp WHERE expire_le <= clock_timestamp()
        ORDER BY expire_le LIMIT 32
      )
    `)
    const creation = await client.query(`
      INSERT INTO app_auth.defi_totp (empreinte, user_id, revision_acces, expire_le)
      VALUES ($1, $2, $3, clock_timestamp() + $4::integer * interval '1 second')
      ON CONFLICT DO NOTHING
    `, [empreinteDefi(cookie), profil.user_id, profil.revision_acces, DUREE_DEFI_SECONDES])
    return creation.rowCount === 1
  })
}

export async function lireDefi(pool, cookie) {
  if (!cookie) return null
  const { rows: [defi] } = await pool.query(`
    SELECT p.user_id, COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') AS role, p.etat, p.enrollement_requis, p.revision_acces
    FROM app_auth.defi_totp d JOIN app_auth.profil_securite p ON p.user_id = d.user_id
    WHERE d.empreinte = $1 AND d.revision_acces = p.revision_acces
      AND clock_timestamp() < d.expire_le
      AND COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') = 'SUPER_ADMIN' AND p.etat = 'actif' AND NOT p.enrollement_requis
  `, [empreinteDefi(cookie)])
  return defi ?? null
}

export async function attesterTotp(pool, instantane, session, { cookie, enrollement }) {
  if (instantane?.role !== ROLES.SUPER_ADMIN || session?.userId !== instantane.user_id) return false
  return dansTransaction(pool, async client => {
    const profil = await verrouillerProfil(client, instantane)
    if (!profil || profil.enrollement_requis !== enrollement) return false

    const { rows: [facteur] } = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM app_auth."twoFactor" t JOIN app_auth."user" u ON u.id = t."userId"
        WHERE u.id = $1 AND u."twoFactorEnabled" = true AND t.verified = true
      ) AS verifie
    `, [profil.user_id])
    if (!facteur?.verifie) return false

    if (!enrollement) {
      const consommation = await client.query(`
        DELETE FROM app_auth.defi_totp WHERE empreinte = $1 AND user_id = $2
          AND revision_acces = $3 AND clock_timestamp() < expire_le
      `, [empreinteDefi(cookie), profil.user_id, profil.revision_acces])
      if (consommation.rowCount !== 1) return false
    }

    if (!await inscrirePreuve(client, profil, session, 'metier', true)) {
      throw new Error('PREUVE_SESSION_NON_ENREGISTREE')
    }
    if (enrollement) {
      const resultat = await client.query(`
        UPDATE app_auth.profil_securite SET enrollement_requis = false
        WHERE user_id = $1 AND enrollement_requis = true
      `, [profil.user_id])
      if (resultat.rowCount !== 1) throw new Error('ENROLLEMENT_NON_ENREGISTRE')
      await client.query(`
        INSERT INTO app_auth.journal_securite (operation_id, acteur_id, cible_id, action, resultat)
        VALUES ($1, $2, $3, $4, 'reussi')
      `, [randomUUID(), profil.user_id, profil.user_id, 'double_authentification_configuree'])
    }
    return true
  })
}
