import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { access, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { creerPortsValidationLocale } from './ports-validation-locale.mjs'
import { creerValidateurDocumentaire, identifierTypeFichier } from '../../server/documents/validation-contenu.js'
import { TYPE_DOCX } from '../../server/documents/referentiel.js'

const PDF = 'application/pdf'
const WEBP = 'image/webp'
const pixels = 24_000_000
const limites = { pixels, dimension: 6000, pagesPdf: 4, octetsPdfDecompresses: 22_000_000,
  octetsParType: { [PDF]: 16_000_000, 'image/jpeg': 4_000_000, 'image/png': 4_000_000, [WEBP]: 4_000_000, [TYPE_DOCX]: 4_000_000 } }
const executer = promisify(execFile)
const script = fileURLToPath(new URL('./rendre-pdf-windows.ps1', import.meta.url))

export async function ouvrirQualificationPdf() {
  const cache = 'familles-rurales-prototypes-38c20f09'
  const stable = process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'FamillesRurales-Outils', 'pdf-windows-qpdf-12.4.3')
  const racines = process.env.FR_PDF_OUTILS_LOCAUX ? [resolve(process.env.FR_PDF_OUTILS_LOCAUX)] :
    [stable, join(tmpdir(), cache), join(tmpdir(), 'fr-reprise-technique-outils-30a9b7a', cache)].filter(Boolean)
  const cheminsQpdf = racines.map(racine => join(racine, 'outils', 'qpdf-win', 'qpdf-12.4.3-mingw64', 'bin', 'qpdf.exe'))
  const disponibilites = await Promise.all(cheminsQpdf.map(chemin => access(chemin).then(() => true, () => false)))
  const index = disponibilites.indexOf(true)
  if (index < 0) throw Object.assign(Error('QPDF Windows 12.4.3 absent du cache local'), { code: 'QPDF_LOCAL_ABSENT' })
  const racine = racines[index]
  const requirePrototype = createRequire(join(racine, 'fichiers', 'package.json'))
  const { default: sharp } = await import(pathToFileURL(requirePrototype.resolve('sharp'))).catch(cause => {
    throw Object.assign(Error('Sharp local indisponible', { cause }), { code: 'SHARP_LOCAL_INDISPONIBLE' })
  })
  sharp.cache(false)
  const qpdf = cheminsQpdf[index]
  const { stdout: versionQpdf } = await executer(qpdf, ['--version'], { timeout: 5000, windowsHide: true }).catch(cause => {
    throw Object.assign(Error('QPDF local non exécutable', { cause }), { code: 'QPDF_LOCAL_INEXECUTABLE' })
  })
  if (!/^qpdf version 12\.4\.3(?:\s|$)/.test(versionQpdf)) throw Error('VERSION_QPDF_INATTENDUE')
  await executer('python', ['--version'], { timeout: 5000, windowsHide: true }).catch(cause => {
    throw Object.assign(Error('Python local non exécutable', { cause }), { code: 'PYTHON_LOCAL_INEXECUTABLE' })
  })
  const valider = creerValidateurDocumentaire(creerPortsValidationLocale({ sharp, qpdf, python:'python', relevés:{} }), limites)
  const empreinte = donnees => createHash('sha256').update(donnees).digest('hex')

  const composants = await Promise.all([
    script, qpdf, join(process.env.SystemRoot, 'System32', 'Windows.Data.Pdf.dll'),
    fileURLToPath(import.meta.url), fileURLToPath(new URL('./ports-validation-locale.mjs', import.meta.url)),
    fileURLToPath(new URL('./inspecter-docx-local.py', import.meta.url))
  ].map(async chemin => empreinte(await readFile(chemin))))
  const profilRendu = empreinte(JSON.stringify({ composants, limites, versions:sharp.versions, node:process.version }))
  const qualifier = async (octets, usage = 'pdf') => {
    const debut = performance.now()
    const type = identifierTypeFichier(octets)
    const original = await valider(octets, { mediaType:type })
    if (usage === 'annexe') {
      if (![PDF, TYPE_DOCX].includes(type)) throw Object.assign(Error('TYPE_FICHIER_INVALIDE'), { code:'TYPE_FICHIER_INVALIDE' })
      return { type, nombrePages:original.nombrePages, derives:[], sha256:empreinte(octets) }
    }
    if (usage === 'pdf' && type !== PDF || type === TYPE_DOCX) {
      throw Object.assign(Error('TYPE_FICHIER_INVALIDE'), { code:'TYPE_FICHIER_INVALIDE' })
    }
    if (type !== PDF) {
      const webp = type === WEBP ? octets : await sharp(octets, { limitInputPixels:pixels })
        .toColourspace('srgb').ensureAlpha().webp({ lossless:true, exact:true }).toBuffer()
      const verification = await valider(webp, { mediaType:WEBP })
      if (verification.preuve.pages[0] !== original.preuve.pages[0]) {
        throw Object.assign(Error('APERCU_NON_VERIFIE'), { code:'APERCU_NON_VERIFIE' })
      }
      return { type, nombrePages:null, derives:[{ numero:1, octets:webp }], sha256:empreinte(octets) }
    }
    const temporaire = resolve(tmpdir())
    const dossier = resolve(await mkdtemp(join(temporaire, 'fr-rendu-pdf-')))
    if (dirname(dossier) !== temporaire || !basename(dossier).startsWith('fr-rendu-pdf-')) throw Error('DOSSIER_HORS_PERIMETRE')
    try {
      const fichier = join(dossier, 'original.pdf')
      await writeFile(fichier, octets, { flag:'wx' })
      const { stdout } = await executer('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', script,
        '-Fichier', fichier, '-Dossier', dossier, '-PagesMax', String(limites.pagesPdf), '-PixelsMax', String(pixels)],
      { maxBuffer:16_384, timeout:25_000, windowsHide:true })
      const { pages, picOctets } = JSON.parse(stdout.trim())
      if (pages !== original.nombrePages) throw Error('NOMBRE_PAGES_DIVERGENT')
      const derives = []
      for (let i=1;i<=pages;i++) {
        const png = await readFile(join(dossier, 'page-' + i + '.png'))
        const { data: pixelsRendus, info } = await sharp(png, { limitInputPixels: pixels })
          .toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject:true })
        const mime = { width:info.width, height:info.height, channels:4 }
        const webp = await sharp(pixelsRendus, { raw:mime }).webp({ lossless:true, exact:true }).toBuffer()
        const decode = await sharp(webp, { limitInputPixels:pixels })
          .toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject:true })
        if (info.width !== decode.info.width || info.height !== decode.info.height || !pixelsRendus.equals(decode.data)) {
          throw Error('RENDU_DIVERGENT')
        }
        const preuve = await valider(webp, { mediaType:WEBP })
        derives.push({ numero:i, octets:webp, largeur:info.width, hauteur:info.height, empreinte:preuve.preuve.pages[0] })
      }
      return { type, nombrePages:pages, derives, sha256:empreinte(octets),
        mesures:{ millisecondes:Math.round(performance.now()-debut), renduPicOctets:picOctets,
          nodePicOctets:process.resourceUsage().maxRSS * 1024 } }
    } finally { await rm(dossier, { recursive:true, force:true }) }
  }
  return Object.assign(qualifier, { profilRendu, versionsLocales: {
    source: racine === stable ? 'emplacement_windows_stable' : 'autre_emplacement', qpdf: '12.4.3', sharp: sharp.versions.sharp
  },
    async validerFichier(contenu) {
      const octets = Buffer.from(contenu)
      return { ...(await valider(octets, { mediaType: identifierTypeFichier(octets) })), octets }
    }
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const fichier = process.argv[2]
  try {
    const format = await stat(fichier)
    if (!format.isFile() || format.size > limites.octetsParType[PDF]) throw Error('TAILLE_FICHIER_INVALIDE')
    const qualifier = await ouvrirQualificationPdf()
    const { nombrePages, derives, mesures } = await qualifier(await readFile(fichier))
    console.log(JSON.stringify({ nombrePages, tailleOriginal:format.size,
      pages:derives.map(({ largeur, hauteur, octets }) => ({ largeur, hauteur, octets:octets.length })), ...mesures }))
  } catch (erreur) {
    console.error(erreur.code ?? 'QUALIFICATION_RENDUE_IMPOSSIBLE')
    process.exitCode = 1
  }
}
