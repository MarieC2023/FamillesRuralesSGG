export const filtresDocuments = [
  ['publie', 'En cours', 'check'], ['programme', 'Programmées', 'calendrier'],
  ['expire', 'Expirées', 'horloge'], ['brouillonDistinct', 'Brouillons', 'fichier']
]

export const vuesStatut = {
  '': { titre: 'Publications à suivre', vide: 'Aucune publication à suivre.' },
  publie: { titre: 'Publications en cours', vide: 'Aucune publication en cours.', libelle: 'En cours' },
  programme: { titre: 'Publications programmées', vide: 'Aucune publication programmée.', libelle: 'Programmée' },
  expire: { titre: 'Publications expirées', vide: 'Aucune publication expirée.', libelle: 'Expirée' },
  brouillonDistinct: { titre: 'Brouillons', vide: 'Aucun brouillon.', libelle: 'Brouillon' }
}

export function correspondAuStatut(document, statut) {
  return !document.trashedAt && (!statut || document[statut] === true)
}

export function bilanCorbeille(documents) {
  const corbeille = documents.filter(document => document.trashedAt && !document.suppressionConfirmee)
  const recuperables = corbeille.filter(document => document.recuperable).length
  return { recuperables, enAttente: corbeille.length - recuperables }
}
