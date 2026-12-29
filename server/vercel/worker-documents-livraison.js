import { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstat, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { ErreurDocumentaire } from '../documents/catalogue.js'
import { identifierTypeFichier } from '../documents/validation-contenu.js'
import { OCTETS_MAX_PDF_COMPOSITION } from '../documents/referentiel.js'
import { racinePaquetPdfPreview, verifierPaquetPdfPreview } from './paquet-qualification-pdf.js'
import { verifierCodecPreview } from './codecs-qualification.js'

const lanceur = fileURLToPath(new URL('../../scripts/documents/borner-processus-pdf.py', import.meta.url))
const worker = fileURLToPath(new URL('../../scripts/documents/worker-documents-livraison.mjs', import.meta.url))
const paquet = join(racinePaquetPdfPreview, 'paquet')
const empreinte = octets => createHash('sha256').update(octets).digest('hex')

function terminerGroupe(pid) {
  if (!pid) return true
  try { process.kill(-pid, 'SIGKILL') } catch (erreur) { return erreur.code === 'ESRCH' }
  // Une demande de signal reçue n'est pas une preuve de fin.
  return false
}

function executerWorker(espace, usage, confirmerArret) {
  return new Promise((ok, non) => {
    const enfant = spawn('/usr/bin/python3', [
      '-I', '-B', lanceur, String(process.pid), 'node', process.execPath, '--jitless',
      '--max-old-space-size=96', '--max-semi-space-size=4', '--v8-pool-size=1', worker, paquet, usage
    ], {
      cwd: espace, detached: true, stdio: ['ignore', 'pipe', 'ignore'],
      env: { PATH: join(paquet, 'bin'), LD_LIBRARY_PATH: join(paquet, 'lib'),
        FONTCONFIG_PATH: join(paquet, 'etc', 'fonts'), LC_ALL: 'C', TMPDIR: espace,
        UV_THREADPOOL_SIZE: '1', MALLOC_ARENA_MAX: '2' }
    })
    let donnees = ''
    let interrompu = false
    const arreter = () => {
      interrompu = true
      terminerGroupe(enfant.pid)
    }
    const delai = setTimeout(arreter, 54_000)
    enfant.stdout.setEncoding('utf8')
    enfant.stdout.on('data', bloc => {
      if (interrompu) return
      donnees += bloc
      if (donnees.length > 8192) arreter()
    })
    enfant.once('error', () => {
      clearTimeout(delai)
      if (!enfant.pid) confirmerArret()
      non(new ErreurDocumentaire('VALIDATEUR_NON_QUALIFIE'))
    })
    enfant.once('close', code => {
      clearTimeout(delai)
      const arrete = terminerGroupe(enfant.pid)
      if (arrete) confirmerArret()
      if (!arrete || interrompu || code !== 0) return non(new ErreurDocumentaire('STRUCTURE_FICHIER_INVALIDE'))
      try { ok(JSON.parse(donnees)) } catch { non(new ErreurDocumentaire('STRUCTURE_FICHIER_INVALIDE')) }
    })
  })
}

export function creerWorkerDocumentsLivraison(admettre) {
  let verification
  let occupe = false
  return async (octets, usage) => {
    const court = usage === 'court'
    if (process.platform !== 'linux' || process.arch !== 'x64') throw new ErreurDocumentaire('VALIDATEUR_NON_QUALIFIE')
    if (!court && (!(octets instanceof Uint8Array) || octets.byteLength < 1 || octets.byteLength > OCTETS_MAX_PDF_COMPOSITION)) {
      throw new ErreurDocumentaire('TAILLE_FICHIER_INVALIDE')
    }
    if (occupe) throw new ErreurDocumentaire('PLAFOND_DEPOTS_ATTEINT')
    occupe = true
    try {
      return await admettre(court, async confirmerFin => {
        let espace
        let arrete = true
        try {
          verification ??= Promise.all([
            verifierPaquetPdfPreview(), verifierCodecPreview(join(racinePaquetPdfPreview, '../codec/node_modules'))
          ])
          await verification
          espace = await mkdtemp(join(tmpdir(), 'peri-traitement-'))
          if (!court) await writeFile(join(espace, 'entree'), octets, { flag: 'wx', mode: 0o600 })
          arrete = false
          const resultat = await executerWorker(espace, usage, () => { arrete = true })
          if (!Number.isInteger(resultat.pages) || resultat.pages < 0 || resultat.pages > 4) {
            throw new ErreurDocumentaire('STRUCTURE_FICHIER_INVALIDE')
          }
          const derives = []
          for (let numero = 1; numero <= resultat.pages; numero++) {
            const chemin = join(espace, 'page-' + numero + '.webp')
            const info = await lstat(chemin)
            if (!info.isFile() || info.size < 1 || info.size > 4_000_000) throw new ErreurDocumentaire('APERCU_NON_VERIFIE')
            const image = await readFile(chemin)
            if (identifierTypeFichier(image) !== 'image/webp') throw new ErreurDocumentaire('APERCU_NON_VERIFIE')
            derives.push({ numero, octets: image })
          }
          return { ...resultat, derives, ...(octets && { sha256: empreinte(octets) }) }
        } finally {
          if (arrete) {
            if (espace) await rm(espace, { recursive: true, force: true })
            confirmerFin()
          }
        }
      })
    } finally { occupe = false }
  }
}
