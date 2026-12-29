import { useState } from 'react'
import { CATEGORIES_DOCUMENTAIRES } from '../../../shared/categories-documentaires.js'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { sourceDocuments } from './clientDocuments.js'
import ConfirmationGestion from '../ConfirmationGestion.jsx'
import ConfirmationIdentite from '../ConfirmationIdentite.jsx'
import { appelAuth, messageAuth } from '../client.js'

import { formulerDelaiCorbeille } from './etatDocuments.js'

const dates = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' })

export default function Corbeille({ documents, direction, role, actualiser }) {
  const [demande, setDemande] = useState(null)
  const [attente, setAttente] = useState(false)
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState(false)
  const [confirmation, setConfirmation] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [type, setType] = useState('')
  const terme = recherche.trim().toLocaleLowerCase('fr')
  const visibles = documents.filter(document => {
    const nature = document.category === 'administratif' ? 'document' : 'visuel'
    const libelle = CATEGORIES_DOCUMENTAIRES[document.category] ?? ''
    return (!type || type === nature) && [document.title, libelle].some(champ => champ.toLocaleLowerCase('fr').includes(terme))
  })

  async function confirmerIdentite(corps) {
    setAttente(true)
    setMessage('')
    try {
      await appelAuth('/reauthentifier', { corps })
      setConfirmation(false)
      await agir()
    } catch (echec) {
      setErreur(true)
      setMessage(messageAuth(echec))
    } finally { setAttente(false) }
  }

  async function agir() {
    setAttente(true)
    setMessage('')
    const definitive = demande.definitive
    try {
      await sourceDocuments.publier({ documentId: demande.document.id, version: demande.document.version,
        ...(demande.document.versionCorbeille && { versionCorbeille: demande.document.versionCorbeille }),
        ...(definitive ? { action: 'supprimer_definitivement', confirmer: true } : { action: 'restaurer' }) }, demande.operation)
      setDemande(null)
      setErreur(false)
      setMessage(definitive ? 'Le document ne peut plus être restauré. Ses fichiers seront traités lors du nettoyage du stockage.' : 'Le document a été restauré.')
      actualiser()
    } catch (echec) {
      setErreur(true)
      if (echec.code === 'PREUVE_COMPTE_ANCIENNE') {
        setConfirmation(true)
        return
      }
      if (echec.statut >= 400 && echec.statut < 500) setDemande(null)
      if (echec.statut === 409) actualiser()
      setMessage(echec.code === 'BROUILLON_A_CONFIRMER' ?
        'Un brouillon de remplacement existe. Choisissez de le conserver ou de l’abandonner dans l’éditeur avant de restaurer cette version.' :
        echec.statut === 404 && definitive ?
        'Ce document n’est plus accessible pour cette action. Vérifiez vos droits et actualisez la corbeille.' :
        echec.statut === 409 ? 'Le document a changé ou son délai de récupération est écoulé.' :
          'L’action reste à vérifier. Réutilise la même demande si elle est encore affichée.')
    } finally { setAttente(false) }
  }

  return <section className="gestion-carte" aria-label="Documents en corbeille">
    {message && <p role={erreur ? 'alert' : 'status'}>{message}</p>}
    {demande && !confirmation && <ConfirmationGestion titre={demande.definitive ? 'Confirmer la suppression définitive' : 'Confirmer la restauration'}
      icone="corbeille" attente={attente} annuler={() => setDemande(null)} valider={agir}
      secondaire={!demande.definitive} afficherAnnuler={!erreur}
      libelle={erreur ? 'Vérifier la même demande' : demande.definitive ? 'Supprimer définitivement' : 'Restaurer le document'}>
      <p>{demande.document.title}</p>
      <p>{demande.definitive ? 'Le document ne pourra plus être restauré. Le nettoyage physique des fichiers est une opération distincte.' : demande.document.publicationRetablie ?
        'La publication pourra redevenir visible immédiatement.' : 'La restauration ne remettra pas le document en ligne.'}</p>
      {!demande.definitive && demande.document.emplacements?.length === 0 &&
        <p>Pour republier le document, affectez-le d’abord à un espace depuis « Gérer les espaces ».</p>}
    </ConfirmationGestion>}
    {confirmation && <ConfirmationIdentite role={role} attente={attente} confirmer={confirmerIdentite}
      annuler={() => { setConfirmation(false); setDemande(null); setErreur(false); setMessage('') }} />}
    {documents.length > 0 && <div className="gestion-filtres">
      <label>Rechercher un élément<input type="search" className="form-control" value={recherche}
        onChange={event => setRecherche(event.target.value)} placeholder="Titre ou emplacement" /></label>
      <label>Type<select className="form-select" value={type} onChange={event => setType(event.target.value)}>
        <option value="">Tous les types</option><option value="document">Documents</option><option value="visuel">Visuels</option>
      </select></label>
    </div>}
    <p className="gestion-note">Conservation : sept jours à partir de la mise en corbeille.</p>
    {!visibles.length ? <p role="status">{documents.length ? 'Aucun résultat.' : 'La corbeille documentaire est vide.'}</p> : <ul className="gestion-liste">
      {visibles.map(document => <li key={document.versionCorbeille ?? document.id}>
        <div><strong>{document.title}</strong><p>{CATEGORIES_DOCUMENTAIRES[document.category]}</p>
          <p>Placé en corbeille le {dates.format(new Date(document.trashedAt))}</p>
          {document.recuperable ? <p>Récupérable jusqu’au {dates.format(new Date(document.recuperableJusqua))}
            {Number.isInteger(document.joursRecuperationRestants) && <> · {formulerDelaiCorbeille(document)}</>}</p> :
            <p>En attente de purge</p>}</div>
        <div className="d-flex flex-wrap gap-2">
          {(document.recuperable ? [false] : []).concat(direction && document.recuperable ? [true] : []).map(definitive =>
            <ActionPrincipale className={definitive ? '' : 'gestion-action-restaurer'} key={String(definitive)} disabled={Boolean(demande)} onClick={() => {
              setErreur(false)
              setMessage('')
              setDemande({ document, definitive, operation: sourceDocuments.creerOperation(document) })
            }}>
              {definitive ? 'Supprimer définitivement' : 'Restaurer'}
            </ActionPrincipale>)}
        </div>
      </li>)}
    </ul>}
  </section>
}
