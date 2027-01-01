import { useEffect, useRef, useState } from 'react'
import { ActionPrincipale } from '@/components/partials/Buttons'
import Icone from '@/components/partials/Icone'
import ModaleGestion from '../ModaleGestion.jsx'
import ConfirmationGestion from '../ConfirmationGestion.jsx'
import { instantParDefautParis } from '../../../server/documents/dates.js'
import { inscriptionsLoisirs } from '../../../shared/espaces-loisirs.js'
import { sourceRubriques } from './clientDocuments.js'
import FlechesOrdre from './FlechesOrdre.jsx'
import './espaces-loisirs.css'

const vide = { titre: '', actif: true, debut: null, fin: null }
const heureParis = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })
const champDate = date => date ? heureParis.format(new Date(date)).replace(' ', 'T') : ''
const lireDate = texte => texte ? instantParDefautParis(...texte.split('T')) : null

function ChampsEspace({ espace, appliquer, ajouterDocument }) {
  return <form onSubmit={event => {
    event.preventDefault()
    const saisie = new FormData(event.currentTarget)
    appliquer({
      ...espace, actif: espace.id ? espace.actif : saisie.has('actif'), titre: saisie.get('titre').trim(),
      debut: lireDate(saisie.get('debut')), fin: lireDate(saisie.get('fin'))
    })
  }}>
    <label className="form-label" htmlFor="rubrique-titre">Titre</label>
    <input className="form-control mb-2" id="rubrique-titre" name="titre" maxLength={120} required defaultValue={espace.titre} />
    <p>Les dates limitent uniquement la visibilité sur le site public.</p>
    <div className="row">
      <div className="col-sm"><label className="form-label" htmlFor="rubrique-debut">Visible à partir de (Paris)</label>
        <input className="form-control" id="rubrique-debut" type="datetime-local" name="debut" defaultValue={champDate(espace.debut)} /></div>
      <div className="col-sm"><label className="form-label" htmlFor="rubrique-fin">Visible jusqu’au (Paris)</label>
        <input className="form-control" id="rubrique-fin" type="datetime-local" name="fin" defaultValue={champDate(espace.fin)} /></div>
    </div>
    {!espace.id && <label className="my-2 d-block"><input type="checkbox" name="actif" defaultChecked={espace.actif} /> Espace actif</label>}
    <div className="d-flex flex-wrap gap-2 mt-3">
      <ActionPrincipale type="submit">{espace.id ? 'Appliquer à la liste' : 'Créer l’espace'}</ActionPrincipale>
      {ajouterDocument && <button type="button" onClick={ajouterDocument}>Ajouter un document à cet espace</button>}
    </div>
  </form>
}

function Associations({ espaces, documents, associations, appliquer }) {
  const [id, setId] = useState('')
  const document = documents[id]
  const destinations = document?.categorie === 'administratif' ? [
    { id: 'loisirs', titre: 'Bloc public du centre de loisirs' },
    { id: 'documents-administratifs', titre: 'Bloc des documents administratifs' }
  ] : []
  const selection = associations[id] ?? document?.emplacements ?? []
  return <form onSubmit={event => {
    event.preventDefault()
    appliquer(id, new FormData(event.currentTarget).getAll('emplacements'))
  }}>
    <label className="form-label" htmlFor="rubrique-document">Document à réaffecter</label>
    <select className="form-select mb-2" id="rubrique-document" value={id} onChange={event => setId(event.target.value)}>
      <option value="">Sélectionner un document</option>
      {Object.entries(documents).map(([idDocument, element]) => <option key={idDocument} value={idDocument}>{element.titre}</option>)}
    </select>
    {document && <fieldset key={id}>
      <legend className="fs-6">Destinations du document</legend>
      {document.emplacements?.includes(inscriptionsLoisirs) && <p>
        Ce document vient de l’ancien espace Inscriptions. Enregistrer ses nouvelles destinations le détache de cet espace.
      </p>}
      {[...destinations, ...espaces.filter(espace => !espace.standard && espace.id !== inscriptionsLoisirs)].map(espace => <label key={espace.id} className="d-block">
        <input type="checkbox" name="emplacements" value={espace.id} defaultChecked={selection.includes(espace.id)} /> {espace.titre}
      </label>)}
      <ActionPrincipale type="submit" className="mt-2">Appliquer les associations</ActionPrincipale>
    </fieldset>}
  </form>
}

