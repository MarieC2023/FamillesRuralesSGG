import { createHash, timingSafeEqual } from 'node:crypto'
import { traiterMaintenances } from './maintenance.js'

const chemin = '/api/maintenance/quotidienne'
const empreinte = valeur => createHash('sha256').update(valeur).digest()

// Point d’entrée préparé localement. Le montage et le calendrier Vercel restent séparés.
export function creerCronDocumentaire({ origine, secret, chargerPorts, horloge = () => new Date().toISOString() }) {
  const valide = typeof secret === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(secret)
  const attendu = valide ? empreinte('Bearer ' + secret) : null

  return async request => {
    const url = new URL(request.url)
    const autorisation = request.headers.get('authorization')
    if (!attendu || url.origin !== origine || url.pathname !== chemin || url.search ||
        request.method !== 'GET' || !autorisation || autorisation.length > 135 ||
        !timingSafeEqual(empreinte(autorisation), attendu)) {
      return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
    }

    try {
      const resultat = await traiterMaintenances(chargerPorts(), horloge())
      const bilan = { blob: resultat.blob.etat, postgres: resultat.postgres.etat }
      const statut = Object.values(bilan).includes('echec') ? 503 : 200
      return Response.json(bilan, { status: statut, headers: { 'Cache-Control': 'no-store' } })
    } catch {
      return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } })
    }
  }
}
