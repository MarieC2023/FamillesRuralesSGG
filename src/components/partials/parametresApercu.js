export function parametresApercu() {
  const actif = document.querySelector('meta[name="composition-locale"][content="active"]')
  const parametres = new URLSearchParams(location.search)
  const date = actif ? parametres.get('apercu-date') : null
  return date ? { date,brouillon:parametres.get('apercu-brouillon') } : null
}
