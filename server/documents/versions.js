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

export function versionsRecuperables(document, maintenant) {
  const borne = exigerInstant(maintenant)
  return (document.anciennesVersions ?? []).filter(({ remplaceeLe }) => {
    const date = exigerInstant(remplaceeLe)
    return date <= borne && borne < date + DUREE_VERSION_REMPLACEE_MS
  })
}
