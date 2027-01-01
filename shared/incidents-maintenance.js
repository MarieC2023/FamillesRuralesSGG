export const messagesIncidentsNettoyage = Object.freeze({
  echec: 'Le dernier nettoyage documentaire a échoué.',
  partiel: 'Le dernier nettoyage documentaire est partiel.',
  retard: 'Le dernier nettoyage réussi date d’au moins 48 heures.'
})

export function codesIncidentsNettoyage({ status, dernierSucces }, borne) {
  const codes = ['echec', 'partiel'].includes(status) ? [status] : []
  if (Number.isFinite(dernierSucces) && borne - dernierSucces >= 48 * 60 * 60 * 1000) codes.push('retard')
  return codes
}
