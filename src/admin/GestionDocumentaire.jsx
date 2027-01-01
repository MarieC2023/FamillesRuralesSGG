import IndicateurStockage from './IndicateurStockage.jsx'
import { useEffect, useRef, useState } from 'react'
import { peutVoirCategorie, peutVoirEspace } from '../../shared/espaces-administrables.js'
import ModaleGestion from './ModaleGestion.jsx'
import GestionBenevoles, { BenevolesCorbeille } from './GestionBenevoles.jsx'
import GestionEquipe, { EquipeCorbeille } from './equipe/GestionEquipe.jsx'
import MaintenanceAdmin from './MaintenanceAdmin.jsx'
import CadreAdministration from './CadreAdministration.jsx'
import { alertesMaintenance } from './maintenance.js'
import EtatTechnique from './EtatTechnique.jsx'
import GestionComptes from './GestionComptes.jsx'
import DocumentsAdministratifs from './documents/DocumentsAdministratifs.jsx'
import ContenusPage from './documents/ContenusPage.jsx'
import { titresVisuels } from '../../shared/visuels-documentaires.js'
import EditeurDocuments from './documents/EditeurDocuments.jsx'
import EcranRubriques from './documents/EcranRubriques.jsx'
import Corbeille from './documents/Corbeille.jsx'
import LignesDocuments from './documents/LignesDocuments.jsx'
import SuiviPublications from './documents/SuiviPublications.jsx'
import { bilanCorbeille, correspondAuStatut, filtresDocuments, vuesStatut } from './documents/etatDocuments.js'
import Icone from '@/components/partials/Icone'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { sourceDocuments, sourceRubriques } from './documents/clientDocuments.js'
import { CATEGORIES_DOCUMENTAIRES } from '../../shared/categories-documentaires.js'
import { inscriptionsLoisirs } from '../../shared/espaces-loisirs.js'

const affichageDate = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' })

const actionsJournal = {
  double_authentification_configuree: 'Double authentification configurée',
  mot_de_passe_modifie: 'Mot de passe modifié', compte_cree: 'Compte créé', compte_active: 'Compte activé',
  permissions_modifiees: 'Espaces autorisés modifiés', role_modifie: 'Profil modifié', compte_desactive: 'Compte désactivé', compte_reactive: 'Compte réactivé',
  acces_reinitialise: 'Accès réinitialisés', nom_modifie: 'Nom d’affichage modifié', acces_recupere: 'Accès récupéré'
}
const actionsDocuments = { publier: 'Publication enregistrée', retirer: 'Publication retirée', annuler_programmation: 'Programmation annulée', abandonner_brouillon: 'Brouillon abandonné', mettre_corbeille: 'Document placé en corbeille', restaurer: 'Document restauré', supprimer_definitivement: 'Document définitivement supprimé', recuperer_version: 'Ancienne version récupérée' }
const actionsEquipe = {
  reordonner: 'Ordre des fiches modifié', equipe_creer: 'Fiche créée', equipe_modifier: 'Fiche modifiée',
  equipe_modifier_photo: 'Portrait remplacé', equipe_modifier_visibilite: 'Visibilité modifiée',
  equipe_modifier_photo_visibilite: 'Portrait et visibilité modifiés', equipe_supprimer: 'Fiche placée en corbeille',
  equipe_conserver_masque: 'Contenu conservé dans la fiche masquée', equipe_abandonner_brouillon: 'Brouillon de la fiche abandonné', equipe_publier: 'Brouillon de la fiche publié', equipe_recuperer_version: 'Version de la fiche récupérée', equipe_restaurer: 'Fiche restaurée', equipe_purger: 'Suppression définitive de la fiche demandée'
}
const actionsBenevoles = { benevoles_initialiser: 'Page Bénévoles initialisée', benevoles_enregistrer: 'Brouillon enregistré',
  benevoles_publier: 'Page Bénévoles publiée', benevoles_supprimer: 'Section placée en corbeille',
  benevoles_recuperer: 'Version précédente récupérée', benevoles_restaurer: 'Section restaurée',
  benevoles_purger: 'Entrée de corbeille supprimée', benevoles_image: 'Image mise à jour' }
const libelleActivite = event => event.categorie === 'benevoles' ? actionsBenevoles[event.action] :
  event.categorie === 'equipe' ? actionsEquipe[event.action] : (event.source === 'documents' ? actionsDocuments : actionsJournal)[event.action]
