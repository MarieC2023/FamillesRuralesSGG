const email = /^[a-z0-9.!#$%&'*+/=?^_{}|~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i
const adresseValide = adresse => typeof adresse === 'string' && adresse.length <= 254 && email.test(adresse)

export function creerTransportTestMaintenance(env, requete = fetch) {
  const destinataireTestMail = env.FR_MAINTENANCE_MAIL_DESTINATAIRE?.toLowerCase()
  const expediteur = env.FR_MAINTENANCE_MAIL_EXPEDITEUR
  const secret = env.FR_MAINTENANCE_RESEND_KEY
  if (env.APP_ENV !== 'recette' || env.VERCEL_ENV !== 'preview' || env.FR_MAINTENANCE_MAIL_TEST !== 'autorise' ||
      !adresseValide(destinataireTestMail) || !adresseValide(expediteur) || !/^re_[a-z0-9_]{8,}$/i.test(secret ?? '')) return {}
  return { destinataireTestMail, async envoyerTestMail(adresse, instant) {
    if (adresse !== destinataireTestMail) return { accepte: false }
    const reponse = await requete('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { authorization: 'Bearer ' + secret, 'content-type': 'application/json',
        'Idempotency-Key': 'maintenance-recette-' + instant.slice(0, 10) },
      body: JSON.stringify({ from: expediteur, to: [adresse], subject: 'Test technique de la recette',
        text: 'Message de test du service de notifications de la recette.' })
    })
    if (!reponse.ok) return { accepte: false }
    const resultat = await reponse.json()
    return { accepte: typeof resultat?.id === 'string' && resultat.id.length > 0 }
  } }
}
