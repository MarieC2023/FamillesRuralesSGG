import { lireInstant } from './dates.js'

import { titresVisuels } from '../../shared/visuels-documentaires.js'

export const categoriesVisuelles = Object.freeze(Object.keys(titresVisuels))

export function imagesPublication(catalogue, id, publication) {
  if (publication.dossier?.pages.length) return publication.dossier.pages.map(({ apercu }) => '/api/documents/' + id + '/fichiers/' + apercu)
  return catalogue.files[publication.fileId]?.mediaType.startsWith('image/') ? ['/api/documents/' + id] : []
}

export function visuelDejaActif(catalogue, id, document, maintenant) {
  if (!categoriesVisuelles.includes(document.category) || document.emplacements) return false
  const borne = lireInstant(maintenant)
  return [document.current, document.next].some(publication => {
    if (!publication || !imagesPublication(catalogue, id, publication).length) return false
    const debut = lireInstant(publication.startAt)
    return debut <= borne && (!document.withdrawnAt || debut <= lireInstant(document.withdrawnAt)) &&
      (!document.trash || debut <= lireInstant(document.trash.trashedAt))
  })
}

export function memoriserVisuel(catalogue, id, document, maintenant) {
  if (catalogue.schemaVersion === 3 && visuelDejaActif(catalogue, id, document, maintenant)) {
    const remplacements = catalogue.visuelsPublics ??= {}
    remplacements[document.category] = true
  }
}
