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

  return candidatsParis(cible).map(instant => ({
    instant: new Date(instant).toISOString(), decalageMinutes: (cible - instant) / 60_000
  }))
}

const unJour = 86_400_000

function candidatsParis(cible) {
  // Les deux jours voisins couvrent les offsets de part et d’autre d’un changement d’heure.
  const offsets = new Set([cible - unJour, cible, cible + unJour].map(instant => horlogeParisCommeUtc(instant) - instant))
  return [...offsets].filter(Number.isFinite)
    .map(offset => cible - offset)
    .filter(instant => horlogeParisCommeUtc(instant) === cible)
    .sort((a, b) => a - b)
}

// Une heure répétée retient sa seconde occurrence. Une heure absente avance de la durée du saut.
export function echeanceCalendaireParis(iso, jours) {
  const instant = exigerInstant(iso)
  return resoudreEcheanceParis(instant, horlogeParisCommeUtc(instant) + jours * unJour)
}

export function instantParDefautParis(date, heure) {
  const cible = lireInstant(`${date}T${heure}:00Z`)
  return Number.isFinite(cible) ? resoudreEcheanceParis(cible, cible) : null
}

export function anniversaireParis(iso) {
  const instant = exigerInstant(iso)
  const cible = new Date(horlogeParisCommeUtc(instant))
  const jour = cible.getUTCDate()
  cible.setUTCDate(1)
  cible.setUTCFullYear(cible.getUTCFullYear() + 1)
  const finDuMois = new Date(cible)
  finDuMois.setUTCMonth(finDuMois.getUTCMonth() + 1, 0)
  cible.setUTCDate(Math.min(jour, finDuMois.getUTCDate()))
  return resoudreEcheanceParis(instant, cible.getTime())
}

function resoudreEcheanceParis(instant, cible) {
  const veille = cible - unJour
  const avantSaut = horlogeParisCommeUtc(veille) - veille
  const millisecondes = instant - Math.floor(instant / 1000) * 1000
  return new Date((candidatsParis(cible).at(-1) ?? cible - avantSaut) + millisecondes).toISOString()
}
