import process from 'node:process'
import { assemblerPreview, originePreview } from '../server/vercel/preview.js'
import { creerEntreeNode } from '../server/vercel/node.js'
import { cibleApprouvee, portsApprouves } from '../server/vercel/cible-approuvee.js'

const env = process.env
export default creerEntreeNode({
  origine: originePreview(env, cibleApprouvee),
  traiter: assemblerPreview({ ...portsApprouves, env, cible: cibleApprouvee }),
})
