import { useEffect, useRef, useState } from 'react'
import { titreImport } from './titreImport.js'
import { actionsEditeur } from './actionsEditeur.js'
import { configurationEditeur } from './configurationEditeur.js'
import ActionsDocument from './ActionsDocument.jsx'
import ModaleGestion from '../ModaleGestion.jsx'
import ConfirmationGestion from '../ConfirmationGestion.jsx'
import { libelleLienAdministratif, pagesAdministratives } from '../../../shared/emplacements-administratifs.js'
import './documents.css'
import { instantsParis } from '../../../server/documents/dates.js'
import CompositionLocale from './CompositionLocale.jsx'
import { ImportFichier, InformationsFichiers } from './FichiersDocument.jsx'
import { exigeVisuelDocumentaire, titresVisuels } from '../../../shared/visuels-documentaires.js'
import ApercuFichierDocument from './ApercuFichierDocument.jsx'
import { ActionPrincipale } from '@/components/partials/Buttons'
import LignesDocuments from './LignesDocuments.jsx'
import { correspondAuStatut, filtresDocuments } from './etatDocuments.js'
import { documentAdministratifPermanent, EMPLACEMENTS, OCTETS_MAX, TYPES_FICHIER } from '../../../server/documents/referentiel.js'

const vide = { id: null, version: null, title: '', altText: '', category: '' }
const dateParis = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })
const lireDateProgramme = (instant, fin = false) => instant ?
  dateParis.format(new Date(Date.parse(instant) - (fin ? 60_000 : 0))).split(' ') : []


const dateConfirmation = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })
const finEdition = document => document?.programme ? document.dateFinProgramme : document?.publie ? document.dateFin : null
const comporteVisuel = apercu => Boolean(apercu?.dossier?.pages?.length || apercu?.mediaType?.startsWith('image/'))

const pourRecherche = texte => texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr')

