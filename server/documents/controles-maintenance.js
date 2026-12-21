import { randomUUID } from 'node:crypto'
import { dansTransaction } from '../auth/transaction.js'

export const servicesMaintenance = ['sitePublic', 'api', 'neon', 'blob']
const intervalleConfirmation = 60_000
const validiteSerie = 2 * 60 * 60 * 1000

// Une mesure n'est exploitable que si le port a effectivement vérifié la cible prévue.
export function avancerControle(ancien, resultat, instant) {
  if (!['ok', 'echec'].includes(resultat)) return ancien
  const maintenant = Date.parse(instant)
  if (!Number.isFinite(maintenant)) throw new Error('INSTANT_CONTROLE_INVALIDE')
  const precedent = Date.parse(ancien?.serieAu)
  if (Number.isFinite(precedent) && maintenant <= precedent) return ancien
  const memeSerie = ancien?.resultat === resultat && maintenant - precedent <= validiteSerie
  if (memeSerie && maintenant - precedent < intervalleConfirmation) return ancien
  const serie = memeSerie ? Math.min(ancien.serie + 1, 2) : 1
  const etat = resultat === 'echec' ? (serie === 2 ? 'incident' : ancien?.etat === 'incident' ? 'incident' : 'avertissement') :
    (ancien?.etat === 'incident' && serie < 2 ? 'incident' : 'operationnel')
  const transition = etat === 'incident' && ancien?.etat !== 'incident' ? 'panne' :
    etat === 'operationnel' && ancien?.etat === 'incident' ? 'retablissement' : null
  return { preuve: 'controle_effectue', etat, controleAu: instant, serieAu: instant, serie, resultat, transition,
    transitionAu: transition ? instant : ancien?.transitionAu ?? null }
}

export async function releverFournisseurMaintenance(port, contexte = {}, delaiMs = 3000) {
  if (typeof port !== 'function') return null
  const controleur = new AbortController()
  let minuterie
  const delai = new Promise(resoudre => {
    minuterie = setTimeout(() => {
      resoudre(null)
      controleur.abort()
    }, delaiMs)
  })
  try {
    return await Promise.race([delai, Promise.resolve().then(() =>
      port({ ...contexte, signal: controleur.signal })).catch(() => null)])
  } finally { clearTimeout(minuterie) }
}

export async function collecterServicesMaintenance(sondes, instant, delaiMs) {
  const releves = await Promise.all(servicesMaintenance.map(async nom => {
    if (typeof sondes?.[nom] !== 'function') return [nom, null]
    // Un rejet de transport sans résultat attesté ne suffit pas à confirmer une panne.
    const reponse = await releverFournisseurMaintenance(sondes[nom], { instant }, delaiMs)
    return [nom, reponse?.preuve === 'controle_effectue' && ['ok', 'echec'].includes(reponse.resultat) ? reponse.resultat : null]
  }))
  return Object.fromEntries(releves.filter(([, resultat]) => resultat))
}

async function ligneControles(client, verrou = false) {
  const { rows: [ligne] } = await client.query(
    'SELECT revision,mesures FROM app_auth.controles_maintenance WHERE singleton' + (verrou ? ' FOR UPDATE' : ''))
  if (!ligne) throw new Error('CONTROLES_MAINTENANCE_ABSENTS')
  return ligne
}

export async function lireControlesMaintenance(pool) {
  return (await ligneControles(pool)).mesures
}

export async function enregistrerControlesMaintenance(pool, { releves, instant, acteur }) {
  return dansTransaction(pool, async client => {
    const { mesures } = await ligneControles(client, true)
    const copie = { ...mesures }
    const transitions = []
    let modifie = false
    for (const nom of servicesMaintenance) {
      const mesure = avancerControle(mesures[nom], releves[nom], instant)
      if (!mesure || mesure === mesures[nom]) continue
      copie[nom] = mesure
      modifie = true
      if (mesure.transition) transitions.push(nom + '_' + mesure.transition)
    }
    if (modifie) {
      await client.query('UPDATE app_auth.controles_maintenance SET revision=revision+1, mesures=$1::jsonb WHERE singleton',
        [JSON.stringify(copie)])
      for (const transition of transitions) await client.query(
        "INSERT INTO app_auth.journal_securite (operation_id,acteur_id,cible_id,action,resultat) VALUES ($1,$2,NULL,$3,'ok')",
        [randomUUID(), acteur, 'maintenance_' + transition])
    }
    return copie
  })
}

// Le relevé provient de l'inventaire interne et a une date liée au verrou analysé.
export async function conserverInventaireMaintenance(pool, relevé) {
  return dansTransaction(pool, async client => {
    const { mesures } = await ligneControles(client, true)
    const ancien = mesures.releveVersions
    if (ancien?.controleAu && Date.parse(ancien.controleAu) >= Date.parse(relevé.controleAu)) return ancien
    const copie = { ...mesures, releveVersions: relevé }
    await client.query('UPDATE app_auth.controles_maintenance SET revision=revision+1, mesures=$1::jsonb WHERE singleton',
      [JSON.stringify(copie)])
    return relevé
  })
}
