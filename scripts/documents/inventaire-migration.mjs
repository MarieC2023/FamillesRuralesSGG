import { createHash } from 'node:crypto'
import { lstat, open, realpath } from 'node:fs/promises'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EMPLACEMENTS, OCTETS_MAX } from '../../server/documents/referentiel.js'

const sourcesImages = [
  ['restauration.menus', 'menu/menu.webp', null],
  ['restauration.allergenes', 'menu/allergenes.webp', null],
  ['loisirs.mercredis', 'planning/merc1.webp', 0],
  ['loisirs.mercredis', 'planning/merc2.webp', 1],
  ['loisirs.ouvertures', 'planning/date.webp', null],
  ['loisirs.vacances', 'planning/vac1.webp', 0],
  ['loisirs.vacances', 'planning/vac2.webp', 1],
  ['loisirs.vacances', 'planning/vac3.webp', 2]
]

const empreintesProduction = {
  'src/assets/menu/menu.webp': '836e5439859198c79295dcfee7d4a53d0a3e072671eccbc7f242c74407111158',
  'src/assets/menu/allergenes.webp': 'e312d961d3f9ecd855d8a59a5a14922b4539b4b3fbc7b6e2a0ebd2325e7142c3'
}

const sources = [
  ...sourcesImages.map(([categorie, image, rang]) => ({
    chemin: 'src/assets/' + image, categorie, type: 'image/webp', rang, emplacement: null, alias: null
  })),
  ...Object.entries(EMPLACEMENTS).map(([emplacement, pdf]) => ({
    chemin: 'public/docs/' + pdf, categorie: 'administratif', type: 'application/pdf', rang: null,
    emplacement, alias: '/docs/' + pdf
  }))
]

function signatureCompatible(octets, type) {
  if (type === 'application/pdf') return octets.subarray(0, 5).toString('ascii') === '%PDF-'
  return octets.length >= 12 && octets.subarray(0, 4).toString('ascii') === 'RIFF' &&
    octets.subarray(8, 12).toString('ascii') === 'WEBP' && octets.readUInt32LE(4) === octets.length - 8
}

export async function simulerMigration(lire, empreintes = empreintesProduction) {
  const traitements = await Promise.all(sources.map(async source => {
    let b
    try { b = await lire(source.chemin) } catch { return { ...source, etat: 'SOURCE_INDISPONIBLE' } }
    if (!Buffer.isBuffer(b) || !b.length || b.length > OCTETS_MAX) return { ...source, etat: 'TAILLE_INVALIDE' }
    if (!signatureCompatible(b, source.type)) return { ...source, etat: 'FORMAT_INATTENDU' }
    const sha256 = createHash('sha256').update(b).digest('hex')
    const attendu = empreintes[source.chemin]
    return { ...source, taille: b.length, sha256,
      etat: attendu && sha256 !== attendu ? 'EMPREINTE_DIFFERENTE' : 'A_VALIDER_AVANT_PUBLICATION' }
  }))
  return { mode: 'simulation', publicationPossible: false,
    integrite: traitements.every(item => item.etat === 'A_VALIDER_AVANT_PUBLICATION'), traitements }
}

async function sourceLocale(dossier) {
  const racine = await realpath(dossier)
  return async chemin => {
    const fichier = await realpath(resolve(racine, chemin))
    const rel = relative(racine, fichier)
    if (isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep) ||
        !(await lstat(fichier)).isFile()) throw new Error('SOURCE_HORS_PERIMETRE')
    const handle = await open(fichier, 'r')
    try {
      const taille = (await handle.stat()).size
      if (taille > OCTETS_MAX) return Buffer.alloc(0)
      const octets = Buffer.alloc(taille + 1)
      let total = 0
      while (total < octets.length) {
        const { bytesRead } = await handle.read(octets, total, octets.length - total, total)
        if (!bytesRead) break
        total += bytesRead
      }
      if (total !== taille) throw new Error('SOURCE_MODIFIEE_PENDANT_LECTURE')
      return octets.subarray(0, taille)
    } finally { await handle.close() }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 4 || process.argv[2] !== '--simulation') {
    console.error('Usage : node scripts/documents/inventaire-migration.mjs --simulation <copie locale de la source>')
    process.exitCode = 2
  } else {
    try {
      const resultat = await simulerMigration(await sourceLocale(process.argv[3]))
      process.stdout.write(JSON.stringify(resultat, null, 2) + '\n')
      if (!resultat.integrite) process.exitCode = 1
    } catch {
      console.error('Source locale indisponible')
      process.exitCode = 1
    }
  }
}
