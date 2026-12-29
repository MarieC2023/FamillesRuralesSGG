import { creerOuvertureBlobLivraison } from '../documents/adaptateur-blob.js'
import { assemblerPreview } from './preview.js'
import { preparerPortsAuthPreview } from './auth-preview.js'
import { chargerPilotePreview } from './pilote-preview.js'

export async function preparerLivraison({ env, cible, preparerDocuments = () => ({}) }) {
  const pilote = await chargerPilotePreview()
  let auth
  const portsAuth = () => {
    auth ??= preparerPortsAuthPreview({ env, cible, ...pilote })
    return auth
  }
  const ouvrirPoolGel = () => portsAuth().ouvrirPoolGel()
  return assemblerPreview({
    ...preparerDocuments({ env, cible, ...pilote, ouvrirPoolGel }),
    env, cible, ouvrirBlob: creerOuvertureBlobLivraison(cible),
    preparerAuth: () => portsAuth().preparerAuth(), ouvrirPoolGel
  })
}
