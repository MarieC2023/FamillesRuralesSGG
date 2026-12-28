import { join } from 'node:path'
import process from 'node:process'
import { creerEntreeNode } from '../server/vercel/node.js'
import { creerQualificationPreview } from '../server/vercel/preview-qualification.js'
import { originePreview } from '../server/vercel/preview.js'
import { cibleCapacitePdf, cibleQualification } from '../server/vercel/cible-approuvee.js'
import { racinePaquetPdfPreview, verifierPaquetPdfPreview } from '../server/vercel/paquet-qualification-pdf.js'
import { creerRouteMesurePdfPreview, lancerMesure } from '../scripts/documents/route-mesure-pdf-preview.mjs'

import { creerAdmissionPdfPostgres } from '../server/vercel/admission-pdf.js'
import { lireOptionsPostgresPreview } from '../server/vercel/auth-preview.js'
import { creerPortSqlPostgresJs } from '../scripts/auth/runtime-postgres-js.js'
import { chargerPilotePreview } from '../server/vercel/pilote-preview.js'
import { verifierEnveloppePdf } from '../server/vercel/enveloppe-pdf.js'
import { sonderCapacitePdf } from '../server/vercel/sonde-capacite-pdf.js'

const env = process.env
const sondeCapacite = env.FR_PREVIEW_PDF_CAPACITY_ONLY === '1'
const cible = sondeCapacite ? cibleCapacitePdf : cibleQualification
const enveloppeVercel = env.FR_PREVIEW_PDF_PROFILE === 'processus-v1'
let portAdmission
async function ouvrirAdmission() {
  portAdmission ??= (async () => {
    const options = lireOptionsPostgresPreview(cibleQualification, 'pooler', env.FR_PDF_DATABASE_URL, 'fr_recette_pdf')
    const { postgres } = await chargerPilotePreview()
    return creerAdmissionPdfPostgres({
      pool: creerPortSqlPostgresJs(postgres({
        ...options, max: 1, idle_timeout: 5
      })),
      revision: env.FR_PREVIEW_SHA, deploiement: env.VERCEL_DEPLOYMENT_ID
    })
  })()
  return portAdmission
}
const active = env.FR_PREVIEW_MODE === 'qualification' && env.FR_PREVIEW_HTTP_ONLY === undefined &&
  (env.FR_PREVIEW_PDF_PROFILE === undefined || enveloppeVercel)
const origine = active ? originePreview(env, cible) : null
const signalerRefus = origine ? code => console.warn('PERI_PREVIEW_REFUS', code) : undefined
const traiter = creerQualificationPreview({
  env, cible, portee: sondeCapacite ? 'capacite-pdf' : 'pdf', signalerRefus,
  async lireCapacite() {
    const plafond = await sonderCapacitePdf()
    console.info('PERI_CAPACITE_PDF_OK', { plafond })
  },
  signalerCorps: etat => console.warn('PERI_PREVIEW_CORPS', JSON.stringify(etat)),
  async mesurer(request, { maintenant, expiration }) {
    const plafondPic = enveloppeVercel ? await verifierEnveloppePdf() : undefined
    const action = new URL(request.url).pathname.split('/').at(-1)
    const mesurer = (options, confirmerFin) => lancerMesure({
      ...options, bornerProcessus: true, verifierCodecs: action === 'court', enveloppeVercel, confirmerFin
    })
    return creerRouteMesurePdfPreview({
      origine, sha: env.FR_PREVIEW_SHA, ouverture: maintenant, fermeture: expiration,
      dossier: join(racinePaquetPdfPreview, 'paquet'), environnement: env,
      verifierArtefact: async () => { if (!enveloppeVercel) await verifierPaquetPdfPreview() },
      plafondPic,
      mesurer: enveloppeVercel
        ? async options => (await ouvrirAdmission())({ action, expiration }, async fin => {
          try { await verifierPaquetPdfPreview() } catch (erreur) { fin(); throw erreur }
          return mesurer(options, fin)
        })
        : options => mesurer(options)
    })(request)
  },
})

export default creerEntreeNode({
  origine, cheminInterne: '/api/pdf-runtime', observerCorps: Boolean(origine), signalerRefus, traiter
})
