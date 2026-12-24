import { createPublicKey, verify } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { originePreview } from './preview.js'

const actionsPdf = new Set(['court', 'distinct', 'volume', 'duree'])
const dureeMax = 120_000
const repondre = (status, statut) => Response.json({ statut }, {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
})

export function messageQualificationPreview({ deploiement, origine, sha, action, expiration }) {
  return JSON.stringify(['peri-preview-qualification-v1', deploiement, origine, sha, action, expiration])
}

export function creerQualificationPreview({ env, cible, mesurer, lireBlob, horloge = Date.now, signalerRefus = () => {}, signalerCorps = () => {} }) {
  const refuser = code => {
    signalerRefus(code)
    return repondre(404, 'INTROUVABLE')
  }
  const origine = originePreview(env, cible)
  const deploiement = env.VERCEL_DEPLOYMENT_ID
  const sha = env.FR_PREVIEW_SHA
  let cle
  try {
    if (/^[A-Za-z0-9_-]{59}$/.test(env.FR_PREVIEW_QUALIFICATION_PUBLIC_KEY ?? '')) {
      const der = Buffer.from(env.FR_PREVIEW_QUALIFICATION_PUBLIC_KEY, 'base64url')
      const candidate = createPublicKey({ key: der, format: 'der', type: 'spki' })
      if (candidate.asymmetricKeyType === 'ed25519') cle = candidate
    }
  } catch {
    // Une configuration inconnue n’ouvre aucune route.
  }
  if (!origine || !cle || !/^dpl_[a-zA-Z0-9]{10,64}$/.test(deploiement ?? '')) {
    return () => refuser(!origine ? 'ORIGINE_RUNTIME' : !cle ? 'CLE_PUBLIQUE' : 'ID_DEPLOIEMENT')
  }
  const realisees = new Set()
  let occupee = false
  return async (request, etatTransport) => {
    const url = new URL(request.url)
    const action = /^\/api\/mesurer-pdf\/(court|distinct|volume|duree)$/.exec(url.pathname)?.[1] ??
      (url.pathname === '/api/qualification/blob' ? 'blob' : null)
    if (!action || url.origin !== origine || url.search || request.method !== 'POST' ||
        request.headers.get('origin') !== origine || request.headers.get('sec-fetch-site') !== 'same-origin') {
      const code = !action ? 'ACTION' : url.origin !== origine ? 'URL_ORIGINE'
        : url.search ? 'QUERY' : request.method !== 'POST' ? 'METHODE'
        : request.headers.get('origin') !== origine ? 'ENTETE_ORIGIN' : 'SITE_REQUETE'
      return refuser(code)
    }
    const ticket = /^(\d{13})\.([A-Za-z0-9_-]{86})$/.exec(request.headers.get('x-peri-qualification') ?? '')
    const expiration = Number(ticket?.[1])
    const maintenant = horloge()
    const message = messageQualificationPreview({ deploiement, origine, sha, action, expiration })
    if (!ticket || expiration <= maintenant || expiration > maintenant + dureeMax ||
        !verify(null, Buffer.from(message), cle, Buffer.from(ticket[2], 'base64url'))) {
      const code = !ticket ? 'TICKET_FORMAT' : expiration <= maintenant ? 'TICKET_EXPIRE'
        : expiration > maintenant + dureeMax ? 'TICKET_DUREE' : 'TICKET_SIGNATURE'
      return refuser(code)
    }
    if (request.body !== null) {
      // L’adaptateur Node représente un POST sans contenu par un flux vide.
      const lecteur = request.body.getReader()
      let delai
      let blocVideObserve = false
      const refuserCorps = (code, lecture) => {
        signalerCorps({ code, lecture, blocVideObserve, transport: etatTransport?.() })
        return refuser(code)
      }
      try {
        const debut = performance.now()
        const limite = new Promise(resolve => { delai = setTimeout(() => resolve(null), 1000) })
        for (;;) {
          const bloc = await Promise.race([lecteur.read(), limite])
          if (!bloc || performance.now() - debut >= 1000) return refuserCorps('CORPS_DELAI', 'DELAI')
          if (bloc.done) break
          if (!(bloc.value instanceof Uint8Array)) return refuserCorps('CORPS_NON_VIDE', 'TYPE_INATTENDU')
          if (bloc.value.byteLength !== 0) return refuserCorps('CORPS_NON_VIDE', 'OCTETS')
          blocVideObserve = true
        }
      } catch (erreur) {
        signalerCorps({ code: 'CORPS_LECTURE', lecture: 'ERREUR', blocVideObserve, transport: etatTransport?.() })
        throw erreur
      } finally {
        clearTimeout(delai)
        void lecteur.cancel().catch(() => {})
      }
    }
    if (horloge() >= expiration) return refuser('TICKET_EXPIRE')
    if (occupee || realisees.has(action)) return repondre(409, 'QUALIFICATION_DEJA_ADMISE')
    occupee = true
    realisees.add(action)
    try {
      if (actionsPdf.has(action)) return await mesurer(new Request(request.url, { method: 'POST', headers: request.headers }), { maintenant, expiration })
      await lireBlob()
      return repondre(200, 'LECTURE_BLOB_OK')
    } catch (erreur) {
      return repondre(503, erreur?.message === 'ISOLATION_MEMOIRE_REQUISE'
        ? 'ISOLATION_MEMOIRE_REQUISE' : 'QUALIFICATION_ECHOUEE')
    } finally { occupee = false }
  }
}
