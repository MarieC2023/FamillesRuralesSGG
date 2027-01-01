import { createHash } from 'node:crypto'
import { exigerInstant } from './dates.js'
import { JOUR_MS } from './referentiel.js'

export const DUREE_VERSION_REMPLACEE_MS = 7 * JOUR_MS

export function contenuBrouillon(publication) {
  const contenu = { ...publication }
  delete contenu.startAt
  delete contenu.endAt
  return contenu
}

export function remplacerPublication(document, publication, remplaceeLe, conserver) {
  if (conserver && !document.premierePublicationAt && (document.current || publication)) {
    document.premierePublicationAt = premierePublication(document, document.current ?? publication)
  }
  if (conserver && document.current && exigerInstant(document.current.startAt) <= exigerInstant(remplaceeLe)) {
    const contenu = document.current
    const id = createHash('sha256').update(JSON.stringify([contenu, remplaceeLe])).digest('hex')
    const versions = document.anciennesVersions ?? []
    if (!versions.some(version => version.id === id)) {
      document.anciennesVersions = [...versions, { id, remplaceeLe, contenu }]
    }
  }
  document.current = publication
  return document
}

export function premierePublication(document, publication) {
  return document.premierePublicationAt ?? (document.anciennesVersions ?? []).reduce((debut, version) =>
    exigerInstant(version.contenu.startAt) < exigerInstant(debut) ? version.contenu.startAt : debut,
  document.current?.startAt ?? publication.startAt)
}

export function versionsRecuperables(document, maintenant) {
  const borne = exigerInstant(maintenant)
  return (document.anciennesVersions ?? []).filter(({ remplaceeLe, corbeilleLe }) => {
    const date = exigerInstant(corbeilleLe ?? remplaceeLe)
    return date <= borne && borne < date + DUREE_VERSION_REMPLACEE_MS
  })
}
