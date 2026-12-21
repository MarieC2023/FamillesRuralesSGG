import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import { reserverTentative } from './limitation.js'
import { dansTransaction } from './transaction.js'

const referenceValide = id => typeof id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
const codeValide = code => typeof code === 'string' && /^(?:[0-9]{8}|[0-9]{4}-[0-9]{4})$/.test(code)
const validiteSecondes = 48 * 60 * 60

function empreinte(cle, reference, titulaire, code) {
  if (!(cle instanceof Uint8Array) || cle.byteLength < 32) throw new Error('CLE_ACTIVATION_INDISPONIBLE')
  return createHmac('sha256', cle).update(JSON.stringify(['activation:v1', reference, titulaire, code])).digest()
}

export const politiqueActivation = Object.freeze({
  ip: Object.freeze({ max: 5, secondes: 15 * 60 }),
  globale: Object.freeze({ max: 30, secondes: 5 * 60 }),
  invitation: Object.freeze({ max: 5, secondes: 30 * 60 })
})

export async function revoquerActivation(client, titulaire) {
  await client.query(`
    UPDATE app_auth.code_activation SET revoque_le = clock_timestamp()
    WHERE titulaire_id = $1 AND revoque_le IS NULL AND consomme_le IS NULL
  `, [titulaire])
}

// Appel interne après la vérification des permissions de gestion du compte.
export async function emettreActivation(client, cle, titulaire) {
  const { rows:[profil] } = await client.query(`
    SELECT revision_acces FROM app_auth.profil_securite p
    WHERE user_id = $1 AND etat = 'invite' AND COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') IN ('ADMIN', 'MANAGER') FOR UPDATE
  `, [titulaire])
  if (!profil) return null
  const reference = randomUUID()
  const chiffres = String(randomInt(100_000_000)).padStart(8, '0')
  await revoquerActivation(client, titulaire)
  await client.query(`
    INSERT INTO app_auth.code_activation (id, titulaire_id, revision_acces, empreinte)
    VALUES ($1, $2, $3, $4)
  `, [reference, titulaire, profil.revision_acces, empreinte(cle, reference, titulaire, chiffres)])
  return { reference, code:chiffres.slice(0,4) + '-' + chiffres.slice(4), validiteSecondes }
}

async function consulter(client, reference) {
  const { rows:[activation] } = await client.query(`
    SELECT a.titulaire_id, a.empreinte, a.consomme_le IS NOT NULL AS consomme,
           clock_timestamp() >= a.expire_le AS expire,
           a.revoque_le IS NULL AND a.revision_acces = p.revision_acces
             AND p.etat = 'invite' AS utilisable
    FROM app_auth.code_activation a
    JOIN app_auth.profil_securite p ON p.user_id = a.titulaire_id
    WHERE a.id = $1 AND COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') IN ('ADMIN','MANAGER')
  `, [reference])
  return activation
}

export async function activerAvecCode(pool, { config, cle, ip, reference, code, choisirMotDePasse }) {
  if (!referenceValide(reference) || !codeValide(code) || !ip) return { etat:'invalide' }
  const activation = await consulter(pool, reference)
  if (!activation) return { etat:'invalide' }
  const admettre = await reserverTentative(pool, config, [
    { dimension:'activation_ip', valeur:ip, ...politiqueActivation.ip },
    { dimension:'activation_globale', valeur:'service', ...politiqueActivation.globale },
    { dimension:'activation_invitation', valeur:reference, ...politiqueActivation.invitation }
  ])
  if (!admettre.admis) return { etat:'limite', attente:admettre.attente }

  const chiffres = code.replace('-', '')
  const attendu = empreinte(cle, reference, activation.titulaire_id, chiffres)
  if (!timingSafeEqual(activation.empreinte, attendu)) return { etat:'invalide' }
  // Révéler l’état seulement à qui possède le code, après les mêmes compteurs.
  if (activation.consomme) return { etat:'invalide', motif:'ACTIVATION_DEJA_UTILISEE' }
  if (activation.expire) return { etat:'invalide', motif:'ACTIVATION_EXPIREE' }
  if (!activation.utilisable) return { etat:'invalide' }
  const hash = await choisirMotDePasse()

  return dansTransaction(pool, async client => {
    const { rows:[profil] } = await client.query(`
      SELECT p.user_id, p.revision_acces, u.username FROM app_auth.profil_securite p
      JOIN app_auth."user" u ON u.id = p.user_id
      WHERE p.user_id = $1 AND p.etat = 'invite' AND COALESCE(to_jsonb(p)->>'role_metier', to_jsonb(p)->>'role') IN ('ADMIN','MANAGER') FOR UPDATE OF p
    `, [activation.titulaire_id])
    if (!profil) return { etat:'invalide' }
    const { rowCount } = await client.query(`
      UPDATE app_auth.code_activation SET consomme_le = clock_timestamp()
      WHERE id = $1 AND titulaire_id = $2 AND revision_acces = $3 AND empreinte = $4
        AND consomme_le IS NULL AND revoque_le IS NULL AND clock_timestamp() < expire_le
    `, [reference, profil.user_id, profil.revision_acces, attendu])
    if (rowCount !== 1) return { etat:'invalide' }
    const credential = await client.query(`
      INSERT INTO app_auth.account (id, "accountId", "providerId", "userId", password, "updatedAt")
      VALUES ($1, $2, 'credential', $3, $4, clock_timestamp())
      ON CONFLICT ("userId") WHERE "providerId" = 'credential'
      DO UPDATE SET password = EXCLUDED.password, "updatedAt" = EXCLUDED."updatedAt"
    `, [randomUUID(), profil.user_id, profil.user_id, hash])
    if (credential.rowCount !== 1) throw new Error('CREDENTIAL_INATTENDU')
    await client.query(`
      UPDATE app_auth.profil_securite SET etat = 'actif', revision_acces = revision_acces + 1 WHERE user_id = $1
    `, [profil.user_id])
    await client.query(`
      UPDATE app_auth.jeton_recuperation SET revoque_le = clock_timestamp()
      WHERE titulaire_id = $1 AND consomme_le IS NULL AND revoque_le IS NULL
    `, [profil.user_id])
    await client.query(`
      INSERT INTO app_auth.journal_securite (operation_id, acteur_id, cible_id, action, resultat)
      VALUES ($1, $2, $2, 'compte_active', 'reussi')
    `, [randomUUID(), profil.user_id])
    return { etat:'active', identifiant: profil.username }
  })
}
