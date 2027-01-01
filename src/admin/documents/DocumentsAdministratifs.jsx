import Icone from '@/components/partials/Icone'
import { libelleLienAdministratif, pagesAdministratives } from '../../../shared/emplacements-administratifs.js'

export default function DocumentsAdministratifs({ documents, ouvrir }) {
  const parEmplacement = new Map(documents.filter(document => document.slot && !document.trashedAt).map(doc => [doc.slot, doc]))
  return <section className="gestion-cartes gestion-documents-pages" aria-label="Documents administratifs par page">
    {pagesAdministratives.map(page => <section key={page.route} className="gestion-carte">
      <h2>{page.titre}</h2>
      <ul className="gestion-liste">{page.liens.map(lien => {
        const document = parEmplacement.get(lien.slot)
        const partage = pagesAdministratives.filter(p => p.liens.some(item => item.slot === lien.slot)).length > 1
        return <li key={lien.slot}>
          <button type="button" className="gestion-ligne" disabled={!document} onClick={() => ouvrir(document)}>
            <Icone nom="fichier" />
            <span><strong>{libelleLienAdministratif(lien, document?.titrePublie)}</strong><small>{document ?
              partage ? 'Document partagé' : 'Document propre à cette page' : 'Document indisponible'}</small></span>
            <Icone nom="fleche" taille={16} />
          </button>
        </li>
      })}</ul>
    </section>)}
  </section>
}
