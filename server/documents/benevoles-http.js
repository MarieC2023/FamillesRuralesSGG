import { deposerImageBenevoles, fichierBenevoles, lireBenevoles, lireVersionBenevoles, modifierBenevoles } from './benevoles.js'
import { lireCatalogueOrigine } from './stockage.js'

const collectionPrivee = '/api/admin/benevoles'
const collectionPublique = '/api/documents/benevoles'
const fichier = /^\/api\/(?:admin|documents)\/benevoles\/image\/([a-f0-9-]+)$/

export function creerRoutesBenevoles({ origine, lireContexte, ouvrirStockage, horloge, optimiserPortrait, lireObjet, json, erreur, prive }) {
  return async (request, url) => {
    const admin = url.pathname.startsWith(collectionPrivee)
    const image = fichier.exec(url.pathname)
    const historique = /^\/api\/admin\/benevoles\/versions\/([a-f0-9]{64})$/.exec(url.pathname)
    const lecture = request.method === 'GET' || image && request.method === 'HEAD'
    if (url.search || ![collectionPrivee, collectionPublique, collectionPrivee + '/image'].includes(url.pathname) && !image && !historique) {
      return erreur(404, 'INTROUVABLE')
    }
    if (!lecture && (!admin || image || historique || request.method !== 'POST')) return erreur(405, 'METHODE_REFUSEE')
    if (request.headers.get('sec-fetch-site') === 'cross-site' || !lecture && request.headers.get('origin') !== origine) {
      return erreur(403, 'ORIGINE_REFUSEE')
    }
    const contexte = admin ? await lireContexte(request.headers) : null
    const autoriser = () => contexte?.permissionsPersonnalisees && contexte.autoriserEspace('benevoles')
    if (admin && !await autoriser()) return erreur(403, 'ACCES_REFUSE')
    const stockage = await ouvrirStockage()
    if (!lecture) {
      const operationId = request.headers.get('idempotency-key')
      const options = { ...contexte, operationId, horloge, autoriser }
      if (url.pathname === collectionPrivee + '/image') {
        const commande = await lireObjet(request, ['version', 'sectionId', 'remplacer', 'alt', 'source', 'visible', 'creerSection'], 2_010_000)
        return json(200, await deposerImageBenevoles(stockage, { ...options, commande, optimiser: optimiserPortrait }))
      }
      const commande = await lireObjet(request, ['action', 'version', 'page', 'section', 'archive'], 160_000)
      if (commande?.action === 'purger') {
        if (!await contexte.autoriserDirection()) return erreur(403, 'ACCES_REFUSE')
        options.autoriser = () => contexte.autoriserDirection()
      }
      return json(200, await modifierBenevoles(stockage, { ...options, commande }))
    }
    if (url.pathname === collectionPrivee + '/image') return erreur(405, 'METHODE_REFUSEE')
    const { catalogue } = await lireCatalogueOrigine(stockage)
    if (admin && !await autoriser()) return erreur(403, 'ACCES_REFUSE')
    if (historique) {
      const page = lireVersionBenevoles(catalogue, historique[1], horloge())
      return page ? json(200, { page }) : erreur(404, 'INTROUVABLE')
    }
    if (!image) return json(200, lireBenevoles(catalogue, admin, horloge()))
    const meta = fichierBenevoles(catalogue, image[1], admin, horloge())
    if (!meta) return erreur(404, 'INTROUVABLE')
    const stream = await stockage.lireFichier(meta.pathname, meta)
    if (!stream) return erreur(404, 'INTROUVABLE')
    const courant = (await lireCatalogueOrigine(stockage)).catalogue
    if (!fichierBenevoles(courant, image[1], admin, horloge()) || admin && !await autoriser()) {
      await stream.cancel().catch(() => {})
      return erreur(404, 'INTROUVABLE')
    }
    if (request.method === 'HEAD') await stream.cancel().catch(() => {})
    return new Response(request.method === 'HEAD' ? null : stream, { headers: { ...prive,
      'Content-Type': meta.mediaType, 'Content-Length': String(meta.sizeBytes) } })
  }
}
