import { messagesIncidentsNettoyage } from '../../shared/incidents-maintenance.js'

const DELAI_SANS_NETTOYAGE = 48 * 60 * 60 * 1000
const dateResolution = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium' })

export function alertesMaintenance({ espace, journal }) {
  const alertes = []
  if (!espace) alertes.push({ niveau: 'Intervention', message: 'Les indicateurs du catalogue sont indisponibles.', action: 'Vérifiez la disponibilité du stockage documentaire et relancez la lecture du tableau.' })
  else {
    const dernierSucces = Date.parse(espace.dernierSuccesNettoyage)
    const releve = Date.parse(espace.releveAu)
    if (espace.nettoyage?.status === 'echec') {
      alertes.push({ niveau: 'Intervention', message: 'Le dernier nettoyage documentaire a échoué.', action: 'Consultez les journaux de la tâche et vérifiez le stockage. Laissez les objets concernés en attente de reprise.' })
    } else if (espace.nettoyage?.status === 'partiel') {
      alertes.push({ niveau: 'Avertissement', message: 'Le dernier nettoyage est partiel. Le prochain passage doit reprendre le traitement.', action: 'Vérifiez le résultat du prochain passage et comparez la liste des suppressions encore en attente.' })
    }
    if (!Number.isFinite(dernierSucces) || dernierSucces > releve) {
      alertes.push({ niveau: 'Information', message: 'Aucun dernier nettoyage réussi n’est attesté.' })
    } else if (releve - dernierSucces >= DELAI_SANS_NETTOYAGE) {
      alertes.push({ niveau: 'Avertissement', message: 'Le dernier nettoyage réussi date d’au moins 48 heures.', action: 'Vérifiez l’horaire de la tâche et la date de sa dernière exécution dans le tableau de bord d’hébergement.' })
    }
  }
  if (!journal?.comptes) alertes.push({ niveau: 'Avertissement', message: 'Le journal des comptes est indisponible.', action: 'Vérifiez l’état de la base de comptes et la disponibilité de la lecture du journal.' })
  for (const incident of espace?.incidentsTechniques ?? []) {
    if (incident.resolueLe) alertes.push({ niveau: 'Résolue',
      message: messagesIncidentsNettoyage[incident.code],
      action: 'Résolue le ' + dateResolution.format(new Date(incident.resolueLe)) })
  }
  return alertes
}
