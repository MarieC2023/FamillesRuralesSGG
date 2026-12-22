import { createHash, randomUUID } from 'node:crypto'
import { dansTransaction } from '../auth/transaction.js'
import { exigerInstant } from './dates.js'
import { delaiEnvoiAlertes, limitesFournisseurAlertes } from './politique-alertes.js'

const resultats = new Set(['remis', 'temporaire', 'quota_atteint', 'rejet_definitif', 'transport_incertain'])
const minutes = 60_000
const ajouter = (instant, millisecondes) => new Date(Date.parse(instant) + millisecondes).toISOString()

export async function planifierIncidentTechnique(pool, { code, niveau, incident, destinataire, maintenant }) {
  exigerInstant(maintenant)
  const identifiant = /^[a-z0-9][a-z0-9_-]{1,39}$/
  if (typeof incident !== 'string' || typeof destinataire !== 'string' ||
      !identifiant.test(incident) || !identifiant.test(destinataire)) throw new Error('INCIDENT_TECHNIQUE_INVALIDE')
  const id = createHash('sha256').update(JSON.stringify([code, 'incident', incident, destinataire])).digest('hex')
  const { rowCount } = await pool.query(`
    INSERT INTO app_alertes.remise (id,code,niveau,destinataire,cree_le,prochaine_le)
    VALUES ($1,$2,$3,$4,$5,$5) ON CONFLICT DO NOTHING
  `, [id, code, niveau, destinataire, maintenant])
  return rowCount
}

async function appelerTransport(operation) {
  const controle = new AbortController()
  let delai
  try {
    return await Promise.race([
      Promise.resolve().then(() => operation(controle.signal)),
      new Promise(resolve => {
        delai = setTimeout(() => { controle.abort(); resolve('transport_incertain') }, 5000)
      })
    ])
  } catch {
    return 'transport_incertain'
  } finally { clearTimeout(delai) }
}

async function verrouiller(client, maintenant) {
  const { rows: [politique] } = await client.query('SELECT * FROM app_alertes.politique WHERE singleton FOR UPDATE')
  const fournisseur = limitesFournisseurAlertes(politique, maintenant)
  if (politique?.suspendu !== false || !politique.reprise_le || !fournisseur) return null
  return { ...politique,
    jour: Math.min(politique.jour, fournisseur.jour),
    mois: Math.min(politique.mois, fournisseur.mois),
    essais: Math.min(politique.essais, fournisseur.essais) }
}

function lendemainUTC(maintenant) {
  const date = new Date(maintenant)
  date.setUTCHours(24, 0, 0, 0)
  return date.toISOString()
}

async function terminer(client, remise, resultat, maintenant) {
  const prochaine = resultat === 'quota_atteint' ? lendemainUTC(maintenant) :
    ajouter(maintenant, 15 * minutes * 2 ** Math.max(0, remise.tentative - 1))
  await client.query(`
    UPDATE app_alertes.remise SET resultat=$2, prochaine_le=$3,
      remis_le=CASE WHEN $2='remis' THEN $4::timestamptz ELSE NULL END,
      bail=NULL, bail_expire_le=NULL WHERE id=$1
  `, [remise.id, resultat, prochaine, maintenant])
}

