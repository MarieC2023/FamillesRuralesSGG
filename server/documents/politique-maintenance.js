const MAX_AGE_MS = 26 * 60 * 60 * 1000
const nomsServices = ['sitePublic', 'api', 'neon', 'blob']
const etatsMesures = new Set(['operationnel', 'avertissement', 'incident'])

function mesureFraiche(instant, maintenant, maxAge = MAX_AGE_MS) {
  const releve = Date.parse(instant)
  const age = Date.parse(maintenant) - releve
  return Number.isFinite(age) && age >= 0 && age <= maxAge
}

export function lireEtatsMaintenance(mesures, maintenant) {
  return Object.fromEntries(nomsServices.map(nom => {
    const mesure = mesures?.[nom]
    const dernierControle = Date.parse(mesure?.controleAu)
    const observee = mesure?.preuve === 'controle_effectue' && etatsMesures.has(mesure.etat) &&
      Number.isFinite(dernierControle) && dernierControle <= Date.parse(maintenant)
    return [nom, { etat: observee && mesureFraiche(mesure.controleAu, maintenant, 2 * 60 * 60 * 1000) ? mesure.etat : 'non_verifie',
      controleAu: observee ? new Date(dernierControle).toISOString() : null }]
  }))
}

export function lireCapaciteMaintenance(mesure, maintenant) {
  const { octetsUtilises, quotaOctets, mesureAu } = mesure ?? {}
  if (mesure?.preuve !== 'quota_fournisseur' || !mesureFraiche(mesureAu, maintenant) ||
      !Number.isSafeInteger(octetsUtilises) || octetsUtilises < 0 ||
      !Number.isSafeInteger(quotaOctets) || quotaOctets <= 0) {
    return { octetsPhysiques: null, quotaOctets: null, seuil: 'non_verifie' }
  }
  const centuple = BigInt(octetsUtilises) * 100n
  const quota = BigInt(quotaOctets)
  const seuil = centuple >= quota * 90n ? 'critique' : centuple >= quota * 80n ? 'alerte' : 'normal'
  return { octetsPhysiques: octetsUtilises, quotaOctets, seuil }
}
