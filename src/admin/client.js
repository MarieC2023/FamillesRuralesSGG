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
  if (erreur?.code === 'ACTIVATION_EXPIREE') return 'Ce code a expiré. Demandez une nouvelle invitation.'
  if (erreur?.code === 'ACTIVATION_DEJA_UTILISEE') return 'Ce code a déjà été utilisé. Connectez-vous avec votre mot de passe personnel.'
  if (erreur?.code === 'ACTIVATION_INVALIDE') return 'Le code est incorrect ou a été remplacé. Vérifiez le lien et le dernier code reçus.'
  if (erreur?.statut === 429) return erreur.delai > 0
    ? `Trop de tentatives. Réessayez dans ${erreur.delai} secondes.`
    : 'Trop de tentatives. Réessayez plus tard.'
  if (erreur?.statut === 401) return 'Vérifie ton identifiant et ton mot de passe. Si tu ne parviens toujours pas à te connecter, contacte la personne qui gère les accès.'
  if (erreur?.statut === 413 || erreur?.statut === 415) return 'Les données envoyées dépassent le format ou la taille autorisée.'
  if (erreur?.statut === 400) return 'Vérifiez les informations saisies.'
  if (erreur?.code === 'PREUVE_COMPTE_ANCIENNE') return 'Votre session est active. Une confirmation récente de votre identité est nécessaire pour cette action.'
  if (erreur?.code === 'SESSION_INDISPONIBLE') return 'Votre session a expiré ou a été révoquée. Reconnectez-vous.'
  if (erreur?.statut === 403) return 'Cette action a été refusée. Le serveur n’a pas précisé le motif.'
  if (erreur?.code === 'ENROLLEMENT_EN_COURS') return 'Une vérification est déjà en cours. Réessayez dans un instant.'
  if (erreur?.statut === 409) return 'Ce compte existe déjà ou a été modifié. Rechargez la liste.'
  return 'L’administration est temporairement indisponible. Réessayez plus tard.'
}

export async function authentifierAdministration({ etape, identifiant, valeur, signal }) {
  if (etape === 'connexion') {
    const resultat = await appelAuth('/sign-in/username', { corps: { username: identifiant, password: valeur }, signal })
    if (['totp', 'enrollement'].includes(resultat.etape)) return resultat
    if (resultat.etape !== 'connecte') throw new ErreurAuth(503)
  } else if (etape === 'enrollement') {
    const resultat = await appelAuth('/two-factor/enable', { corps: { password: valeur }, signal })
    const uri = URL.parse(resultat.totpURI)
    const cle = uri?.protocol === 'otpauth:' && uri.hostname === 'totp' && uri.searchParams.get('secret')
    if (!cle || !Array.isArray(resultat.backupCodes)) throw new ErreurAuth(503)
    return { etape: 'totp', configuration: { uri: resultat.totpURI, cle, codes: resultat.backupCodes } }
  } else if (etape === 'totp') {
    const resultat = await appelAuth('/two-factor/verify-totp', { corps: { code: valeur }, signal })
    if (resultat.etape !== 'connecte') throw new ErreurAuth(503)
  } else throw new ErreurAuth(400)

  const { session } = await appelAuth('/get-session', { signal })
  if (!session) throw new ErreurAuth(401)
  return { etape: 'connecte' }
}
