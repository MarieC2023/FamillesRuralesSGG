import process from 'node:process'
import { creerEntreeNode } from '../server/vercel/node.js'
import { originePreview } from '../server/vercel/preview.js'
import { cibleQualificationBlob } from '../server/vercel/cible-approuvee.js'
import { creerQualificationPreview } from '../server/vercel/preview-qualification.js'
import { ouvrirStockageBlob } from '../server/documents/adaptateur-blob.js'

const env = process.env
const origine = env.FR_PREVIEW_MODE === 'qualification-blob' && env.FR_PREVIEW_HTTP_ONLY === undefined
  ? originePreview(env, cibleQualificationBlob) : null
const signalerRefus = origine ? code => console.warn('PERI_PREVIEW_REFUS', code) : undefined
const traiter = creerQualificationPreview({
  env, cible: cibleQualificationBlob, lectureBlobSeule: true, signalerRefus,
  signalerCorps: signalerRefus && (etat => console.warn('PERI_PREVIEW_CORPS', JSON.stringify(etat))),
  async lireBlob() {
    if (env.VERCEL_BLOB_RETRIES !== '0') throw new Error('POLITIQUE_REJEU_BLOB_INVALIDE')
    const port = ouvrirStockageBlob({
      environnement: 'recette', storeId: env.FR_BLOB_STORE_ID, token: env.BLOB_RECETTE_READ_WRITE_TOKEN
    })
    await port.listerFichiers({ prefixe: 'fichiers/', curseur: null, limite: 1 })
    console.info('PERI_QUALIFICATION_BLOB LECTURE_METADATA_OK')
  }
})

export default creerEntreeNode({ origine, observerCorps: Boolean(origine), signalerRefus, traiter })
