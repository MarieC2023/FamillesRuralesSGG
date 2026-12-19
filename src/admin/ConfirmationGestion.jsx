import ModaleGestion from './ModaleGestion.jsx'
import { ActionPrincipale } from '@/components/partials/Buttons'

export default function ConfirmationGestion({ titre, icone, valider, annuler, libelle, children }) {
  const pied = <>
    <button type="button" className="gestion-confirmation-annuler" onClick={annuler}>Annuler</button>
    <ActionPrincipale onClick={valider}>{libelle}</ActionPrincipale>
  </>
  return <ModaleGestion titre={titre} icone={icone} fermer={annuler} pied={pied} classe="gestion-confirmation"
    onKeyDown={event => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      annuler()
    }}>
    {children}
  </ModaleGestion>
}
