import { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { access, lstat, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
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
const python = '/usr/bin/python3'
const codesDiagnostic = new Set([
  'ENOENT', 'EACCES', 'EPERM', 'ENOMEM', 'ENOSPC', 'EIO', 'ENOEXEC', 'ELIBBAD', 'EROFS',
  'MANIFESTE_PDF_DIVERGENT', 'MANIFESTE_REFUSE', 'INVENTAIRE_REFUSE', 'LIEN_REFUSE',
  'TAILLE_REFUSEE', 'EMPREINTE_REFUSEE', 'BUDGET_ARTEFACT', 'CODEC_PREVIEW_REFUSE',
  'STRUCTURE_FICHIER_INVALIDE', 'APERCU_NON_VERIFIE', 'VALIDATEUR_NON_QUALIFIE',
])
const codeDiagnostic = erreur => [erreur?.code, erreur?.message].find(code => codesDiagnostic.has(code)) ?? 'INDETERMINE'
const tracer = (court, etape, code) => {
  if (court) console.warn('PERI_PDF_DIAGNOSTIC', etape, code)
}

async function verifierElement(etape, operation) {
  try {
    return await operation
  } catch (cause) {
    throw new Error(etape, { cause })
  }
}

// Le tampon reste local et seuls les marqueurs fixes de nos lanceurs sont journalisables.
function diagnostiquerSortie(court, stderr, code, signal, arrete, interrompu) {
  if (!court) return
  const marqueur = /^PERI_PDF_WORKER (LIMITES|FIXTURE|RESULTAT|QPDF|PDFINFO|PDFTOCAIRO|CWEBP|MOTEUR) (ISOLATION_MEMOIRE_REQUISE|ENOENT|EACCES|OUTIL_INDISPONIBLE|MOTEUR_QPDF_NON_QUALIFIE|DOCUMENT_REFUSE|STRUCTURE_FICHIER_INVALIDE|BUDGET_DUREE|INDETERMINE)\r?$/m.exec(stderr)
  if (marqueur) tracer(court, marqueur[1], marqueur[2])
  else if (/^LIMITES_PROCESSUS_PDF_INDISPONIBLES\r?$/m.test(stderr)) tracer(court, 'LANCEUR', 'LIMITES_PROCESSUS_PDF_INDISPONIBLES')
  else if (/\bERR_MODULE_NOT_FOUND\b/.test(stderr)) tracer(court, 'WORKER', 'IMPORT_INDISPONIBLE')
  else if (/error while loading shared libraries/.test(stderr)) tracer(court, 'EXECUTION', 'BIBLIOTHEQUE_INDISPONIBLE')
  else tracer(court, 'WORKER', !arrete ? 'FIN_NON_ATTESTEE' : interrompu ? 'DELAI_OU_SORTIE'
    : signal ? 'SIGNAL' : code ? 'ECHEC_PROCESSUS' : 'SORTIE_INVALIDE')
}

const empreinte = octets => createHash('sha256').update(octets).digest('hex')

function terminerGroupe(pid) {
  if (!pid) return true
  try { process.kill(-pid, 'SIGKILL') } catch (erreur) { return erreur.code === 'ESRCH' }
  // Une demande de signal reçue n'est pas une preuve de fin.
  return false
}

function executerWorker(espace, usage, confirmerArret) {
  return new Promise((ok, non) => {
    const court = usage === 'court'
    const enfant = spawn(python, [
      '-I', '-B', lanceur, String(process.pid), 'node', process.execPath, '--jitless',
      '--max-old-space-size=96', '--max-semi-space-size=4', '--v8-pool-size=1', worker, paquet, usage
    ], {
      cwd: espace, detached: true, stdio: ['ignore', 'pipe', court ? 'pipe' : 'ignore'],
      env: { PATH: join(paquet, 'bin'), LD_LIBRARY_PATH: join(paquet, 'lib'),
        FONTCONFIG_PATH: join(paquet, 'etc', 'fonts'), LC_ALL: 'C', TMPDIR: espace,
        UV_THREADPOOL_SIZE: '1', MALLOC_ARENA_MAX: '2' }
    })
    let donnees = ''
    let stderr = ''
    enfant.stderr?.setEncoding('utf8')
    enfant.stderr?.on('data', bloc => {
      if (stderr.length < 4096) stderr += bloc.slice(0, 4096 - stderr.length)
    })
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
    enfant.once('error', erreur => {
      clearTimeout(delai)
      tracer(court, 'DEMARRAGE', codeDiagnostic(erreur))
      if (!enfant.pid) confirmerArret()
      non(new ErreurDocumentaire('VALIDATEUR_NON_QUALIFIE'))
    })
    enfant.once('close', (code, signal) => {
      clearTimeout(delai)
      const arrete = terminerGroupe(enfant.pid)
      if (arrete) confirmerArret()
      if (!arrete || interrompu || code !== 0) {
        diagnostiquerSortie(court, stderr, code, signal, arrete, interrompu)
        return non(new ErreurDocumentaire('STRUCTURE_FICHIER_INVALIDE'))
      }
      try { ok(JSON.parse(donnees)) } catch {
        diagnostiquerSortie(court, stderr, code, signal, arrete, interrompu)
        non(new ErreurDocumentaire('STRUCTURE_FICHIER_INVALIDE'))
      }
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
        let etape = 'ARCHIVES'
        try {
          verification ??= Promise.all([
            verifierElement('PAQUET', verifierPaquetPdfPreview()),
            verifierElement('CODEC', verifierCodecPreview(join(racinePaquetPdfPreview, '../codec/node_modules')))
          ])
          await verification
          if (court) {
            for (const [phase, chemin, mode] of [
              ['PYTHON', python, constants.X_OK], ['LANCEUR', lanceur, constants.R_OK],
              ['SCRIPT_WORKER', worker, constants.R_OK], ['NODE', process.execPath, constants.X_OK]
            ]) {
              etape = phase
              await access(chemin, mode)
            }
          }
          etape = 'TEMPORAIRE'
          espace = await mkdtemp(join(tmpdir(), 'peri-traitement-'))
          if (!court) await writeFile(join(espace, 'entree'), octets, { flag: 'wx', mode: 0o600 })
          arrete = false
          etape = 'EXECUTION'
          const resultat = await executerWorker(espace, usage, () => { arrete = true })
          etape = 'SORTIES'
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
        } catch (erreur) {
          const diagnostic = etape === 'ARCHIVES' && ['PAQUET', 'CODEC'].includes(erreur?.message) ? erreur.message : etape
          if (etape !== 'EXECUTION') tracer(court, diagnostic, codeDiagnostic(erreur?.cause ?? erreur))
          throw erreur
        } finally {
          if (arrete) {
            if (espace) await rm(espace, { recursive: true, force: true }).catch(erreur => {
              tracer(court, 'NETTOYAGE', codeDiagnostic(erreur))
              throw erreur
            })
            confirmerFin()
          }
        }
      })
    } finally { occupe = false }
  }
}
