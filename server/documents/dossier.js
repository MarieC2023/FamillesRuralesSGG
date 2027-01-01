import { ErreurDocumentaire } from './catalogue.js'
import { categorieConnue, TYPE_DOCX, uuidValide } from './referentiel.js'

const extensions = new Map([
  ['application/pdf', ['pdf']],
  ['image/jpeg', ['jpg', 'jpeg']],
  ['image/png', ['png']],
  ['image/webp', ['webp']],
  [TYPE_DOCX, ['docx']]
])
const pdf = 'application/pdf'
const docx = TYPE_DOCX
const entierPositif = valeur => Number.isSafeInteger(valeur) && valeur > 0
export const nomValide = nom => typeof nom === 'string' && nom.length > 0 && nom.length <= 255 &&
  ![...nom].some(caractere => caractere.charCodeAt(0) < 32 || ['\x7f', '/', '\\'].includes(caractere))

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

// Les métadonnées sont fournies par le validateur serveur, après lecture de l’objet à l’origine.
// Les plafonds et capacités de la catégorie sont injectés. Ce module ne change aucun état de publication.
export async function preparerDossier({ categorie, fichiersVerifies, pages, annexes, originauxPublics = [] }, {
  autoriser, plafonds, usages, octetsDerives = 0
}) {
  exiger(categorieConnue(categorie) && await autoriser({ categorie }) === true, 'DOCUMENT_INDISPONIBLE')
  const { fichiers, pagesPdf, octetsDossier, octetsParType } = plafonds
  exiger([fichiers, pagesPdf, octetsDossier].every(entierPositif) && octetsParType &&
    Number.isSafeInteger(octetsDerives) && octetsDerives >= 0, 'POLITIQUE_DOSSIER_INVALIDE')
  exiger(Array.isArray(fichiersVerifies) && fichiersVerifies.length > 0 && fichiersVerifies.length <= fichiers &&
    Array.isArray(pages) && Array.isArray(annexes) && pages.length + annexes.length > 0,
  'COMPOSITION_DOSSIER_INVALIDE')
  exiger((pages.length === 0 || usages.affichage === true) && (annexes.length === 0 || usages.annexes === true),
    'USAGE_FICHIER_REFUSE')

  const originaux = new Map()
  let octetsOriginaux = 0
  for (const fichier of fichiersVerifies) {
    const { id, nom, mediaType, taille, sha256, nombrePages } = fichier ?? {}
    exiger(uuidValide(id) && !originaux.has(id) && nomValide(nom) &&
      typeof sha256 === 'string' && /^[a-f0-9]{64}$/.test(sha256),
    'METADONNEES_FICHIER_INVALIDES')
    const extension = nom.split('.').at(-1).toLowerCase()
    exiger(nom.includes('.') && extensions.get(mediaType)?.includes(extension), 'TYPE_FICHIER_INVALIDE')
    const maximum = octetsParType[mediaType]
    exiger(entierPositif(maximum) && entierPositif(taille) && taille <= maximum, 'TAILLE_FICHIER_INVALIDE')
    exiger(mediaType === pdf ? entierPositif(nombrePages) && nombrePages <= pagesPdf : nombrePages === null,
      'NOMBRE_PAGES_INVALIDE')
    octetsOriginaux += taille
    exiger(Number.isSafeInteger(octetsOriginaux + octetsDerives) &&
      octetsOriginaux + octetsDerives <= octetsDossier, 'TAILLE_DOSSIER_INVALIDE')
    originaux.set(id, { id, nom, mediaType, taille, sha256, nombrePages })
  }

  const references = new Set()
  const pagesOrdonnees = pages.map(page => {
    const { fichier, numero } = page ?? {}
    const original = originaux.get(fichier)
    const cle = fichier + '/' + numero
    exiger(original && original.mediaType !== docx && entierPositif(numero) &&
      numero <= (original.nombrePages ?? 1) && !references.has(cle), 'PAGE_DOSSIER_INVALIDE')
    references.add(cle)
    return { fichier, numero }
  })

  const telecharges = new Set()
  for (const id of annexes) {
    const original = originaux.get(id)
    exiger(original && (original.mediaType === pdf || original.mediaType === docx && usages.docx === true) &&
      !telecharges.has(id), 'ANNEXE_DOSSIER_INVALIDE')
    telecharges.add(id)
  }
  exiger(Array.isArray(originauxPublics) && (originauxPublics.length === 0 || usages.telechargementOriginal === true),
    'USAGE_FICHIER_REFUSE')
  const publics = new Set(originauxPublics)
  exiger(publics.size === originauxPublics.length && originauxPublics.every(id =>
    originaux.has(id) && !telecharges.has(id) && originaux.get(id).mediaType !== docx), 'ORIGINAL_PUBLIC_INVALIDE')
  return {
    categorie, originaux: [...originaux.values()], pages: pagesOrdonnees, annexes: [...telecharges],
    originauxPublics: [...publics], octetsOriginaux
  }
}
