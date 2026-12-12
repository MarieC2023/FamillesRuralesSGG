import { ErreurDocumentaire } from './catalogue.js'
import { chargerPrevisualisation } from './operations.js'
import { OCTETS_MAX } from './referentiel.js'

export async function lireOriginalParPlage(stockage, options, request) {
  const { fichier } = await chargerPrevisualisation(stockage, options)
  if (!fichier || typeof stockage.lirePlageFichier !== 'function') throw new ErreurDocumentaire('FICHIER_INDISPONIBLE')
  const headers = {
    'Cache-Control': 'private, no-store', Vary: 'Cookie', 'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes', ETag: fichier.etag
  }
  const headersFichier = { ...headers, 'Content-Type': fichier.mediaType, 'Content-Disposition': 'attachment' }
  if (request.method === 'HEAD') return new Response(null, {
    headers: { ...headersFichier, 'Content-Length': String(fichier.sizeBytes) }
  })
  if (request.headers.get('if-match') !== fichier.etag) return new Response(null, { status: 412, headers })
  const intervalle = /^bytes=(\d{1,12})-(\d{1,12})$/.exec(request.headers.get('range') ?? '')
  const debut = Number(intervalle?.[1])
  const fin = Math.min(Number(intervalle?.[2]), fichier.sizeBytes - 1)
  const longueur = fin - debut + 1
  if (!intervalle || longueur < 1 || longueur > OCTETS_MAX) return new Response(null, {
    status: 416, headers: { ...headers, 'Content-Range': 'bytes */' + fichier.sizeBytes }
  })

  const octets = await stockage.lirePlageFichier(fichier.pathname, fichier, { debut, fin })
  if (!(octets instanceof Uint8Array) || octets.byteLength !== longueur) throw new ErreurDocumentaire('FICHIER_INDISPONIBLE')
  const courant = await chargerPrevisualisation(stockage, options)
  if (courant.fichier?.etag !== fichier.etag) return new Response(null, { status: 412, headers })
  return new Response(octets, { status: 206, headers: {
    ...headersFichier, 'Content-Length': String(longueur), 'Content-Range': 'bytes ' + debut + '-' + fin + '/' + fichier.sizeBytes
  } })
}
