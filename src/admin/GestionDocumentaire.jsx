import { useEffect, useState } from 'react'
import CadreAdministration from './CadreAdministration.jsx'
import { appelComptes } from './client.js'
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

function Comptes() {
  const [comptes, setComptes] = useState({})
  useEffect(() => {
    const controleur = new AbortController()
    appelComptes('', { signal: controleur.signal })
      .then(reponse => { if (!controleur.signal.aborted) setComptes(reponse) })
      .catch(() => { if (!controleur.signal.aborted) setComptes({ indisponible: true }) })
    return () => controleur.abort()
  }, [])
  if (comptes.indisponible) return <p role="alert">La liste des utilisateurs est indisponible.</p>
  if (!comptes.comptes) return <p role="status">Chargement des utilisateurs…</p>
  if (!comptes.comptes.length) return <p>Aucun utilisateur dans ton périmètre.</p>
  return <ul className="gestion-liste">{comptes.comptes.map(compte => <li key={compte.id}>
    <strong>{compte.nom ?? compte.identifiant}</strong><span>{compte.role} · {compte.etat}</span>
  </li>)}</ul>
}

export default function GestionDocumentaire({ entrees, vue, changerVue, role, libelleRole, surDeconnexion, erreurSession }) {
  const [donnees, setDonnees] = useState(null)
  const [filtre, setFiltre] = useState('')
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
  }, [role])

  const documents = donnees?.documents ?? []
  const actifs = documents.filter(doc => !doc.trashedAt)
  const affiches = actifs.filter(doc => !filtre || doc[filtre])
  const stockage = donnees?.espace ? tailles.format(donnees.espace.octetsConnusUniques / 1e6) + ' connus dans le catalogue' :
    'Mesure indisponible'
  const tableau = vue === 'Tableau de bord'

  return <CadreAdministration entrees={entrees} vue={vue} changerVue={changerVue} role={libelleRole}
    surDeconnexion={surDeconnexion} stockage={stockage}>
    {erreurSession && <p role="alert">{erreurSession}</p>}
    {vue === 'Utilisateurs' ? <section className="gestion-carte"><Comptes /></section> :
      vue === 'Maintenance' ? <section className="gestion-carte"><p>Les données d’exécution des purges restent à raccorder.</p></section> :
      !donnees ? <p role="status">Chargement des publications…</p> :
      donnees.documents === null ? <p role="alert">La liste des publications est indisponible.</p> :
      tableau ? <>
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
              {entrees.filter(entree => Object.hasOwn(prefixeVue, entree)).map(entree =>
                <button type="button" key={entree} onClick={() => changerVue(entree)}>Voir {entree.toLowerCase()}</button>)}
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
      </> : <section className="gestion-carte">
        <ListeDocuments documents={vue === 'Corbeille' ? documents.filter(doc => doc.trashedAt) :
          actifs.filter(doc => doc.category.startsWith(prefixeVue[vue]))} messageVide="Aucun document dans cet espace." />
      </section>}
  </CadreAdministration>
}
