export const filtresDocuments = [
  ['publie', 'En cours', 'check'], ['programme', 'Programmées', 'calendrier'],
  ['expire', 'Expirées', 'horloge'], ['brouillonDistinct', 'Brouillons', 'fichier']
]

export function correspondAuStatut(document, statut) {
  return !document.trashedAt && (!statut || document[statut] === true)
}

export function bilanCorbeille(documents) {
  const corbeille = documents.filter(document => document.trashedAt)
  const recuperables = corbeille.filter(document => document.recuperable).length
  return { recuperables, enAttente: corbeille.length - recuperables }
}
