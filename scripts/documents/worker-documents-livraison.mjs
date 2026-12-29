import process from 'node:process'
import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { analyserPdfLinux } from './qualifier-pdf-linux.mjs'
import { creerPortsValidationLocale } from './ports-validation-locale.mjs'
import { verifierLimitesProcessusPdf } from '../../server/vercel/enveloppe-pdf.js'
import { identifierTypeFichier } from '../../server/documents/validation-contenu.js'
import { TYPE_DOCX } from '../../server/documents/referentiel.js'

const PDF = 'application/pdf'
const pixels = 24_000_000
const dimension = 6000
const usages = new Set(['pdf', 'visuel', 'annexe', 'validation', 'portrait', 'court'])
const images = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const refuse = () => { throw new Error('STRUCTURE_FICHIER_INVALIDE') }
const causesCourtes = new Set([
  'ISOLATION_MEMOIRE_REQUISE', 'ENOENT', 'EACCES', 'OUTIL_INDISPONIBLE', 'MOTEUR_QPDF_NON_QUALIFIE',
  'DOCUMENT_REFUSE', 'STRUCTURE_FICHIER_INVALIDE', 'BUDGET_DUREE',
])
let etape = 'LIMITES'

async function chargerSharp(paquet) {
  const codec = resolve(paquet, '../../codec/node_modules/sharp/dist/index.cjs')
  const { default: sharp } = await import(pathToFileURL(codec).href)
  if (sharp.versions.sharp !== '0.35.6' || sharp.versions.vips !== '8.18.8') throw new Error('ABI_CODEC_PREVIEW_REFUSE')
  sharp.concurrency(1)
  sharp.cache(false)
  return sharp
}

async function portsImages(paquet) {
  const sharp = await chargerSharp(paquet)
  const lanceur = fileURLToPath(new URL('./borner-processus-pdf.py', import.meta.url))
  const python = '/usr/bin/python3'
  return { sharp, ...creerPortsValidationLocale({
    sharp, python, prefixePython: ['-I', '-B', lanceur, String(process.pid), 'docx', python], relevés: {}
  }) }
}

async function rendreImage({ sharp }, octets, type, portrait) {
  const entree = sharp(octets, { limitInputPixels: pixels, failOn: 'warning' })
  const info = await entree.metadata()
  if (images[info.format] !== type || (info.pages ?? 1) !== 1 || !info.width || !info.height ||
      info.width > dimension || info.height > dimension || info.width * info.height > pixels) refuse()
  const image = entree.rotate()
  if (portrait) image.resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
  return image.toColourspace('srgb').webp(portrait && type === 'image/jpeg' ? { quality: 84 } : { lossless: true }).toBuffer()
}

async function executer(paquet, usage) {
  if (process.platform !== 'linux' || process.arch !== 'x64' || !usages.has(usage)) refuse()
  await verifierLimitesProcessusPdf()
  const source = usage === 'court' ? join(paquet, 'fixtures', 'annexe-synthetique.pdf') : 'entree'
  etape = 'FIXTURE'
  const octets = await readFile(source)
  const type = identifierTypeFichier(octets)
  const page = (numero, image) => writeFile('page-' + numero + '.webp', image, { flag: 'wx', mode: 0o600 })
  if (usage === 'court' && type !== PDF || usage === 'portrait' && !Object.values(images).includes(type)) refuse()

  if (type === PDF) {
    if (!/%%EOF[\t\n\f\r ]*$/.test(octets.subarray(-1024).toString('latin1'))) refuse()
    etape = 'MOTEUR'
    const { nombrePages, derives, mesures } = await analyserPdfLinux(source, {
      fixturePreview: usage === 'court', profilComposition: true, profilLivraison: true,
      bornerProcessus: true, validerSeulement: usage === 'annexe', retournerDerives: usage !== 'annexe',
      signalerOutil: usage === 'court' ? outil => { etape = outil.toUpperCase() } : undefined,
    })
    etape = 'RESULTAT'
    for (const derive of derives ?? []) await page(derive.numero, derive.octets)
    return { type, nombrePages, pages: derives?.length ?? 0, ...(usage === 'court' && { mesures }) }
  }

  const ports = await portsImages(paquet)
  if (type === TYPE_DOCX) {
    if (!['annexe', 'validation'].includes(usage) || !await ports.inspecterDocx(octets)) refuse()
    return { type, nombrePages: null, pages: 0 }
  }
  if (!Object.values(images).includes(type)) refuse()
  if (usage === 'validation' || usage === 'annexe') {
    const image = await ports.decoderImage(octets, { pixels, dimension })
    if (!image) refuse()
    return { type, nombrePages: null, pages: 0, empreinteImage: image.empreinte }
  }
  await page(1, await rendreImage(ports, octets, type, usage === 'portrait'))
  return { type, nombrePages: 1, pages: 1 }
}

const [paquet, usage] = process.argv.slice(2)
try {
  process.stdout.write(JSON.stringify(await executer(paquet, usage)))
} catch (erreur) {
  if (usage === 'court') {
    const code = [erreur?.code, erreur?.message].find(cause => causesCourtes.has(cause)) ?? 'INDETERMINE'
    process.stderr.write('PERI_PDF_WORKER ' + etape + ' ' + code + '\n')
  }
  process.exitCode = 1
}
