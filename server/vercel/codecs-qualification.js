import { Buffer } from 'node:buffer'
import process from 'node:process'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { creerPortsValidationLocale } from '../../scripts/documents/ports-validation-locale.mjs'

import { verifierEnveloppePdf } from './enveloppe-pdf.js'

const empreinteCodec = '9f96e1cde9629b46c9aebebbbafa5aa73fa6cad2250f227458c82492e6eaeb68'
// OOXML synthétique : trois parties, un paragraphe « Fixture Peri », aucune relation externe.
export const docxSynthetique = Buffer.from('UEsDBBQAAAAIAAAAIQCsbhJangAAANwAAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbF2PsQ7CMBBDf6XKitqrGBhQ24UdGPiBU3JtI5pLlBwF/p4EpA6Mlu1nubu9A6Xq5RZOvZpFwhEg6ZkcpsYH4uyMPjqULOMEAfUdJ4J92x5AexZiqaUw1NBdVorRGqquGOWMjnoFTx8NGK8fLiebTFPV6Vcry73CEBarUaxnWNn8bdZ+HK2mrV9oIXpNKVme3NJsjkPLu4KHoYPvqeEDUEsDBBQAAAAIAAAAIQBhey9DiQAAAPIAAAALAAAAX3JlbHMvLnJlbHONzzsOAiEQBuCrEA6ws1pYGKCy2dZ4AQLDIy6PDBj19lJYrMbCcuaffH9GnHHVPZbcQqyNPdKam+Sh93oEaCZg0m0qFfNIXKGk+xjJQ9Xmqj3Cfp4PQFuDK7E12WIlp8XuOLs8K/5jF+eiwVMxt4S5/6j4uhiyJo9d8nshC/a9ngbLQQn4eFG9AFBLAwQUAAAACAAAACEATIK8gnkAAACeAAAAEQAAAHdvcmQvZG9jdW1lbnQueG1sRc4xDsIwDAXQq1Q9AK4YGKKQkZkrhMS0keo4clyl3J6mDCzvy7a+ZNtM5LARZh12WnM17T4uqsUA1LAg+Xrhgvm4vVnI6zHKDI0lFuGAtaY80wrXaboB+ZRHZ5t5cfz0LB3pqHukXTfB4YmSLPRNV07L6a8F/4/cF1BLAQIUABQAAAAIAAAAIQCsbhJangAAANwAAAATAAAAAAAAAAAAAACAAQAAAABbQ29udGVudF9UeXBlc10ueG1sUEsBAhQAFAAAAAgAAAAhAGF7L0OJAAAA8gAAAAsAAAAAAAAAAAAAAIABzwAAAF9yZWxzLy5yZWxzUEsBAhQAFAAAAAgAAAAhAEyCvIJ5AAAAngAAABEAAAAAAAAAAAAAAIABgQEAAHdvcmQvZG9jdW1lbnQueG1sUEsFBgAAAAADAAMAuQAAACkCAAAAAA==', 'base64')
const sha256 = valeur => createHash('sha256').update(valeur).digest('hex')

export async function verifierCodecPreview(racine) {
  const fichiers = []
  let octets = 0
  async function inventorier(parent = '') {
    for (const entree of await readdir(join(racine, parent), { withFileTypes: true })) {
      const chemin = parent + entree.name
      if (entree.isDirectory()) await inventorier(chemin + '/')
      else if (entree.isFile() && fichiers.length < 126) {
        const contenu = await readFile(join(racine, chemin))
        octets += contenu.length
        if (octets > 20_522_735) throw new Error('CODEC_PREVIEW_REFUSE')
        fichiers.push([chemin, contenu.length, sha256(contenu)])
      } else throw new Error('CODEC_PREVIEW_REFUSE')
    }
  }
  await inventorier()
  fichiers.sort(([a], [b]) => a < b ? -1 : Number(a > b))
  if (sha256(JSON.stringify(fichiers)) !== empreinteCodec) throw new Error('CODEC_PREVIEW_REFUSE')
  return octets
}

export async function qualifierCodecsPreview(racine, { reduireConcurrence = false, enveloppeVercel = false } = {}) {
  if (process.platform !== 'linux' || process.arch !== 'x64') throw new Error('ABI_CODEC_PREVIEW_REFUSE')
  if (enveloppeVercel) {
    await verifierEnveloppePdf({ worker: true })
  } else {
    const plafond = await readFile('/sys/fs/cgroup/memory.max', 'utf8')
      .catch(() => readFile('/sys/fs/cgroup/memory/memory.limit_in_bytes', 'utf8'))
    if (!(Number(plafond) > 0 && Number(plafond) <= 512 * 1024 * 1024)) throw new Error('ISOLATION_MEMOIRE_REQUISE')
  }
  await verifierCodecPreview(racine)
  const { default: sharp } = await import(pathToFileURL(join(racine, 'sharp/dist/index.cjs')).href)
  if (sharp.versions.sharp !== '0.35.6' || sharp.versions.vips !== '8.18.8') throw new Error('ABI_CODEC_PREVIEW_REFUSE')
  if (reduireConcurrence) {
    sharp.concurrency(1)
    sharp.cache(false)
  }
  const python = '/usr/bin/python3'
  const prefixePython = reduireConcurrence ? ['-I', '-B', fileURLToPath(new URL(
    '../../scripts/documents/borner-processus-pdf.py', import.meta.url
  )), String(process.pid), 'docx', python] : []
  const ports = creerPortsValidationLocale({ sharp, python, prefixePython, relevés: {} })
  const image = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#446688' } }).png().toBuffer()
  if (!(await ports.decoderImage(image, { pixels: 16, dimension: 4 })) ||
      !(await ports.inspecterDocx(docxSynthetique)) || await ports.inspecterDocx(docxSynthetique.subarray(0, 100))) {
    throw new Error('CODEC_PREVIEW_INDISPONIBLE')
  }
}
