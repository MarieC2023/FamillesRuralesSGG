import { CATEGORIES_DOCUMENTAIRES } from './categories-documentaires.js'
import { titresVisuels } from './visuels-documentaires.js'

export const inscriptionsLoisirs = 'loisirs.inscriptions'
const anciensStandards = ['loisirs.mercredis', 'loisirs.vacances', 'loisirs.ouvertures', inscriptionsLoisirs, 'loisirs.camps']
export const standardsLoisirs = Object.freeze(Object.fromEntries(
  anciensStandards.filter(id => id !== inscriptionsLoisirs).map(id => [id, titresVisuels[id] ?? CATEGORIES_DOCUMENTAIRES[id]])
))

export function appartientAuxInscriptions(document) {
  return document.category === inscriptionsLoisirs && document.slot === null && !Object.hasOwn(document, 'emplacements')
}

export function lireInscriptionsLoisirs({ espacesLoisirs, documents }) {
  if (Object.hasOwn(espacesLoisirs ?? {}, 'inscriptions')) return espacesLoisirs.inscriptions
  const ordre = espacesLoisirs?.ordre ?? anciensStandards
  if (!espacesLoisirs?.ordre.includes(inscriptionsLoisirs) && !espacesLoisirs?.inactifs.includes(inscriptionsLoisirs) &&
      !Object.values(documents).some(appartientAuxInscriptions)) return null
  return {
    titre: CATEGORIES_DOCUMENTAIRES[inscriptionsLoisirs], rang: Math.max(0, ordre.indexOf(inscriptionsLoisirs)),
    visible: !espacesLoisirs?.inactifs.includes(inscriptionsLoisirs), debut: null, fin: null
  }
}

export function listerEspacesLoisirs(rubriques = {}, configuration, inscriptions = null) {
  const espaces = Object.entries(standardsLoisirs).map(([id, titre]) => ({
    id, titre, standard: true, actif: !configuration?.inactifs.includes(id)
  }))
  const personnalises = Object.entries(rubriques)
    .sort(([idA, a], [idB, b]) => a.rang - b.rang || idA.localeCompare(idB))
    .map(([id, { titre, visible, debut, fin }]) => ({ id, titre, standard: false, actif: visible, debut, fin }))
  const parId = new Map([...espaces, ...personnalises].map(espace => [espace.id, espace]))
  if (inscriptions) {
    const { titre, visible, debut, fin } = inscriptions
    parId.set(inscriptionsLoisirs, { id: inscriptionsLoisirs, titre, standard: false, actif: visible, debut, fin })
  }
  const ordre = new Set([...(configuration?.ordre ?? anciensStandards), ...parId.keys()])
  return [...ordre].filter(id => parId.has(id)).map(id => parId.get(id))
}

export function standardLoisirsActif(catalogue, categorie) {
  return !catalogue.espacesLoisirs?.inactifs.includes(categorie)
}
