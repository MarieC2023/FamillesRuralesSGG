import { categorieConnue } from './categories-documentaires.js'

export const espacesAdministrables = Object.freeze({
  restauration: 'Restauration scolaire',
  loisirs: 'Centre de loisirs',
  administratif: 'Documents administratifs',
  equipe: 'Équipe salariée',
  benevoles: 'Bénévoles'
})
export const restaurationHistorique = Object.freeze(['restauration'])
const restaurationGestionnaire = new Set(['restauration.menus', 'restauration.allergenes', 'restauration.fermetures'])

export function normaliserEspaces(valeur) {
  if (!Array.isArray(valeur) || !valeur.length || valeur.length > Object.keys(espacesAdministrables).length ||
      !valeur.every(id => typeof id === 'string' && Object.hasOwn(espacesAdministrables, id)) ||
      new Set(valeur).size !== valeur.length) return null
  return Object.keys(espacesAdministrables).filter(id => valeur.includes(id))
}

export function espacesDuGestionnaire(valeur) {
  // Avant la migration, et pour les clients historiques, seul le droit existant est repris.
  return valeur === undefined || valeur === null ? restaurationHistorique : normaliserEspaces(valeur) ?? []
}

export function peutVoirEspace(role, espaces, id) {
  return typeof id === 'string' && Object.hasOwn(espacesAdministrables, id) &&
    (['ADMIN', 'SUPER_ADMIN'].includes(role) || role === 'MANAGER' && espacesDuGestionnaire(espaces).includes(id))
}

export function peutVoirCategorie(role, espaces, categorie) {
  if (categorie === 'equipe' || categorie === 'benevoles') return peutVoirEspace(role, espaces, categorie)
  if (!categorieConnue(categorie)) return false
  if (categorie.startsWith('restauration.') && role === 'MANAGER' && !restaurationGestionnaire.has(categorie)) return false
  return peutVoirEspace(role, espaces, categorie.split('.')[0])
}
