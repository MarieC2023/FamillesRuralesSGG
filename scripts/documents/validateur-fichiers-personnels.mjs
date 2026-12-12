import { access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { creerPortsValidationLocale } from './ports-validation-locale.mjs'
import { creerValidateurDocumentaire, identifierTypeFichier } from '../../server/documents/validation-contenu.js'
import { OCTETS_MAX } from '../../server/documents/referentiel.js'

export async function creerValidateurFichiersPersonnels({
  racine = join(tmpdir(), 'familles-rurales-prototypes-38c20f09'),
  python = 'python'
} = {}) {
  const qpdf = join(racine, 'outils', 'qpdf-win', 'qpdf-12.4.3-mingw64', 'bin', 'qpdf.exe')
  const requirePrototype = createRequire(join(racine, 'fichiers', 'package.json'))
  await access(qpdf)
  const controlePython = spawnSync(python, ['--version'], { timeout: 5000, windowsHide: true })
  if (controlePython.status !== 0) throw new Error('Python local indisponible')
  const { default: sharp } = await import(pathToFileURL(requirePrototype.resolve('sharp')))
  sharp.cache(false)
  const limites = { pixels: 24_000_000, dimension: 6000, pagesPdf: 4, octetsPdfDecompresses: 22_000_000,
    octetsParType: Object.fromEntries(['application/pdf', 'image/jpeg', 'image/png', 'image/webp',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].map(type => [type, OCTETS_MAX])) }
  const valider = creerValidateurDocumentaire(creerPortsValidationLocale({ sharp, qpdf, python, relevés: {} }), limites)
  return async entree => {
    const octets = Buffer.from(entree)
    const mediaType = identifierTypeFichier(octets)
    await valider(octets, { mediaType })
    return { octets, mediaType }
  }
}
