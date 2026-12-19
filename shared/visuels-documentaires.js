export const titresVisuels = Object.freeze({
  'restauration.menus': 'Menu de la semaine',
  'restauration.allergenes': 'Tableau des allergènes',
  'loisirs.mercredis': 'Planning des mercredis',
  'loisirs.ouvertures': 'Ouverture vacances scolaires',
  'loisirs.vacances': 'Planning des vacances scolaires'
})

export function exigeVisuelDocumentaire(categorie) {
  return categorie === 'restauration.fermetures' || categorie?.startsWith('loisirs.') ||
    Object.hasOwn(titresVisuels, categorie)
}
