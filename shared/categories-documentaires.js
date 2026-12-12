export const CATEGORIES_DOCUMENTAIRES = Object.freeze({
  'restauration.menus': 'Menus',
  'restauration.allergenes': 'Allergènes',
  'restauration.fermetures': 'Fermetures de la restauration',
  'restauration.vacances': 'Vacances de la restauration',
  'restauration.autres': 'Autres documents de restauration',
  'loisirs.mercredis': 'Mercredis',
  'loisirs.vacances': 'Vacances du centre de loisirs',
  'loisirs.ouvertures': 'Ouvertures',
  'loisirs.inscriptions': 'Inscriptions au centre de loisirs',
  'loisirs.ponctuel': 'Informations ponctuelles',
  'loisirs.camps': 'Camps',
  administratif: 'Documents administratifs'
})

export function categorieConnue(categorie) {
  return typeof categorie === 'string' && Object.hasOwn(CATEGORIES_DOCUMENTAIRES, categorie)
}