const prefixeVue = { 'Restauration scolaire': 'restauration.', 'Centre de loisirs': 'loisirs.', 'Documents administratifs': 'administratif' }

export default function GestionDocumentaire({ entrees, vue, changerVue, role, espaces, libelleRole, nom, surMotDePasseModifie, surDeconnexion, erreurSession }) {
  const [donnees, setDonnees] = useState(null)
  const [saisieBenevoles, setSaisieBenevoles] = useState(false)
  const [sortieBenevoles, setSortieBenevoles] = useState(null)
  const [visuels, setVisuels] = useState(null)
  const [alertes, setAlertes] = useState(null)
  const revisionLectures = useRef(0)
  const [publicationFermetures, setPublicationFermetures] = useState([])
  const [rubrique, setRubrique] = useState(null)
  const [espacesLoisirs, setEspacesLoisirs] = useState(null)
  const [erreurEspacesLoisirs, setErreurEspacesLoisirs] = useState(false)
  const [visuelsLoisirs, setVisuelsLoisirs] = useState({})
  const [remplacement, setRemplacement] = useState(false)
  const [filtre, setFiltre] = useState('')
  const [tous, setTous] = useState(false)
  const [ajout, setAjout] = useState(false)
  const [espaceLoisirs, setEspaceLoisirs] = useState('Documents')
  const [categorieInitiale, setCategorieInitiale] = useState('')
  const [documentInitial, setDocumentInitial] = useState(null)
  const [relecture, setRelecture] = useState(0)
  const permissionsPersonnalisees = Array.isArray(espaces)
  const journalAutorise = role !== 'MANAGER' || permissionsPersonnalisees
  const benevolesAutorises = entrees.includes('Bénévoles')
  const equipeAutorisee = peutVoirEspace(role, espaces, 'equipe')
  const categorieAutorisee = id => peutVoirCategorie(role, espaces, id) &&
    (!id.startsWith('restauration.') || ['restauration.menus', 'restauration.allergenes', 'restauration.fermetures'].includes(id))
  const categories = Object.fromEntries(Object.entries(CATEGORIES_DOCUMENTAIRES).filter(([id]) =>
    id !== 'loisirs.ponctuel' && (vue === 'Corbeille' || id !== inscriptionsLoisirs) &&
    categorieAutorisee(id) && (vue === 'Corbeille' || id.startsWith(prefixeVue[vue] ?? ''))))
  useEffect(() => {
    let actif = true
    let revision = 0
    async function charger() {
      const requete = ++revision
      const [docs, espace, journal] = await Promise.allSettled([sourceDocuments.lister(), sourceDocuments.stockage(),
        journalAutorise ? sourceDocuments.journal() : Promise.resolve(null)])
      if (actif && requete === revision) setDonnees({
        documents: docs.status === 'fulfilled' ? docs.value : null,
        espace: espace.status === 'fulfilled' ? espace.value : null,
        journal: journal.status === 'fulfilled' ? journal.value : null
      })
    }
    void charger()
    if (vue !== 'Tableau de bord') return () => { actif = false }
    async function siVisible() {
      if (document.visibilityState !== 'visible') return
      const requete = ++revision
      try {
        const documents = await sourceDocuments.lister()
        if (actif && requete === revision) setDonnees(courantes => courantes && { ...courantes, documents })
      } catch {
        // Le prochain contrôle peut relire le catalogue après une indisponibilité passagère.
      }
    }
    const intervalle = setInterval(siVisible, 30_000)
    document.addEventListener('visibilitychange', siVisible)
    return () => {
      actif = false
      clearInterval(intervalle)
      document.removeEventListener('visibilitychange', siVisible)
    }
  }, [journalAutorise, vue, relecture])

  useEffect(() => {
    const controleur = new AbortController()
    const categories = Object.keys(titresVisuels).filter(id => peutVoirCategorie(role, espaces, id))
    Promise.all(categories.map(async categorie => [categorie,
      await sourceDocuments.visuel(categorie, controleur.signal).catch(() => ({ etat: 'indisponible' }))]))
      .then(resultats => { if (!controleur.signal.aborted) setVisuels(Object.fromEntries(resultats)) })
    return () => controleur.abort()
  }, [role, espaces, vue, relecture])

  useEffect(() => {
    const controleur = new AbortController()
    let derniere
    async function actualiser() {
      if (document.visibilityState !== 'visible') return
      derniere?.abort()
      derniere = new AbortController()
      const { signal } = derniere
      const revision = revisionLectures.current
      try {
        const resultat = await sourceDocuments.alertes(signal)
        if (!signal.aborted && revision === revisionLectures.current) setAlertes(resultat)
      } catch {
        if (!signal.aborted && revision === revisionLectures.current) setAlertes(null)
      }
    }
    void actualiser()
    const intervalle = setInterval(actualiser, 30_000)
    document.addEventListener('visibilitychange', actualiser, { signal: controleur.signal })
    return () => { controleur.abort(); derniere?.abort(); clearInterval(intervalle) }
  }, [role, relecture])

  useEffect(() => {
    if (vue !== 'Restauration scolaire') return
    const controleur = new AbortController()
    sourceDocuments.publications('restauration.fermetures', controleur.signal)
      .then(liste => { if (!controleur.signal.aborted) setPublicationFermetures(liste) })
      .catch(() => { if (!controleur.signal.aborted) setPublicationFermetures(null) })
    return () => controleur.abort()
  }, [vue, relecture])

  useEffect(() => {
    if (vue !== 'Centre de loisirs') return
    const controleur = new AbortController()
    const { signal } = controleur
    sourceRubriques.lire().then(donnees => {
      if (!signal.aborted) {
        setEspacesLoisirs(donnees.espaces)
        setErreurEspacesLoisirs(false)
      }
    }).catch(() => { if (!signal.aborted) setErreurEspacesLoisirs(true) })
    Promise.allSettled([sourceDocuments.emplacement('loisirs', signal), sourceDocuments.publications('loisirs.camps', signal),
      sourceDocuments.publications('loisirs.inscriptions', signal)]).then(([espaces, camps, inscriptions]) => {
      if (!signal.aborted) setVisuelsLoisirs({ ...Object.fromEntries((espaces.value?.rubriques ?? []).map(r => [r.id, r.publications])),
        'loisirs.camps': camps.value ?? [], 'loisirs.inscriptions': inscriptions.value ?? [] })
    })
    return () => controleur.abort()
  }, [vue, relecture, espaceLoisirs])

  function ajouter(categorie, destination = null) {
    setRubrique(destination)
    setRemplacement(false)
    setDocumentInitial(null)
    setCategorieInitiale(categorie)
    setAjout(true)
  }

  const actualiserDocuments = () => setRelecture(valeur => valeur + 1)
  const documents = donnees?.documents ?? []
  const actifs = documents.filter(doc => !doc.trashedAt)
  const documentsParId = new Map(documents.map(doc => [doc.id, doc]))
  const activites = donnees?.journal?.journal.filter(event => libelleActivite(event)).slice(0, 5) ?? []
  const historiques = Object.entries(visuels ?? {}).filter(([, visuel]) => visuel.etat === 'historique')
    .map(([category]) => ({ id: 'historique-' + category, category, title: titresVisuels[category], historique: true, publie: true }))
  const suivis = [...actifs, ...historiques]
  const affiches = suivis.filter(doc => correspondAuStatut(doc, filtre) && (filtre || doc.publie || doc.programme || !doc.expire && !doc.retire))
  const corbeille = bilanCorbeille(documents)
  const notifications = actifs.filter(doc => doc.verificationARevoir)
  function sujetAlerte(alerte) {
    if (alerte.titre) return alerte.titre
    const doc = documentsParId.get(alerte.documentId)
    if (!doc) return null
    if (alerte.type === 'programmation') return doc.titreProgramme ?? doc.titrePublie ?? doc.title
    if (alerte.type.startsWith('expiration')) return doc.publicationExpiree?.title ?? doc.titrePublie ?? doc.title
    return doc.titrePublie ?? doc.publicationExpiree?.title ?? doc.title
  }
  function ouvrirAlerte(alerte) {
    const doc = actifs.find(document => document.id === alerte.documentId)
    if (!doc) return false
    ouvrirDocument(doc)
    return true
  }
  async function marquerLues(ids) {
    try {
      for (let debut = 0; debut < ids.length; debut += 32) {
        const lot = ids.slice(debut, debut + 32)
        await sourceDocuments.marquerLues(lot)
        revisionLectures.current += 1
        setAlertes(actuelles => actuelles?.filter(alerte => !lot.includes(alerte.id)) ?? null)
      }
    } finally { actualiserDocuments() }
  }
  function ouvrirDocument(doc) {
    const entree = Object.keys(prefixeVue).find(nom => doc.category.startsWith(prefixeVue[nom]))
    if (!entrees.includes(entree)) return
    setRubrique(null)
    setRemplacement(Boolean(doc.historique))
    setCategorieInitiale('')
    setAjout(Boolean(doc.historique))
    if (doc.historique) setCategorieInitiale(doc.category)
    setEspaceLoisirs('Documents')
    setDocumentInitial(doc.historique ? null : doc)
    changerVue(entree)
  }
  const stockage = <IndicateurStockage octets={donnees?.espace?.octetsConnusUniques}
    budget={donnees?.espace?.budget?.budgetOctets} seuils={donnees?.espace?.budget?.seuils}
    portee={donnees?.espace?.globale ? 'Catalogue complet, portraits compris' : 'Périmètre autorisé, hors portraits de l’équipe'} />

  function demanderSortie(action) {
    if (vue === 'Bénévoles' && saisieBenevoles) setSortieBenevoles(() => action)
    else action()
  }
  return <CadreAdministration entrees={entrees} vue={vue} changerVue={entree => {
    if (entree === vue) return
    demanderSortie(() => {
      setCategorieInitiale(''); setAjout(false); setEspaceLoisirs('Documents'); setDocumentInitial(null); setRubrique(null); setRemplacement(false)
      changerVue(entree)
    })
  }} role={libelleRole}
    nom={nom} roleTechnique={role === 'SUPER_ADMIN'} surMotDePasseModifie={surMotDePasseModifie}
    alertesTechniques={role === 'SUPER_ADMIN' && donnees ? alertesMaintenance(donnees) : []}
    notifications={donnees?.documents ? notifications : null} ouvrirDocument={ouvrirDocument}
    alertes={alertes} ouvrirAlerte={ouvrirAlerte} sujetAlerte={sujetAlerte} marquerLues={marquerLues}
    rafraichirNotifications={() => setRelecture(valeur => valeur + 1)}
    surDeconnexion={() => demanderSortie(surDeconnexion)} stockage={stockage}>
    {sortieBenevoles && <ModaleGestion titre="Abandonner les modifications ?" fermer={() => setSortieBenevoles(null)}>
      <p>Les modifications non enregistrées de la page Bénévoles seront perdues.</p>
      <div className="gestion-pied-modale">
        <button type="button" className="gestion-neutre" onClick={() => setSortieBenevoles(null)}>Reprendre la saisie</button>
        <ActionPrincipale onClick={() => { setSortieBenevoles(null); sortieBenevoles() }}>Abandonner les modifications</ActionPrincipale>
      </div>
    </ModaleGestion>}
    {erreurSession && <p role="alert">{erreurSession}</p>}
    {vue === 'Utilisateurs' ? <GestionComptes role={role} permissionsPersonnalisees={permissionsPersonnalisees} /> :
      vue === 'Maintenance' && role === 'SUPER_ADMIN' ? <MaintenanceAdmin journal={donnees?.journal} /> :
      vue === 'Bénévoles' && benevolesAutorises ? <GestionBenevoles actualiser={actualiserDocuments} signalerSaisie={setSaisieBenevoles} /> :
      vue === 'Équipe salariée' && equipeAutorisee ? <GestionEquipe autorise={equipeAutorisee} /> :
      vue === 'Corbeille' ? (!donnees ? <p role="status">Chargement de la corbeille…</p> :
        !donnees.documents ? <p role="alert">La corbeille est indisponible.</p> :
          <>
            <Corbeille documents={documents.filter(doc => doc.trashedAt && !doc.suppressionConfirmee)} direction={role !== 'MANAGER'} role={role} actualiser={() => setRelecture(relecture + 1)} />
            {benevolesAutorises && <BenevolesCorbeille direction={role !== 'MANAGER'} actualiser={actualiserDocuments} />}
            {equipeAutorisee && <EquipeCorbeille autorise={equipeAutorisee} direction={role !== 'MANAGER'} actualiser={() => setRelecture(valeur => valeur + 1)} />}
          </>) :
      vue !== 'Tableau de bord' ? <>
        {(vue === 'Restauration scolaire' || vue === 'Centre de loisirs') &&
          <ContenusPage categories={categories} documents={documents} visuels={visuels} ajouter={ajouter} ouvrir={ouvrirDocument}
            actualiser={actualiserDocuments}
            fermetures={publicationFermetures} visuelsLoisirs={visuelsLoisirs} espaces={vue === 'Centre de loisirs' ? espacesLoisirs ?? [] : null}
            avancé={vue === 'Centre de loisirs' && <>
              <ActionPrincipale onClick={() => setEspaceLoisirs('Creation')}>Ajouter un nouvel espace</ActionPrincipale>
              <button type="button" onClick={() => setEspaceLoisirs('Rubriques')}>Gérer les espaces</button>
            </>} />}
        {vue === 'Centre de loisirs' && (erreurEspacesLoisirs ? <p role="alert">La liste des espaces est indisponible.</p> :
          !espacesLoisirs && <p role="status">Chargement des espaces…</p>)}
        {vue === 'Documents administratifs' && (!donnees ?
          <p role="status">Chargement des documents administratifs…</p> : !donnees.documents ?
          <p role="alert">Les documents administratifs sont indisponibles.</p> :
          <><ActionPrincipale className="mb-3" onClick={() => ajouter('administratif')}>Ajouter un document</ActionPrincipale>
            <DocumentsAdministratifs documents={documents} ouvrir={ouvrirDocument} />
            {documents.some(doc => doc.slot && !doc.trashedAt && (doc.programme || doc.brouillonDistinct && !doc.expire && !doc.retire)) &&
              <section className="gestion-carte" aria-label="Suivi des documents à emplacement fixe">
                <h2>Suivi des documents à emplacement fixe</h2>
                <SuiviPublications documents={documents.filter(doc => doc.slot && !doc.trashedAt)}
                  ouvrir={ouvrirDocument} />
              </section>}
            <section className="gestion-carte" aria-label="Documents administratifs complémentaires">
              <h2>Documents complémentaires</h2>
              <LignesDocuments documents={documents.filter(doc => doc.category === 'administratif' && !doc.slot && doc.publie && !doc.trashedAt)}
                ouvrir={ouvrirDocument} vue="publie" vide="Aucun document complémentaire en ligne." />
              <SuiviPublications documents={documents.filter(doc => doc.category === 'administratif' && !doc.slot && !doc.trashedAt)}
                ouvrir={ouvrirDocument} />
            </section></>)}
        {(documentInitial || ajout) && espaceLoisirs === 'Documents' && <EditeurDocuments key={vue + categorieInitiale + ajout + (documentInitial?.id ?? '')} source={sourceDocuments}
          categories={rubrique ? { ...categories, 'loisirs.ponctuel': 'Espace du centre de loisirs' } :
            documentInitial && !Object.hasOwn(categories, documentInitial.category) ?
              { ...categories, [documentInitial.category]: CATEGORIES_DOCUMENTAIRES[documentInitial.category] } : categories}
          rubrique={rubrique} remplacement={remplacement} initialCategorie={categorieInitiale} ajout={ajout} documentInitial={documentInitial} enModale
          retour={() => { setDocumentInitial(null); setAjout(false); setRelecture(valeur => valeur + 1) }} />}
        {vue === 'Centre de loisirs' && espaceLoisirs !== 'Documents' &&
          <EcranRubriques key={espaceLoisirs} creation={espaceLoisirs === 'Creation'}
            fermer={() => setEspaceLoisirs('Documents')} actualiser={actualiserDocuments}
            ajouterDocument={id => { ajouter('loisirs.ponctuel', id); setEspaceLoisirs('Documents') }} />}
      </> :
      !donnees ? <p role="status">Chargement des publications…</p> :
      donnees.documents === null ? <p role="alert">La liste des publications est indisponible.</p> :
      <>
        {role === 'SUPER_ADMIN' ? <EtatTechnique donnees={donnees} stockage={stockage} ouvrirMaintenance={() => changerVue('Maintenance')} /> :
          <section className="gestion-carte"><h2>Stockage documentaire</h2>{stockage}</section>}
        <h2 className="gestion-section-titre">Publications</h2>
        <div className="gestion-compteurs" aria-label="Publications par statut">{filtresDocuments.map(([cle, libelle, icone]) =>
          <button type="button" key={cle} data-statut={cle} aria-pressed={filtre === cle}
            onClick={() => { setFiltre(filtre === cle ? '' : cle); setTous(false) }}><Icone nom={icone} /> {libelle}<strong>{suivis.filter(doc => correspondAuStatut(doc, cle)).length}</strong></button>
        )}</div>
        <div className="gestion-cartes gestion-dashboard">
          <section className="gestion-carte">
            <h2>{vuesStatut[filtre].titre}</h2>
            {!affiches.length && <p>{vuesStatut[filtre].vide}</p>}
            {Object.entries(prefixeVue).map(([espace, prefixe]) => {
              const groupe = affiches.filter(doc => doc.category.startsWith(prefixe))
              const lignes = tous ? groupe : groupe.slice(0, 3)
              return lignes.length > 0 && <section key={espace} className="mb-3">
                <h3 className="h5">{espace}</h3>
                <LignesDocuments documents={lignes} ouvrir={ouvrirDocument} vue={filtre === 'expire' ? 'expire' : undefined} />
              </section>
            })}
            {Object.values(prefixeVue).some(prefixe => affiches.filter(doc => doc.category.startsWith(prefixe)).length > 3) && <button type="button" aria-expanded={tous} onClick={() => setTous(!tous)}>
              {tous ? 'Afficher le résumé' : 'Afficher les ' + affiches.length + ' résultats'}</button>}
          </section>
          <div>
            <section className="gestion-carte gestion-actions">
              <h2>Actions rapides</h2>
              {[
                ['Ajouter un menu', 'Restauration scolaire', 'restauration.menus'],
                ['Ajouter une fiche d’allergènes', 'Restauration scolaire', 'restauration.allergenes'],
                ['Ajouter un planning', 'Centre de loisirs', 'loisirs.vacances'],
                ['Actualiser un document', 'Documents administratifs', ''],
                ['Modifier la page Bénévoles', 'Bénévoles', '']
              ].filter(([, entree]) => entrees.includes(entree)).map(([nom, entree, categorie]) =>
                <ActionPrincipale key={nom} onClick={() => {
                  const courant = categorie && actifs.find(doc => doc.category === categorie && !doc.emplacements && (doc.publie || doc.programme))
                  setEspaceLoisirs('Documents')
                  if (courant) ouvrirDocument(courant)
                  else if (categorie) { ajouter(categorie); changerVue(entree) }
                  else { setDocumentInitial(null); setAjout(false); setRubrique(null); changerVue(entree) }
                }}>
                  <Icone nom={categorie ? 'plus' : 'fichier'} />{nom}</ActionPrincipale>)}
            </section>
            <section className="gestion-carte"><h2>Nettoyage</h2>
              <p>{!corbeille.recuperables && !corbeille.enAttente ? 'La corbeille documentaire est vide.' :
                corbeille.recuperables + corbeille.enAttente === 1 ? '1 document dans la corbeille.' :
                  (corbeille.recuperables + corbeille.enAttente) + ' documents dans la corbeille.'}</p>
              <p>{donnees.espace?.nettoyage?.status === 'echec' ? 'Le dernier nettoyage a échoué.' :
                !donnees.espace?.nettoyage ? 'Dernier nettoyage non renseigné.' : 'Dernier passage enregistré.'}</p>
              <button type="button" onClick={() => changerVue('Corbeille')}>Voir la corbeille</button>
            </section>
          </div>
        </div>
        {journalAutorise && <section className="gestion-carte">
          <h2>Dernières activités</h2>
          {donnees.journal === null ? <p>Journal indisponible.</p> :
            activites.length ? <ul className="gestion-liste">{activites.map(event => {
              const cible = documents.find(doc => doc.id === event.cible)
              return <li key={event.source + ':' + event.id}><span>{libelleActivite(event)}
                {cible && <> · {cible.title}</>}{event.categorie && <> · {event.categorie === 'equipe' ? 'Équipe salariée' : event.categorie === 'benevoles' ? 'Bénévoles' : CATEGORIES_DOCUMENTAIRES[event.categorie]}</>}</span>
                <time dateTime={event.at}>{affichageDate.format(new Date(event.at))}</time></li>
            })}</ul> : <p>Aucune activité récente à afficher.</p>}
        </section>}
      </>}
  </CadreAdministration>
}
