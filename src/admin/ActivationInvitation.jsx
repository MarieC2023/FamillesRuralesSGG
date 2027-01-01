import ChampMotDePasse from './ChampMotDePasse.jsx'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import logo from '@/assets/logo.png'
import './connexion.css'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { appelAuth, authentifierAdministration, messageAuth } from './client.js'

const formatReference = /^#[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

export default function ActivationInvitation() {
  const navigate = useNavigate()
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
      const resultat = await appelAuth('/invitation/activer', { corps:{ reference, code:valeurs.get('code'), password } })
      setActive(true)
      if (resultat.identifiant) {
        try {
          const connexion = await authentifierAdministration({
            etape: 'connexion', identifiant: resultat.identifiant, valeur: password
          })
          if (connexion.etape === 'connecte') navigate('/administration', { replace: true })
        } catch {
          setMessage('Votre compte est activé. Utilisez le lien ci-dessous pour vous connecter.')
        }
      }
    } catch (erreur) {
      setMessage(messageAuth(erreur))
    } finally {
      formulaire.reset()
      setAttente(false)
    }
  }

  return (
    <main className="activation-invitation">
      <section className="gestion-connexion" aria-labelledby="titre-activation">
      <img className="logo-modale" src={logo} alt="Familles Rurales Saint-Georges-des-Gardes" />
      <h1 id="titre-activation">Activer votre compte</h1>
      {active ? <p role="status">Votre compte est activé. <Link to="/">Retour au site pour vous connecter</Link>.</p> :
        reference ? <form onSubmit={activer} aria-busy={attente}>
          <p>Entrez les huit chiffres du code transmis avec ce lien, puis choisissez votre mot de passe personnel.</p>
          <fieldset disabled={attente}>
            <label className="form-label" htmlFor="activation-code">Code d’activation</label>
            <input id="activation-code" name="code" className="form-control mb-2" required
              pattern="[0-9]{4}-?[0-9]{4}" maxLength={9} autoComplete="one-time-code" inputMode="numeric" placeholder="0000-0000" />
            <label className="form-label" htmlFor="activation-password">Votre mot de passe personnel</label>
            <ChampMotDePasse id="activation-password" name="motDePasse" inputClassName="form-control" className="mb-2"
              required minLength={8} maxLength={128} autoComplete="new-password" />
            <label className="form-label" htmlFor="activation-confirmation">Confirmer le mot de passe</label>
            <ChampMotDePasse id="activation-confirmation" name="confirmation" inputClassName="form-control" className="mb-2"
              required minLength={8} maxLength={128} autoComplete="new-password" libelle="la confirmation du mot de passe" />
            <ActionPrincipale type="submit">Activer mon compte</ActionPrincipale>
          </fieldset>
        </form> : <p role="alert">Rouvrez le lien reçu ou demandez une nouvelle invitation.</p>}
      {attente && <p role="status">Activation en cours…</p>}
      {message && <p role={active ? 'status' : 'alert'}>{message}</p>}
      </section>
    </main>
  )
}
