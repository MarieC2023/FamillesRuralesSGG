export function identifiantCanonique(valeur) {
  if (typeof valeur !== 'string' || valeur.length > 64) return null
  const canonique = valeur.trim().toLowerCase()
  return /^[a-z0-9_.]{3,30}$/.test(canonique) ? canonique : null
}
