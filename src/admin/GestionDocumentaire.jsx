import { useEffect, useState } from 'react'
import MaintenanceAdmin from './MaintenanceAdmin.jsx'
import CadreAdministration from './CadreAdministration.jsx'
import EtatTechnique from './EtatTechnique.jsx'
import GestionComptes from './GestionComptes.jsx'
import DocumentsAdministratifs from './documents/DocumentsAdministratifs.jsx'
import ContenusPage from './documents/ContenusPage.jsx'
import { titresVisuels } from '../../shared/visuels-documentaires.js'
import EditeurDocuments from './documents/EditeurDocuments.jsx'
import EcranRubriques from './documents/EcranRubriques.jsx'
import Corbeille from './documents/Corbeille.jsx'
import LignesDocuments from './documents/LignesDocuments.jsx'
import { bilanCorbeille, correspondAuStatut, filtresDocuments, vuesStatut } from './documents/etatDocuments.js'
import Icone from '@/components/partials/Icone'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { sourceDocuments } from './documents/clientDocuments.js'
import { CATEGORIES_DOCUMENTAIRES } from '../../shared/categories-documentaires.js'

const affichageDate = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium' })
const tailles = new Intl.NumberFormat('fr-FR', { style: 'unit', unit: 'megabyte', maximumFractionDigits: 2 })
const prefixeVue = { 'Restauration scolaire': 'restauration.', 'Centre de loisirs': 'loisirs.', 'Documents administratifs': 'administratif' }

