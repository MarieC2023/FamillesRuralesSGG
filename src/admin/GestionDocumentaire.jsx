import { useEffect, useState } from 'react'
import CadreAdministration from './CadreAdministration.jsx'
import GestionComptes from './GestionComptes.jsx'
import EditeurDocuments from './documents/EditeurDocuments.jsx'
import EcranRubriques from './documents/EcranRubriques.jsx'
import { sourceDocuments } from './documents/clientDocuments.js'
import { CATEGORIES_DOCUMENTAIRES } from '../../shared/categories-documentaires.js'

const statuts = [
  ['publie', 'En cours'], ['programme', 'Programmées'], ['expire', 'Expirées'], ['brouillonDistinct', 'Brouillons']
]
const affichageDate = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium' })
const tailles = new Intl.NumberFormat('fr-FR', { style: 'unit', unit: 'megabyte', maximumFractionDigits: 2 })
const prefixeVue = { 'Restauration scolaire': 'restauration.', 'Centre de loisirs': 'loisirs.', 'Documents administratifs': 'administratif' }

function ListeDocuments({ documents, messageVide }) {
  if (!documents.length) return <p>{messageVide}</p>
  return <ul className="gestion-liste">{documents.map(doc => <li key={doc.id}>
    <div><strong>{doc.title}</strong><br /><small>{CATEGORIES_DOCUMENTAIRES[doc.category]}</small></div>
    {doc.trashedAt ? <span className="gestion-badge">En corbeille</span> :
      <span className="gestion-badge">{statuts.filter(([cle]) => doc[cle]).map(([, nom]) => nom).join(' · ') || 'Retiré'}</span>}
    {doc.publie && <a href={'/api/documents/' + doc.id}>Ouvrir la publication</a>}
  </li>)}</ul>
}

export default function GestionDocumentaire({ entrees, vue, changerVue, role, libelleRole, surDeconnexion, erreurSession }) {
  const [donnees, setDonnees] = useState(null)
  const [filtre, setFiltre] = useState('')
  const [categorieInitiale, setCategorieInitiale] = useState('')
  const categorieAutorisee = id => role !== 'MANAGER' ||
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
  }, [role, vue])

  const documents = donnees?.documents ?? []
  const actifs = documents.filter(doc => !doc.trashedAt)
  const affiches = actifs.filter(doc => !filtre || doc[filtre])
  const stockage = donnees?.espace ? tailles.format(donnees.espace.octetsConnusUniques / 1e6) + ' connus dans le catalogue' :
    'Mesure indisponible'

  return <CadreAdministration entrees={entrees} vue={vue} changerVue={entree => { setCategorieInitiale(''); changerVue(entree) }} role={libelleRole}
    surDeconnexion={surDeconnexion} stockage={stockage}>
    {erreurSession && <p role="alert">{erreurSession}</p>}
    {vue === 'Utilisateurs' ? <section className="gestion-carte"><GestionComptes role={role} /></section> :
      vue === 'Maintenance' ? <section className="gestion-carte"><p>Les données d’exécution des purges restent à raccorder.</p></section> :
      vue !== 'Tableau de bord' ? <>
        <EditeurDocuments key={vue + categorieInitiale} source={sourceDocuments}
          categories={categories} initialCategorie={categorieInitiale} corbeille={vue === 'Corbeille'}
          autoriserSuppressionAnticipee={role !== 'MANAGER'} />
        {vue === 'Centre de loisirs' && role !== 'MANAGER' && <EcranRubriques />}
      </> :
      !donnees ? <p role="status">Chargement des publications…</p> :
      donnees.documents === null ? <p role="alert">La liste des publications est indisponible.</p> :
      <>
        <div className="gestion-compteurs" aria-label="Publications par statut">{statuts.map(([cle, libelle]) =>
          <button type="button" key={cle} aria-pressed={filtre === cle}
            onClick={() => setFiltre(filtre === cle ? '' : cle)}>{libelle}<strong>{actifs.filter(doc => doc[cle]).length}</strong></button>
        )}</div>
        <div className="gestion-cartes">
          <section className="gestion-carte">
            <h2>Publications à suivre</h2>
            <ListeDocuments documents={affiches.slice(0, 5)} messageVide="Aucune publication dans cette sélection." />
          </section>
          <div>
            <section className="gestion-carte">
              <h2>Actions rapides</h2>
              {[
                ['Ajouter un menu', 'Restauration scolaire', 'restauration.menus'],
                ['Ajouter une fiche d’allergènes', 'Restauration scolaire', 'restauration.allergenes'],
                ['Ajouter un planning', 'Centre de loisirs', 'loisirs.mercredis'],
                ['Actualiser un document', 'Documents administratifs', 'administratif']
              ].filter(([, entree]) => entrees.includes(entree)).map(([nom, entree, categorie]) =>
                <button type="button" key={nom} onClick={() => { setCategorieInitiale(categorie); changerVue(entree) }}>{nom}</button>)}
            </section>
            <section className="gestion-carte"><h2>Nettoyage</h2>
              <p>{documents.length - actifs.length} document(s) en corbeille.</p>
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
