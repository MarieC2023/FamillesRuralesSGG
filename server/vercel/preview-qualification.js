import { createPublicKey, verify } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { originePreview } from './preview.js'

export const cheminSondeHttp = '/api/qualification/sonde-http'
const actionSondeHttp = 'sonde-http'
export const cheminCapacitePdf = '/api/qualification/capacite-pdf'
const actionCapacitePdf = 'capacite-pdf'
const actionsPdf = new Set(['court', 'distinct', 'volume', 'duree'])
const dureeMax = 120_000
const repondre = (status, statut) => Response.json({ statut }, {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
})

export function messageQualificationPreview({ deploiement, origine, sha, action, expiration }) {
  return JSON.stringify(['peri-preview-qualification-v1', deploiement, origine, sha, action, expiration])
}

export function creerQualificationPreview({ env, cible, mesurer, lireBlob, lireCapacite, portee = 'toutes', horloge = Date.now, signalerRefus = () => {}, signalerCorps = () => {} }) {
  const refuser = code => {
    signalerRefus(code)
    return repondre(404, 'INTROUVABLE')
  }
  const origine = originePreview(env, cible)
  const deploiement = env.VERCEL_DEPLOYMENT_ID
  const sha = cible?.sha ?? env.FR_PREVIEW_SHA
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
  if (portee === 'livraison-pdf' && !(cible?.livraison && cible.environnement === 'recette' && env.VERCEL_ENV === 'preview')) {
    return () => refuser('CONTEXTE_LIVRAISON')
  }
  const sondeSeule = env.FR_PREVIEW_HTTP_ONLY === '1'
  const modeCapacite = env.FR_PREVIEW_PDF_CAPACITY_ONLY
  if (env.FR_PREVIEW_HTTP_ONLY !== undefined && !sondeSeule) return () => refuser('MODE_SONDE')
  if (modeCapacite !== undefined && (modeCapacite !== '1' || sondeSeule || env.FR_PREVIEW_PDF_PROFILE !== 'processus-v1')) {
    return () => refuser('MODE_CAPACITE_PDF')
  }
  const realisees = new Set()
  let occupee = false
  return async (request, etatTransport) => {
    const url = new URL(request.url)
    const actionStandard = sondeSeule
      ? (url.pathname === cheminSondeHttp ? actionSondeHttp : null)
      : /^\/api\/mesurer-pdf\/(court|distinct|volume|duree)$/.exec(url.pathname)?.[1] ??
      (url.pathname === '/api/qualification/blob' ? 'blob' : null)
    const action = modeCapacite
      ? (url.pathname === cheminCapacitePdf ? actionCapacitePdf : null)
      : actionStandard
    const actionAutorisee = action && (modeCapacite
      ? portee === 'capacite-pdf' && typeof lireCapacite === 'function'
      : portee === 'toutes' || (portee === 'pdf' && actionsPdf.has(action)) ||
        (portee === 'livraison-pdf' && action === 'court') ||
        (portee === 'hors-pdf' && !actionsPdf.has(action)))
    if (!actionAutorisee || url.origin !== origine || url.search || request.method !== 'POST' ||
        request.headers.get('origin') !== origine || request.headers.get('sec-fetch-site') !== 'same-origin') {
      const code = !actionAutorisee ? 'ACTION' : url.origin !== origine ? 'URL_ORIGINE'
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
    const transportInitial = etatTransport?.()
    let blocVideObserve = false
    const signalerLecture = (code, lecture) => {
      signalerCorps({ code, lecture, blocVideObserve, transport: etatTransport?.() })
    }
    const refuserCorps = (code, lecture) => {
      signalerLecture(code, lecture)
      return refuser(code)
    }
    if (request.bodyUsed || request.body?.locked || transportInitial?.avant.readableEnded ||
        transportInitial?.avant.readableDidRead || transportInitial?.avant.disturbed ||
        transportInitial?.avant.aborted || transportInitial?.avant.destroyed) {
      return refuserCorps('CORPS_ETAT_INITIAL', 'INDETERMINE')
    }
    if (request.body !== null) {
      // L’adaptateur Node représente un POST sans contenu par un flux vide.
      const lecteur = request.body.getReader()
      let delai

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
        signalerLecture('CORPS_LECTURE', 'ERREUR')
        throw erreur
      } finally {
        clearTimeout(delai)
        void lecteur.cancel().catch(() => {})
      }
    }
    if (['POSITIF', 'CONTRADICTOIRE', 'INVALIDE', 'TRANSFERT_AUTRE'].includes(transportInitial?.cadre)) {
      return refuserCorps('CORPS_CADRAGE', 'INDETERMINE')
    }
    if (horloge() >= expiration) return refuser('TICKET_EXPIRE')
    if (occupee || realisees.has(action)) return repondre(409, 'QUALIFICATION_DEJA_ADMISE')
    occupee = true
    realisees.add(action)
    try {
      if (action === actionSondeHttp) {
        signalerLecture('CORPS_VIDE', 'FIN')
        return repondre(200, 'SONDE_HTTP_OK')
      }
      if (action === actionCapacitePdf) {
        signalerLecture('CORPS_VIDE', 'FIN')
        await lireCapacite()
        return repondre(200, 'CAPACITE_PDF_OK')
      }
      if (actionsPdf.has(action)) return await mesurer(new Request(request.url, { method: 'POST', headers: request.headers }), { maintenant, expiration })
      await lireBlob()
      return repondre(200, 'LECTURE_BLOB_OK')
    } catch (erreur) {
      return repondre(503, erreur?.message === 'ISOLATION_MEMOIRE_REQUISE'
        ? 'ISOLATION_MEMOIRE_REQUISE' : 'QUALIFICATION_ECHOUEE')
    } finally { occupee = false }
  }
}
