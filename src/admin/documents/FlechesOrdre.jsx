import Icone from '@/components/partials/Icone.jsx'
import './documents.css'

export default function FlechesOrdre({ titre, monter, descendre, compactes = false }) {
  return <div className={compactes ? 'gestion-espaces-fleches' : 'd-flex flex-shrink-0'}>
    <button type="button" className="btn btn-link btn-sm" aria-label={'Monter ' + titre}
      disabled={!monter} onClick={monter}>
      <span className="gestion-fleche-ordre"><Icone nom="monter" taille={14} /></span>
    </button>
    <button type="button" className="btn btn-link btn-sm" aria-label={'Descendre ' + titre}
      disabled={!descendre} onClick={descendre}>
      <span className="gestion-fleche-ordre"><Icone nom="descendre" taille={14} /></span>
    </button>
  </div>
}
