import { categorieConnue } from '../../shared/categories-documentaires.js'

export const ROLES = Object.freeze({ SUPER_ADMIN: 'SUPER_ADMIN', ADMIN: 'ADMIN', MANAGER: 'MANAGER' })
const roles = new Set(Object.values(ROLES))
const categoriesManager = new Set(['restauration.menus', 'restauration.allergenes', 'restauration.fermetures'])

export function profilActif(profil) {
  return profil?.etat === 'actif' && roles.has(profil.role)
}

export function accesMetier(profil) {
  return profilActif(profil) && profil.usage === 'metier' &&
    (profil.role !== ROLES.SUPER_ADMIN || Boolean(profil.totp_verifie_le) && !profil.enrollement_requis)
}

export function peutGererDocuments(acteur, categories) {
  return accesMetier(acteur) && Array.isArray(categories) && categories.length > 0 &&
    categories.every(categorie => categorieConnue(categorie) &&
      (acteur.role !== ROLES.MANAGER || categoriesManager.has(categorie)))
}

export function peutGererCompte(acteur, cible) {
  return accesMetier(acteur) && acteur.user_id !== cible?.user_id &&
    (cible?.role === ROLES.MANAGER && [ROLES.ADMIN, ROLES.SUPER_ADMIN].includes(acteur.role) ||
      cible?.role === ROLES.ADMIN && acteur.role === ROLES.SUPER_ADMIN)
}
