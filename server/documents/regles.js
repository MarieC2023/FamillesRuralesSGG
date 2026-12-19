import { ErreurDocumentaire } from './catalogue.js'
import { exigerInstant, lireInstant } from './dates.js'
import { categorieConnue, EMPLACEMENTS, JOUR_MS } from './referentiel.js'
import { categoriesVisuelles, visuelDejaActif } from './visuels-publics.js'
import { premierePublication, remplacerPublication } from './versions.js'
import { BLOCS_PUBLICS, categorieLoisirsVisible, rubriqueVisible } from './emplacements.js'
import { comparerOrdreDocumentaire } from '../../shared/ordre-documentaire.js'

function selectionPublication(document, maintenant) {
  if (document.next && lireInstant(document.next.startAt) <= maintenant) return document.next
  return document.current
}

export function publicationVisible(document, maintenant) {
  const instant = exigerInstant(maintenant)
  if (document.withdrawnAt !== null || document.trash !== null) return null
  const publication = selectionPublication(document, instant)
  return publication && lireInstant(publication.startAt) <= instant &&
    (publication.endAt === null || instant < lireInstant(publication.endAt)) ? publication : null
}

export function normaliserPublication(document, maintenant, conserver = false) {
  const instant = exigerInstant(maintenant)
  if (!document.next || lireInstant(document.next.startAt) > instant) return document
  return remplacerPublication({ ...document, next: null }, document.next, document.next.startAt, conserver)
}

export function corbeilleRestaurable(document, maintenant) {
  const instant = exigerInstant(maintenant)
  if (!document.trash || document.trash.purgeAnticipee) return false
  const supprime = lireInstant(document.trash.trashedAt)
  return instant >= supprime && instant < supprime + 7 * JOUR_MS
}

function comparerDocuments(a, b, rubrique) {
  const ordonnable = ({ id, document, publication }) => ({
    id, rang: rubrique ? document.rangsRubriques?.[rubrique] : document.manualRank,
    debut: premierePublication(document, publication)
  })
  return comparerOrdreDocumentaire(ordonnable(a), ordonnable(b))
}

export function projeterVisuel(catalogue, categorie, maintenant, { prive = false } = {}) {
  if (!categoriesVisuelles.includes(categorie)) throw new ErreurDocumentaire('CATEGORIE_INCONNUE')
  if (!prive && !categorieLoisirsVisible(catalogue, categorie, maintenant)) return { etat: 'masque' }
  const publications = listerPublications(catalogue, categorie, maintenant, { prive })
  const images = publications.flatMap(({ id, dossier, mediaType, href }) => dossier?.pages.length ? dossier.pages.map(p => p.href) :
    mediaType.startsWith('image/') ? [href ?? '/api/documents/' + id] : [])
  if (images.length) {
    const annexes = publications.flatMap(({ dossier }) => dossier?.pages.length ? dossier.annexes : [])
    return { etat: 'publie', images, ...(annexes.length ? { annexes } : {}) }
  }
  const remplace = catalogue.visuelsPublics?.[categorie] || Object.entries(catalogue.documents)
    .some(([id, doc]) => doc.category === categorie && visuelDejaActif(catalogue, id, doc, maintenant))
  return { etat: remplace ? 'masque' : 'historique' }
}

export function listerPublications(catalogue, categorie, maintenant, { prive = false } = {}) {
  if (!categorieConnue(categorie)) throw new ErreurDocumentaire('CATEGORIE_INCONNUE')
  if (!prive && !categorieLoisirsVisible(catalogue, categorie, maintenant)) return []
  return publicationsSelectionnees(catalogue, maintenant, document => document.category === categorie && !document.emplacements, prive)
}

export function projeterEmplacement(catalogue, emplacement, maintenant, { prive = false } = {}) {
  if (!BLOCS_PUBLICS.includes(emplacement)) throw new ErreurDocumentaire('CATEGORIE_INCONNUE')
  const publications = publicationsSelectionnees(catalogue, maintenant, doc => doc.emplacements?.includes(emplacement), prive)
  const rubriques = emplacement === 'loisirs' ? Object.entries(catalogue.rubriques ?? {})
    .filter(([, rubrique]) => rubriqueVisible(rubrique, maintenant))
    .sort(([idA, a], [idB, b]) => a.rang - b.rang || idA.localeCompare(idB))
    .map(([id, rubrique]) => ({ id, titre: rubrique.titre,
      publications: publicationsSelectionnees(catalogue, maintenant, doc => doc.emplacements?.includes(id), prive, id) }))
    .filter(rubrique => rubrique.publications.length) : []
  return { publications, rubriques }
}

function publicationsSelectionnees(catalogue, maintenant, filtrer, prive = false, rubrique) {
  exigerInstant(maintenant)
  return Object.entries(catalogue.documents)
    .filter(([, document]) => filtrer(document))
    .map(([id, document]) => ({ id, document, publication: publicationVisible(document, maintenant) }))
    .filter(element => element.publication !== null)
    .sort((a, b) => comparerDocuments(a, b, rubrique))
    .map(({ id, document, publication }) => {
      const base = '/api/admin/documents/' + id + '/previsualisation?version=' + document.version +
        '&vue=' + (publication === document.next ? 'next' : 'current')
      const lien = prive ? fichier => base + '&piece=' + fichier : fichier => '/api/documents/' + id + '/fichiers/' + fichier
      return {
        id, title: publication.title, altText: publication.altText, category: document.category,
        mediaType: catalogue.files[publication.fileId].mediaType, startAt: publication.startAt, endAt: publication.endAt,
        ...(document.slot ? { alias: '/docs/' + EMPLACEMENTS[document.slot] } : {}),
        ...(prive ? { href: base + '&fichier=1' } : {}),
        ...(publication.dossier ? { dossier: publierReferences(catalogue.files, publication.dossier, lien) } : {})
      }
    })
}

export function publierReferences(files, dossier, href) {
  return {
    pages: dossier.pages.map(({ numero, apercu }) => ({ numero, href: href(apercu) })),
    annexes: dossier.annexes.map(fichier => ({ href: href(fichier), mediaType: files[fichier].mediaType })),
    ...(dossier.originauxPublics?.length ? { originaux: dossier.originauxPublics.map(fichier => ({
      href: href(fichier), mediaType: files[fichier].mediaType
    })) } : {})
  }
}
