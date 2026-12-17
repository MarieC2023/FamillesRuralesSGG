import { useState } from 'react'
import ModaleGestion from '../ModaleGestion.jsx'
import LignesDocuments from './LignesDocuments.jsx'
import { publicationsEspace } from './publicationsEspace.js'

export default function SuiviPublications({ documents, ouvrir }) {
  const [liste, setListe] = useState(null)
  const { programmes, brouillons } = publicationsEspace(documents)
  const fermer = () => setListe(null)
  const ouvrirDepuisListe = document => { fermer(); ouvrir(document) }

  return <>
    <div className="gestion-espace-suivi">
      {programmes.length > 0 ? <section aria-label="Prochaine publication">
        <LignesDocuments documents={programmes.slice(0, 1)} ouvrir={ouvrir} vue="programme" />
      </section> :
        <p className="small mb-1">Aucune publication programmée</p>}
      <div className="gestion-espace-liens">
        {programmes.length > 1 && <button type="button" onClick={() => setListe('programme')}>Voir les prochaines publications ({programmes.length})</button>}
        {brouillons.length > 0 && <button type="button" onClick={() => setListe('brouillon')}>Consulter les brouillons ({brouillons.length})</button>}
      </div>
    </div>
    {liste && <ModaleGestion titre={liste === 'programme' ? 'Prochaines publications' : 'Brouillons'}
      icone={liste === 'programme' ? 'calendrier' : 'fichier'} fermer={fermer}>
      <LignesDocuments documents={liste === 'programme' ? programmes : brouillons} ouvrir={ouvrirDepuisListe} vue={liste} />
    </ModaleGestion>}
  </>
}
