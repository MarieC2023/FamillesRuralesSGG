// Le serveur manipule des instants UTC. La saisie Europe/Paris appartient à l’interface.
export function lireInstant(texte) {
  if (typeof texte !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(texte)) return NaN
  const instant = Date.parse(texte)
  if (!Number.isFinite(instant)) return NaN
  const iso = new Date(instant).toISOString()
  return texte === iso || texte === iso.replace('.000Z', 'Z') ? instant : NaN
}

export function instantValide(texte) {
  return Number.isFinite(lireInstant(texte))
}

export function exigerInstant(texte) {
  const instant = lireInstant(texte)
  if (!Number.isFinite(instant)) throw new TypeError('INSTANT_UTC_INVALIDE')
  return instant
}

const paris = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris', calendar: 'iso8601', numberingSystem: 'latn', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
})

function horlogeParisCommeUtc(instant) {
  const champs = Object.fromEntries(paris.formatToParts(instant).map(partie => [partie.type, partie.value]))
  return lireInstant(`${champs.year.padStart(4, '0')}-${champs.month}-${champs.day}T${champs.hour}:${champs.minute}:${champs.second}Z`)
}

export function instantsParis(date, heure) {
  if (typeof date !== 'string' || typeof heure !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(heure)) return []
  const cible = lireInstant(`${date}T${heure}:00Z`)
  if (!Number.isFinite(cible)) return []

  // Les deux jours voisins couvrent les offsets de part et d’autre d’un changement d’heure.
  const unJour = 86_400_000
  const offsets = new Set([cible - unJour, cible, cible + unJour].map(instant => horlogeParisCommeUtc(instant) - instant))
  return [...offsets].filter(Number.isFinite)
    .map(offset => ({ instant: cible - offset, decalageMinutes: offset / 60_000 }))
    .filter(candidat => horlogeParisCommeUtc(candidat.instant) === cible)
    .sort((a, b) => a.instant - b.instant)
    .map(candidat => ({ ...candidat, instant: new Date(candidat.instant).toISOString() }))
}
