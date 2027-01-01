import { createHash, randomUUID } from 'node:crypto'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { inscriptionsLoisirs } from '../../shared/espaces-loisirs.js'
import { acteur, veille } from '../documents/fixtures.mjs'

export function ajouterInscriptionHistorique(catalogue, objets, {
  titre, octets, mediaType = 'image/webp', nomOriginal, etat = 'publie', documentId = randomUUID()
}) {
  const fileId = randomUUID()
  const pathname = cheminFichier(documentId, fileId)
  const fichier = { title: titre, altText: mediaType.startsWith('image/') ? titre : null, fileId }
  const publication = { ...fichier, startAt: veille, endAt: null }
  const document = {
    category: inscriptionsLoisirs, slot: null, version: 1, manualRank: 3, current: publication,
    draft: null, next: null, withdrawnAt: null, trash: null,
    createdBy: acteur, updatedBy: acteur, createdAt: veille, updatedAt: veille
  }
  if (etat === 'brouillon') {
    document.current = null
    document.draft = fichier
  } else if (etat === 'programme') {
    document.current = null
    document.next = { ...publication, startAt: '2026-12-10T13:00:00Z' }
  } else if (etat === 'expire') publication.endAt = '2026-12-09T14:00:00Z'
  else if (etat === 'archive') document.anciennesVersions = [{
    id: createHash('sha256').update(fileId).digest('hex'),
    remplaceeLe: '2026-12-09T14:00:00Z', contenu: { ...publication, title: 'Version antérieure' }
  }]
  else if (etat === 'corbeille') document.trash = { trashedAt: '2026-12-09T14:00:00Z' }
  catalogue.documents[documentId] = document
  catalogue.files[fileId] = { documentId, pathname, mediaType, sizeBytes: octets.length,
    sha256: createHash('sha256').update(octets).digest('hex'), etag: '"fixture-inscription"', createdAt: veille,
    ...(nomOriginal && { nomOriginal }) }
  objets.set(pathname, octets)
  return documentId
}
