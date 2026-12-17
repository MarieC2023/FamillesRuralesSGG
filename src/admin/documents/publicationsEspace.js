export function publicationsEspace(documents) {
  const uniques = [...new Map(documents.filter(document => !document.trashedAt).map(document => [document.id, document])).values()]
  const programmes = uniques.filter(document => document.programme && document.dateDebutProgramme)
    .sort((a, b) => Date.parse(a.dateDebutProgramme) - Date.parse(b.dateDebutProgramme) || a.id.localeCompare(b.id))
  const brouillons = uniques.filter(document => document.programme ? document.brouillonDiffereDuProgramme : document.brouillonDistinct)
  return { programmes, brouillons }
}
