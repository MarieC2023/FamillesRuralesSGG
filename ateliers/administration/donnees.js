export const identifiants = Object.freeze({ identifiant: 'direction-demo', motDePasse: 'Demo-Familles-2026' })

export async function connecter({ identifiant, motDePasse }) {
  await new Promise(resolve => setTimeout(resolve, 220))
  return identifiant === identifiants.identifiant && motDePasse === identifiants.motDePasse
}

export const publications = [
  { titre: 'Menu du 14 au 18 décembre', rubrique: 'Restauration scolaire', date: '18 déc.', statut: 'En cours', ton: 'vert' },
  { titre: 'Programme des vacances de Noël', rubrique: 'Centre de loisirs', date: '21 déc.', statut: 'Programmée', ton: 'bleu' },
  { titre: 'Tableau des allergènes', rubrique: 'Restauration scolaire', date: '18 déc.', statut: 'En cours', ton: 'vert' },
  { titre: 'Planning des mercredis de novembre', rubrique: 'Centre de loisirs', date: '30 nov.', statut: 'Expirée', ton: 'ocre' },
  { titre: 'Dossier d’inscription 2027', rubrique: 'Documents administratifs', date: 'À définir', statut: 'Brouillon', ton: 'gris' }
]

export const indicateurs = [
  { titre: 'En cours', valeur: 8, icone: 'check', ton: 'vert' },
  { titre: 'Programmées', valeur: 3, icone: 'calendrier', ton: 'bleu', filtre: 'Programmée' },
  { titre: 'Expirées', valeur: 2, icone: 'horloge', ton: 'ocre', filtre: 'Expirée' },
  { titre: 'Brouillons', valeur: 4, icone: 'fichier', ton: 'corail', filtre: 'Brouillon' }
]

export const activites = [
  ['Tableau des allergènes', 'Publié par la direction', 'Aujourd’hui'],
  ['Menu de la semaine', 'Mis à jour par la restauration', 'Hier'],
  ['Programme des vacances', 'Programmé par la direction', '10 déc.'],
  ['Planning de novembre', 'Placé en corbeille par la direction', '9 déc.'],
  ['Compte de restauration', 'Activé par la direction', '8 déc.']
]
