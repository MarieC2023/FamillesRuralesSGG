import ModaleGestion from './ModaleGestion.jsx'
import { ActionPrincipale } from '@/components/partials/Buttons'

export default function ConfirmationGestion({ titre, icone, valider, annuler, libelle, attente = false, secondaire = false, afficherAnnuler = true, children }) {
  const pied = <>
    {afficherAnnuler && <button type="button" className="gestion-confirmation-annuler" disabled={attente} onClick={annuler}>Annuler</button>}
      {secondaire ? <button type="button" disabled={attente} onClick={valider}>{libelle}</button> :
      <ActionPrincipale disabled={attente} onClick={valider}>{libelle}</ActionPrincipale>}
  </>
  return <ModaleGestion titre={titre} icone={icone} fermer={annuler} attente={attente} pied={pied} classe="gestion-confirmation"
    onKeyDown={event => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      if (!attente) annuler()
    }}>
    {children}
  </ModaleGestion>
}
