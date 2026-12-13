import { useState } from 'react'
import { messagesAlertes } from '../../shared/alertes-documentaires.js'
import { CATEGORIES_DOCUMENTAIRES } from '../../shared/categories-documentaires.js'

const dates = new Intl.DateTimeFormat('fr-FR',{ dateStyle:'short', timeStyle:'short', timeZone:'Europe/Paris' })

export default function AlertesMetier({ alertes, nonLues, ouvrir, marquerLues }) {
  const [erreur, setErreur] = useState(false)
  const [attente, setAttente] = useState(false)
  async function acquitter(ids) {
    setAttente(true)
    setErreur(false)
    try { await marquerLues(ids) }
    catch { setErreur(true) }
    finally { setAttente(false) }
  }
  if (alertes === null) return <p>Les notifications de publication sont indisponibles.</p>
  if (!alertes.length) return <p>Aucune notification de publication.</p>
  return <section aria-label="Publications et échéances">
    {erreur && <p role="alert">Impossible de marquer ces notifications comme lues.</p>}
    {nonLues.length > 0 && <button type="button" disabled={attente} onClick={() => acquitter(nonLues.map(ev=>ev.id))}>
      Tout marquer comme lu
    </button>}
    <ul className="gestion-liste">{alertes.map(ev => <li key={ev.id}>
      <button type="button" onClick={() => ouvrir(ev)}>{messagesAlertes[ev.type]} · {CATEGORIES_DOCUMENTAIRES[ev.categorie]}</button>
      <time dateTime={ev.at}>{dates.format(new Date(ev.at))}</time>
      {!ev.lue && <button type="button" disabled={attente} onClick={() => acquitter([ev.id])}>Marquer comme lu</button>}
    </li>)}</ul>
  </section>
}
