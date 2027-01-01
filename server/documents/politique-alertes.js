export const delaiEnvoiAlertes = 10 * 60_000
const limites = ['jour', 'mois', 'essais']

export function limitesFournisseurAlertes(politique, maintenant) {
  if (!politique || !(Date.parse(politique.atteste_jusqua) > Date.parse(maintenant))) return null
  const resultat = Object.fromEntries(limites.map(cle => [cle, politique['fournisseur_' + cle]]))
  if (!limites.every(cle => Number.isInteger(resultat[cle]) && resultat[cle] > 0)) return null
  return resultat
}

export async function lirePolitiqueAlertes(pool, maintenant) {
  const { rows: [politique] } = await pool.query('SELECT * FROM app_alertes.politique WHERE singleton')
  if (!politique) return null
  const [tentatives, decisions] = await Promise.all([
    pool.query('SELECT reservee_le AS instant, statut FROM app_alertes.tentative ORDER BY reservee_le DESC LIMIT 20'),
    pool.query('SELECT decidee_le AS instant, suspendu, jour, mois, essais FROM app_alertes.decision ORDER BY decidee_le DESC LIMIT 10')
  ])
  return { revision: politique.revision, suspendu: politique.suspendu,
    jour: politique.jour, mois: politique.mois, essais: politique.essais,
    fournisseur: limitesFournisseurAlertes(politique, maintenant),
    historique: { tentatives: tentatives.rows, decisions: decisions.rows } }
}

export function lireCommandeAlertes(entree) {
  if (!entree || !Number.isInteger(entree.revision) || entree.revision < 0 ||
      typeof entree.suspendu !== 'boolean') return null
  if (entree.suspendu && limites.every(cle => entree[cle] === undefined)) {
    return { revision: entree.revision, suspendu: true }
  }
  if (!limites.every(cle => Number.isInteger(entree[cle]) && entree[cle] >= 1 && entree[cle] <= 100000) ||
      entree.jour > entree.mois || entree.essais > 3) return null
  return { revision: entree.revision, suspendu: entree.suspendu,
    jour: entree.jour, mois: entree.mois, essais: entree.essais }
}

export async function modifierPolitiqueAlertes(pool, commande, acteur, maintenant) {
  const { rows } = await pool.query(`
    WITH modification AS (
      UPDATE app_alertes.politique SET revision = revision + 1, suspendu = $2::boolean,
        jour = coalesce($3::integer, jour), mois = coalesce($4::integer, mois), essais = coalesce($5::integer, essais),
        reprise_le = CASE WHEN suspendu AND NOT $2 THEN $6::timestamptz ELSE reprise_le END
      WHERE singleton AND (revision = $1 OR ($2 AND $3::integer IS NULL))
        AND (($2 AND $3::integer IS NULL) OR (
          atteste_jusqua > $6 AND $3 <= fournisseur_jour AND $4 <= fournisseur_mois
          AND $5 <= fournisseur_essais
        ))
      RETURNING revision, suspendu, jour, mois, essais
    ), trace AS (
      INSERT INTO app_alertes.decision (revision, acteur, suspendu, jour, mois, essais)
      SELECT revision, $7, suspendu, jour, mois, essais FROM modification
    )
    SELECT revision FROM modification
  `, [commande.revision, commande.suspendu, commande.jour, commande.mois, commande.essais, maintenant, acteur.id])
  return rows.length === 1
}
