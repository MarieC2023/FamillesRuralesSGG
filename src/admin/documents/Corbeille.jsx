import { useState } from 'react'
import { CATEGORIES_DOCUMENTAIRES } from '../../../shared/categories-documentaires.js'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { sourceDocuments } from './clientDocuments.js'
import ConfirmationIdentite from '../ConfirmationIdentite.jsx'
import { appelAuth, messageAuth } from '../client.js'

const dates = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' })

export default function Corbeille({ documents, direction, role, actualiser }) {
  const [demande, setDemande] = useState(null)
  const [attente, setAttente] = useState(false)
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState(false)
  const [confirmation, setConfirmation] = useState(false)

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
        ...(definitive ? { action: 'supprimer_definitivement', confirmer: true } : { action: 'restaurer' }) }, demande.operation)
      setDemande(null)
      setErreur(false)
      setMessage(definitive ? 'Le document a été supprimé de la corbeille. Il ne peut plus être restauré.' : 'Le document a été restauré.')
      actualiser()
    } catch (echec) {
      setErreur(true)
      if (echec.code === 'PREUVE_COMPTE_ANCIENNE') {
        setConfirmation(true)
        return
      }
      if (echec.statut >= 400 && echec.statut < 500) setDemande(null)
      if (echec.statut === 409) actualiser()
      setMessage(echec.statut === 404 && definitive ?
        'Ce document n’est plus accessible pour cette action. Vérifiez vos droits et actualisez la corbeille.' :
        echec.statut === 409 ? 'Le document a changé ou son délai de récupération est écoulé.' :
          'L’action reste à vérifier. Réutilise la même demande si elle est encore affichée.')
    } finally { setAttente(false) }
  }

  return <section className="gestion-carte" aria-label="Documents en corbeille">
    {message && <p role={erreur ? 'alert' : 'status'}>{message}</p>}
    {demande && <section className="gestion-carte" aria-labelledby="titre-action-corbeille">
      <h2 id="titre-action-corbeille">{demande.definitive ? 'Confirmer la suppression définitive' : 'Confirmer la restauration'}</h2>
      <p>{demande.document.title}</p>
      <p>{demande.definitive ? 'Le document ne pourra plus être restauré.' : demande.document.publicationRetablie ?
        'La publication pourra redevenir visible immédiatement.' : 'La restauration ne remettra pas le document en ligne.'}</p>
      {!confirmation && <div className="d-flex flex-wrap gap-2">
        <ActionPrincipale disabled={attente} onClick={agir}>{erreur ? 'Vérifier la même demande' : 'Confirmer'}</ActionPrincipale>
        {!erreur && <button type="button" disabled={attente} onClick={() => setDemande(null)}>Annuler</button>}
      </div>}
    </section>}
    {confirmation && <ConfirmationIdentite role={role} attente={attente} confirmer={confirmerIdentite}
      annuler={() => { setConfirmation(false); setDemande(null); setErreur(false); setMessage('') }} />}
    {!documents.length ? <p>La corbeille est vide.</p> : <ul className="gestion-liste">
      {documents.map(document => <li key={document.id}>
        <div><strong>{document.title}</strong><p>{CATEGORIES_DOCUMENTAIRES[document.category]}</p>
          <p>Placé en corbeille le {dates.format(new Date(document.trashedAt))}</p>
          {document.recuperable ? <p>Récupérable jusqu’au {dates.format(new Date(document.recuperableJusqua))}
            {Number.isInteger(document.joursRecuperationRestants) && <> · {document.joursRecuperationRestants} j restant(s)</>}</p> :
            <p>En attente de purge</p>}</div>
        <div className="d-flex flex-wrap gap-2">
          {(document.recuperable ? [false] : []).concat(direction && document.recuperable ? [true] : []).map(definitive =>
            <button type="button" key={String(definitive)} disabled={Boolean(demande)} onClick={() => {
              setErreur(false)
              setMessage('')
              setDemande({ document, definitive, operation: sourceDocuments.creerOperation(document) })
            }}>
              {definitive ? 'Supprimer définitivement' : 'Restaurer'}
            </button>)}
        </div>
      </li>)}
    </ul>}
  </section>
}
