import { useEffect, useState } from 'react'
import { alertesMaintenance } from './maintenance.js'
import CadreAdministration from './CadreAdministration.jsx'
import GestionComptes from './GestionComptes.jsx'
import DocumentsAdministratifs from './documents/DocumentsAdministratifs.jsx'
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
      role === 'MANAGER' ? Promise.resolve(null) : sourceDocuments.journal()])
      .then(([docs, espace, journal]) => {
        if (actif) setDonnees({
          documents: docs.status === 'fulfilled' ? docs.value : null,
          espace: espace.status === 'fulfilled' ? espace.value : null,
          journal: journal.status === 'fulfilled' ? journal.value : null
        })
      })
    return () => { actif = false }
  }, [role, vue, relecture])

  const documents = donnees?.documents ?? []
  const actifs = documents.filter(doc => !doc.trashedAt)
  const affiches = actifs.filter(doc => correspondAuStatut(doc, filtre))
  const corbeille = bilanCorbeille(documents)
  const notifications = actifs.filter(doc => doc.verificationARevoir)
  function ouvrirDocument(doc) {
    const entree = Object.keys(prefixeVue).find(nom => doc.category.startsWith(prefixeVue[nom]))
    if (!entrees.includes(entree)) return
    setCategorieInitiale('')
    setAjout(false)
    setEspaceLoisirs('Documents')
    setDocumentInitial(doc)
    changerVue(entree)
  }
  const stockage = donnees?.espace ? tailles.format(donnees.espace.octetsConnusUniques / 1e6) + ' recensés dans le catalogue · mesure partielle, quota fournisseur indisponible' :
    'Mesure indisponible'

  return <CadreAdministration entrees={entrees} vue={vue} changerVue={entree => { setCategorieInitiale(''); setAjout(false); setEspaceLoisirs('Documents'); setDocumentInitial(null); changerVue(entree) }} role={libelleRole}
    notifications={donnees?.documents ? notifications : null} ouvrirDocument={ouvrirDocument}
    surDeconnexion={surDeconnexion} stockage={stockage}>
    {erreurSession && <p role="alert">{erreurSession}</p>}
    {vue === 'Utilisateurs' ? <section className="gestion-carte"><GestionComptes role={role} /></section> :
      vue === 'Maintenance' && role === 'SUPER_ADMIN' ? <section className="gestion-carte">
        <h2>Maintenance documentaire</h2>
        <p>{stockage}</p>
        {donnees?.espace && <p>Espace potentiellement récupérable · {tailles.format(donnees.espace.octetsPotentiellementRecuperables / 1e6)}</p>}
        <p>{donnees?.espace?.nettoyage ? 'Dernier passage : ' + affichageDate.format(new Date(donnees.espace.nettoyage.at)) + ' · ' +
          ({ echec: 'Échec', partiel: 'Partiel', termine: 'Terminé' }[donnees.espace.nettoyage.status] ?? 'Indisponible') :
          'Dernier passage non renseigné.'}</p>
        {donnees && <ul aria-label="État des contrôles techniques">
          {alertesMaintenance(donnees).map(({ message, niveau }) => <li key={message}>
            <strong>{niveau}</strong> · {message}
          </li>)}
        </ul>}
        <p>Les données d’exécution Neon et les notifications par mail restent à raccorder.</p>
      </section> :
      vue === 'Corbeille' ? (!donnees ? <p role="status">Chargement de la corbeille…</p> :
        !donnees.documents ? <p role="alert">La corbeille est indisponible.</p> :
          <Corbeille documents={documents.filter(doc => doc.trashedAt)} direction={role !== 'MANAGER'} actualiser={() => setRelecture(relecture + 1)} />) :
      vue !== 'Tableau de bord' ? <>
        {vue === 'Centre de loisirs' && role !== 'MANAGER' && <nav className="d-flex flex-wrap gap-2 mb-3" aria-label="Centre de loisirs">
          {['Documents', 'Rubriques', 'Prévisualisation du site'].map(espace => <button key={espace} type="button"
            aria-pressed={espaceLoisirs === espace} onClick={() => setEspaceLoisirs(espace)}>{espace}</button>)}
        </nav>}
        {vue === 'Documents administratifs' && !documentInitial && (!donnees ?
          <p role="status">Chargement des documents administratifs…</p> : !donnees.documents ?
          <p role="alert">Les documents administratifs sont indisponibles.</p> :
          <DocumentsAdministratifs documents={documents} ouvrir={ouvrirDocument} />)}
        {(vue !== 'Documents administratifs' || documentInitial) &&
          (vue !== 'Centre de loisirs' || espaceLoisirs === 'Documents') && <EditeurDocuments key={vue + categorieInitiale + ajout + (documentInitial?.id ?? '')} source={sourceDocuments}
          categories={documentInitial && !Object.hasOwn(categories, documentInitial.category) ?
            { ...categories, [documentInitial.category]: CATEGORIES_DOCUMENTAIRES[documentInitial.category] } : categories}
          initialCategorie={categorieInitiale} ajout={ajout} documentInitial={documentInitial}
          retour={vue === 'Documents administratifs' ? () => { setDocumentInitial(null); setRelecture(valeur => valeur + 1) } : undefined} />}
        {vue === 'Centre de loisirs' && role !== 'MANAGER' && espaceLoisirs !== 'Documents' &&
          <EcranRubriques key={espaceLoisirs} previsualisation={espaceLoisirs === 'Prévisualisation du site'} />}
      </> :
      !donnees ? <p role="status">Chargement des publications…</p> :
      donnees.documents === null ? <p role="alert">La liste des publications est indisponible.</p> :
      <>
        <div className="gestion-compteurs" aria-label="Publications par statut">{filtresDocuments.map(([cle, libelle, icone]) =>
          <button type="button" key={cle} data-statut={cle} aria-pressed={filtre === cle}
            onClick={() => { setFiltre(filtre === cle ? '' : cle); setTous(false) }}><Icone nom={icone} /> {libelle}<strong>{actifs.filter(doc => correspondAuStatut(doc, cle)).length}</strong></button>
        )}</div>
        <div className="gestion-cartes">
          <section className="gestion-carte">
            <h2>{vuesStatut[filtre].titre}</h2>
            <LignesDocuments documents={tous ? affiches : affiches.slice(0, 5)} ouvrir={ouvrirDocument} vide={vuesStatut[filtre].vide} />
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
