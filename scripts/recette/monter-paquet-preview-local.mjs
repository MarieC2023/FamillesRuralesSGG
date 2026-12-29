import process from 'node:process'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, lstat, mkdir, mkdtemp, readFile, rename, rm } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { racinePaquetPdfPreview, verifierPaquetPdfPreview } from '../../server/vercel/paquet-qualification-pdf.js'
import { verifierCodecPreview } from '../../server/vercel/codecs-qualification.js'
import { ouvrirLectureArchivesPreview } from './archives-preview-blob.mjs'

const archives = [
  ['pdf', 'paquet-webp160-qpdf-12.4.4-notices-local.tar.gz',
    10_634_300, '9f1b54b4bd64e3bb3d3013ce8fb1d43a57352d0498ed6953a39de2101eeb2ae8'],
  ['codec/node_modules', 'codecs-linux-x64.tar.gz',
    8_559_926, 'c017efb552e1242e1524bfe6656203da1e64101fc8ea975e3e2050b51097c9e4']
]

async function verifierEtPreparerArchive(source, travail, archive) {
  const [, nom, octets, empreinte] = archive
  const fichier = join(travail, nom)
  await source(archive, fichier)
  const info = await lstat(fichier)
  if (!info.isFile() || info.size !== octets) throw new Error('TAILLE_ARCHIVE_PREVIEW_REFUSEE')
  if (createHash('sha256').update(await readFile(fichier)).digest('hex') !== empreinte) {
    throw new Error('EMPREINTE_ARCHIVE_PREVIEW_REFUSEE')
  }
  return fichier
}

async function extraire(travail, type, fichier) {
  const extrait = join(travail, 'resultat', type)
  await mkdir(extrait, { recursive: true })
  // Seules les deux archives immuables examinées en local arrivent à l’extracteur.
  const options = { env: { LC_ALL: 'C' }, timeout: 15_000, stdio: 'ignore' }
  const tar = spawnSync('/usr/bin/tar', ['-xzf', fichier, '-C', extrait, '--no-same-owner'], options)
  const sortie = tar.error?.code === 'ENOENT'
    ? spawnSync('/usr/bin/python3', ['-I', '-c',
      'import sys, tarfile; tarfile.open(sys.argv[1], "r:gz").extractall(sys.argv[2])', fichier, extrait], options)
    : tar
  if (sortie.status !== 0 || sortie.error) throw new Error('EXTRACTION_PREVIEW_REFUSEE')
  return extrait
}

async function monterPaquetPreview(source) {
  if (process.platform !== 'linux' || process.arch !== 'x64') throw new Error('ASSEMBLAGE_LINUX_X64_REQUIS')
  const destination = dirname(racinePaquetPdfPreview.replace(/\/$/, ''))
  const racine = dirname(destination)
  const parent = await lstat(racine)
  if (!parent.isDirectory() || (await lstat(destination).catch(erreur => {
    if (erreur.code !== 'ENOENT') throw erreur
    return null
  }))) throw new Error('ASSEMBLAGE_LOCAL_EXISTANT')
  const travail = await mkdtemp(join(racine, '.fr-paquet-preview-'))
  try {
    const fichierPdf = await verifierEtPreparerArchive(source, travail, archives[0])
    const fichierCodec = await verifierEtPreparerArchive(source, travail, archives[1])
    const pdf = await extraire(travail, archives[0][0], fichierPdf)
    const codec = await extraire(travail, archives[1][0], fichierCodec)
    const natif = await verifierPaquetPdfPreview(pdf)
    const octetsCodec = await verifierCodecPreview(codec)
    await rename(join(travail, 'resultat'), destination)
    return { natif, octetsCodec }
  } finally {
    await rm(travail, { recursive: true, force: true })
  }
}

export function monterPaquetPreviewLocal(dossier = fileURLToPath(new URL('../../qualification-input/', import.meta.url))) {
  return monterPaquetPreview(async ([, nom, octets], fichier) => {
    const origine = join(dossier, nom)
    const info = await lstat(origine)
    if (!info.isFile() || info.size !== octets) throw new Error('TAILLE_ARCHIVE_PREVIEW_REFUSEE')
    await copyFile(origine, fichier, constants.COPYFILE_EXCL)
  })
}

export function monterPaquetPreviewBlob(env, cibleLivraison) {
  return monterPaquetPreview(ouvrirLectureArchivesPreview(env, fetch, cibleLivraison))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length > 3) throw new Error('USAGE_LINUX_X64_DOSSIER_ARCHIVES')
  console.log(JSON.stringify(await monterPaquetPreviewLocal(process.argv[2] && resolve(process.argv[2]))))
}
