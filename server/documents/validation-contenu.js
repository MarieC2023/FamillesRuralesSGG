import { Buffer } from 'node:buffer'
import { ErreurDocumentaire } from './catalogue.js'
import { TYPE_DOCX } from './referentiel.js'

const PDF = 'application/pdf'
const PNG = 'image/png'
const WEBP = 'image/webp'
const JPEG = 'image/jpeg'
const signaturePng = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const empreinteValide = valeur => typeof valeur === 'string' && /^[a-f0-9]{64}$/.test(valeur)
const entierPositif = valeur => Number.isSafeInteger(valeur) && valeur > 0

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

export function identifierTypeFichier(octets) {
  if (/^%PDF-[12]\.\d(?:\r|\n)/.test(octets.toString('latin1', 0, 10))) return PDF
  if (octets.subarray(0, 8).equals(signaturePng)) return PNG
  if (octets[0] === 255 && octets[1] === 216 && octets[2] === 255) return JPEG
  if (octets.length >= 12 && octets.toString('ascii', 0, 4) === 'RIFF' &&
      octets.toString('ascii', 8, 12) === 'WEBP') {
    exiger(octets.readUInt32LE(4) === octets.length - 8, 'STRUCTURE_FICHIER_INVALIDE')
    return WEBP
  }
  if (octets.length >= 4 && octets.readUInt32LE(0) === 0x04034b50) return TYPE_DOCX
  throw new ErreurDocumentaire('TYPE_FICHIER_INVALIDE')
}

// Les adaptateurs doivent inspecter ou décoder intégralement les octets. Un en-tête ne constitue jamais une validation.
export function creerValidateurDocumentaire({ inspecterPdf, inspecterDocx, decoderImage }, limites) {
  exiger([limites?.pixels, limites?.dimension, limites?.pagesPdf].every(entierPositif) &&
    [PDF, JPEG, PNG, WEBP, TYPE_DOCX].every(type => entierPositif(limites.octetsParType?.[type])) &&
    [inspecterPdf, inspecterDocx, decoderImage].every(port => typeof port === 'function'), 'VALIDATEUR_NON_CONFIGURE')

  return async (entree, { mediaType }) => {
    exiger(entree instanceof Uint8Array && entierPositif(entree.byteLength) &&
      Object.hasOwn(limites.octetsParType, mediaType) && entree.byteLength <= limites.octetsParType[mediaType],
    'TAILLE_FICHIER_INVALIDE')
    const octets = Buffer.from(entree.buffer, entree.byteOffset, entree.byteLength)
    exiger(identifierTypeFichier(octets) === mediaType, 'TYPE_FICHIER_INVALIDE')
    if (mediaType === PDF) {
      exiger(/%%EOF[\t\n\f\r ]*$/.test(octets.subarray(-1024).toString('latin1')), 'STRUCTURE_FICHIER_INVALIDE')
      const pdf = await inspecterPdf(octets, limites)
      exiger(pdf?.conforme === true, 'STRUCTURE_FICHIER_INVALIDE')
      exiger(entierPositif(pdf.pages) && pdf.pages <= limites.pagesPdf, 'NOMBRE_PAGES_INVALIDE')
      exiger(pdf.empreintes === undefined || (Array.isArray(pdf.empreintes) && pdf.empreintes.length === pdf.pages &&
        pdf.empreintes.every(empreinteValide)), 'APERCU_NON_VERIFIE')
      return { mediaType, nombrePages: pdf.pages, preuve: { pages: pdf.empreintes } }
    }
    if (mediaType === TYPE_DOCX) {
      exiger(await inspecterDocx(octets, limites) === true, 'STRUCTURE_FICHIER_INVALIDE')
      return { mediaType, nombrePages: null }
    }

    const image = await decoderImage(octets, { ...limites, mediaType })
    exiger(image?.mediaType === mediaType && image.images === 1 && empreinteValide(image.empreinte),
      'STRUCTURE_FICHIER_INVALIDE')
    exiger([image.largeur, image.hauteur].every(n => entierPositif(n) && n <= limites.dimension) &&
      image.largeur * image.hauteur <= limites.pixels, 'DIMENSIONS_FICHIER_INVALIDES')
    return { mediaType, nombrePages: null, preuve: { pages: [image.empreinte] } }
  }
}

export function correspondanceRenduVerifie({ original, numero, derive }) {
  const page = original?.pages?.[numero - 1]
  return entierPositif(numero) && empreinteValide(page) && page === derive?.pages?.[0]
}
