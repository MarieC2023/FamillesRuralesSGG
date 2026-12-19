import { exigerInstant, instantValide, lireInstant } from './dates.js'
import { uuidValide } from './referentiel.js'
import { inscriptionsLoisirs, standardLoisirsActif } from '../../shared/espaces-loisirs.js'

export const BLOCS_PUBLICS = Object.freeze(['loisirs', 'documents-administratifs'])

export function estRubriqueValide(rubrique) {
  return rubrique && Object.keys(rubrique).length === 5 &&
    typeof rubrique.titre === 'string' && rubrique.titre.trim() === rubrique.titre &&
    rubrique.titre.length > 0 && rubrique.titre.length <= 120 &&
    Number.isSafeInteger(rubrique.rang) && rubrique.rang >= 0 &&
    typeof rubrique.visible === 'boolean' &&
    [rubrique.debut, rubrique.fin].every(date => date === null || instantValide(date)) &&
    (rubrique.debut === null || rubrique.fin === null || lireInstant(rubrique.debut) < lireInstant(rubrique.fin))
}

export function emplacementsValides(document, rubriques, liste) {
  return (document.category === 'administratif' || document.category.startsWith('loisirs.')) &&
    Array.isArray(liste) && liste.length <= 12 && new Set(liste).size === liste.length &&
    liste.every(emplacement => typeof emplacement === 'string' && (
      document.category === 'administratif' && BLOCS_PUBLICS.includes(emplacement) ||
      (document.category === 'administratif' || document.category.startsWith('loisirs.')) &&
        uuidValide(emplacement) && Object.hasOwn(rubriques, emplacement)
    ))
}

export function rubriqueVisible(rubrique, maintenant) {
  const borne = exigerInstant(maintenant)
  return rubrique.visible && (rubrique.debut === null || lireInstant(rubrique.debut) <= borne) &&
    (rubrique.fin === null || borne < lireInstant(rubrique.fin))
}

export function categorieLoisirsVisible(catalogue, categorie, maintenant) {
  const { inscriptions } = catalogue.espacesLoisirs ?? {}
  if (categorie === inscriptionsLoisirs && inscriptions !== undefined) {
    return inscriptions !== null && rubriqueVisible(inscriptions, maintenant)
  }
  return standardLoisirsActif(catalogue, categorie)
}

export function fichierPublicDansUnEmplacement(catalogue, document, maintenant) {
  if (document.slot !== null) return true
  if (!Object.hasOwn(document, 'emplacements')) return categorieLoisirsVisible(catalogue, document.category, maintenant)
  return document.emplacements.some(id => BLOCS_PUBLICS.includes(id) ||
    (Object.hasOwn(catalogue.rubriques ?? {}, id) && rubriqueVisible(catalogue.rubriques[id], maintenant)))
}
