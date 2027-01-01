import { libellesOccupation, mesurerOccupation } from '../../shared/parametres-maintenance.js'

const volumes = new Intl.NumberFormat('fr-FR', { style: 'unit', unit: 'megabyte', maximumFractionDigits: 2 })
const pourcentages = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 })
const mesure = octets => Number.isSafeInteger(octets) && octets >= 0 ? volumes.format(octets / 1e6) : 'indisponible'

export default function IndicateurStockage({ octets, budget, seuils, portee, reference = 'Budget de référence' }) {
  const { ratio, seuil } = mesurerOccupation(octets, budget, seuils)
  return <div className="gestion-indicateur-stockage" data-seuil={seuil}>
    <p>{portee}</p>
    <p>Utilisé · {mesure(octets)}<br />{reference} · {mesure(budget)}</p>
    {ratio !== null && <progress aria-label={portee} value={Math.min(octets, budget)} max={budget} />}
    <p><strong>{libellesOccupation[seuil]}</strong>{ratio !== null && ' · ' + pourcentages.format(ratio / 100)}</p>
  </div>
}
