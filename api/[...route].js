import process from 'node:process'
import { assemblerPreview, originePreview } from '../server/vercel/preview.js'
import { creerEntreeNode } from '../server/vercel/node.js'
import { preparerPortsAuthPreview } from '../server/vercel/auth-preview.js'
import { preparerPortsPdfPreview } from '../server/vercel/pdf-preview.js'
import { chargerPilotePreview } from '../server/vercel/pilote-preview.js'
import { cibleApprouvee, portsApprouves } from '../server/vercel/cible-approuvee.js'

const env = process.env
let assemblage
async function preparer() {
  const pilote = await chargerPilotePreview()
  let auth
  // Garder la validation des accès Neon paresseuse. Les lectures publiques
  // n'utilisent ni le pool métier ni le pool d'admission.
  const portsAuth = () => {
    auth ??= preparerPortsAuthPreview({ env, cible: cibleApprouvee, ...pilote })
    return auth
  }
  const { qualifierPdf, ...ports } = portsApprouves
  const pdf = qualifierPdf && preparerPortsPdfPreview({ env, cible: cibleApprouvee, ...pilote, qualifierPdf })
  return assemblerPreview({
    ...ports, ...pdf, env, cible: cibleApprouvee,
    preparerAuth: () => portsAuth().preparerAuth(),
    ouvrirPoolGel: () => portsAuth().ouvrirPoolGel(),
  })
}
export default creerEntreeNode({
  origine: originePreview(env, cibleApprouvee),
  async traiter(request) {
    assemblage ??= preparer()
    const traiter = await assemblage
    return traiter(request)
  },
})
