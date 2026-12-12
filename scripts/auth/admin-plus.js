import { Buffer } from 'node:buffer'
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { identifiantCanonique, motDePasseValide } from '../../server/auth/limites.js'

function refuser(code) {
  throw new Error(code)
}

function empreinteCode(code) {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code) ||
      Buffer.from(code, 'base64url').toString('base64url') !== code) refuser('CODE_SECOURS_INVALIDE')
  return createHash('sha256').update('admin-plus:secours:v1:').update(code).digest()
}

function verifierCanal(attendu, preuve) {
  if (attendu.environnement !== 'recette' || typeof attendu.hote !== 'string' || !attendu.hote || !attendu.idCible ||
      attendu.hote.includes('-pooler.') || !attendu.roleOperateur ||
      attendu.roleOperateur === 'fr_recette_service' || preuve?.role !== attendu.roleOperateur ||
      preuve?.roleSession !== preuve?.role || preuve?.hote !== attendu.hote ||
      preuve?.idCible !== attendu.idCible || preuve?.base !== 'neondb' ||
      preuve?.tls !== 'verify-full' || preuve?.authentification !== 'SCRAM-SHA-256-PLUS' ||
      preuve?.identiteOperateurVerifiee !== true) refuser('CANAL_ADMIN_PLUS_REFUSE')
}

// Le port technique doit attester le canal lui-même et maintenir le verrou jusqu’au commit.
export function preparerInterventionAdminPlus(portTechnique, cibleApprouvee) {
  const cible = { ...cibleApprouvee }
  return async ({ action, identifiant, nom, motDePasse, codeSecours, nouveauCodeSecours }) => {
    const amorcer = action === 'amorcer'
    if (!amorcer && action !== 'secourir') refuser('ACTION_ADMIN_PLUS_INCONNUE')
    const username = identifiantCanonique(identifiant)
    if (!username || !motDePasseValide(motDePasse) ||
        (amorcer && (typeof nom !== 'string' || !nom.trim() || nom.length > 120))) {
      refuser('SAISIE_ADMIN_PLUS_INVALIDE')
    }
    const nouvelleEmpreinte = empreinteCode(nouveauCodeSecours)
    const ancienneEmpreinte = amorcer ? null : empreinteCode(codeSecours)
    if (ancienneEmpreinte && timingSafeEqual(ancienneEmpreinte, nouvelleEmpreinte)) refuser('CODE_SECOURS_INVALIDE')

    return portTechnique.transaction(async tx => {
      verifierCanal(cible, await tx.attesterCanal())
      await tx.verrouillerAdminPlus()
      const profils = await tx.lireProfilsAdminPlus()

      if (amorcer) {
        if (profils.length !== 0) refuser('AMORCAGE_ADMIN_PLUS_REFUSE')
        const id = randomUUID()
        await tx.creerProfilEnEnrolement({
          id, username, nom: nom.trim(), email: id + '@comptes.invalid',
          passwordHash: await hashPassword(motDePasse)
        })
        await tx.enregistrerCode(id, 0, nouvelleEmpreinte)
        await tx.auditer('admin_plus_amorce', id)
        return { id }
      }

      const profil = profils.length === 1 ? profils[0] : null
      if (profil?.username !== username || profil?.etat !== 'actif' ||
          !Number.isSafeInteger(profil.revision) || profil.revision < 0 ||
          profil.revision >= 2_147_483_647 ||
          !await tx.consommerCode(profil.id, profil.revision, ancienneEmpreinte)) {
        refuser('SECOURS_ADMIN_PLUS_REFUSE')
      }
      const revision = profil.revision + 1
      await tx.reinitialiserPourEnrolement({
        id: profil.id, revision, passwordHash: await hashPassword(motDePasse)
      })
      await tx.enregistrerCode(profil.id, revision, nouvelleEmpreinte)
      await tx.auditer('admin_plus_secouru', profil.id)
      return { id: profil.id }
    })
  }
}
