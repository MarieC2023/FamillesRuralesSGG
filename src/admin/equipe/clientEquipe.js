export const limitePortrait = 1_500_000
const typesPortrait = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const racine = '/api/admin/equipe'

export function typePortrait(fichier) {
  const extension = fichier.name.split('.').at(-1)?.toLowerCase()
  const type = Object.hasOwn(typesPortrait, extension) ? typesPortrait[extension] : null
  return type && (!fichier.type || fichier.type === type) ? type : null
}

export function lirePortrait(fichier) {
  const mediaType = typePortrait(fichier)
  if (!mediaType || !fichier.size || fichier.size > limitePortrait) throw new Error('Choisissez une image JPG, PNG ou WebP de 1,5 Mo maximum.')
  return new Promise((ok, non) => {
    const lecteur = new FileReader()
    lecteur.onload = () => ok({ mediaType, base64: lecteur.result.split(',')[1] })
    lecteur.onerror = () => non(new Error('La photographie n’a pas pu être lue.'))
    lecteur.readAsDataURL(fichier)
  })
}

async function appeler(options) {
  const reponse = await fetch(racine, { ...options, credentials: 'same-origin', cache: 'no-store', redirect: 'error' })
  const resultat = await reponse.json().catch(() => null)
  if (!reponse.ok || !resultat) throw Object.assign(new Error('Demande indisponible'), { statut: reponse.status })
  return resultat
}

export const lireEquipe = signal => appeler({ signal })

export function ecrireEquipe(objet, id) {
  return appeler({
    method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': id },
    body: JSON.stringify(objet)
  })
}

export function messageEquipe(erreur) {
  if (erreur.statut === 409) return 'Les fiches ont changé. Fermez cette fenêtre puis recommencez avec la liste actualisée.'
  if (erreur.statut === 401 || erreur.statut === 403) return 'Cette action requiert une session Direction ou Admin+ valide.'
  if (erreur.statut === 413 || erreur.statut === 415) return 'Le format ou le poids de la photographie a été refusé.'
  if (erreur.statut === 400 || erreur.statut === 422) return 'Les informations saisies ont été refusées. Vérifiez les champs et la photographie.'
  return 'Enregistrement non confirmé. Vous pouvez réessayer la même demande.'
}
