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
  if (document.trashedAt) return false
  return !statut || statutPrincipal(document) === statut
}

export function statutPrincipal(document) {
  if (document.retire && !document.programme && !document.publicationFuture) return 'expire'
  return document.statut === undefined ? filtresDocuments.find(([cle]) => document[cle])?.[0] ?? null : document.statut
}

export function bilanCorbeille(documents) {
  const corbeille = documents.filter(document => document.trashedAt && !document.suppressionConfirmee)
  const recuperables = corbeille.filter(document => document.recuperable).length
  return { recuperables, enAttente: corbeille.length - recuperables }
}

export function formulerDelaiCorbeille({ joursRecuperationRestants: jours, moinsDUnJour }) {
  if (moinsDUnJour) return "Il reste moins d’une journée"
  if (jours === 1) return 'Il reste 1 jour'
  return `Il reste ${jours} jours`
}
