import PlanningCarrousel from '@/components/partials/PlanningCarrousel'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { titresVisuels } from '../../../shared/visuels-documentaires.js'
import { visuelsHistoriques } from './visuelsHistoriques.js'
import ApercuPage from './ApercuPage.jsx'
import LignesDocuments from './LignesDocuments.jsx'

const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium' })

export default function ContenusPage({ categories, documents, visuels, ajouter, ouvrir, avancé, chemin, repliable = false }) {
  return <>
    <div className="d-flex flex-wrap gap-2 mb-3">
      <ActionPrincipale onClick={() => ajouter('')}>Ajouter un document</ActionPrincipale>
      {avancé}
    </div>
    <ApercuPage chemin={chemin} />
    <div className={repliable ? 'gestion-panneaux-loisirs' : 'gestion-cartes'}>
      {Object.entries(categories).map(([categorie, libelle]) => {
        const visuel = visuels?.[categorie]
        const publies = documents.filter(doc => doc.category === categorie && doc.publie && !doc.trashedAt)
        const titre = titresVisuels[categorie] ?? libelle
        const historique = visuel?.etat === 'historique'
        const images = historique ? visuelsHistoriques[categorie] : visuel?.images
        const contenu = <>
          <div className="d-flex align-items-start justify-content-between gap-2">
            {images?.length ? <PlanningCarrousel titre={titre} images={images} /> : <h2>{titre}</h2>}
            {historique && <button type="button" className="flex-shrink-0" onClick={() => ajouter(categorie)}>Modifier</button>}
            {!historique && publies.length === 1 &&
              <button type="button" className="flex-shrink-0" onClick={() => ouvrir(publies[0])}>Modifier</button>}
          </div>
          {historique ? <p>En ligne · Date de publication inconnue</p> :
            visuel?.etat === 'indisponible' ? <p role="status">Le visuel public est momentanément indisponible.</p> :
              visuels === null && Object.hasOwn(visuelsHistoriques, categorie) ? <p role="status">Chargement du visuel.</p> :
                publies.length ? <ul>
                  {publies.map(doc => <li key={doc.id}>
                    <button type="button" onClick={() => ouvrir(doc)}>{doc.title}</button>
                    {doc.dateFin && <> · Fin le <time dateTime={doc.dateFin}>{date.format(new Date(doc.dateFin))}</time></>}
                  </li>)}
                </ul> : <p>Aucun contenu en ligne. <button type="button" onClick={() => ajouter(categorie)}>Ajouter</button></p>}
          {visuel?.annexes?.length > 0 && <ul aria-label="Annexes">
            {visuel.annexes.map(({ href }, index) => <li key={href}><a href={href} download>Annexe {index + 1}</a></li>)}
          </ul>}
        </>
        return repliable ? <details className="gestion-carte gestion-panneau-loisirs" key={categorie} open aria-label={titre}>
          <summary>{titre}</summary><div className="gestion-panneau-loisirs-contenu">{contenu}</div>
        </details> : <section className="gestion-carte" key={categorie} aria-label={titre}>{contenu}</section>
      })}
    </div>
    <section className="gestion-carte mt-3">
      <h2>Prochaines publications, brouillons et documents expirés</h2>
      <LignesDocuments ouvrir={ouvrir} documents={documents.filter(doc => Object.hasOwn(categories, doc.category) &&
        !doc.trashedAt && (doc.programme || doc.brouillonDistinct || doc.expire))} />
    </section>
  </>
}
