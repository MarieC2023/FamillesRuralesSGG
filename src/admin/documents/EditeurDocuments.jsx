import { useEffect, useRef, useState } from 'react'
import ModaleGestion from '../ModaleGestion.jsx'
import { pagesAdministratives } from '../../../shared/emplacements-administratifs.js'
import './documents.css'
import { instantsParis } from '../../../server/documents/dates.js'
import PlanningCarrousel from '@/components/partials/PlanningCarrousel'
import ApercuPage from './ApercuPage.jsx'
import CompositionLocale from './CompositionLocale.jsx'
import { titresVisuels } from '../../../shared/visuels-documentaires.js'
import { CartesPubliques } from '@/components/partials/ProjectionsCatalogue'
import OrdreDocuments from './OrdreDocuments.jsx'
import { ActionPrincipale } from '@/components/partials/Buttons'
import LignesDocuments from './LignesDocuments.jsx'
import { correspondAuStatut, filtresDocuments } from './etatDocuments.js'
import { documentAdministratifPermanent, EMPLACEMENTS, OCTETS_MAX, TYPES_FICHIER } from '../../../server/documents/referentiel.js'

const vide = { id: null, version: null, title: '', altText: '', category: '' }
const pourRecherche = texte => texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr')

export default function EditeurDocuments({ source, categories, initialCategorie = '', ajout = false, documentInitial = null, retour, enModale = false }) {
  const [documents, setDocuments] = useState([])
  const [recherche, setRecherche] = useState('')
  const [filtreCategorie, setFiltreCategorie] = useState('')
  const [filtreEtat, setFiltreEtat] = useState('')
  const [mode, setMode] = useState(documentInitial || ajout || initialCategorie ? 'edition' : 'liste')
  const [brouillon, setBrouillon] = useState(documentInitial ?? { ...vide, category: initialCategorie })
  const [apercu, setApercu] = useState(null)
  const [composition, setComposition] = useState(false)
  const preparationComposition = useRef(null)
  const [pdfLocal, setPdfLocal] = useState(null)
  const [anciennesVersions, setAnciennesVersions] = useState(null)
  const [etat, setEtat] = useState('chargement')
  const [message, setMessage] = useState('')
  const [operation, setOperation] = useState(null)
  const [programmer, setProgrammer] = useState(false)
  const permanent = documentAdministratifPermanent(brouillon.slot)
  const [avecFin, setAvecFin] = useState(false)
  const [debut, setDebut] = useState('')
  const [heureDebut, setHeureDebut] = useState('00:00')
  const [fin, setFin] = useState('')
  const [heureFin, setHeureFin] = useState('23:59')
  const fichierInput = useRef(null)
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

  useEffect(() => {
    if (apercu?.mediaType !== 'application/pdf' || !apercu.href) return
    const controleur = new AbortController()
    let url
    fetch(apercu.href, { credentials: 'same-origin', cache: 'no-store', signal: controleur.signal })
      .then(reponse => {
        if (!reponse.ok || reponse.headers.get('content-type') !== 'application/pdf') throw Error('Aperçu indisponible')
        return reponse.blob()
      }).then(blob => {
        if (!controleur.signal.aborted) {
          url = URL.createObjectURL(blob)
          setPdfLocal({ href: apercu.href, url })
        }
      }).catch(() => {})
    return () => {
      controleur.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [apercu])

  function retirerFichier() {
    setDepot(null)
    if (fichierInput.current) fichierInput.current.value = ''
  }

  function ouvrir(document = { ...vide, category: initialCategorie }) {
    setComposition(false)
    preparationComposition.current = null
    retirerFichier()
    setActionEnAttente(null)
    setMode('edition')
    setProgrammer(false)
    setAvecFin(false)
    setDebut('')
    setHeureDebut('00:00')
    setFin('')
    setHeureFin('23:59')
    setBrouillon({ ...document })
    setAnciennesVersions(null)
    setApercu(null)
    setMessage('')
    setOperation(null)
    setEtat('pret')
    requestAnimationFrame(() => titre.current?.focus())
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
        setMessage('Version récente chargée. Vérifiez votre saisie avant de l’enregistrer.')
      }
      setEtat('pret')
    } catch {
      setEtat(conserverSaisie ? 'conflit' : 'erreur_liste')
      setMessage('Impossible de recharger les documents.')
    }
  }

  async function enregistrer(evenement) {
    evenement.preventDefault()
    const action = evenement.nativeEvent.submitter?.value || 'brouillon'
    if (occupe || actionEnAttente) return
    let demande = operation
    if (!demande) {
      const publier = ['publier', 'programmer'].includes(action)
      const startAt = action === 'programmer' ? instantsParis(debut, heureDebut).at(-1)?.instant ?? null : null
      const minuteFin = publier && !permanent && avecFin ? instantsParis(fin, heureFin).at(-1)?.instant : null
      const endAt = minuteFin ? new Date(Date.parse(minuteFin) + 60_000).toISOString() : null
      if (action === 'programmer' && !startAt || publier && !permanent && avecFin && (!endAt || startAt && endAt <= startAt)) {
        setEtat('erreur')
        setMessage('Vérifiez les dates de publication en heure de Paris.')
        return
      }
      demande = { action, startAt, endAt, fichier: depot?.fichier, saisie: brouillon, edition: source.creerOperation(brouillon) }
    }
    setEtat('enregistrement')
    setMessage('Traitement du document en cours?')
    setApercu(null)
    try {
      if (!demande.document) {
        const document = await source.enregistrer(demande.saisie, demande.edition)
        demande = { ...demande, document }
        actualiser(document)
      }
      if (demande.fichier && !demande.fichierRattache) {
        const reprise = Boolean(demande.depot)
        demande = { ...demande, depot: demande.depot ?? source.creerOperation(demande.document) }
        const document = await source.deposer(demande.document, demande.fichier, demande.depot, reprise)
        demande = { ...demande, document, fichierRattache: true }
        actualiser(document)
        retirerFichier()
      }
      const document = demande.document
      if (demande.action !== 'brouillon' && !document.avecFichier) {
        setOperation(null)
        setEtat('erreur')
        setMessage('Ajoutez un fichier pour prévisualiser ou publier.')
        return
      }
      if (demande.action === 'apercu') setApercu(await source.previsualiser(document))
      if (['publier', 'programmer'].includes(demande.action)) {
        demande = { ...demande, publication: demande.publication ?? source.creerOperation(document) }
        actualiser(await source.publier({ action: 'publier', documentId: document.id, version: document.version,
          startAt: demande.startAt, endAt: demande.endAt }, demande.publication))
      }
      setOperation(null)
      setEtat('pret')
      setMessage(({ brouillon: 'Brouillon enregistré.', apercu: 'Aperçu privé prêt.', publier: 'Publication enregistrée.',
        programmer: 'Publication programmée.' })[demande.action])
    } catch (echec) {
      if (echec.statut >= 400 && echec.statut < 500) {
        setOperation(null)
        setEtat(echec.statut === 409 ? 'conflit' : 'erreur')
        setMessage(echec.statut === 409 ? 'Ce document a changé. Votre saisie a été conservée.' :
          ({
            DOCUMENT_PERMANENT_PROTEGE: 'Ce document permanent doit être remplacé pour rester disponible.',
            VISUEL_PUBLIC_REQUIS: 'Ce PDF est enregistré. Il faut des pages WebP validées pour remplacer le visuel en ligne.',
            TYPE_FICHIER_INVALIDE: 'Le contenu du fichier ne correspond pas à un format accepté.',
            STRUCTURE_FICHIER_INVALIDE: 'Le fichier ne peut pas être validé. Vérifiez qu’il est lisible et sans protection.',
            NOMBRE_PAGES_INVALIDE: 'Le PDF ne respecte pas la limite de pages.',
            DIMENSIONS_FICHIER_INVALIDES: 'Les dimensions de l’image dépassent la limite autorisée.',
            TAILLE_FICHIER_INVALIDE: 'Le fichier dépasse la limite autorisée ou est vide.',
            DATES_PUBLICATION_INVALIDES: 'Vérifiez les dates de publication.',
            DOCUMENT_INDISPONIBLE: 'Le document est indisponible pour cette action.'
          })[echec.code] ?? 'La demande a été refusée. Votre saisie a été conservée.')
      } else {
        setOperation(demande)
        setEtat('incertain')
        setMessage('Le résultat reste à vérifier. Réutilisez la même demande pour éviter un doublon.')
      }
    }
  }

  async function ouvrirComposition() {
    if (!brouillon.title.trim()) {
      setMessage('Renseignez le titre avant d’ajouter des pages.')
      setEtat('erreur')
      return
    }
    const sauvegarde = documents.find(document => document.id === brouillon.id) ?? documentInitial
    if (sauvegarde && sauvegarde.id === brouillon.id && sauvegarde.version === brouillon.version &&
        sauvegarde.avecBrouillon && sauvegarde.title === brouillon.title.trim()) {
      setApercu(null)
      setMessage('')
      setComposition(true)
      return
    }
    setEtat('enregistrement')
    setMessage('')
    try {
      preparationComposition.current ??= source.creerOperation(brouillon)
      const document = await source.enregistrer(brouillon,preparationComposition.current)
      preparationComposition.current = null
      actualiser(document)
      setApercu(null)
      setEtat('pret')
      setComposition(true)
    } catch (echec) {
      if (echec.statut >= 400 && echec.statut < 500) preparationComposition.current = null
      setMessage('Le formulaire n’a pas pu être préparé. Vérifiez le titre et réessayez.')
      setEtat('erreur')
    }
  }

  async function confirmerComposition(document) {
    actualiser(document)
    setComposition(false)
    setEtat('previsualisation')
    try {
      setApercu(await source.previsualiser(document))
      setMessage('Les pages et annexes sont enregistrées en brouillon.')
      setEtat('pret')
    } catch {
      setMessage('Le brouillon est enregistré. Réessayez son aperçu.')
      setEtat('erreur')
    }
  }

  function actualiser(document) {
    setBrouillon(document)
    setDocuments(anciens => [...anciens.filter(ancien => ancien.id !== document.id).map(ancien =>
      ancien.category === document.category ? { ...ancien, categoryRevision: document.categoryRevision } : ancien), document])
  }

  function choisirFichier(evenement) {
    const fichier = evenement.target.files[0]
    setDepot(null)
    setMessage('')
    if (!fichier) return
    if (fichier.size < 1 || fichier.size > OCTETS_MAX || (fichier.type && !TYPES_FICHIER.includes(fichier.type))) {
      evenement.target.value = ''
      setEtat('erreur')
      setMessage('Choisissez un PDF, JPEG, PNG ou WebP non vide de 4 Mo maximum.')
      return
    }
    setEtat('pret')
    setDepot({ fichier })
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
  const incertain = Boolean(operation) || Boolean(actionEnAttente)
  const erreur = ['erreur', 'erreur_liste', 'conflit', 'incertain'].includes(etat)
  const visibles = documents.filter(document => {
    return correspondAuStatut(document, filtreEtat) && Object.hasOwn(categories, document.category) &&
      (!filtreCategorie || document.category === filtreCategorie) &&
      pourRecherche(document.title).includes(pourRecherche(recherche.trim()))
  })
  const liste = etat === 'erreur_liste' ? 'La liste est indisponible.' : 'Aucun document ne correspond.'

  const contenu = (
    <section id="gestion-documentaire" className="atelier-documents gestion-carte" aria-label="Gestion des documents">
      {occupe && <p role="status">{etat === 'chargement' ? 'Chargement des documents.' :
        etat === 'enregistrement' ? 'Enregistrement en cours.' : 'Préparation de l’aperçu.'}</p>}
      {message && <p role={erreur ? 'alert' : 'status'}>{message}</p>}
      {mode === 'liste' && <section aria-label="Consultation des documents">
          <div className="d-flex flex-wrap gap-2 mb-3">
            <ActionPrincipale disabled={occupe || incertain} onClick={() => ouvrir()}>Ajouter un document</ActionPrincipale>
            {source.reordonner && <button type="button" disabled={occupe} onClick={() => setMode('ordre')}>Gérer l’ordre</button>}
          </div>
          <div className="mb-3">
            <label htmlFor="recherche-documents" className="form-label">Rechercher un document</label>
            <input id="recherche-documents" className="form-control mb-2" type="search" value={recherche}
              onChange={event => setRecherche(event.target.value)} />
            {Object.keys(categories).length > 1 && <>
            <label htmlFor="filtrer-categorie" className="form-label">Catégorie</label>
            <select id="filtrer-categorie" className="form-select mb-2" value={filtreCategorie}
              onChange={event => setFiltreCategorie(event.target.value)}>
              <option value="">Toutes les catégories autorisées</option>
              {Object.entries(categories).map(([id, libelle]) => <option key={id} value={id}>{libelle}</option>)}
            </select>
            </>}
            <label htmlFor="filtrer-etat" className="form-label">Afficher</label>
            <select id="filtrer-etat" className="form-select" value={filtreEtat}
              onChange={event => setFiltreEtat(event.target.value)}>
              <option value="">Tous les documents hors corbeille</option>
              {filtresDocuments.map(([cle, libelle]) => <option key={cle} value={cle}>{libelle}</option>)}
            </select>
          </div>
          {etat === 'erreur_liste' && <button type="button" onClick={() => recharger(false)}>Réessayer</button>}
          {!occupe && <LignesDocuments documents={visibles} ouvrir={ouvrir} vide={liste} desactive={incertain} />}
      </section>}
      {mode === 'ordre' && <section aria-label="Classement des documents">
        <h2>Ordre des publications</h2>
        <label className="form-label" htmlFor="categorie-ordre">Catégorie</label>
        <select className="form-select" id="categorie-ordre" value={filtreCategorie} onChange={event => setFiltreCategorie(event.target.value)}>
          <option value="">Choisir une catégorie</option>
          {Object.entries(categories).map(([id, libelle]) => <option key={id} value={id}>{libelle}</option>)}
        </select>
        {filtreCategorie && <OrdreDocuments key={filtreCategorie} categorie={filtreCategorie}
          documents={documents} source={source} confirmer={setDocuments} desactive={occupe} />}
        <button type="button" onClick={() => setMode('liste')}>Retour aux documents</button>
      </section>}
      {mode === 'edition' && <section aria-labelledby="titre-edition">
          <button type="button" disabled={occupe || incertain} onClick={retour ?? (() => setMode('liste'))}>Retour aux documents</button>
          <h2 id="titre-edition">{brouillon.programme ? 'Modifier la publication programmée' : brouillon.publie ? 'Modifier le document en ligne' :
              brouillon.expire ? 'Modifier le document expiré' : brouillon.id ? 'Modifier le brouillon' : 'Ajouter un document'}</h2>
          {brouillon.slot && <section aria-label="Emplacements publics">
            <h3 className="h5">Emplacements mis à jour avec ce document</h3>
            <ul>{pagesAdministratives.flatMap(page => page.liens.filter(lien => lien.slot === brouillon.slot)
              .map(lien => <li key={page.route}>{page.titre} · {lien.label}</li>))}</ul>
          </section>}
          {composition && <CompositionLocale document={brouillon} source={source} confirmer={confirmerComposition}
            fermer={() => setComposition(false)} />}
          <form hidden={composition} onSubmit={enregistrer}>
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
              {brouillon.avecFichier && <p>Un fichier est déjà enregistré. Choisissez un fichier uniquement pour le remplacer.</p>}
              {Object.hasOwn(titresVisuels,brouillon.category) && !brouillon.slot &&
                document.querySelector('meta[name="composition-locale"][content="active"]') &&
                <div className="mb-3"><button type="button" onClick={ouvrirComposition}>Préparer plusieurs pages et annexes</button></div>}
              <label htmlFor="document-fichier" className="form-label">Fichier à ajouter ou à remplacer</label>
              <input ref={fichierInput} id="document-fichier" className="form-control mb-2"
                type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={choisirFichier} />
              {depot?.fichier && <p>{depot.fichier.name} · {(depot.fichier.size / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Mo
                {' '}<button type="button" onClick={retirerFichier}>Retirer le fichier choisi</button></p>}
              <fieldset className="mb-3">
                <legend className="h6">Publication · Heure de Paris</legend>
                <label className="d-block"><input type="checkbox" checked={programmer}
                  onChange={event => setProgrammer(event.target.checked)} /> Programmer la publication</label>
                {programmer && <div className="d-flex flex-wrap gap-2">
                  <label>Date de début<input className="form-control" type="date" value={debut} onChange={event => setDebut(event.target.value)} /></label>
                  <label>Heure de début<input className="form-control" type="time" value={heureDebut} onChange={event => setHeureDebut(event.target.value)} /></label>
                </div>}
                {!permanent && <label className="d-block"><input type="checkbox" checked={avecFin}
                  onChange={event => setAvecFin(event.target.checked)} /> Définir une date de fin</label>}
                {!permanent && avecFin && <>
                  <div className="d-flex flex-wrap gap-2">
                    <label>Date de fin<input className="form-control" type="date" value={fin} onChange={event => setFin(event.target.value)} /></label>
                    <label>Dernière minute visible<input className="form-control" type="time" value={heureFin} onChange={event => setHeureFin(event.target.value)} /></label>
                  </div>
                  <p className="small">Le document reste visible pendant toute la minute sélectionnée.</p>
                </>}
              </fieldset>
              <div className="d-flex flex-wrap gap-2">
                <ActionPrincipale type="submit" value="brouillon" disabled={etat === 'conflit'}>Enregistrer en brouillon</ActionPrincipale>
                <button type="submit" value="apercu" disabled={etat === 'conflit' || !(depot?.fichier || brouillon.avecFichier)}>Prévisualiser</button>
                {programmer ? <button type="submit" value="programmer" disabled={etat === 'conflit' || !debut || !(depot?.fichier || brouillon.avecFichier)}>Programmer la publication</button> :
                  <button type="submit" value="publier" disabled={etat === 'conflit' || !(depot?.fichier || brouillon.avecFichier)}>Publier maintenant</button>}
              </div>
            </fieldset>
            {etat === 'conflit' && <button type="button" onClick={() => recharger(true)}>Recharger la version</button>}
            {operation && <button type="submit" disabled={occupe}>Vérifier la même demande</button>}
          </form>
          {!composition && brouillon.id && source.publier && <div className="d-flex flex-wrap gap-2 mt-4">
            {actionEnAttente ? <button type="button" className="btn btn-outline-dark" disabled={occupe} onClick={() => agir()}>
              Vérifier l’action
            </button> : [
              ['retirer', 'Retirer de la publication'], ['annuler_programmation', 'Annuler la programmation'],
              ['mettre_corbeille', 'Placer en corbeille'], ['retirer_urgence', 'Retirer en urgence']
            ].filter(([action]) => !permanent && (action === 'mettre_corbeille' ||
              action === 'retirer' && (brouillon.publie || brouillon.programme)) ||
              action === 'annuler_programmation' && brouillon.programme ||
              action === 'retirer_urgence' && permanent && (brouillon.publie || brouillon.programme)).map(([action, libelle]) => <button key={action} type="button" className="btn btn-outline-dark"
              disabled={occupe || incertain || etat === 'conflit'} onClick={() => {
                if (action !== 'retirer_urgence') agir(action)
                else if (window.confirm('Retirer immédiatement ce document de toutes ses pages et annuler son remplacement programmé ?')) {
                  agir(action, { confirmer:true })
                }
              }}>{libelle}</button>)}
          </div>}
          {!composition && brouillon.id && !brouillon.trashedAt && <div className="mt-3 d-flex flex-wrap gap-2">
            {brouillon.verificationARevoir && <button type="button" disabled={occupe || incertain || etat === 'conflit'}
              onClick={() => agir('confirmer_validite')}>Confirmer la validité</button>}
            {source.versions && <button type="button" disabled={occupe || incertain || etat === 'conflit'} onClick={async () => {
              try { setAnciennesVersions(await source.versions(brouillon)) }
              catch { setMessage('Les anciennes versions sont indisponibles.'); setEtat('erreur') }
            }}>Afficher les anciennes versions</button>}
          </div>}
          {anciennesVersions && <section className="mt-3">
            <h3 className="h5">Versions récupérables</h3>
            {anciennesVersions.length ? <ul>{anciennesVersions.map(version => <li key={version.id}>{version.title}{' '}
              <button type="button" disabled={occupe || incertain || etat === 'conflit'} onClick={() => {
                if (!brouillon.brouillonDistinct || window.confirm('Remplacer le brouillon en cours par cette version ?')) {
                  agir('recuperer_version', { versionSource: version.id, remplacerBrouillon: Boolean(brouillon.brouillonDistinct) })
                }
              }}>Récupérer en brouillon</button></li>)}</ul> : <p>Aucune ancienne version récupérable.</p>}
          </section>}
          {!composition && brouillon.id && brouillon.avecFichier && Object.hasOwn(titresVisuels,brouillon.category) &&
            <ApercuPage brouillon={brouillon.id} chemin={brouillon.category.startsWith('restauration.') ? '/RestaurantScolaire' : '/AccueilDeLoisirs'} />}
          {apercu?.href && <section className="atelier-documents-apercu mt-4" aria-label="Aperçu privé">
            <h3>Aperçu de la publication</h3>
            {Object.hasOwn(titresVisuels, apercu.category) && apercu.mediaType?.startsWith('image/') &&
              <PlanningCarrousel titre={titresVisuels[apercu.category]}
                images={apercu.dossier?.pages.map(page => page.href) ?? [apercu.href]} />}
            {(!Object.hasOwn(titresVisuels, apercu.category) || !apercu.mediaType?.startsWith('image/') || apercu.dossier) &&
              <CartesPubliques publications={[{ ...apercu, id: apercu.documentId }]}
                afficherVisuel={!(Object.hasOwn(titresVisuels, apercu.category) && apercu.mediaType?.startsWith('image/'))} />}
            {pdfLocal?.href === apercu.href && <object className="w-100" height="500" type="application/pdf" data={pdfLocal.url} aria-label="Aperçu du PDF">
              <a href={apercu.href}>Télécharger le PDF privé</a>
            </object>}
          </section>}
      </section>}
    </section>
  )
  return enModale ? <ModaleGestion titre={documentInitial || initialCategorie ? 'Modifier le visuel' : 'Ajouter un visuel'}
    icone="fichier" large fermer={retour} attente={occupe || incertain || composition}>{contenu}</ModaleGestion> : contenu
}
