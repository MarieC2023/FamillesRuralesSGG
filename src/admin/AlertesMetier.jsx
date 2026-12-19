import { useState } from 'react'
import { messagesAlertes } from '../../shared/alertes-documentaires.js'
import { CATEGORIES_DOCUMENTAIRES } from '../../shared/categories-documentaires.js'
import Icone from '@/components/partials/Icone'
import ModaleGestion from './ModaleGestion.jsx'

const dates = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' })
const limiteApercu = 5
const icones = {
  programmation: 'calendrier', publication: 'check', echec_publication: 'cloche',
  expiration_7j: 'horloge', expiration_1j: 'horloge', expiration: 'horloge', visuel_absent: 'fichier'
}

function LigneNotification({ type, titre, sujet, date, nonLue, desactive, ouvrir }) {
  return <li>
    <button className="gestion-notification" type="button" disabled={desactive} onClick={ouvrir}>
      <Icone nom={icones[type] ?? 'fichier'} taille={18} />
      <span className="gestion-notification-texte"><strong>{titre}</strong>{sujet && <span>{sujet}</span>}
        {date && <time dateTime={date}>{dates.format(new Date(date))}</time>}
      </span>
      {nonLue && <span className="gestion-notification-non-lue"><span className="visually-hidden">Non lue</span></span>}
    </button>
  </li>
}

export default function AlertesMetier({ alertes, nonLues, ouvrir, marquerLues, sujetAlerte, rappels, ouvrirDocument }) {
  const [erreur, setErreur] = useState(false)
  const [attente, setAttente] = useState(false)
  const [listeComplete, setListeComplete] = useState(false)

  async function acquitter(ids, alerte) {
    setAttente(true)
    setErreur(false)
    try {
      await marquerLues(ids)
      if (alerte) ouvrir(alerte)
    } catch { setErreur(true) }
    finally { setAttente(false) }
  }

  const vide = <div role="status"><strong>Vous êtes à jour !</strong>
    <p>Vous n'avez aucune nouvelle notification.</p></div>
  const afficherActions = nonLues.length > 0
  const controles = afficherActions && <button className="gestion-notification-lien" type="button" disabled={attente}
    onClick={() => acquitter(nonLues.map(alerte => alerte.id))}>Tout marquer comme lu</button>
  const retourErreur = erreur && <p role="alert">Impossible de marquer ces notifications comme lues.</p>
  function liste(elements, classe) {
    return <ul className={'gestion-notifications-liste ' + classe}>{elements.map(alerte =>
      <LigneNotification key={alerte.id} type={alerte.type} titre={messagesAlertes[alerte.type]}
        sujet={sujetAlerte(alerte) ?? CATEGORIES_DOCUMENTAIRES[alerte.categorie]}
        date={alerte.at} nonLue desactive={attente}
        ouvrir={() => acquitter([alerte.id], alerte)} />
    )}</ul>
  }

  return <>
    <section aria-label="Publications et échéances">
      {!listeComplete && retourErreur}
      {!listeComplete && controles}
      {alertes === null ? <p>Les notifications de publication sont indisponibles.</p> :
        nonLues.length ? <>
          {liste(nonLues.slice(0, limiteApercu), 'gestion-notifications-apercu')}
          <button type="button" className="gestion-notification-lien" onClick={() => setListeComplete(true)}>
            Voir toutes les notifications ({nonLues.length})
          </button>
        </> : !listeComplete && vide}
    </section>
    {rappels?.length > 0 && <section aria-label="Rappels documentaires">
      <ul className="gestion-notifications-liste gestion-notifications-apercu">{rappels.map(doc =>
        <LigneNotification key={doc.id} type="expiration_7j" titre="Validité à confirmer" sujet={doc.title}
          date={doc.verificationDueAt} ouvrir={() => ouvrirDocument(doc)} />
      )}</ul>
    </section>}
    {listeComplete && <ModaleGestion titre="Notifications" icone="cloche"
      fermer={() => setListeComplete(false)} attente={attente}>
      {retourErreur}{controles}
      {alertes === null ? <p>Les notifications de publication sont indisponibles.</p> :
        nonLues.length ? liste(nonLues, '') : vide}
    </ModaleGestion>}
  </>
}
