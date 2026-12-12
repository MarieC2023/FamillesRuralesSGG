import { useEffect, useRef, useState } from 'react'
import './documents.css'
import PublicationDocument from './PublicationDocument.jsx'
import OrdreDocuments from './OrdreDocuments.jsx'
import { EMPLACEMENTS, OCTETS_MAX, TYPES_FICHIER } from '../../../server/documents/referentiel.js'

const vide = { id: null, version: null, title: '', altText: '', category: '' }
const pourRecherche = texte => texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr')

export default function EditeurDocuments({ source, categories, initialCategorie = '', corbeille = false, autoriserSuppressionAnticipee = false }) {
  const [documents, setDocuments] = useState([])
  const [recherche, setRecherche] = useState('')
  const [filtreCategorie, setFiltreCategorie] = useState('')
  const [filtreEtat, setFiltreEtat] = useState(corbeille ? 'corbeille' : 'actifs')
  const [brouillon, setBrouillon] = useState({ ...vide, category: initialCategorie })
  const [apercu, setApercu] = useState(null)
  const [anciennesVersions, setAnciennesVersions] = useState(null)
  const [etat, setEtat] = useState('chargement')
  const [message, setMessage] = useState('')
  const [operation, setOperation] = useState(null)
  const [depot, setDepot] = useState(null)
  const [actionEnAttente, setActionEnAttente] = useState(null)
  const titre = useRef(null)

  useEffect(() => {
    let present = true
    source.lister().then(resultat => {
      if (!present) return
      setDocuments(resultat)
      setEtat('pret')
    }).catch(() => {
      if (present) setEtat('erreur_liste')
    })
    return () => { present = false }
  }, [source])

  function ouvrir(document = { ...vide, category: initialCategorie }) {
    setDepot(null)
    setActionEnAttente(null)
    setBrouillon({ ...document })
    setAnciennesVersions(null)
    setApercu(null)
    setMessage('')
    setOperation(null)
    setEtat('pret')
    titre.current?.focus()
  }

  function changer(champ, valeur) {
    setBrouillon(ancien => ({ ...ancien, [champ]: valeur }))
    setApercu(null)
    setOperation(null)
  }

  async function recharger(conserverSaisie) {
    setEtat('chargement')
    setMessage('')
    try {
      const nouvelleListe = await source.lister()
      setDocuments(nouvelleListe)
      if (conserverSaisie) {
        const version = nouvelleListe.find(document => document.id === brouillon.id)
        if (!version) {
          setEtat('conflit')
          setMessage('Le document a disparu. La saisie est toujours disponible.')
          return
        }
        setBrouillon(ancien => ({ ...ancien, version: version.version }))
        setOperation(null)
        setMessage('Version récente chargée. Vérifie ta saisie avant de l’enregistrer.')
      }
      setEtat('pret')
    } catch {
      setEtat(conserverSaisie ? 'conflit' : 'erreur_liste')
      setMessage('Impossible de recharger les documents.')
    }
  }

  async function enregistrer(evenement) {
    evenement.preventDefault()
    const nouvelleOperation = operation ?? source.creerOperation(brouillon)
    setOperation(nouvelleOperation)
    setEtat('enregistrement')
    setMessage('')
    try {
      const resultat = await source.enregistrer(brouillon, nouvelleOperation)
      setBrouillon(resultat)
      setDocuments(anciens => anciens.some(document => document.id === resultat.id)
        ? anciens.map(document => document.id === resultat.id ? resultat :
          document.category === resultat.category ? { ...document, categoryRevision: resultat.categoryRevision } : document)
        : [...anciens.map(document => document.category === resultat.category
          ? { ...document, categoryRevision: resultat.categoryRevision } : document), resultat])
      setOperation(null)
      setEtat('pret')
      setMessage('Brouillon enregistré.')
    } catch (erreur) {
      if (erreur?.code === 'CONFLIT_VERSION') {
        setEtat('conflit')
        setMessage('Ce document a changé. Ta saisie a été conservée.')
      } else {
        setEtat('incertain')
        setMessage('Enregistrement non confirmé. Vérifie la même demande avant de modifier la saisie.')
      }
    }
  }

  async function previsualiser() {
    setEtat('previsualisation')
    setApercu(null)
    setMessage('')
    try {
      setApercu(await source.previsualiser(brouillon))
      setEtat('pret')
    } catch {
      setEtat('erreur')
      setMessage('Prévisualisation indisponible.')
    }
  }

  function actualiser(document) {
    setBrouillon(document)
    setDocuments(anciens => anciens.map(ancien => ancien.id === document.id ? document :
      ancien.category === document.category ? { ...ancien, categoryRevision: document.categoryRevision } : ancien))
  }

  function choisirFichier(evenement) {
    const fichier = evenement.target.files[0]
    setDepot(null)
    setMessage('')
    if (!fichier) return
    if (fichier.size < 1 || fichier.size > OCTETS_MAX || (fichier.type && !TYPES_FICHIER.includes(fichier.type))) {
      evenement.target.value = ''
      setEtat('erreur')
      setMessage('Choisis un PDF, JPEG, PNG ou WebP non vide de 4 Mo maximum.')
      return
    }
    setEtat('pret')
    setDepot({ fichier })
  }

  async function envoyerFichier(evenement) {
    evenement.preventDefault()
    if (!depot?.fichier) return
    const formulaire = evenement.currentTarget
    const demande = depot.operation ?? source.creerOperation(brouillon)
    setEtat('enregistrement')
    setMessage('')
    try {
      actualiser(await source.deposer(brouillon, depot.fichier, demande, Boolean(depot.operation)))
      formulaire.reset()
      setEtat('pret')
      setMessage('Fichier rattaché.')
    } catch (echec) {
      const definitif = echec.statut >= 400 && echec.statut < 500
      setDepot(definitif ? null : { ...depot, operation: demande })
      setEtat(echec.code === 'CONFLIT_VERSION' ? 'conflit' : 'erreur')
      setMessage(definitif ? 'Le fichier a été refusé.' : 'Le dépôt reste à vérifier par lecture.')
    }
  }

  async function agir(action, options = {}) {
    const demande = actionEnAttente ?? { commande: { action, documentId: brouillon.id, version: brouillon.version, ...options },
      operation: source.creerOperation(brouillon) }
    setEtat('enregistrement')
    setMessage('')
    try {
      actualiser(await source.publier(demande.commande, demande.operation))
      setActionEnAttente(null)
      setEtat('pret')
      setMessage('Action enregistrée.')
      setAnciennesVersions(null)
    } catch (echec) {
      const definitif = echec.statut >= 400 && echec.statut < 500
      setActionEnAttente(definitif ? null : demande)
      setEtat(echec.code === 'CONFLIT_VERSION' ? 'conflit' : 'erreur')
      setMessage(definitif ? 'Action refusée.' : 'Action à vérifier.')
    }
  }

  const occupe = ['chargement', 'enregistrement', 'previsualisation'].includes(etat)
  const incertain = etat === 'incertain' || Boolean(depot?.operation) || Boolean(actionEnAttente)
  const erreur = ['erreur', 'erreur_liste', 'conflit', 'incertain'].includes(etat)
  const visibles = documents.filter(document => {
    const correspondEtat = filtreEtat === 'corbeille' ? Boolean(document.trashedAt) : !document.trashedAt
    return Object.hasOwn(categories, document.category) && correspondEtat && (!filtreCategorie || document.category === filtreCategorie) &&
      pourRecherche(document.title).includes(pourRecherche(recherche.trim()))
  })
  const liste = etat === 'erreur_liste' ? 'La liste est indisponible.' :
    filtreEtat === 'corbeille' ? 'Aucun document dans la corbeille pour cette recherche.' : 'Aucun document ne correspond.'

  return (
    <section id="gestion-documentaire" className="atelier-documents container py-4" aria-labelledby="titre-gestion-documentaire">
      <header className="mb-4">
        <h2 id="titre-gestion-documentaire" className="mb-2">Gestion des documents</h2>
      </header>
      {occupe && <p role="status">{etat === 'chargement' ? 'Chargement des documents.' :
        etat === 'enregistrement' ? 'Enregistrement en cours.' : 'Préparation de l’aperçu.'}</p>}
      {message && <p role={erreur ? 'alert' : 'status'}>{message}</p>}
      <div className="row g-4">
        <section className="col-12 col-md-5" aria-labelledby="titre-liste">
          <h2 id="titre-liste" className="h4">Documents</h2>
          <button type="button" className="btn btn-outline-dark mb-3" disabled={occupe || incertain} onClick={() => ouvrir()}>
            Ajouter un document
          </button>
          <div className="mb-3">
            <label htmlFor="recherche-documents" className="form-label">Rechercher un document</label>
            <input id="recherche-documents" className="form-control mb-2" type="search" value={recherche}
              onChange={event => setRecherche(event.target.value)} />
            <label htmlFor="filtrer-categorie" className="form-label">Catégorie</label>
            <select id="filtrer-categorie" className="form-select mb-2" value={filtreCategorie}
              onChange={event => setFiltreCategorie(event.target.value)}>
              <option value="">Toutes les catégories autorisées</option>
              {Object.entries(categories).map(([id, libelle]) => <option key={id} value={id}>{libelle}</option>)}
            </select>
            <label htmlFor="filtrer-etat" className="form-label">Afficher</label>
            <select id="filtrer-etat" className="form-select" value={filtreEtat}
              onChange={event => setFiltreEtat(event.target.value)}>
              <option value="actifs">Documents en cours</option>
              <option value="corbeille">Corbeille</option>
            </select>
          </div>
          {!occupe && <p role="status">{visibles.length ? visibles.length + ' document(s)' : liste}</p>}
          {etat === 'erreur_liste' && <button type="button" className="btn btn-link" onClick={() => recharger(false)}>Réessayer</button>}
          <ul className="list-group">
            {visibles.map(document => (
              <li className="list-group-item" key={document.id}>
                <button type="button" className="btn btn-link text-start p-0" disabled={occupe || incertain}
                  onClick={() => ouvrir(document)}>{document.title}</button>
              </li>
            ))}
          </ul>
          {source.reordonner && brouillon.category && <OrdreDocuments key={brouillon.category} categorie={brouillon.category}
            documents={documents} source={source} confirmer={setDocuments} desactive={occupe || incertain || etat === 'conflit'} />}
        </section>

        <section className="col-12 col-md-7" aria-labelledby="titre-edition">
          <h2 id="titre-edition" className="h4">{brouillon.id ? 'Modifier le brouillon' : 'Créer un brouillon'}</h2>
          <form onSubmit={enregistrer}>
            <fieldset disabled={occupe || incertain || Boolean(brouillon.trashedAt)}>
              <label className="form-label" htmlFor="document-titre">Titre</label>
              <input ref={titre} className="form-control mb-3" id="document-titre" required value={brouillon.title}
                onChange={event => changer('title', event.target.value)} />
              <label className="form-label" htmlFor="document-categorie">Catégorie</label>
              <select className="form-select mb-3" id="document-categorie" required value={brouillon.category}
                disabled={Boolean(brouillon.id)} onChange={event => { changer('category', event.target.value); changer('slot', null) }}>
                <option value="">Choisir une catégorie</option>
                {Object.entries(categories).map(([id, libelle]) => <option value={id} key={id}>{libelle}</option>)}
              </select>
              {!brouillon.id && brouillon.category === 'administratif' && <>
                <label className="form-label" htmlFor="document-alias">Emplacement historique</label>
                <select id="document-alias" className="form-select mb-3" value={brouillon.slot || ''}
                  onChange={event => changer('slot', event.target.value || null)}>
                  <option value="">Aucun emplacement historique</option>
                  {Object.entries(EMPLACEMENTS).map(([id, nom]) => <option value={id} key={id}>{nom}</option>)}
                </select>
              </>}
              <label className="form-label" htmlFor="document-alternative">Alternative textuelle</label>
              <input className="form-control mb-3" id="document-alternative" value={brouillon.altText ?? ''}
                onChange={event => changer('altText', event.target.value)} />
              <div className="d-flex flex-wrap gap-2">
                <button className="btn atelier-documents-action" type="submit" disabled={etat === 'conflit'}>Enregistrer</button>
                <button className="btn btn-outline-dark" type="button" disabled={etat === 'conflit' || !brouillon.id || !brouillon.avecBrouillon}
                  onClick={previsualiser}>Prévisualiser</button>
                {etat === 'conflit' && <button className="btn btn-outline-dark" type="button"
                  onClick={() => recharger(true)}>Recharger la version</button>}
              </div>
            </fieldset>
            {etat === 'incertain' && <button className="btn btn-outline-dark mt-2" type="submit">Vérifier l’enregistrement</button>}
          </form>
          {brouillon.id && !brouillon.trashedAt && source.deposer && <form className="mt-4" onSubmit={envoyerFichier}
            onReset={() => { setDepot(null); setMessage('') }}>
            <label htmlFor="document-fichier" className="form-label">Fichier à déposer ou à remplacer</label>
            <input id="document-fichier" className="form-control mb-2" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp"
              disabled={occupe || incertain || etat === 'conflit'}
              onChange={choisirFichier} />
            {depot?.fichier && <p role="status">{depot.fichier.name} · {new Intl.NumberFormat('fr-FR').format(depot.fichier.size)} octets</p>}
            {etat === 'enregistrement' && depot?.fichier && <progress aria-label="Traitement du fichier" />}
            <button type="submit" className="btn btn-outline-dark" disabled={occupe || !depot?.fichier || Boolean(actionEnAttente)}>
              {depot?.operation ? 'Vérifier le dépôt' : 'Déposer le fichier'}
            </button>
            {depot?.fichier && !depot.operation && <button type="reset" className="btn btn-link" disabled={occupe}>
              Annuler la sélection
            </button>}
          </form>}
          {brouillon.trashedAt && <p role="status">{brouillon.publicationRetablie
            ? 'La restauration peut remettre ce document en ligne immédiatement.'
            : 'Aux dates actuelles, la restauration ne rendra pas ce document public.'}</p>}
          {brouillon.id && source.publier && <div className="d-flex flex-wrap gap-2 mt-4">
            {actionEnAttente ? <button type="button" className="btn btn-outline-dark" disabled={occupe} onClick={() => agir()}>
              Vérifier l’action
            </button> : (brouillon.trashedAt ? [['restaurer', 'Restaurer']] : [
              ['retirer', 'Retirer de la publication'], ['annuler_programmation', 'Annuler la programmation'],
              ['mettre_corbeille', 'Placer en corbeille']
            ].filter(([action]) => action === 'mettre_corbeille' ||
              action === 'retirer' && (brouillon.publie || brouillon.programme) ||
              action === 'annuler_programmation' && brouillon.programme)).map(([action, libelle]) => <button key={action} type="button" className="btn btn-outline-dark"
              disabled={occupe || incertain || etat === 'conflit'} onClick={() => agir(action)}>{libelle}</button>)}
          </div>}
          {brouillon.id && !brouillon.trashedAt && brouillon.avecFichier && typeof source.publier === 'function' &&
            <PublicationDocument key={brouillon.id} document={brouillon} source={source} desactive={occupe || incertain || etat === 'conflit'}
              confirmer={document => {
                setDocuments(anciens => anciens.map(ancien => ancien.id === document.id ? document :
      ancien.category === document.category ? { ...ancien, categoryRevision: document.categoryRevision } : ancien))
                setBrouillon(ancien => ancien.id === document.id ? document : ancien)
                setMessage('Publication enregistrée.')
              }} />}
          {brouillon.id && !brouillon.trashedAt && <div className="mt-3 d-flex flex-wrap gap-2">
            {brouillon.verificationARevoir && <button type="button" disabled={occupe || incertain || etat === 'conflit'}
              onClick={() => agir('confirmer_validite')}>Confirmer la validité</button>}
            {source.versions && <button type="button" disabled={occupe || incertain || etat === 'conflit'} onClick={async () => {
              try { setAnciennesVersions(await source.versions(brouillon)) }
              catch { setMessage('Les anciennes versions sont indisponibles.'); setEtat('erreur') }
            }}>Afficher les anciennes versions</button>}
          </div>}
          {brouillon.trashedAt && autoriserSuppressionAnticipee && !brouillon.purgeAnticipee && <button className="mt-3" type="button"
            disabled={occupe || incertain || etat === 'conflit'} onClick={() => {
              if (window.confirm('Confirmer la suppression définitive et renoncer à la restauration ?')) {
                agir('supprimer_definitivement', { confirmer: true })
              }
            }}>Demander la suppression définitive</button>}
          {anciennesVersions && <section className="mt-3">
            <h3 className="h5">Versions récupérables</h3>
            {anciennesVersions.length ? <ul>{anciennesVersions.map(version => <li key={version.id}>{version.title}{' '}
              <button type="button" disabled={occupe || incertain || etat === 'conflit'} onClick={() => {
                if (!brouillon.brouillonDistinct || window.confirm('Remplacer le brouillon en cours par cette version ?')) {
                  agir('recuperer_version', { versionSource: version.id, remplacerBrouillon: Boolean(brouillon.brouillonDistinct) })
                }
              }}>Récupérer en brouillon</button></li>)}</ul> : <p>Aucune ancienne version récupérable.</p>}
          </section>}
          {apercu && <section className="atelier-documents-apercu mt-4" aria-label="Aperçu du brouillon">
            <h3 className="h5">{apercu.title}</h3>
            <p>{apercu.category}</p>
            {apercu.altText && <p>{apercu.altText}</p>}
            {apercu.href && (apercu.mediaType === 'application/pdf'
              ? <a href={apercu.href} download>Télécharger le PDF du brouillon</a>
              : <img src={apercu.href} alt={apercu.altText} className="img-fluid" />)}
          </section>}
        </section>
      </div>
    </section>
  )
}
