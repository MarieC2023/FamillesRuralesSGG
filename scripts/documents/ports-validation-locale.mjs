import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'

const inspecteurDocx = fileURLToPath(new URL('./inspecter-docx-local.py', import.meta.url))
const formatsImages = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const contenusPdfInterdits = new Set([
  '/OpenAction', '/AA', '/JS', '/JavaScript', '/EmbeddedFiles', '/EF', '/AF', '/RichMedia', '/AcroForm', '/XFA',
  '/Launch', '/URI', '/GoToR', '/GoToE', '/Filespec', '/EmbeddedFile', '/SubmitForm', '/ImportData', '/ResetForm',
  '/Rendition', '/Movie', '/Sound', '/RichMediaExecute', '/GoTo3DView'
])

export function contenuPdfInterdit(valeur, profondeur = 0) {
  if (profondeur > 64 || contenusPdfInterdits.has(valeur)) return true
  return valeur !== null && typeof valeur === 'object' &&
    Object.entries(valeur).some(([cle, enfant]) => contenusPdfInterdits.has(cle) || contenuPdfInterdit(enfant, profondeur + 1))
}

function commande(programme, args, options = {}) {
  const reponse = spawnSync(programme, args, { timeout: 5000, maxBuffer: 2_000_000, windowsHide: true, ...options })
  if (reponse.error) throw reponse.error
  return reponse
}

// Ports de qualification Windows. Les budgets de sortie et de temps ne plafonnent pas la mémoire interne des moteurs.
export function creerPortsValidationLocale({ sharp, qpdf, python, prefixePython = [], relevés }) {
  return {
    async inspecterPdf(octets, { pagesPdf, octetsPdfDecompresses }) {
      const rep = mkdtempSync(join(tmpdir(), 'peri-validation-pdf-'))
      const fichier = join(rep, 'entree.pdf')
      const debut = performance.now()
      const bornes = ['--global', '--parser-max-nesting=64', '--parser-max-container-size=5000', '--max-stream-filters=8', '--']
      const executer = (args, maxBuffer = 2_000_000) => {
        const restant = Math.floor(8000 - (performance.now() - debut))
        if (restant <= 0) throw new Error('BUDGET_PDF')
        return commande(qpdf, [...bornes, ...args, fichier], { timeout: Math.min(restant, 5000), maxBuffer })
      }
      try {
        writeFileSync(fichier, octets, { flag: 'wx' })
        // QPDF renvoie 2 pour un PDF non chiffré. Le contrôle structurel distingue ce cas d'une erreur.
        if (executer(['--is-encrypted']).status !== 2) return { conforme: false }
        const json = executer(['--json', '--json-stream-data=none'])
        if (json.status !== 0) return { conforme: false }
        const arbre = JSON.parse(json.stdout.toString('utf8'))
        if (!Array.isArray(arbre.pages) || contenuPdfInterdit(arbre)) return { conforme: false }
        if (arbre.pages.length > pagesPdf) return { conforme: true, pages: arbre.pages.length }
        const flux = Object.entries(arbre.qpdf?.[1] ?? {}).filter(([, entree]) => entree.stream)
        if (flux.length > 32) return { conforme: false }
        let taille = 0
        for (const [objet] of flux) {
          const identifiant = /^obj:(\d+) (\d+) R$/.exec(objet)
          if (!identifiant) return { conforme: false }
          const donnees = executer([
            '--show-object=' + identifiant[1] + ',' + identifiant[2], '--filtered-stream-data', '--decode-level=all'
          ], Math.max(1, octetsPdfDecompresses - taille))
          if (donnees.status !== 0) return { conforme: false }
          taille += donnees.stdout.byteLength
          if (taille > octetsPdfDecompresses) return { conforme: false }
        }
        relevés.pdfDecompresses = Math.max(relevés.pdfDecompresses ?? 0, taille)
        return { conforme: executer(['--check']).status === 0, pages: arbre.pages.length }
      } catch {
        return { conforme: false }
      } finally {
        rmSync(fichier, { force: true })
        rmdirSync(rep)
      }
    },
    async decoderImage(octets, { pixels, dimension }) {
      try {
        const entree = sharp(octets, { failOn: 'warning', limitInputPixels: pixels })
        const meta = await entree.metadata()
        if (!formatsImages[meta.format] || (meta.pages ?? 1) !== 1 || meta.width > dimension || meta.height > dimension ||
            meta.width * meta.height > pixels || meta.exif || meta.xmp || meta.iptc || meta.icc) return null
        const { data, info } = await entree.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        const forme = Buffer.alloc(8)
        forme.writeUInt32BE(info.width)
        forme.writeUInt32BE(info.height, 4)
        return { mediaType: formatsImages[meta.format], images: 1, largeur: info.width, hauteur: info.height,
          empreinte: createHash('sha256').update(forme).update(data).digest('hex') }
      } catch {
        return null
      }
    },
    async inspecterDocx(octets) {
      try {
        const reponse = commande(python, [...prefixePython, '-I', inspecteurDocx], { input: octets, maxBuffer: 1024 })
        relevés.docx = reponse.stdout.toString('utf8').trim()
        return reponse.status === 0 && relevés.docx === 'OK'
      } catch {
        return false
      }
    }
  }
}