export default function EcranRubriques({ creation, fermer, actualiser, ajouterDocument }) {
  const [donnees, setDonnees] = useState(null)
  const [espaces, setEspaces] = useState([])
  const [suppressions, setSuppressions] = useState([])
  const [suppression, setSuppression] = useState(null)
  const enregistrerRef = useRef(null)
  const declencheurSuppression = useRef(null)
  const [associations, setAssociations] = useState({})
  const [edition, setEdition] = useState(null)
  const [afficherAssociations, setAfficherAssociations] = useState(false)
  const [erreur, setErreur] = useState('')
  const [attente, setAttente] = useState(false)
  const [reprise, setReprise] = useState(null)
  const [conflit, setConflit] = useState(false)

  useEffect(() => {
    let actif = true
    sourceRubriques.lire().then(resultat => {
      if (actif) {
        setDonnees(resultat)
        setEspaces(resultat.espaces)
      }
    }).catch(() => { if (actif) setErreur('Les espaces sont indisponibles.') })
    return () => { actif = false }
  }, [])

  async function enregistrer(commande, operation = { id: crypto.randomUUID() }) {
    setAttente(true)
    setErreur('')
    try {
      await sourceRubriques.ecrire(commande, operation)
      actualiser()
      fermer()
    } catch (echec) {
      if (echec.statut >= 400 && echec.statut < 500) setReprise(null)
      if (echec.code === 'CONFLIT_VERSION') {
        setConflit(true)
        setErreur('La liste a changé. Fermez puis rouvrez la modale pour la consulter à jour.')
      } else if (echec.statut >= 400 && echec.statut < 500) setErreur('Vérifiez les champs et vos droits.')
      else {
        setReprise({ commande, operation })
        setErreur('Enregistrement incertain. Vérifiez la même demande.')
      }
    } finally { setAttente(false) }
  }

  function deplacer(index, sens) {
    const ordre = [...espaces]
    const [espace] = ordre.splice(index, 1)
    ordre.splice(index + sens, 0, espace)
    setEspaces(ordre)
  }

  function confirmerSuppression() {
    setSuppressions([...suppressions, suppression.id])
    setEspaces(espaces.filter(courant => courant.id !== suppression.id))
    setSuppression(null)
    setErreur('')
    requestAnimationFrame(() => enregistrerRef.current?.focus())
  }

  function annulerSuppression() {
    setSuppression(null)
    requestAnimationFrame(() => declencheurSuppression.current?.focus())
  }

  function configurer() {
    enregistrer({
      action: 'configurer_espaces', revision: donnees.revision, suppressions,
      espaces: espaces.map(({ id, standard, actif, titre, debut, fin }) => ({
        id, actif, ...(standard ? {} : { titre, debut, fin })
      })),
      associations: Object.entries(associations).map(([document, emplacements]) => ({ document, emplacements }))
    })
  }

  function appliquer(espace) {
    if (!espace.titre || espace.debut && espace.fin && espace.debut >= espace.fin) {
      setErreur('Vérifiez le titre et les dates de visibilité publique.')
      return
    }
    setErreur('')
    if (creation) {
      const rang = 1 + Math.max(-1, ...Object.values(donnees.rubriques).map(rubrique => rubrique.rang))
      enregistrer({ action: 'enregistrer_rubrique', id: crypto.randomUUID(), revision: donnees.revision,
        rubrique: { titre: espace.titre, rang, visible: espace.actif, debut: espace.debut, fin: espace.fin } })
    } else {
      setEspaces(espaces.map(courant => courant.id === espace.id ? espace : courant))
      setEdition(null)
    }
  }

  const verrou = attente || Boolean(reprise) || conflit
  const pied = <>
    <button type="button" disabled={attente} onClick={fermer}>Annuler</button>
    {!creation && (edition || afficherAssociations) && <button type="button" disabled={verrou}
      onClick={() => { setEdition(null); setAfficherAssociations(false) }}>Retour à la liste</button>}
    {reprise && <ActionPrincipale disabled={attente} onClick={() => enregistrer(reprise.commande, reprise.operation)}>Vérifier la même demande</ActionPrincipale>}
    {!creation && !edition && !afficherAssociations && !reprise &&
      <ActionPrincipale ref={enregistrerRef} disabled={!donnees || verrou} onClick={configurer}>Enregistrer</ActionPrincipale>}
  </>

  return <><ModaleGestion titre={creation ? 'Créer un nouvel espace' : 'Gérer les espaces'}
    classe={creation ? undefined : 'gestion-modale-espaces'} fermer={fermer} attente={attente} pied={pied} protegerSaisie
    modifications={Boolean(donnees && (espaces !== donnees.espaces || Object.keys(associations).length))}>
    {erreur && <p role="alert">{erreur}</p>}
    {!donnees && !erreur && <p role="status">Chargement des espaces…</p>}
    {donnees && <fieldset disabled={verrou}>
      {creation || edition ? <ChampsEspace espace={edition ?? vide} appliquer={appliquer}
        ajouterDocument={edition && !edition.standard && edition.id !== inscriptionsLoisirs &&
          espaces === donnees.espaces && !Object.keys(associations).length ?
          () => ajouterDocument(edition.id) : undefined} /> :
        afficherAssociations ? <Associations espaces={espaces} documents={donnees.emplacements} associations={associations}
          appliquer={(id, emplacements) => { setAssociations({ ...associations, [id]: emplacements }); setAfficherAssociations(false) }} /> : <>
          <ul className="gestion-espaces-liste" aria-label="Espaces du centre de loisirs">{espaces.map((espace, index) => <li key={espace.id} className="gestion-espaces-ligne">
            <FlechesOrdre compactes titre={espace.titre} monter={index > 0 ? () => deplacer(index, -1) : undefined}
              descendre={index < espaces.length - 1 ? () => deplacer(index, 1) : undefined} />
            <div className="gestion-espaces-identite">
              <strong>{espace.titre}</strong>
              <small>{espace.standard ? 'Standard' : 'Personnalisé'} · <span>{espace.actif ? 'Actif' : 'Inactif'}</span></small>
            </div>
            <label className="gestion-espaces-interrupteur">
              <input type="checkbox" role="switch" aria-label={'Activer ' + espace.titre} checked={espace.actif}
                onChange={event => {
                  const actif = event.target.checked
                  setEspaces(courants => courants.map(courant => courant.id === espace.id ? { ...courant, actif } : courant))
                }} />
              <span aria-hidden="true" />
            </label>
            {!espace.standard && <>
              <button type="button" className="gestion-espaces-modifier" aria-label={'Modifier ' + espace.titre}
                title={'Modifier ' + espace.titre} onClick={() => setEdition(espace)}><Icone nom="crayon" taille={18} /></button>
              <button type="button" className="gestion-espaces-supprimer" aria-label={'Supprimer ' + espace.titre}
                title={'Supprimer ' + espace.titre} onClick={event => {
                  declencheurSuppression.current = event.currentTarget
                  setSuppression(espace)
                }}><Icone nom="corbeille" taille={18} /></button>
            </>}
          </li>)}</ul>
          <button type="button" className="gestion-espaces-reaffecter" onClick={() => setAfficherAssociations(true)}>Réaffecter un document existant</button>
        </>}
    </fieldset>}
  </ModaleGestion>
    {suppression && <ConfirmationGestion titre="Supprimer l’espace" icone="corbeille" libelle="Supprimer l’espace"
      annuler={annulerSuppression} valider={confirmerSuppression}>
      <p><strong>Êtes-vous sûr de vouloir supprimer l’espace « {suppression.titre} » ?</strong></p>
      <p>Les documents associés seront placés dans la corbeille pendant 7 jours. Les documents partagés avec d’autres espaces seront conservés.</p>
      <p><em>La suppression sera effective après enregistrement.</em></p>
    </ConfirmationGestion>}
  </>
}
