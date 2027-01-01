import { lireCatalogueOrigine } from './stockage.js'
import { publicationVisible } from './regles.js'
import { fichierPublicDansUnEmplacement } from './emplacements.js'
import { EMPLACEMENTS, TYPE_DOCX, uuidValide } from './referentiel.js'

const headersPublics = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
const emplacements = new Map(Object.entries(EMPLACEMENTS).map(([slot, nom]) => [nom, slot]))

// La diffusion dépend du catalogue et du stockage documentaire.
export async function preparerDiffusionPublique(stockage, { documentId, nomHistorique, fichierId, maintenant }) {
  const parAlias = nomHistorique !== undefined
  const emplacement = parAlias ? emplacements.get(nomHistorique) : null
  if ((parAlias ? documentId !== undefined || fichierId !== undefined || !emplacement : !uuidValide(documentId)) ||
    fichierId !== undefined && !uuidValide(fichierId)) return { statut: 404 }

  try {
    const { catalogue } = await lireCatalogueOrigine(stockage)
    const document = parAlias
      ? Object.values(catalogue.documents).find(element => element.slot === emplacement)
      : catalogue.documents[documentId]
    const publication = document && publicationVisible(document, maintenant)
    if (!publication || !fichierPublicDansUnEmplacement(catalogue, document, maintenant)) return { statut: 404 }
    const dossier = publication.dossier
    const telechargement = fichierId !== undefined &&
      (dossier?.annexes.includes(fichierId) || dossier?.originauxPublics?.includes(fichierId))
    if (fichierId !== undefined && !telechargement && !dossier?.pages.some(page => page.apercu === fichierId)) {
      return { statut: 404 }
    }
    const meta = catalogue.files[fichierId ?? publication.fileId]
    const stream = await stockage.lireFichier(meta.pathname, meta)
    return stream ? { statut: 200, stream, mediaType: meta.mediaType, taille: meta.sizeBytes,
      telechargement: telechargement || meta.mediaType === 'application/pdf' } : { statut: 503 }
  } catch {
    return { statut: 503 }
  }
}

export function creerPointEntreeDocuments({ origine, ouvrirStockage, horloge = () => new Date().toISOString() }) {
  return async request => {
    const url = new URL(request.url)
    const repondre = statut => new Response(null, { status: statut, headers: headersPublics })
    if (url.origin !== origine || url.search) return repondre(404)
    const alias = url.pathname.startsWith('/docs/') ? url.pathname.slice('/docs/'.length) : null
    const route = /^\/api\/documents\/([^/]+)(?:\/fichiers\/([^/]+))?$/.exec(url.pathname)
    const [, id, fichierId] = route ?? []
    if (!emplacements.has(alias) && (!uuidValide(id) || fichierId !== undefined && !uuidValide(fichierId))) return repondre(404)
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { ...headersPublics, Allow: 'GET, HEAD' } })
    }

    try {
      const cible = alias === null ? { documentId: id, fichierId } : { nomHistorique: alias }
      const resultat = await preparerDiffusionPublique(await ouvrirStockage(), { ...cible, maintenant: horloge() })
      if (resultat.statut !== 200) return repondre(resultat.statut)
      const enTetes = { ...headersPublics, 'Content-Type': resultat.mediaType, 'Content-Length': String(resultat.taille) }
      if (resultat.telechargement) {
        enTetes['Content-Disposition'] = resultat.mediaType === TYPE_DOCX ? 'attachment; filename="annexe.docx"' : 'attachment'
      }
      if (request.method === 'HEAD') {
        await resultat.stream.cancel()
        return new Response(null, { headers: enTetes })
      }
      return new Response(resultat.stream, { headers: enTetes })
    } catch {
      return repondre(503)
    }
  }
}
