const espaces = {
  'restauration.menus': { objet: 'le menu' },
  'restauration.allergenes': { objet: 'le tableau des allergènes' },
  'restauration.fermetures': { objet: 'le document de fermeture' },
  'loisirs.mercredis': { objet: 'le planning des mercredis', composition: true },
  'loisirs.vacances': { objet: 'le planning des vacances', composition: true },
  'loisirs.ouvertures': { objet: 'les dates d’ouverture', composition: true },
  'loisirs.ponctuel': { composition: true },
  'loisirs.camps': { composition: true }
}

export function configurationEditeur(categorie) {
  return { objet: 'le document', composition: false, ...espaces[categorie] }
}
