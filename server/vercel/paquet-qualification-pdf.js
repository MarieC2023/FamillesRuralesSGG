import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifierArtefactPdfVercel } from '../../scripts/documents/verifier-artefact-pdf-vercel.mjs'

export const racinePaquetPdfPreview = fileURLToPath(new URL('../../qualification-runtime/pdf/', import.meta.url))
export const empreinteManifestePdf = '246b1bdf3b3eb1e96ec97b8aab4ec7a87a22fa9260d80956ffa034b8c7977b95'

export async function verifierPaquetPdfPreview(racine = racinePaquetPdfPreview) {
  const manifeste = await readFile(join(racine, 'manifeste.json'))
  if (createHash('sha256').update(manifeste).digest('hex') !== empreinteManifestePdf) {
    throw new Error('MANIFESTE_PDF_DIVERGENT')
  }
  return verifierArtefactPdfVercel(join(racine, 'paquet'), JSON.parse(manifeste), 55_000_000)
}
