import process from 'node:process'
import { assemblerPreview, originePreview } from '../server/vercel/preview.js'
import { creerEntreeNode } from '../server/vercel/node.js'
import { preparerPortsAuthPreview } from '../server/vercel/auth-preview.js'
import { preparerPortsPdfPreview } from '../server/vercel/pdf-preview.js'
import { chargerPilotePreview } from '../server/vercel/pilote-preview.js'
import { choisirCiblePreview, cibleQualification, portsApprouves } from '../server/vercel/cible-approuvee.js'

import { cheminSondeHttp, creerQualificationPreview } from '../server/vercel/preview-qualification.js'
import { ouvrirStockageBlob } from '../server/documents/adaptateur-blob.js'
import { portsBlobQualification } from '../server/vercel/fixtures-blob-preview.js'
import { choisirCibleLivraison } from '../server/vercel/cible-livraison.js'
import { preparerLivraison } from '../server/vercel/livraison.js'
import { estRouteTraitementLivraison } from '../server/vercel/routes-traitement-livraison.js'

const env = process.env
const signalerRefus = env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === cibleQualification.branche
  ? code => console.warn('PERI_PREVIEW_REFUS', code) : undefined
const livraison = env.FR_LIVRAISON_MODE !== undefined
const qualification = !livraison && env.FR_PREVIEW_MODE === 'qualification'
const cible = livraison ? choisirCibleLivraison(env) : qualification ? cibleQualification : choisirCiblePreview(env)
const origine = originePreview(env, cible)
const traiterQualification = qualification && creerQualificationPreview({
  env, cible: cibleQualification, portee: 'hors-pdf', signalerRefus,
  signalerCorps: signalerRefus && (etat => console.warn('PERI_PREVIEW_CORPS', JSON.stringify(etat))),
  async lireBlob() {
    if (env.VERCEL_BLOB_RETRIES !== '0') throw new Error('POLITIQUE_REJEU_BLOB_INVALIDE')
    const port = ouvrirStockageBlob({
      environnement: 'recette', storeId: env.FR_BLOB_STORE_ID, token: env.BLOB_RECETTE_READ_WRITE_TOKEN
    })
    await port.listerFichiers({ prefixe: 'fichiers/', curseur: null, limite: 1 })
  }
})
let assemblage
async function preparer() {
  const pilote = cible?.fixtureBlob === 'secours' ? null : await chargerPilotePreview()
  let auth
  // Garder la validation des accès Neon paresseuse. Les lectures publiques
  // n'utilisent ni le pool métier ni le pool d'admission.
  const portsAuth = () => {
    auth ??= preparerPortsAuthPreview({ env, cible, ...pilote })
    return auth
  }
  const { qualifierPdf, ...ports } = portsApprouves
  const pdf = qualifierPdf && preparerPortsPdfPreview({ env, cible, ...pilote, qualifierPdf })
  return assemblerPreview({
    ...ports, ...pdf, ...(cible?.fixtureBlob === 'connectee' && portsBlobQualification),
    env, cible,
    preparerAuth: () => portsAuth().preparerAuth(),
    ouvrirPoolGel: () => portsAuth().ouvrirPoolGel(),
  })
}
export default creerEntreeNode({
  origine, signalerRefus, observerCorps: qualification && Boolean(signalerRefus),
  async traiter(request, etatTransport) {
    if (qualification) return traiterQualification(request, etatTransport)
    if (env.FR_PREVIEW_HTTP_ONLY !== undefined || new URL(request.url).pathname === cheminSondeHttp) {
      return Response.json({ statut: 'INTROUVABLE' }, { status: 404, headers: { 'cache-control': 'no-store' } })
    }
    if (livraison && estRouteTraitementLivraison(new URL(request.url).pathname)) {
      return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } })
    }
    assemblage ??= livraison ? preparerLivraison({ env, cible }) : preparer()
    const traiter = await assemblage
    return traiter(request)
  },
})