export default function GestionDocumentaire({ entrees, vue, changerVue, role, libelleRole, surDeconnexion, erreurSession }) {
  const [donnees, setDonnees] = useState(null)
  const [visuels, setVisuels] = useState(null)
  const [filtre, setFiltre] = useState('')
  const [tous, setTous] = useState(false)
  const [ajout, setAjout] = useState(false)
  const [espaceLoisirs, setEspaceLoisirs] = useState('Documents')
  const [categorieInitiale, setCategorieInitiale] = useState('')
  const [documentInitial, setDocumentInitial] = useState(null)
  const [relecture, setRelecture] = useState(0)
  const categorieAutorisee = id => !id.startsWith('restauration.') ||
    ['restauration.menus', 'restauration.allergenes', 'restauration.fermetures'].includes(id)
  const categories = Object.fromEntries(Object.entries(CATEGORIES_DOCUMENTAIRES).filter(([id]) =>
    categorieAutorisee(id) && (vue === 'Corbeille' || id.startsWith(prefixeVue[vue] ?? ''))))
  useEffect(() => {
    let actif = true
    Promise.allSettled([sourceDocuments.lister(), sourceDocuments.stockage(),
      role === 'MANAGER' ? Promise.resolve(null) : sourceDocuments.journal(), sourceDocuments.alertes()])
      .then(([docs, espace, journal, alertes]) => {
        if (actif) setDonnees({
          documents: docs.status === 'fulfilled' ? docs.value : null,
          espace: espace.status === 'fulfilled' ? espace.value : null,
          journal: journal.status === 'fulfilled' ? journal.value : null,
          alertes: alertes.status === 'fulfilled' ? alertes.value : null
        })
      })
    return () => { actif = false }
  }, [role, vue, relecture])

  useEffect(() => {
    const controleur = new AbortController()
    const categories = Object.keys(titresVisuels).filter(id => role !== 'MANAGER' || id.startsWith('restauration.'))
    Promise.all(categories.map(async categorie => [categorie,
      await sourceDocuments.visuel(categorie, controleur.signal).catch(() => ({ etat: 'indisponible' }))]))
      .then(resultats => { if (!controleur.signal.aborted) setVisuels(Object.fromEntries(resultats)) })
    return () => controleur.abort()
  }, [role, vue, relecture])

  function ajouter(categorie) {
    setDocumentInitial(null)
    setCategorieInitiale(categorie)
    setAjout(true)
  }

  const documents = donnees?.documents ?? []
  const actifs = documents.filter(doc => !doc.trashedAt)
  const historiques = Object.entries(visuels ?? {}).filter(([, visuel]) => visuel.etat === 'historique')
    .map(([category]) => ({ id: 'historique-' + category, category, title: titresVisuels[category], historique: true, publie: true }))
  const suivis = [...actifs, ...historiques]
  const affiches = suivis.filter(doc => correspondAuStatut(doc, filtre))
  const corbeille = bilanCorbeille(documents)
  const notifications = actifs.filter(doc => doc.verificationARevoir)
  function ouvrirAlerte(alerte) {
    const doc = actifs.find(document => document.id === alerte.documentId)
    if (doc) ouvrirDocument(doc)
    else {
      const espace = Object.keys(prefixeVue).find(nom => alerte.categorie.startsWith(prefixeVue[nom]))
      if (entrees.includes(espace)) {
        setDocumentInitial(null)
        setAjout(false)
        setEspaceLoisirs('Documents')
        changerVue(espace)
      }
    }
  }
  async function marquerLues(ids) {
    for (let debut = 0; debut < ids.length; debut += 32) await sourceDocuments.marquerLues(ids.slice(debut,debut+32))
    setRelecture(valeur => valeur + 1)
  }
  function ouvrirDocument(doc) {
    const entree = Object.keys(prefixeVue).find(nom => doc.category.startsWith(prefixeVue[nom]))
    if (!entrees.includes(entree)) return
    setCategorieInitiale('')
    setAjout(Boolean(doc.historique))
    if (doc.historique) setCategorieInitiale(doc.category)
    setEspaceLoisirs('Documents')
    setDocumentInitial(doc.historique ? null : doc)
    changerVue(entree)
  }
  const stockage = donnees?.espace ? tailles.format(donnees.espace.octetsConnusUniques / 1e6) + ' de documents gérés' :
    'Mesure indisponible'

  return <CadreAdministration entrees={entrees} vue={vue} changerVue={entree => { setCategorieInitiale(''); setAjout(false); setEspaceLoisirs('Documents'); setDocumentInitial(null); changerVue(entree) }} role={libelleRole}
    notifications={donnees?.documents ? notifications : null} ouvrirDocument={ouvrirDocument}
    alertes={donnees?.alertes ?? null} ouvrirAlerte={ouvrirAlerte} marquerLues={marquerLues}
    rafraichirNotifications={() => setRelecture(valeur => valeur + 1)}
    surDeconnexion={surDeconnexion} stockage={stockage}>
    {erreurSession && <p role="alert">{erreurSession}</p>}
    {vue === 'Utilisateurs' ? <GestionComptes role={role} /> :
      vue === 'Journal d’activité' && role !== 'MANAGER' ? <section className="gestion-carte" aria-label="Événements récents">
        {!donnees ? <p role="status">Chargement du journal.</p> : !donnees.journal ? <p role="alert">Journal indisponible.</p> : <>
          {(!donnees.journal.comptes || !donnees.journal.documents) && <p role="status">Le journal est partiel.</p>}
          {donnees.journal.journal.length ? <ul className="gestion-liste">{donnees.journal.journal.map(event =>
            <li key={event.source + ':' + event.id}><span>{event.action.replaceAll('_', ' ')}</span>
              <span>{event.source === 'comptes' ? 'Comptes' : 'Documents'}</span>
              <time dateTime={event.at}>{affichageDate.format(new Date(event.at))}</time></li>)}</ul> : <p>Aucune activité enregistrée.</p>}
        </>}
      </section> :
      vue === 'Maintenance' && role === 'SUPER_ADMIN' ? <MaintenanceAdmin /> :
      vue === 'Corbeille' ? (!donnees ? <p role="status">Chargement de la corbeille…</p> :
        !donnees.documents ? <p role="alert">La corbeille est indisponible.</p> :
          <Corbeille documents={documents.filter(doc => doc.trashedAt && !doc.suppressionConfirmee)} direction={role !== 'MANAGER'} role={role} actualiser={() => setRelecture(relecture + 1)} />) :
      vue !== 'Tableau de bord' ? <>
        {(vue === 'Restauration scolaire' || vue === 'Centre de loisirs' && !documentInitial && !ajout) && espaceLoisirs === 'Documents' &&
          <ContenusPage chemin={vue === 'Centre de loisirs' ? '/AccueilDeLoisirs' : '/RestaurantScolaire'} categories={categories} documents={documents} visuels={visuels} ajouter={ajouter} ouvrir={ouvrirDocument}
            repliable={vue === 'Centre de loisirs'}
            avancé={vue === 'Centre de loisirs' && <>
              <ActionPrincipale onClick={() => setEspaceLoisirs('Creation')}>Ajouter un nouvel espace</ActionPrincipale>
              <button type="button" onClick={() => setEspaceLoisirs('Rubriques')}>Options avancées des rubriques</button>
            </>} />}
        {vue === 'Documents administratifs' && !documentInitial && (!donnees ?
          <p role="status">Chargement des documents administratifs…</p> : !donnees.documents ?
          <p role="alert">Les documents administratifs sont indisponibles.</p> :
          <DocumentsAdministratifs documents={documents} ouvrir={ouvrirDocument} />)}
        {(documentInitial || ajout) && espaceLoisirs === 'Documents' && <EditeurDocuments key={vue + categorieInitiale + ajout + (documentInitial?.id ?? '')} source={sourceDocuments}
          categories={documentInitial && !Object.hasOwn(categories, documentInitial.category) ?
            { ...categories, [documentInitial.category]: CATEGORIES_DOCUMENTAIRES[documentInitial.category] } : categories}
          initialCategorie={categorieInitiale} ajout={ajout} documentInitial={documentInitial} enModale={vue === 'Restauration scolaire'}
          retour={() => { setDocumentInitial(null); setAjout(false); setRelecture(valeur => valeur + 1) }} />}
        {vue === 'Centre de loisirs' && role !== 'MANAGER' && espaceLoisirs !== 'Documents' &&
          <><button type="button" className="mb-3" onClick={() => setEspaceLoisirs('Documents')}>Retour aux contenus du site</button>
            <EcranRubriques key={espaceLoisirs} previsualisation={false} creationImmediate={espaceLoisirs === 'Creation'} /></>}
      </> :
      !donnees ? <p role="status">Chargement des publications…</p> :
      donnees.documents === null ? <p role="alert">La liste des publications est indisponible.</p> :
      <>
        {role === 'SUPER_ADMIN' && <EtatTechnique donnees={donnees} stockage={stockage} ouvrirMaintenance={() => changerVue('Maintenance')} />}
        <h2 className="gestion-section-titre">Publications</h2>
        <div className="gestion-compteurs" aria-label="Publications par statut">{filtresDocuments.map(([cle, libelle, icone]) =>
          <button type="button" key={cle} data-statut={cle} aria-pressed={filtre === cle}
            onClick={() => { setFiltre(filtre === cle ? '' : cle); setTous(false) }}><Icone nom={icone} /> {libelle}<strong>{suivis.filter(doc => correspondAuStatut(doc, cle)).length}</strong></button>
        )}</div>
        <div className="gestion-cartes">
          <section className="gestion-carte">
            <h2>{vuesStatut[filtre].titre}</h2>
            {!affiches.length && <p>{vuesStatut[filtre].vide}</p>}
            {Object.entries(prefixeVue).map(([espace, prefixe]) => {
              const lignes = (tous ? affiches : affiches.slice(0, 5)).filter(doc => doc.category.startsWith(prefixe))
              return lignes.length > 0 && <section key={espace} className="mb-3">
                <h3 className="h5">{espace}</h3>
                <LignesDocuments documents={lignes} ouvrir={ouvrirDocument} />
              </section>
            })}
            {affiches.length > 5 && <button type="button" aria-expanded={tous} onClick={() => setTous(!tous)}>
              {tous ? 'Afficher le résumé' : 'Afficher les ' + affiches.length + ' résultats'}</button>}
          </section>
          <div>
            <section className="gestion-carte gestion-actions">
              <h2>Actions rapides</h2>
              {[
                ['Ajouter un menu', 'Restauration scolaire', 'restauration.menus'],
                ['Ajouter une fiche d’allergènes', 'Restauration scolaire', 'restauration.allergenes'],
                ['Ajouter un planning', 'Centre de loisirs', ''],
                ['Actualiser un document', 'Documents administratifs', '']
              ].filter(([, entree]) => entrees.includes(entree)).map(([nom, entree, categorie]) =>
                <ActionPrincipale key={nom} onClick={() => { setDocumentInitial(null); setEspaceLoisirs('Documents'); setAjout(nom !== 'Actualiser un document'); setCategorieInitiale(categorie); changerVue(entree) }}>
                  <Icone nom={categorie ? 'plus' : 'fichier'} />{nom}</ActionPrincipale>)}
            </section>
            <section className="gestion-carte"><h2>Nettoyage</h2>
              <p>{!corbeille.recuperables && !corbeille.enAttente ? 'La corbeille est vide.' :
                corbeille.recuperables + corbeille.enAttente === 1 ? '1 document dans la corbeille.' :
                  (corbeille.recuperables + corbeille.enAttente) + ' documents dans la corbeille.'}</p>
              <p>{donnees.espace?.nettoyage?.status === 'echec' ? 'Le dernier nettoyage a échoué.' :
                !donnees.espace?.nettoyage ? 'Dernier nettoyage non renseigné.' : 'Dernier passage enregistré.'}</p>
              <button type="button" onClick={() => changerVue('Corbeille')}>Voir la corbeille</button>
            </section>
          </div>
        </div>
        {role !== 'MANAGER' && <section className="gestion-carte">
          <h2>Dernières activités</h2>
          {donnees.journal === null ? <p>Journal indisponible.</p> :
            donnees.journal.journal.length ? <ul className="gestion-liste">{donnees.journal.journal.slice(0, 5).map(event =>
              <li key={event.id}><span>{event.action.replaceAll('_', ' ')}</span><time dateTime={event.at}>
                {affichageDate.format(new Date(event.at))}</time></li>)}</ul> : <p>Aucune activité enregistrée.</p>}
        </section>}
      </>}
  </CadreAdministration>
}
