export class ErreurAuth extends Error {
  constructor(statut, delai, code) {
    super('La demande a échoué')
    this.statut = statut
    this.delai = delai
    this.code = code
  }
}

export function appelAuth(chemin, options) {
  return appelApi('/api/auth' + chemin, options)
}

export function appelComptes(chemin = '', options) {
  return appelApi('/api/admin/comptes' + chemin, options)
}

async function appelApi(url, { corps, signal, method = corps === undefined ? 'GET' : 'POST' } = {}) {
  const reponse = await fetch(url, {
    method, signal, credentials: 'same-origin', cache: 'no-store', redirect: 'error',
    headers: corps === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: corps === undefined ? undefined : JSON.stringify(corps)
  })
  if (!reponse.ok) {
    const diagnostic = await reponse.json().catch(() => null)
    throw new ErreurAuth(reponse.status, Number(reponse.headers.get('Retry-After')) || 0, diagnostic?.erreur)
  }
  return reponse.json()
}

export function messageAuth(erreur) {
  if (erreur?.statut === 429) return erreur.delai > 0
    ? `Trop de tentatives. Réessaie dans ${erreur.delai} secondes.`
    : 'Trop de tentatives. Réessaie plus tard.'
  if (erreur?.statut === 401) return 'Les informations saisies sont incorrectes ou ont expiré.'
  if (erreur?.statut === 413 || erreur?.statut === 415) return 'Les données envoyées dépassent le format ou la taille autorisée.'
  if (erreur?.statut === 400) return 'Vérifie les informations saisies.'
  if (erreur?.statut === 403) return 'Cette action t’est refusée. Une connexion récente peut être nécessaire.'
  if (erreur?.code === 'ENROLLEMENT_EN_COURS') return 'Une vérification est déjà en cours. Réessaie dans un instant.'
  if (erreur?.statut === 409) return 'Ce compte existe déjà ou a été modifié. Recharge la liste.'
  return 'L’administration est temporairement indisponible. Réessaie plus tard.'
}
