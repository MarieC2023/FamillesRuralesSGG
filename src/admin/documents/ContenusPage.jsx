import { useState } from 'react'
import PlanningCarrousel from '@/components/partials/PlanningCarrousel'
import { VisuelsPublications } from '@/components/partials/ProjectionsCatalogue'
import { ActionPrincipale } from '@/components/partials/Buttons'
import Icone from '@/components/partials/Icone'
import { titresVisuels } from '../../../shared/visuels-documentaires.js'
import { visuelsHistoriques } from './visuelsHistoriques.js'
import LignesDocuments from './LignesDocuments.jsx'
import SuiviPublications from './SuiviPublications.jsx'
import OrdreDocuments from './OrdreDocuments.jsx'
import { comparerOrdreDocumentaire } from '../../../shared/ordre-documentaire.js'

function trierPublications(documents, rubrique) {
  const ordonnable = doc => ({ id: doc.id, debut: doc.premierePublicationAt,
    rang: rubrique ? doc.rangsRubriques?.[rubrique] : doc.manualRank })
  return documents.filter(doc => doc.publie).sort((a, b) => comparerOrdreDocumentaire(ordonnable(a), ordonnable(b)))
}

function CarteEspace({ titre, contenus, publies, visuel, annexes, cible, historique, indisponible, ouvrable,
  ajouter, ouvrir, repliable, masque = false, espace, actualiser }) {
  const [ordreOuvert, setOrdreOuvert] = useState(false)
  const documentsOrdonnables = publies.filter(doc => !doc.slot)
  const documentsEnLigne = historique ? [{ ...cible, id: 'historique-' + cible.category, title: titre, publie: true }] : publies
  const contenu = <>
    <div className="gestion-espace-entete">
      {!repliable && <h2>{titre}</h2>}
      {cible && <button type="button" className="gestion-crayon" aria-label={'Modifier · ' + titre} title={'Modifier · ' + titre}
        onClick={() => ouvrir(cible)}><Icone nom="crayon" /></button>}
      {documentsOrdonnables.length > 1 && <button type="button" className="gestion-crayon"
        aria-label="Modifier l’ordre des documents" title="Modifier l’ordre des documents"
        onClick={() => setOrdreOuvert(true)}><Icone nom="ordre" /></button>}
    </div>
    <div className="gestion-espace-visuel">{visuel}</div>
    {masque && <p>Espace masqué sur le site.</p>}
    {indisponible ? <p role="status">Le visuel public est momentanément indisponible.</p> :
        documentsEnLigne.length ? <LignesDocuments ouvrir={ouvrir} documents={documentsEnLigne} vue="publie" crayons={publies.length > 1} /> :
          ouvrable && <p>Aucun contenu en ligne. <button type="button" onClick={ajouter}>Ajouter</button></p>}
    {annexes?.length > 0 && <ul aria-label="Annexes">
      {annexes.map(({ href }, index) => <li key={href}><a href={href} download>Annexe {index + 1}</a></li>)}
    </ul>}
    <SuiviPublications documents={contenus} ouvrir={ouvrir} />
    {ordreOuvert && documentsOrdonnables.length > 1 && <OrdreDocuments documents={documentsOrdonnables}
      espace={espace} fermer={() => setOrdreOuvert(false)} actualiser={actualiser} />}
  </>
  return repliable ? <details className="gestion-carte gestion-panneau-loisirs gestion-espace-document" open aria-label={titre}>
    <summary>{titre}</summary><div className="gestion-panneau-loisirs-contenu">{contenu}</div>
  </details> : <section className="gestion-carte gestion-espace-document" aria-label={titre}>{contenu}</section>
}

export default function ContenusPage({ categories, documents, visuels, fermetures,
  ajouter, ouvrir, avancé, repliable = false, actualiser }) {
  return <>
    <div className="d-flex flex-wrap gap-2 mb-3">
      <ActionPrincipale onClick={() => ajouter('')}>Ajouter un document</ActionPrincipale>
      {avancé}
    </div>
    <div className={repliable ? 'gestion-panneaux-loisirs' : 'gestion-cartes gestion-cartes-documentaires'}>
      {Object.entries(categories).map(([categorie, libelle]) => {
        const visuel = visuels?.[categorie]
        const contenus = documents.filter(doc => doc.category === categorie && !doc.trashedAt && !doc.emplacements)
        const publies = trierPublications(contenus)
        const titre = titresVisuels[categorie] ?? libelle
        const historique = visuel?.etat === 'historique'
        const images = historique ? visuelsHistoriques[categorie] : visuel?.images
        const espaceFermetures = categorie === 'restauration.fermetures'
        const indisponible = visuel?.etat === 'indisponible' || espaceFermetures && fermetures === null
        const cible = historique ? { historique: true, category: categorie } : publies.length === 1 ? publies[0] : null
        const publications = espaceFermetures ? fermetures : []
        return <CarteEspace key={categorie} titre={titre} contenus={contenus} publies={publies} cible={cible}
          espace={categorie} actualiser={actualiser}
          repliable={repliable} historique={historique} indisponible={indisponible} annexes={visuel?.annexes} ouvrable
          ajouter={() => ajouter(categorie)} ouvrir={ouvrir} visuel={<>
            {images?.length > 0 && <PlanningCarrousel titre={titre} images={images} modeAdministration />}
            {publications?.length > 0 && <VisuelsPublications publications={publications} titre={titre} modeAdministration />}
          </>} />
      })}
    </div>
  </>
}
