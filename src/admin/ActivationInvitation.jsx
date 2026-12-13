import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { appelAuth, messageAuth } from './client.js'

const formatReference = /^#[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

export default function ActivationInvitation() {
  const [reference] = useState(() => formatReference.test(location.hash) ? location.hash.slice(1) : null)
  const [attente, setAttente] = useState(false)
  const [active, setActive] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (reference) history.replaceState(history.state, '', location.pathname + location.search)
  }, [reference])

  async function activer(evenement) {
    evenement.preventDefault()
    if (!reference || attente) return
    const formulaire = evenement.currentTarget
    const valeurs = new FormData(formulaire)
    const password = valeurs.get('motDePasse')
    if (password !== valeurs.get('confirmation')) {
      setMessage('Les deux mots de passe doivent correspondre.')
      return
    }
    setMessage('')
    setAttente(true)
    try {
      await appelAuth('/invitation/activer', { corps:{ reference, code:valeurs.get('code'), password } })
      setActive(true)
    } catch (erreur) {
      setMessage(messageAuth(erreur))
    } finally {
      formulaire.reset()
      setAttente(false)
    }
  }

  return (
    <main className="container py-4">
      <h1>Activer votre compte</h1>
      {active ? <p role="status">Votre compte est activé. <Link to="/">Retour au site pour vous connecter</Link>.</p> :
        reference ? <form onSubmit={activer}>
          <fieldset disabled={attente}>
            <label className="form-label" htmlFor="activation-code">Code d’activation</label>
            <input id="activation-code" name="code" className="form-control mb-2" required
              pattern="[0-9]{4}-?[0-9]{4}" maxLength={9} autoComplete="one-time-code" />
            <label className="form-label" htmlFor="activation-password">Mot de passe permanent</label>
            <input id="activation-password" name="motDePasse" type="password" className="form-control mb-2"
              required minLength={8} maxLength={128} autoComplete="new-password" />
            <label className="form-label" htmlFor="activation-confirmation">Confirmer le mot de passe</label>
            <input id="activation-confirmation" name="confirmation" type="password" className="form-control mb-2"
              required minLength={8} maxLength={128} autoComplete="new-password" />
            <button type="submit" className="btn btn-dark">Activer le compte</button>
          </fieldset>
        </form> : <p role="alert">Rouvrez le lien reçu ou demandez une nouvelle invitation.</p>}
      {message && <p role="alert">{message}</p>}
    </main>
  )
}
