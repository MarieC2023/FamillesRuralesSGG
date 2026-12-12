import { env } from 'node:process'
import { ErreurDocumentaire } from './catalogue.js'
import { lireStoreJetonBlob } from '../../shared/blob-jeton.js'

const API_ALTERNATIVES = [
  'VERCEL_BLOB_API_URL', 'NEXT_PUBLIC_VERCEL_BLOB_API_URL',
  'VERCEL_BLOB_PROXY_THROUGH_ALTERNATIVE_API', 'NEXT_PUBLIC_VERCEL_BLOB_PROXY_THROUGH_ALTERNATIVE_API'
]

function lireIdentifiantStore(valeur) {
  const id = typeof valeur === 'string' ? valeur.trim().replace(/^store_/, '') : ''
  return /^[a-z0-9]+$/i.test(id) ? id : null
}

// Les références sont validées et fournies séparément de la configuration du runtime.
export function protegerOuvertureBlob(storesApprouves, ouvrirAdaptateur, environnementSdk = env) {
  const references = new Map(Object.entries(storesApprouves).map(([environnement, store]) =>
    [environnement, lireIdentifiantStore(store)]))

  return ({ environnement, storeId, token } = {}) => {
    const attendu = references.get(environnement)
    const configure = lireIdentifiantStore(storeId)
    // Le détail de validation reste réservé à la sonde de recette du lot 03.
    const { storeId: storeDuJeton } = lireStoreJetonBlob(token)

    if (!attendu || configure !== attendu || storeDuJeton !== attendu ||
        API_ALTERNATIVES.some(nom => environnementSdk[nom])) {
      throw new ErreurDocumentaire('CIBLE_BLOB_REFUSEE')
    }
    return ouvrirAdaptateur({ access: 'private', storeId: attendu, token })
  }
}
