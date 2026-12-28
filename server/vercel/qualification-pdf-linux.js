import { Buffer } from 'node:buffer'
import process from 'node:process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { analyserPdfLinux } from '../../scripts/documents/qualifier-pdf-linux.mjs'
import { verifierArtefactPdfVercel } from '../../scripts/documents/verifier-artefact-pdf-vercel.mjs'
import { ErreurDocumentaire } from '../documents/catalogue.js'
import { identifierTypeFichier } from '../documents/validation-contenu.js'

const PDF = 'application/pdf'
const empreinte = octets => createHash('sha256').update(octets).digest('hex')

// Port du banc local. Le registre de déploiement ne charge pas ce module.
export async function ouvrirQualificationPdfLinuxPourFixtures({ dossier, cheminManifeste, sha256Manifeste, bornerProcessus = false }) {
  if (process.platform !== 'linux' || !/^[a-f0-9]{64}$/.test(sha256Manifeste ?? '')) {
    throw Error('PAQUET_PDF_INDISPONIBLE')
  }
  const manifeste = await readFile(cheminManifeste)
  if (empreinte(manifeste) !== sha256Manifeste) throw Error('MANIFESTE_PDF_DIVERGENT')
  const racine = await realpath(dossier)
  await verifierArtefactPdfVercel(racine, JSON.parse(manifeste), 250 * 1024 * 1024)
  const environnement = { PATH:join(racine, 'bin'), LD_LIBRARY_PATH:join(racine, 'lib'),
    FONTCONFIG_PATH:join(racine, 'etc', 'fonts'), LC_ALL:'C' }
  const profilRendu = empreinte(JSON.stringify({ manifeste:sha256Manifeste, moteur:'cairo-webp-fixtures-qpdf-12.4.4-v2', node:process.version }))
  let occupe = false

  const qualifier = async (entree, usage = 'pdf') => {
    const rendre = usage === 'pdf' || usage === 'visuel'
    if (!(entree instanceof Uint8Array) || entree.byteLength > 16_000_000 ||
      (!rendre && usage !== 'annexe')) throw new ErreurDocumentaire('TYPE_FICHIER_INVALIDE')
    // Copie avant tout await pour que le rendu reste lié aux octets qualifiés.
    const octets = Buffer.from(entree)
    if (identifierTypeFichier(octets) !== PDF ||
      !/%%EOF[\t\n\f\r ]*$/.test(octets.subarray(-1024).toString('latin1'))) {
      throw new ErreurDocumentaire('STRUCTURE_FICHIER_INVALIDE')
    }
    if (occupe) throw new ErreurDocumentaire('PLAFOND_DEPOTS_ATTEINT')
    occupe = true
    let temporaire
    try {
      temporaire = await mkdtemp(join(tmpdir(), 'fr-composition-pdf-linux-'))
      const fichier = join(temporaire, 'entree.pdf')
      await writeFile(fichier, octets, { flag:'wx', mode:0o600 })
      const resultat = await analyserPdfLinux(fichier, { fixturePreview:true, environnement,
        profilComposition:true, bornerProcessus, validerSeulement:!rendre, retournerDerives:rendre })
      const derives = resultat.derives ?? []
      if (derives.some(({ octets: image }) => identifierTypeFichier(image) !== 'image/webp')) {
        throw new ErreurDocumentaire('APERCU_NON_VERIFIE')
      }
      return { type:PDF, nombrePages:resultat.nombrePages, derives, sha256:empreinte(octets) }
    } finally {
      try { if (temporaire) await rm(temporaire, { recursive:true, force:true }) }
      finally { occupe = false }
    }
  }

  return Object.assign(qualifier, { profilRendu, async validerFichier(entree) {
    if (!(entree instanceof Uint8Array) || entree.byteLength > 16_000_000) {
      throw new ErreurDocumentaire('TAILLE_FICHIER_INVALIDE')
    }
    const octets = Buffer.from(entree)
    const { nombrePages } = await qualifier(octets, 'annexe')
    return { octets, nombrePages, mediaType:PDF, preuve:{} }
  } })
}
