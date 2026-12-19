import ChampMotDePasse from './ChampMotDePasse.jsx'
import { ActionPrincipale } from '@/components/partials/Buttons'

export default function ConfirmationIdentite({ role, attente, confirmer, annuler }) {
  function soumettre(evenement) {
    evenement.preventDefault()
    if (attente) return
    const formulaire = evenement.currentTarget
    const valeurs = new FormData(formulaire)
    const corps = { password:valeurs.get('password') }
    if (role === 'SUPER_ADMIN') corps.code = valeurs.get('code')
    formulaire.reset()
    confirmer(corps)
  }

  return <form className="gestion-carte mt-3" onSubmit={soumettre} aria-label="Confirmation d’identité">
    <fieldset disabled={attente}>
      <legend>Confirmer votre identité</legend>
      <label className="form-label" htmlFor="confirmation-mot-de-passe">Mot de passe actuel</label>
      <ChampMotDePasse inputClassName="form-control" className="mb-2" id="confirmation-mot-de-passe" name="password"
        required autoComplete="current-password" />
      {role === 'SUPER_ADMIN' && <>
        <label className="form-label" htmlFor="confirmation-totp">Code de votre application d’authentification</label>
        <input className="form-control mb-2" id="confirmation-totp" name="code" required inputMode="numeric"
          autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} />
      </>}
      <ActionPrincipale type="submit">Confirmer et reprendre</ActionPrincipale>{' '}
      <button type="button" onClick={annuler}>Annuler la confirmation</button>
    </fieldset>
  </form>
}
