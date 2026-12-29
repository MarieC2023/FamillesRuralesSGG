import { categorieConnue as categorieDocumentaire } from '../../shared/categories-documentaires.js'
export { CATEGORIES_DOCUMENTAIRES as CATEGORIES } from '../../shared/categories-documentaires.js'
export const CATEGORIE_EQUIPE = 'equipe'
export const CATEGORIE_BENEVOLES = 'benevoles'
export const ID_PAGE_BENEVOLES = 'ad4787a8-6274-4a7b-8b64-3ec7172a34a9'
export const categorieConnue = categorie => categorie === CATEGORIE_EQUIPE || categorie === CATEGORIE_BENEVOLES || categorieDocumentaire(categorie)

export const EMPLACEMENTS = Object.freeze({
  'bulletin-cantine': 'BulletinInscriptionCantine.pdf',
  'coupon-inscription': 'CouponInscription.pdf',
  'dossier-inscription': 'DossierInscription.pdf',
  'droit-image': 'DroitALimage.pdf',
  'fiche-sanitaire': 'FicheSanitaire.pdf',
  'formulaire-adhesion': 'FormulaireAdhesionFamillesRurales.pdf',
  'regles-vie': 'RegleDeVie.pdf',
  'reglement-restauration': 'ReglementInterieur.pdf',
  'reglement-centre': 'ReglementInterieurCentre.pdf'
})

export const TYPES_FICHIER = Object.freeze(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
export const documentAdministratifPermanent = slot => typeof slot === 'string' &&
  Object.hasOwn(EMPLACEMENTS, slot) && slot !== 'coupon-inscription'

export const TYPE_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export function nomFichierValide(nom) {
  return typeof nom === 'string' && nom.length > 0 && nom.length <= 255 &&
    [...nom].every(caractere => caractere.charCodeAt(0) >= 32 && !['/', '\\', String.fromCharCode(127)].includes(caractere))
}

export const OCTETS_MAX = 4_000_000
export const OCTETS_MAX_PDF_COMPOSITION = 16_000_000
export const OCTETS_MAX_DIRECT = 60_000_000
export const DUREE_DEPOT_DIRECT_MS = 10 * 60_000
export const PIXELS_MAX = 24_000_000
export const JOUR_MS = 24 * 60 * 60 * 1000

export function typeDepotDirectValide(mediaType) {
  return TYPES_FICHIER.includes(mediaType) || mediaType === TYPE_DOCX
}

export function emplacementValide(categorie, emplacement) {
  return emplacement === null || (categorie === 'administratif' && typeof emplacement === 'string' &&
    Object.hasOwn(EMPLACEMENTS, emplacement))
}

export function uuidValide(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)
}

export function cheminFichier(documentId, fichierId) {
  if (!uuidValide(documentId) || !uuidValide(fichierId)) throw new TypeError('IDENTIFIANT_FICHIER_INVALIDE')
  return `fichiers/${documentId}/${fichierId}`
}

export function identifiantsChemin(pathname) {
  const match = typeof pathname === 'string' && /^fichiers\/([^/]+)\/([^/]+)$/.exec(pathname)
  if (!match || !uuidValide(match[1]) || !uuidValide(match[2])) return null
  return { documentId: match[1], fichierId: match[2] }
}
