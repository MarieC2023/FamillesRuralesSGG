export function titreImport(nom) {
  const extension = nom.lastIndexOf('.')
  return extension > 0 ? nom.slice(0, extension) : nom
}

export function titreComposition(fichiers, pages) {
  const principal = fichiers.find(({ id }) => pages.some(page => page.fichier === id && !page.retiree))
  return principal?.nom ? titreImport(principal.nom) : ''
}