export async function traiterRemiseTechnique(pool, transport, { maintenant }) {
  exigerInstant(maintenant)
  const reservee = await dansTransaction(pool, async client => {
    const politique = await verrouiller(client, maintenant)
    if (!politique) return 'suspendu'
    const { rows: [remise] } = await client.query(`
      SELECT id, code, niveau, destinataire, tentative, resultat FROM app_alertes.remise
      WHERE remis_le IS NULL AND resultat IS DISTINCT FROM 'rejet_definitif'
        AND (tentative < $2 OR resultat = 'transport_incertain') AND cree_le >= $3
        AND prochaine_le <= $1 AND (bail_expire_le IS NULL OR bail_expire_le <= $1)
      ORDER BY prochaine_le,id FOR UPDATE SKIP LOCKED LIMIT 1
    `, [maintenant, politique.essais, politique.reprise_le])
    if (!remise) return 'vide'
    if (remise.resultat === 'transport_incertain') {
      const etat = await appelerTransport(signal => transport.consulter(remise.id, { signal }))
      if (etat !== 'absent' || remise.tentative >= politique.essais) {
        const resultat = etat === 'remis' || etat === 'rejet_definitif' ? etat :
          etat === 'absent' ? 'temporaire' : 'transport_incertain'
        await terminer(client, remise, resultat, maintenant)
        if (resultat === 'remis' || resultat === 'rejet_definitif') {
          await client.query(`UPDATE app_alertes.tentative SET statut=$2 WHERE id=(
            SELECT id FROM app_alertes.tentative WHERE remise_id=$1 ORDER BY reservee_le DESC LIMIT 1
          )`, [remise.id, resultat])
        }
        return resultat
      }
    }
    const { rows: [budget] } = await client.query(`
      SELECT count(*) FILTER (WHERE reservee_le >= date_trunc('day',$1::timestamptz,'UTC'))::int AS jour,
        count(*) FILTER (WHERE reservee_le >= date_trunc('month',$1::timestamptz,'UTC'))::int AS mois,
        coalesce(bool_or(statut = 'quota_atteint' AND reservee_le >= date_trunc('day',$1::timestamptz,'UTC')),false) AS quota,
        max(reservee_le) AS derniere
      FROM app_alertes.tentative WHERE reservee_le >= date_trunc('month',$1::timestamptz,'UTC')
        OR reservee_le > $2::timestamptz
    `,
    [maintenant, ajouter(maintenant, -delaiEnvoiAlertes)])
    if (budget.jour >= politique.jour || budget.mois >= politique.mois) return 'budget_atteint'
    if (budget.quota) return 'quota_atteint'
    if (budget.derniere && Date.parse(maintenant) - Date.parse(budget.derniere) < delaiEnvoiAlertes) return 'cadence'
    const bail = randomUUID()
    await client.query(`UPDATE app_alertes.remise SET tentative=tentative+1, bail=$2,
      bail_expire_le=$3, resultat='transport_incertain' WHERE id=$1`,
    [remise.id, bail, ajouter(maintenant, 2 * minutes)])
    await client.query(`INSERT INTO app_alertes.tentative (id,remise_id,reservee_le,statut)
      VALUES ($1,$2,$3,'transport_incertain')`, [bail, remise.id, maintenant])
    return { ...remise, tentative: remise.tentative + 1, bail, revision: politique.revision }
  })
  if (typeof reservee === 'string') return reservee

  return dansTransaction(pool, async client => {
    // Relire sous le même verrou que l’arrêt. La réservation est durable même si la
    // confirmation de l’envoi ou le commit suivant sont perdus.
    const politique = await verrouiller(client, maintenant)
    const { rows: [preuve] } = await client.query(`
      SELECT bail = $2 AS valide, cree_le FROM app_alertes.remise WHERE id=$1 FOR UPDATE
    `, [reservee.id, reservee.bail])
    if (!preuve?.valide) return 'a_reconcilier'
    if (!politique || politique.revision !== reservee.revision ||
        Date.parse(preuve.cree_le) < Date.parse(politique.reprise_le)) {
      await client.query("UPDATE app_alertes.tentative SET statut='annulee' WHERE id=$1", [reservee.bail])
      await terminer(client, reservee, 'temporaire', maintenant)
      return 'suspendu'
    }
    const { id, code, niveau, destinataire } = reservee
    const reponse = await appelerTransport(signal => transport.envoyer({ id, code, niveau, destinataire }, { signal }))
    const resultat = resultats.has(reponse) ? reponse : 'transport_incertain'
    await terminer(client, reservee, resultat, maintenant)
    await client.query('UPDATE app_alertes.tentative SET statut=$2 WHERE id=$1', [reservee.bail, resultat])
    return resultat
  })
}
