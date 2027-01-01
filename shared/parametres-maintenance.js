export const categoriesAlertesMaintenance = Object.freeze({
  panne: 'Panne d’un service',
  retablissement: 'Rétablissement d’un service',
  vulnerabilite: 'Vulnérabilité de sécurité',
  fin_support: 'Fin de support technique',
  stockage: 'Stockage bientôt saturé',
  sauvegarde: 'Échec d’une sauvegarde',
  restauration: 'Test de restauration à prévoir',
  traitement: 'Échec d’un traitement automatique',
  recapitulatif: 'Récapitulatif mensuel'
})
export const seuilsMaintenance = Object.freeze({ vigilance: 70, attention: 85, critique: 95 })

export const libellesOccupation = Object.freeze({
  normal: 'Situation normale', vigilance: 'Vigilance', alerte: 'Alerte', critique: 'Critique', non_verifie: 'Occupation indisponible'
})

export function mesurerOccupation(volume, total, seuils = seuilsMaintenance) {
  if (!Number.isSafeInteger(volume) || volume < 0 || !Number.isSafeInteger(total) || total < 1) {
    return { ratio: null, seuil: 'non_verifie' }
  }
  const mesure = BigInt(volume) * 100n
  const base = BigInt(total)
  const ratio = Math.round(volume / total * 1000) / 10
  if (mesure >= base * BigInt(seuils.critique)) return { ratio, seuil: 'critique' }
  if (mesure >= base * BigInt(seuils.attention)) return { ratio, seuil: 'alerte' }
  return { ratio, seuil: mesure >= base * BigInt(seuils.vigilance) ? 'vigilance' : 'normal' }
}