export default function EditeurDocuments({ source, categories, initialCategorie = '', ajout = false, documentInitial = null, rubrique = null, remplacement = false, retour, enModale = false }) {
  const [documents, setDocuments] = useState([])
  const [recherche, setRecherche] = useState('')
  const [filtreCategorie, setFiltreCategorie] = useState('')
  const [filtreEtat, setFiltreEtat] = useState('')
  const [mode, setMode] = useState(documentInitial || ajout || initialCategorie ? 'edition' : 'liste')
  const [brouillon, setBrouillon] = useState(documentInitial ?? { ...vide, category: initialCategorie, rubrique,
    title: '' })
  const [apercu, setApercu] = useState(null)
  const [composition, setComposition] = useState(false)
  const preparationComposition = useRef(null)
  const [etat, setEtat] = useState('chargement')
  const [message, setMessage] = useState('')
  const [operation, setOperation] = useState(null)
  const [programmer, setProgrammer] = useState(Boolean(documentInitial?.dateDebutProgramme))
  const permanent = documentAdministratifPermanent(brouillon.slot)
  const [avecFin, setAvecFin] = useState(Boolean(finEdition(documentInitial)))
  const [debut, setDebut] = useState(() => lireDateProgramme(documentInitial?.dateDebutProgramme)[0] ?? '')
  const [heureDebut, setHeureDebut] = useState(() => lireDateProgramme(documentInitial?.dateDebutProgramme)[1] ?? '00:00')
  const [fin, setFin] = useState(() => lireDateProgramme(finEdition(documentInitial), true)[0] ?? '')
  const [heureFin, setHeureFin] = useState(() => lireDateProgramme(finEdition(documentInitial), true)[1] ?? '23:59')
  const apercuRef = useRef(null)
  const [depot, setDepot] = useState(null)
  const [actionEnAttente, setActionEnAttente] = useState(null)
  const [confirmationAction, setConfirmationAction] = useState(null)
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

  function retirerFichier() {
    setDepot(null)
  }

  function ouvrir(document = { ...vide, category: initialCategorie }) {
    setComposition(false)
    preparationComposition.current = null
    retirerFichier()
    setActionEnAttente(null)
    setMode('edition')
    reglerPeriode(document)
    setBrouillon({ ...document })
    setApercu(null)
    setMessage('')
    setOperation(null)
    setEtat('pret')
    requestAnimationFrame(() => titre.current?.focus())
  }

  function reglerPeriode(document) {
    setProgrammer(Boolean(document.dateDebutProgramme))
    setAvecFin(Boolean(finEdition(document)))
    const [dateDebut = '', heureDebut = '00:00'] = lireDateProgramme(document.dateDebutProgramme)
    const [dateFin = '', heureFin = '23:59'] = lireDateProgramme(finEdition(document), true)
    setDebut(dateDebut)
    setHeureDebut(heureDebut)
    setFin(dateFin)
    setHeureFin(heureFin)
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
        setBrouillon(ancien => ({ ...version, title: ancien.title }))
        if (!periodeModifiee) reglerPeriode(version)
        setApercu(null)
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
    if (occupe || actionEnAttente || depot?.statut === 'invalide' || (!operation && verrouille)) return
    if (!operation && (action === 'publier' || action === 'programmer') &&
        (!actions.principale || actions.principale.id !== action || actions.principale.desactive)) return
    let demande = operation
    if (!demande) {
      const publier = ['publier', 'programmer'].includes(action)
      const startAt = action === 'programmer' ? (brouillon.programme && debut === debutEnregistre && heureDebut === heureDebutEnregistree ?
        brouillon.dateDebutProgramme : instantsParis(debut, heureDebut).at(-1)?.instant ?? null) : null
      const minuteFin = publier && !permanent && avecFin ? instantsParis(fin, heureFin).at(-1)?.instant : null
      const endAt = minuteFin ? (fin === finEnregistree && heureFin === heureFinEnregistree && finEdition(brouillon) ||
        new Date(Date.parse(minuteFin) + 60_000).toISOString()) : null
      if (action === 'programmer' && !startAt || publier && !permanent && avecFin && (!endAt || startAt && endAt <= startAt)) {
        setEtat('erreur')
        setMessage('Vérifiez les dates de publication en heure de Paris.')
        return
      }
      demande = { action, startAt, endAt, fichier: depot?.fichier, saisie: brouillon, edition: source.creerOperation(brouillon),
        remplacerProgrammation: brouillon.programme,
        ...(!titreModifie && sauvegarde?.avecBrouillon && { document: sauvegarde }) }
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
      const previsualisation = demande.action === 'apercu'
      const publication = ['publier', 'programmer'].includes(demande.action)
      const visuelObligatoire = exigeVisuelDocumentaire(document.category)
      const apercuAJour = apercu?.documentId === document.id && apercu.version === document.version && comporteVisuel(apercu)
      if (previsualisation || publication && visuelObligatoire && !demande.publication && !apercuAJour) {
        const resultat = await source.previsualiser(document)
        if (visuelObligatoire && !comporteVisuel(resultat)) {
          setOperation(null)
          setEtat('erreur')
          setMessage('Le visuel n’est pas préparé. Sélectionnez de nouveau le fichier original pour générer son aperçu.')
          return
        }
        if (previsualisation) setApercu(resultat)
      }
      if (publication) {
        demande = { ...demande, publication: demande.publication ?? source.creerOperation(document) }
        const publie = await source.publier({ action: 'publier', documentId: document.id, version: document.version,
          startAt: demande.startAt, endAt: demande.endAt,
          ...(demande.remplacerProgrammation && { remplacerProgrammation: true }) }, demande.publication)
        actualiser(publie)
        reglerPeriode(publie)
      }
      setOperation(null)
      setEtat('pret')
      setMessage(({ brouillon: 'Brouillon enregistré.', apercu: 'Aperçu privé prêt.', publier: 'Publication enregistrée.',
        programmer: demande.remplacerProgrammation ? 'Modifications enregistrées.' : 'Publication programmée.' })[demande.action])
    } catch (echec) {
      if (demande.fichier && !demande.fichierRattache) {
        setDepot(ancien => ({ ...ancien, statut: echec.statut >= 400 && echec.statut < 500 ? 'echec' : 'incertain' }))
      }
      if (echec.statut >= 400 && echec.statut < 500) {
        setOperation(null)
        setEtat(echec.statut === 409 ? 'conflit' : 'erreur')
        setMessage(echec.statut === 409 ? 'Ce document a changé. Votre saisie a été conservée.' :
          ({
            DOCUMENT_PERMANENT_PROTEGE: 'Ce document permanent doit être remplacé pour rester disponible.',
            DESTINATION_PUBLIQUE_REQUISE: 'Choisissez un espace public visible avant de publier ce document.',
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
    retirerFichier()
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

  function choisirFichier(fichier) {
    const titrePrecedent = depot && brouillon.title === titreImport(depot.nom) ? depot.titrePrecedent : brouillon.title
    changer('title', titreImport(fichier.name))
    setMessage('')
    if (fichier.size < 1 || fichier.size > OCTETS_MAX || (fichier.type && !TYPES_FICHIER.includes(fichier.type))) {
      setDepot({ nom: fichier.name, statut: 'invalide', titrePrecedent })
      setEtat('erreur')
      setMessage('Choisissez un PDF, JPEG, PNG ou WebP non vide de 4 Mo maximum.')
      return
    }
    setEtat('pret')
    setDepot({ fichier, nom: fichier.name, statut: 'selectionne', titrePrecedent })
  }

  async function agir(action, options = {}) {
    const demande = actionEnAttente ?? { commande: { action, documentId: brouillon.id, version: brouillon.version, ...options },
      operation: source.creerOperation(brouillon) }
    setEtat('enregistrement')
    setMessage('')
    try {
      const document = await source.publier(demande.commande, demande.operation)
      actualiser(document)
      if (['abandonner_brouillon', 'recuperer_version'].includes(demande.commande.action)) retirerFichier()
      else if (titreModifie) setBrouillon({ ...document, title: brouillon.title })
      if (demande.commande.action !== 'confirmer_validite') {
        setApercu(null)
        if (!periodeModifiee || ['annuler_programmation', 'abandonner_brouillon', 'recuperer_version', 'mettre_corbeille'].includes(demande.commande.action)) {
          reglerPeriode(document)
        }
      }
      setActionEnAttente(null)
      setEtat('pret')
      const conserve = document.publie ? ' La version en ligne reste publiée.' : ''
      const resultat = {
        retirer: 'Document retiré du site et placé en corbeille pendant 7 jours.',
        annuler_programmation: 'Programmation annulée.' + conserve +
          (document.brouillonDistinct ? ' Un brouillon est conservé.' : ''),
        abandonner_brouillon: 'Brouillon abandonné.' + conserve +
          (document.programme ? ' La programmation est conservée.' : '')
      }
      setMessage(resultat[demande.commande.action] ?? 'Action enregistrée.')
      if (demande.commande.action === 'recuperer_version') {
        setEtat('previsualisation')
        try {
          setApercu(await source.previsualiser(document))
          setMessage('Version précédente récupérée en brouillon.' + conserve)
        } catch { setMessage('Version récupérée en brouillon. Relancez la prévisualisation.') }
        finally { setEtat('pret') }
      }
    } catch (echec) {
      const definitif = echec.statut >= 400 && echec.statut < 500
      setActionEnAttente(definitif ? null : demande)
      setEtat(echec.code === 'CONFLIT_VERSION' ? 'conflit' : 'erreur')
      setMessage(definitif ? 'Action refusée.' : 'Action à vérifier.')
    }
  }

  function demanderConfirmation(action, message, options = {}) {
    const libelle = actions.actions.find(commande => commande.id === action)?.libelle
    if (libelle) setConfirmationAction({ action, message, options, libelle })
  }

  async function confirmerAction() {
    const { action, options } = confirmationAction
    setConfirmationAction(null)
    await agir(action, options)
    requestAnimationFrame(() => titre.current?.focus())
  }

  async function agirDepuisMenu(action) {
    if (action === 'recuperer_version') {
      const precedente = brouillon.versionPrecedente
      if (!precedente) return
      const remplacerBrouillon = Boolean(brouillon.brouillonDistinct || brouillon.programme && brouillon.avecBrouillon ||
        titreModifie || depot)
      const question = remplacerBrouillon ? 'Voulez-vous remplacer le brouillon en cours par la version précédente' :
        'Voulez-vous récupérer en brouillon la version précédente'
      const date = precedente.date ? ' du ' + dateConfirmation.format(new Date(precedente.date)) : ''
      demanderConfirmation(action, `${question} « ${precedente.title} »${date} ?`,
        { versionSource: precedente.id, remplacerBrouillon })
      return
    }
    const titreEnLigne = brouillon.titrePublie ?? brouillon.title
    const titreProgramme = brouillon.publicationFuture?.title ?? brouillon.titreProgramme
    const debutProgramme = brouillon.publicationFuture?.startAt ?? brouillon.dateDebutProgramme
    const echeance = debutProgramme && dateConfirmation.format(new Date(debutProgramme))
    const confirmations = {
      retirer: `Voulez-vous retirer le document actuellement publié « ${titreEnLigne} » du site ? Il sera placé dans la corbeille et pourra être restauré pendant 7 jours.` +
        (brouillon.brouillonDistinct ? ' Le brouillon de remplacement est conservé.' : '') +
        (echeance ? ` « ${titreProgramme} » reste programmé le ${echeance}.` : ''),
      annuler_programmation: `Voulez-vous annuler la prochaine publication « ${titreProgramme} »${echeance ? ' prévue le ' + echeance : ''} ?` +
        (brouillon.publie ? ` Le document actuellement publié « ${titreEnLigne} » restera visible sur le site.` : ''),
      abandonner_brouillon: `Voulez-vous abandonner le brouillon « ${brouillon.title} » ?` +
        (brouillon.publie ? ` Le document actuellement publié « ${titreEnLigne} » restera visible sur le site.` : '') +
        (echeance ? ` « ${titreProgramme} » reste programmé le ${echeance}.` : ''),
      mettre_corbeille: `Voulez-vous placer ${brouillon.expire || brouillon.retire ? 'le document' : 'le brouillon'} « ${brouillon.title} » en corbeille ?`
    }
    if (confirmations[action]) {
      demanderConfirmation(action, confirmations[action], action === 'retirer' ? { debutPublication: brouillon.debutPublication } : {})
      return
    }
    await agir(action)
    requestAnimationFrame(() => titre.current?.focus())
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

  const espace = configurationEditeur(brouillon.category)
  const libelleEdition = brouillon.programme ? 'Modifier la publication programmée' :
    documentInitial || remplacement ? 'Modifier ' + espace.objet : 'Ajouter un document'
  const afficherApercu = Boolean(apercu?.href)
  const apercuImage = afficherApercu && comporteVisuel(apercu)
  const apercuValide = Boolean(apercu?.bilanFichiers) && (apercuImage ||
    !exigeVisuelDocumentaire(apercu.category))
  const fichierDisponible = depot?.statut !== 'invalide' && Boolean(depot?.fichier || brouillon.avecFichier)
  const sauvegarde = documents.find(document => document.id === brouillon.id) ?? documentInitial
  const titreModifie = !sauvegarde || brouillon.title.trim() !== sauvegarde.title
  const [debutEnregistre = '', heureDebutEnregistree = '00:00'] = lireDateProgramme(brouillon.dateDebutProgramme)
  const [finEnregistree = '', heureFinEnregistree = '23:59'] = lireDateProgramme(finEdition(brouillon), true)
  const periodeModifiee = programmer !== Boolean(brouillon.programme) ||
    (programmer && (debut !== debutEnregistre || heureDebut !== heureDebutEnregistree)) ||
    (!permanent && (avecFin !== Boolean(finEdition(brouillon)) || (avecFin && (fin !== finEnregistree || heureFin !== heureFinEnregistree))))
  const verrouille = occupe || incertain || etat === 'conflit' || Boolean(brouillon.trashedAt)
  const categorieAutorisee = Object.hasOwn(categories, brouillon.category) ||
    (!brouillon.id && !brouillon.category && Object.keys(categories).length > 0)
  const actions = actionsEditeur({
    document: brouillon, historique: remplacement && !brouillon.id, programmer, periodeModifiee: brouillon.id && periodeModifiee,
    saisieModifiee: titreModifie || Boolean(depot?.fichier),
    fichierDisponible: fichierDisponible && Boolean(brouillon.title.trim() && brouillon.category), debut, permanent, verrouille,
    depotInvalide: depot?.statut === 'invalide',
    peutModifier: categorieAutorisee && Boolean(source.enregistrer),
    peutPublier: categorieAutorisee && Boolean(source.publier)
  })
  const contenu = (
    <section id="gestion-documentaire" className="atelier-documents gestion-carte" aria-label="Gestion des documents">
      {occupe && <p role="status">{etat === 'chargement' ? 'Chargement des documents.' :
        etat === 'enregistrement' ? 'Enregistrement en cours.' : 'Préparation de l’aperçu.'}</p>}
      {message && <p role={erreur ? 'alert' : 'status'}>{message}</p>}
      {mode === 'liste' && <section aria-label="Consultation des documents">
          <div className="d-flex flex-wrap gap-2 mb-3">
            <ActionPrincipale disabled={occupe || incertain} onClick={() => ouvrir()}>Ajouter un document</ActionPrincipale>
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
      {mode === 'edition' && <section aria-label={enModale ? undefined : libelleEdition}>
          {!enModale && <>
            <button type="button" disabled={occupe || incertain} onClick={retour ?? (() => setMode('liste'))}>Retour aux documents</button>
            <h2>{libelleEdition}</h2>
          </>}
          <div className={afficherApercu ? 'gestion-apercu-lateral' : undefined}>
          <div>
          {brouillon.slot && <section aria-label="Emplacements publics">
            <h3 className="h5">Emplacements mis à jour avec ce document</h3>
            <ul>{pagesAdministratives.flatMap(page => page.liens.filter(lien => lien.slot === brouillon.slot)
              .map(lien => <li key={page.route}>{page.titre} · {libelleLienAdministratif(lien, brouillon.titrePublie)}</li>))}</ul>
          </section>}
          {composition && <CompositionLocale document={brouillon} source={source} confirmer={confirmerComposition}
            fichierInitial={depot?.fichier}
            fermer={() => setComposition(false)} />}
          <form hidden={composition} onSubmit={enregistrer}>
            <fieldset disabled={occupe || incertain || Boolean(brouillon.trashedAt)}>
              <ImportFichier document={brouillon} depot={depot} historique={remplacement} preparation={etat === 'enregistrement'} pret={apercuValide}
                choisir={choisirFichier} retirer={() => {
                  if (brouillon.title === titreImport(depot.nom)) changer('title', depot.titrePrecedent)
                  retirerFichier()
                  setMessage('')
                  setEtat('pret')
                }} />
              <label className="form-label" htmlFor="document-titre">Titre</label>
              <input ref={titre} className="form-control mb-3" id="document-titre" required value={brouillon.title}
                onChange={event => changer('title', event.target.value)} />
              <div hidden={Boolean(initialCategorie || documentInitial)}>
              <label className="form-label" htmlFor="document-categorie">Catégorie</label>
              <select className="form-select mb-3" id="document-categorie" required value={brouillon.category}
                disabled={Boolean(brouillon.id)} onChange={event => { changer('category', event.target.value); changer('slot', null) }}>
                <option value="">Choisir une catégorie</option>
                {Object.entries(categories).map(([id, libelle]) => <option value={id} key={id}>{libelle}</option>)}
              </select>
              </div>
              {!brouillon.id && brouillon.category === 'administratif' && <>
                <label className="form-label" htmlFor="document-alias">Emplacement historique</label>
                <select id="document-alias" className="form-select mb-3" value={brouillon.slot || ''}
                  onChange={event => changer('slot', event.target.value || null)}>
                  <option value="">Aucun emplacement historique</option>
                  {Object.entries(EMPLACEMENTS).map(([id, nom]) => <option value={id} key={id}>{nom}</option>)}
                </select>
              </>}
              {espace.composition && !brouillon.slot &&
                document.querySelector('meta[name="composition-locale"][content="active"]') &&
                <details className="mb-3">
                  <summary>Pages et annexes</summary>
                  <p>Associez un coupon ou modifiez l’ordre des pages si nécessaire.</p>
                  <button type="button" onClick={ouvrirComposition}>Organiser les pages et les annexes</button>
                </details>}
              {afficherApercu && <button className="gestion-apercu-navigation mb-2" type="button"
                onClick={() => apercuRef.current?.focus()}>Aller à l’aperçu</button>}
              <fieldset className="mb-3">
                <legend className="h6">Période de publication · Heure de Paris</legend>
                {!brouillon.programme && <label className="d-block"><input type="checkbox" checked={programmer}
                  onChange={event => setProgrammer(event.target.checked)} /> Programmer la publication</label>}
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
              <ActionsDocument actions={actions} verrouille={verrouille} agir={agirDepuisMenu} />
            </fieldset>
            {etat === 'conflit' && <button type="button" onClick={() => recharger(true)}>Recharger la version</button>}
            {operation && <button type="submit" disabled={occupe}>Vérifier la même demande</button>}
          </form>
          {actionEnAttente && !composition && <button type="button" className="btn btn-outline-dark" disabled={occupe}
            onClick={() => agir()}>Vérifier l’action</button>}
          </div>
          {afficherApercu && <section ref={apercuRef} tabIndex={-1} className="atelier-documents-apercu" aria-label="Aperçu privé">
            <h3>Aperçu de la publication</h3>
            <InformationsFichiers bilan={apercu.bilanFichiers} nom={brouillon.nomOriginal}
              pret={apercuValide} />
            <button type="button" className="gestion-apercu-navigation mb-2" onClick={() => titre.current?.focus()}>Revenir au formulaire</button>
            <ApercuFichierDocument apercu={apercu}
              titre={titresVisuels[apercu.category] ?? (apercu.category === 'restauration.fermetures' ? 'Fermetures de la restauration' : apercu.title)} />
          </section>}
          </div>
      </section>}
    </section>
  )
  return <>
    {enModale ? <ModaleGestion titre={libelleEdition}
      icone="fichier" large={afficherApercu} fermer={retour} attente={occupe || incertain || composition}
      modifications={mode === 'edition' && Boolean(depot || periodeModifiee || (sauvegarde ? titreModifie :
        brouillon.title.trim() || brouillon.category !== initialCategorie || brouillon.slot))}>{contenu}</ModaleGestion> : contenu}
    {confirmationAction && <ConfirmationGestion titre={confirmationAction.libelle} libelle="Confirmer"
      icone={confirmationAction.action === 'recuperer_version' ? 'fichier' : 'corbeille'}
      annuler={() => setConfirmationAction(null)} valider={confirmerAction}>
      <p>{confirmationAction.message}</p>
    </ConfirmationGestion>}
  </>
}
