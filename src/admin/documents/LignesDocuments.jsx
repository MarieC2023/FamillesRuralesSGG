import Icone from '@/components/partials/Icone'
import { CATEGORIES_DOCUMENTAIRES } from '../../../shared/categories-documentaires.js'
import { pagesAdministratives } from '../../../shared/emplacements-administratifs.js'
import { statutPrincipal, vuesStatut } from './etatDocuments.js'

const dates = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium' })
const datesProgramme = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' })

export default function LignesDocuments({ documents, ouvrir, vide = 'Aucun document dans cette sélection.', desactive, vue, crayons }) {
  if (!documents.length) return <p>{vide}</p>
  return <ul className="gestion-liste">{documents.map(doc => {
    const statut = vue === 'brouillon' ? 'brouillonDistinct' : vue ?? statutPrincipal(doc)
    const titre = statut === 'programme' ? doc.titreProgramme ?? doc.title : statut === 'publie' ? doc.titrePublie ?? doc.title : doc.title
    return <li key={doc.id}>
    <button className="gestion-ligne" type="button" disabled={desactive} onClick={() => ouvrir(doc)}
      aria-label={crayons ? 'Modifier « ' + titre + ' »' : undefined}
      title={crayons ? 'Modifier « ' + titre + ' »' : undefined}>
      <Icone nom="fichier" />
      <span><strong>{titre}</strong><small>{!vue && CATEGORIES_DOCUMENTAIRES[doc.category]}
        {doc.slot && ' · ' + pagesAdministratives.filter(page => page.liens.some(lien => lien.slot === doc.slot))
          .map(page => page.titre).join(', ')}
        {doc.dateDebutProgramme && (!vue || vue === 'programme') && <>{!vue && ' · '}Prévu le <time dateTime={doc.dateDebutProgramme}>
          {datesProgramme.format(new Date(doc.dateDebutProgramme))}</time></>}
        {doc.dateFin && !doc.retire && (!vue || vue === 'publie' || vue === 'expire') && <>{!vue && ' · '}Fin le <time dateTime={doc.dateFin}>{dates.format(new Date(doc.dateFin))}</time></>}</small>
        {!vue && doc.brouillonDistinct && statut !== 'brouillonDistinct' && <small>Nouvelle version en brouillon · {doc.title}</small>}
        {!vue && doc.programme && doc.publie && <small>Version en ligne · {doc.titrePublie}</small>}</span>
      <span className="gestion-badge" data-statut={statut}>{vue === 'publie' ? 'En ligne' : doc.retire && vue === 'expire' ? 'Retiré' : vuesStatut[statut]?.libelle ?? 'Retiré'}</span>
      {vue !== 'publie' || crayons ? <Icone nom={crayons ? 'crayon' : 'fleche'} taille={16} /> : null}
    </button>
    </li>
  })}</ul>
}
