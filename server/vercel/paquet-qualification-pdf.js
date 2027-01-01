import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifierArtefactPdfVercel } from '../../scripts/documents/verifier-artefact-pdf-vercel.mjs'

export const racinePaquetPdfPreview = fileURLToPath(new URL('../../qualification-runtime/pdf/', import.meta.url))
export const empreinteManifestePdf = 'fa952b2cf5576aaab6e345eeecefcb0853454af5240de70b214f47b869ab26dc'

export async function verifierPaquetPdfPreview(racine = racinePaquetPdfPreview) {
  const manifeste = await readFile(join(racine, 'manifeste.json'))
  if (createHash('sha256').update(manifeste).digest('hex') !== empreinteManifestePdf) {
    throw new Error('MANIFESTE_PDF_DIVERGENT')
  }
  return verifierArtefactPdfVercel(join(racine, 'paquet'), JSON.parse(manifeste), 86_000_000)
}
