import ChampMotDePasse from './ChampMotDePasse.jsx'
import { useState } from 'react'
import { ActionPrincipale } from '@/components/partials/Buttons'
import ModaleGestion from './ModaleGestion.jsx'
import { appelAuth, messageAuth } from './client.js'

export default function ModifierMotDePasse({ fermer, confirmer }) {
  const [attente, setAttente] = useState(false)
  const [message, setMessage] = useState('')

  async function soumettre(event) {
    event.preventDefault()
    if (attente) return
    const formulaire = event.currentTarget
    const champs = new FormData(formulaire)
    const ancien = champs.get('ancien')
    const nouveau = champs.get('nouveau')
    if (nouveau === ancien || nouveau !== champs.get('confirmation')) {
      setMessage('Choisissez un nouveau mot de passe différent et vérifiez sa confirmation.')
      return
    }
    formulaire.reset()
    setAttente(true)
    setMessage('')
    try {
      await appelAuth('/mot-de-passe/modifier', { corps: { ancien, nouveau } })
      confirmer()
    } catch (erreur) {
      setMessage(erreur.statut === 401 ? 'Le mot de passe actuel est incorrect.' : messageAuth(erreur))
    } finally { setAttente(false) }
  }

  return <ModaleGestion titre="Modifier mon mot de passe" icone="compte" fermer={fermer} attente={attente} protegerSaisie>
    <p>Après enregistrement, reconnectez-vous avec votre nouveau mot de passe. Les autres sessions seront fermées.</p>
    <form onSubmit={soumettre} aria-busy={attente}>
      <fieldset disabled={attente}>
        <label className="form-label" htmlFor="passe-actuel">Mot de passe actuel</label>
        <ChampMotDePasse id="passe-actuel" name="ancien" autoComplete="current-password" inputClassName="form-control" className="mb-2" required maxLength={128} libelle="le mot de passe actuel" />
        <label className="form-label" htmlFor="passe-nouveau">Nouveau mot de passe</label>
        <ChampMotDePasse id="passe-nouveau" name="nouveau" autoComplete="new-password" inputClassName="form-control" className="mb-2" required minLength={8} maxLength={128} libelle="le nouveau mot de passe" />
        <label className="form-label" htmlFor="passe-confirmation">Confirmez le nouveau mot de passe</label>
        <ChampMotDePasse id="passe-confirmation" name="confirmation" autoComplete="new-password" inputClassName="form-control" className="mb-3" required minLength={8} maxLength={128} libelle="la confirmation du mot de passe" />
        <ActionPrincipale type="submit">Enregistrer le mot de passe</ActionPrincipale>
      </fieldset>
      {attente && <p role="status">Enregistrement en cours…</p>}
      {message && <p role="alert">{message}</p>}
    </form>
  </ModaleGestion>
}
