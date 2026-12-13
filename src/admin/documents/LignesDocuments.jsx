import Icone from '@/components/partials/Icone'
import { CATEGORIES_DOCUMENTAIRES } from '../../../shared/categories-documentaires.js'
import { pagesAdministratives } from '../../../shared/emplacements-administratifs.js'
import { filtresDocuments, vuesStatut } from './etatDocuments.js'

const dates = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium' })

export default function LignesDocuments({ documents, ouvrir, vide = 'Aucun document dans cette sélection.', desactive }) {
  if (!documents.length) return <p>{vide}</p>
  return <ul className="gestion-liste">{documents.map(doc => <li key={doc.id}>
    <button className="gestion-ligne" type="button" disabled={desactive} onClick={() => ouvrir(doc)}>
      <Icone nom="fichier" />
      <span><strong>{doc.title}</strong><small>{CATEGORIES_DOCUMENTAIRES[doc.category]}
        {doc.slot && ' · ' + pagesAdministratives.filter(page => page.liens.some(lien => lien.slot === doc.slot))
          .map(page => page.titre).join(', ')}
        {doc.dateFin && <> · Fin le <time dateTime={doc.dateFin}>{dates.format(new Date(doc.dateFin))}</time></>}</small></span>
      <span className="gestion-badge">{filtresDocuments.filter(([cle]) => doc[cle]) .map(([cle]) => vuesStatut[cle].libelle).join(' · ') || 'Retiré'}</span>
      <Icone nom="fleche" taille={16} />
    </button>
  </li>)}</ul>
}
