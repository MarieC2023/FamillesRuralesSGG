import { useState } from 'react'
import PlanningCarrousel from '@/components/partials/PlanningCarrousel'
import { VisuelsPublications } from '@/components/partials/ProjectionsCatalogue'
import { imagesPublication } from '@/components/partials/imagesPublication.js'
import { ActionPrincipale } from '@/components/partials/Buttons'
import Icone from '@/components/partials/Icone'
import { titresVisuels } from '../../../shared/visuels-documentaires.js'
import { visuelsHistoriques } from './visuelsHistoriques.js'
import LignesDocuments from './LignesDocuments.jsx'
import SuiviPublications from './SuiviPublications.jsx'
import OrdreDocuments from './OrdreDocuments.jsx'
import { comparerOrdreDocumentaire } from '../../../shared/ordre-documentaire.js'
import { inscriptionsLoisirs } from '../../../shared/espaces-loisirs.js'

function trierPublications(documents, rubrique) {
  const ordonnable = doc => ({ id: doc.id, debut: doc.premierePublicationAt,
    rang: rubrique ? doc.rangsRubriques?.[rubrique] : doc.manualRank })
  return documents.filter(doc => doc.publie).sort((a, b) => comparerOrdreDocumentaire(ordonnable(a), ordonnable(b)))
}

function CarteEspace({ titre, contenus, publies, visuel, annexes, cible, historique, indisponible, ouvrable,
  ajouter, ouvrir, espace, actualiser }) {
  const [ordreOuvert, setOrdreOuvert] = useState(false)
  const documentsOrdonnables = publies.filter(doc => !doc.slot)
  const documentsEnLigne = historique ? [{ ...cible, id: 'historique-' + cible.category, title: titre, publie: true }] : publies
  return <section className="gestion-carte gestion-espace-document" aria-label={titre} data-vide={!indisponible && !documentsEnLigne.length}>
    <div className="gestion-espace-entete">
      <h2>{titre}</h2>
      {cible && <button type="button" className="gestion-crayon" aria-label={'Modifier · ' + titre} title={'Modifier · ' + titre}
        onClick={() => ouvrir(cible)}><Icone nom="crayon" /></button>}
      {documentsOrdonnables.length > 1 && <button type="button" className="gestion-crayon"
        aria-label="Modifier l’ordre des documents" title="Modifier l’ordre des documents"
        onClick={() => setOrdreOuvert(true)}><Icone nom="ordre" /></button>}
    </div>
    <div className="gestion-espace-visuel">{visuel}</div>
    {indisponible ? <p role="status">Le visuel public est momentanément indisponible.</p> :
        documentsEnLigne.length ? <LignesDocuments ouvrir={ouvrir} documents={documentsEnLigne} vue="publie" crayons={publies.length > 1} /> :
          <p>Aucun contenu en ligne. {ouvrable && <button type="button" onClick={ajouter}>Ajouter</button>}</p>}
    {annexes?.length > 0 && <ul aria-label="Annexes">
      {annexes.map(({ href }, index) => <li key={href}><a href={href} download>Annexe {index + 1}</a></li>)}
    </ul>}
    <SuiviPublications documents={contenus} ouvrir={ouvrir} />
    {ordreOuvert && documentsOrdonnables.length > 1 && <OrdreDocuments documents={documentsOrdonnables}
      espace={espace} fermer={() => setOrdreOuvert(false)} actualiser={actualiser} />}
  </section>
}

export default function ContenusPage({ categories, documents, visuels, fermetures, visuelsLoisirs, espaces,
  ajouter, ouvrir, avancé, actualiser }) {
  const cartes = espaces?.filter(espace => espace.actif) ?? Object.entries(categories).map(([id, libelle]) =>
    ({ id, titre: titresVisuels[id] ?? libelle, standard: true }))
  return <>
    <div className="d-flex flex-wrap gap-2 mb-3">
      <ActionPrincipale onClick={() => ajouter('')}>Ajouter un document</ActionPrincipale>
      {avancé}
    </div>
    <div className="gestion-cartes gestion-cartes-documentaires">
      {cartes.map(({ id: categorie, titre, standard }) => {
        if (!standard && categorie !== inscriptionsLoisirs) {
          const contenus = documents.filter(doc => !doc.trashedAt && doc.emplacements?.includes(categorie))
          const publies = trierPublications(contenus, categorie)
          return <CarteEspace key={categorie} titre={titre} contenus={contenus} publies={publies}
            espace={categorie} actualiser={actualiser} cible={publies.length === 1 ? publies[0] : null} ouvrir={ouvrir}
            visuel={visuelsLoisirs[categorie]?.length > 0 && <VisuelsPublications publications={visuelsLoisirs[categorie]}
              titre={titre} modeAdministration />} ouvrable={publies.length === 0} ajouter={() => ajouter('loisirs.ponctuel', categorie)} />
        }
        const visuel = visuels?.[categorie]
        const contenus = documents.filter(doc => doc.category === categorie && !doc.trashedAt && !doc.emplacements)
        const publies = trierPublications(contenus)
        const historique = visuel?.etat === 'historique'
        const images = historique ? visuelsHistoriques[categorie] : visuel?.images
        const espaceFermetures = categorie === 'restauration.fermetures'
        const indisponible = visuel?.etat === 'indisponible' || espaceFermetures && fermetures === null
        const cible = historique ? { historique: true, category: categorie } : publies.length === 1 ? publies[0] : null
        const publications = espaceFermetures ? fermetures : visuelsLoisirs[categorie]?.filter(doc => imagesPublication(doc).length)
        return <CarteEspace key={categorie} titre={titre} contenus={contenus} publies={publies} cible={cible}
          espace={categorie} actualiser={actualiser}
          historique={historique} indisponible={indisponible} annexes={visuel?.annexes} ouvrable={categorie !== inscriptionsLoisirs}
          ajouter={() => ajouter(categorie)} ouvrir={ouvrir} visuel={<>
            {images?.length > 0 && <PlanningCarrousel titre={titre} images={images} modeAdministration />}
            {publications?.length > 0 && <VisuelsPublications publications={publications} titre={titre} modeAdministration />}
          </>} />
      })}
    </div>
  </>
}
