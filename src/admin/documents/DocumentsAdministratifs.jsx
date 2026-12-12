import Icone from '@/components/partials/Icone'
import { pagesAdministratives } from '../../../shared/emplacements-administratifs.js'

export default function DocumentsAdministratifs({ documents, ouvrir }) {
  const parEmplacement = new Map(documents.filter(document => document.slot && !document.trashedAt).map(doc => [doc.slot, doc]))
  return <section className="gestion-cartes" aria-label="Documents administratifs par page">
    {pagesAdministratives.map(page => <section key={page.route} className="gestion-carte">
      <h2>{page.titre}</h2>
      <ul className="gestion-liste">{page.liens.map(lien => {
        const document = parEmplacement.get(lien.slot)
        return <li key={lien.slot}>
          <button type="button" className="gestion-ligne" disabled={!document} onClick={() => ouvrir(document)}>
            <Icone nom="fichier" />
            <span><strong>{lien.label}</strong><small>{document ? 'Actualiser le document' : 'Document indisponible'}</small></span>
            <Icone nom="fleche" taille={16} />
          </button>
        </li>
      })}</ul>
    </section>)}
  </section>
}
