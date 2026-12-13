const DELAI_SANS_NETTOYAGE = 48 * 60 * 60 * 1000

export function alertesMaintenance({ espace, journal }) {
  const alertes = []
  if (!espace) alertes.push({ niveau: 'Intervention', message: 'Les indicateurs du catalogue sont indisponibles.' })
  else {
    const dernierSucces = Date.parse(espace.dernierSuccesNettoyage)
    const releve = Date.parse(espace.releveAu)
    if (espace.nettoyage?.status === 'echec') {
      alertes.push({ niveau: 'Intervention', message: 'Le dernier nettoyage documentaire a échoué.' })
    } else if (espace.nettoyage?.status === 'partiel') {
      alertes.push({ niveau: 'Avertissement', message: 'Le dernier nettoyage est partiel. Le prochain passage doit reprendre le traitement.' })
    }
    if (!Number.isFinite(dernierSucces) || dernierSucces > releve) {
      alertes.push({ niveau: 'Information', message: 'Aucun dernier nettoyage réussi n’est attesté.' })
    } else if (releve - dernierSucces >= DELAI_SANS_NETTOYAGE) {
      alertes.push({ niveau: 'Avertissement', message: 'Le dernier nettoyage réussi date d’au moins 48 heures.' })
    }
  }
  if (!journal?.comptes) alertes.push({ niveau: 'Avertissement', message: 'Le journal des comptes est indisponible.' })
  return alertes
}
