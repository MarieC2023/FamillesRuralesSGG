export const typesAlertes = Object.freeze(['programmation', 'publication', 'echec_publication', 'expiration_7j', 'expiration_1j', 'expiration', 'visuel_absent'])
export const messagesAlertes = Object.freeze({
  programmation:'Programmation enregistrée',
  publication:'Publication programmée effectuée', echec_publication:'Publication refusée',
  expiration_7j:'Expiration dans les sept prochains jours', expiration_1j:'Expiration dans les prochaines 24 heures',
  expiration:'Publication expirée', visuel_absent:'Aucun visuel valide disponible'
})
export const MAX_ALERTES = 250
export const MAX_LECTURES_ALERTES = 2000
export const cleAlerteValide = valeur => typeof valeur === 'string' && /^[a-f0-9]{64}$/.test(valeur)
