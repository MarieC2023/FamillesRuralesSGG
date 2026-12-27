import { join } from 'node:path'
import process from 'node:process'
import { creerEntreeNode } from '../server/vercel/node.js'
import { creerQualificationPreview } from '../server/vercel/preview-qualification.js'
import { originePreview } from '../server/vercel/preview.js'
import { cibleQualification } from '../server/vercel/cible-approuvee.js'
import { racinePaquetPdfPreview, verifierPaquetPdfPreview } from '../server/vercel/paquet-qualification-pdf.js'
import { creerRouteMesurePdfPreview, lancerMesure } from '../scripts/documents/route-mesure-pdf-preview.mjs'

const env = process.env
const active = env.FR_PREVIEW_MODE === 'qualification' && env.FR_PREVIEW_HTTP_ONLY === undefined
const origine = active ? originePreview(env, cibleQualification) : null
const signalerRefus = origine ? code => console.warn('PERI_PREVIEW_REFUS', code) : undefined
const traiter = creerQualificationPreview({
  env, cible: cibleQualification, portee: 'pdf', signalerRefus,
  signalerCorps: etat => console.warn('PERI_PREVIEW_CORPS', JSON.stringify(etat)),
  async mesurer(request, { maintenant, expiration }) {
    return creerRouteMesurePdfPreview({
      origine, sha: env.FR_PREVIEW_SHA, ouverture: maintenant, fermeture: expiration,
      dossier: join(racinePaquetPdfPreview, 'paquet'), verifierArtefact: () => verifierPaquetPdfPreview(), environnement: env,
      mesurer: options => lancerMesure({ ...options, bornerProcessus: true, verifierCodecs: new URL(request.url).pathname.endsWith('/court') })
    })(request)
  },
})

export default creerEntreeNode({
  origine, cheminInterne: '/api/pdf-runtime', observerCorps: Boolean(origine), signalerRefus, traiter
})
