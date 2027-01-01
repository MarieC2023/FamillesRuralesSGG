import { createHash, randomUUID } from 'node:crypto'
import { exigerInstant } from './dates.js'

const niveaux = new Map([
  ['purge_retard','avertissement'], ['purge_echec','intervention'],
  ['stockage_indisponible','intervention'], ['conversion_echec','avertissement'],
  ['publication_echec','avertissement']
])
const identifiantValide = valeur => typeof valeur === 'string' && /^[a-z][a-z0-9_-]{1,39}$/.test(valeur)
const empreinte = (...valeurs) => createHash('sha256').update(JSON.stringify(valeurs)).digest('hex')

export async function planifierRemisesTechniques(pool, { code, maintenant, destinatairesAutorises }) {
  const niveau = niveaux.get(code)
  if (!niveau) throw new Error('ALERTE_TECHNIQUE_INVALIDE')
  const jour = new Date(exigerInstant(maintenant)).toISOString().slice(0,10)
  const destinataires = new Set(destinatairesAutorises
    .filter(destinataire => destinataire.niveaux.includes(niveau)).map(destinataire => destinataire.id))
  if (destinataires.size > 5 || [...destinataires].some(id => !identifiantValide(id))) {
    throw new Error('DESTINATAIRE_TECHNIQUE_INVALIDE')
  }
  if (!destinataires.size) return 0
  const ids = [...destinataires].map(destinataire => empreinte(code,jour,destinataire))
  const { rowCount } = await pool.query(`
    INSERT INTO app_alertes.remise (id,code,niveau,destinataire,cree_le,prochaine_le)
    SELECT selection.id,$1,$2,selection.destinataire,$3,$3
    FROM unnest($4::text[], $5::text[]) AS selection(id,destinataire)
    ON CONFLICT DO NOTHING
  `,[code,niveau,maintenant,ids,[...destinataires]])
  return rowCount
}

export async function traiterRemiseTechnique(pool, transport, { maintenant }) {
  exigerInstant(maintenant)
  const bail = randomUUID()
  const { rows:[remise] } = await pool.query(`
    WITH candidate AS (
      SELECT id FROM app_alertes.remise WHERE remis_le IS NULL AND tentative < 5
        AND prochaine_le <= $1 AND (bail_expire_le IS NULL OR bail_expire_le <= $1)
      ORDER BY prochaine_le,id FOR UPDATE SKIP LOCKED LIMIT 1
    )
    UPDATE app_alertes.remise r SET bail = $2, bail_expire_le = $1::timestamptz + interval '2 minutes'
    FROM candidate c WHERE r.id = c.id
    RETURNING r.id,r.code,r.niveau,r.destinataire
  `,[maintenant,bail])
  if (!remise) return 'vide'

  let remis = false
  try {
    const etat = await transport.consulter(remise.id)
    remis = etat === 'remis' || etat === 'absent' && await transport.envoyer(remise) === 'remis'
  } catch {
    // Une réponse incertaine doit être réconciliée avant un nouvel envoi.
  }
  const { rowCount } = await pool.query(`
    UPDATE app_alertes.remise SET
      tentative = tentative + 1, bail = NULL, bail_expire_le = NULL,
      resultat = CASE WHEN $3::boolean THEN 'remis' ELSE 'transport_incertain' END,
      remis_le = CASE WHEN $3::boolean THEN $4::timestamptz ELSE NULL END,
      prochaine_le = $4::timestamptz + interval '15 minutes'
    WHERE id = $1 AND bail = $2
  `,[remise.id,bail,remis,maintenant])
  return rowCount !== 1 ? 'a_reconcilier' : remis ? 'remis' : 'differe'
}
