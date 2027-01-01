import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import historique from '../../src/data/team.json' with { type: 'json' }
import { ErreurDocumentaire } from '../../server/documents/catalogue.js'

const formats = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const pixels = 24_000_000

export async function ouvrirOptimiseurPortraitLocal({ racine = join(tmpdir(), 'familles-rurales-prototypes-38c20f09') } = {}) {
  const local = createRequire(join(racine, 'fichiers', 'package.json'))
  let sharp
  try { ({ default: sharp } = await import(pathToFileURL(local.resolve('sharp')))) } catch (erreur) {
    if (!['MODULE_NOT_FOUND','ERR_MODULE_NOT_FOUND'].includes(erreur.code)) throw erreur
    return ouvrirOptimiseurConteneur()
  }
  return async (octets, mediaType) => {
    try {
      const entree = sharp(octets, { limitInputPixels: pixels, failOn: 'warning' })
      const meta = await entree.metadata()
      if (formats[meta.format] !== mediaType || (meta.pages ?? 1) !== 1 || meta.width > 6000 ||
          meta.height > 6000 || meta.width * meta.height > pixels) throw new Error('Dimensions')
      const jpeg = mediaType === 'image/jpeg'
      return await entree.rotate().resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
        .toColourspace('srgb').webp(jpeg ? { quality: 84 } : { lossless: true }).toBuffer()
    } catch { throw new ErreurDocumentaire('STRUCTURE_FICHIER_INVALIDE') }
  }
}

const imageLocale = 'sha256:ebbcbcf6b1e3e57116b21657ebbd8104394e445a61d14bb9872ae0187b934046'
const commandePortrait = [
  'set -eu',
  'cat > /tmp/source',
  'source=/tmp/source',
  'if [ "$1" = image/webp ]; then dwebp /tmp/source -pam -o /tmp/source.pam >/tmp/decode 2>&1; source=/tmp/source.pam; fi',
  'cwebp -mt -q 85 -metadata none "$source" -o /tmp/portrait.webp >/tmp/controle 2>&1',
  'dimensions=$(sed -n "s/^Dimension: *\\([0-9][0-9]*\\) x \\([0-9][0-9]*\\).*$/\\1 \\2/p" /tmp/controle | head -n 1)',
  'set -- $dimensions',
  '[ "$#" -eq 2 ] && [ "$1" -le 6000 ] && [ "$2" -le 6000 ] && [ "$(($1 * $2))" -le 24000000 ] || exit 3',
  'if [ "$1" -gt 960 ] || [ "$2" -gt 960 ]; then',
  '  if [ "$1" -ge "$2" ]; then largeur=960; hauteur=0; else largeur=0; hauteur=960; fi',
  '  cwebp -mt -q 85 -resize "$largeur" "$hauteur" -metadata none "$source" -o /tmp/portrait.webp >/dev/null 2>&1',
  'fi',
  'cat /tmp/portrait.webp'
].join('\n')

function ouvrirOptimiseurConteneur() {
  const contexte = spawnSync('docker', ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'], { encoding: 'utf8', timeout: 5000 })
  const image = spawnSync('docker', ['image', 'inspect', imageLocale, '--format', '{{.Id}}'], { encoding: 'utf8', timeout: 5000 })
  if (process.env.DOCKER_HOST || contexte.stdout?.trim() !== 'npipe:////./pipe/dockerDesktopLinuxEngine' ||
    image.stdout?.trim() !== imageLocale) throw new ErreurDocumentaire('PORTRAIT_NON_CONFIGURE')
  return async (octets, mediaType) => {
    if (!Object.values(formats).includes(mediaType)) throw new ErreurDocumentaire('TYPE_FICHIER_INVALIDE')
    const resultat = spawnSync('docker', ['run', '--rm', '--pull=never', '--network', 'none', '--read-only',
      '--memory', '256m', '--cpus', '1', '--pids-limit', '32', '--cap-drop', 'ALL', '--user', '1000:1000',
      '--tmpfs', '/tmp:rw,size=128m', '--interactive', '--entrypoint', '/bin/sh', imageLocale,
      '-c', commandePortrait, 'portrait', mediaType], { input: octets, timeout: 30000, maxBuffer: 2_000_000 })
    if (resultat.status !== 0 || !resultat.stdout.length) throw new ErreurDocumentaire('STRUCTURE_FICHIER_INVALIDE')
    return resultat.stdout
  }
}

export async function lireSourcesEquipeHistorique() {
  return Promise.all(historique.map(async fiche => ({
    prenom: fiche.prenom, fonction: fiche.fonction, citation: fiche.presentation || null,
    portrait: { mediaType: 'image/webp', base64: (await readFile(new URL('../../public/assets/' + fiche.image, import.meta.url))).toString('base64') }
  })))
}
