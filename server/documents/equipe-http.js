import { fichierPortrait, lireEquipe, modifierEquipe } from './equipe.js'
import { lireCatalogueOrigine } from './stockage.js'

const champs = ['action', 'id', 'version', 'revision', 'ordre', 'prenom', 'fonction', 'citation', 'visible', 'portrait']
const urlPortrait = /^\/api\/(?:admin|documents)\/equipe\/([a-f0-9-]+)\/photo\/([a-f0-9-]+)$/

export function creerRoutesEquipe({ origine, lireContexte, ouvrirStockage, horloge, optimiserPortrait, lireObjet, json, erreur, prive }) {
  return async (request, url) => {
    const admin = url.pathname.startsWith('/api/admin/')
    const portrait = urlPortrait.exec(url.pathname)
    const collection = url.pathname === '/api/admin/equipe' || url.pathname === '/api/documents/equipe'
    if (url.search || (!collection && !portrait)) return erreur(404, 'INTROUVABLE')
    if (request.headers.get('sec-fetch-site') === 'cross-site') return erreur(403, 'ORIGINE_REFUSEE')
    const lecture = request.method === 'GET' || (portrait && request.method === 'HEAD')
    if (!lecture && (!admin || !collection || request.method !== 'POST')) return erreur(405, 'METHODE_REFUSEE')
    if (request.method === 'POST' && request.headers.get('origin') !== origine) return erreur(403, 'ORIGINE_REFUSEE')
    const contexte = admin ? await lireContexte(request.headers) : null
    const autoriser = () => contexte?.autoriserEspace('equipe')
    if (admin && !await autoriser()) return erreur(403, 'ACCES_REFUSE')
    const stockage = await ouvrirStockage()
    if (request.method === 'POST') {
      const commande = await lireObjet(request, champs, 2_005_000)
      const autoriserAction = commande?.action === 'purger' ? () => contexte.autoriserDirection() : autoriser
      if (!await autoriserAction()) return erreur(403, 'ACCES_REFUSE')
      return json(200, await modifierEquipe(stockage, { commande, acteur: contexte.acteur, scopeKey: contexte.scopeKey,
        operationId: request.headers.get('idempotency-key'), autoriser: autoriserAction, horloge, optimiser: optimiserPortrait }))
    }
    const { catalogue } = await lireCatalogueOrigine(stockage)
    if (admin && !await autoriser()) return erreur(403, 'ACCES_REFUSE')
    if (!portrait) return json(200, lireEquipe(catalogue, admin, horloge()))
    const [, id, fichier] = portrait
    const meta = fichierPortrait(catalogue, { id, fichier, prive: admin, instant: horloge() })
    if (!meta) return erreur(404, 'INTROUVABLE')
    const stream = await stockage.lireFichier(meta.pathname, meta)
    if (!stream) return erreur(404, 'INTROUVABLE')
    const courant = (await lireCatalogueOrigine(stockage)).catalogue
    if (!fichierPortrait(courant, { id, fichier, prive: admin, instant: horloge() }) || (admin && !await autoriser())) {
      await stream.cancel().catch(() => {})
      return erreur(404, 'INTROUVABLE')
    }
    if (request.method === 'HEAD') await stream.cancel().catch(() => {})
    return new Response(request.method === 'HEAD' ? null : stream, { headers: { ...prive, 'Content-Type': meta.mediaType, 'Content-Length': String(meta.sizeBytes) } })
  }
}
