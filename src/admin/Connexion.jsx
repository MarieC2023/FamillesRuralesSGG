import { useEffect, useRef, useState } from 'react'
import logo from '@/assets/logo.png'
import './connexion.css'

const titres = {
  connexion: 'Se connecter', aide: 'Accès perdu ?', totp: 'Vérification en deux étapes',
  enrollement: 'Configurer le second facteur'
}

export default function Connexion({ authentifier, surConnexion, surFermeture, messageErreur }) {
  const dialogue = useRef(null)
  const traitement = useRef(null)
  const [etape, setEtape] = useState('connexion')
  const [configuration, setConfiguration] = useState(null)
  const [visible, setVisible] = useState(false)
  const [identifiant, setIdentifiant] = useState('')
  const [valeur, setValeur] = useState('')
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    const element = dialogue.current
    if (!element.open) element.showModal()
    return () => traitement.current?.abort()
  }, [])

  function changerEtape(suivante) {
    setEtape(suivante)
    setValeur('')
    setVisible(false)
    setErreur('')
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    if (traitement.current) return
    const controleur = new AbortController()
    traitement.current = controleur
    setAttente(true)
    setErreur('')
    setValeur('')
    try {
      const resultat = await authentifier({ etape, identifiant, valeur, signal: controleur.signal })
      if (controleur.signal.aborted) return
      if (resultat.etape === 'connecte') surConnexion()
      else {
        setConfiguration(resultat.configuration ?? null)
        changerEtape(resultat.etape)
      }
    } catch (echec) {
      if (!controleur.signal.aborted) setErreur(messageErreur(echec))
    } finally {
      traitement.current = null
      if (!controleur.signal.aborted) setAttente(false)
    }
  }

  function fermer() {
    traitement.current?.abort()
    surFermeture()
  }

  return <dialog className="gestion-connexion" ref={dialogue} aria-labelledby="titre-connexion" onClose={fermer}>
    <button type="button" className="fermer" aria-label="Fermer" onClick={() => dialogue.current.close()}>×</button>
    <img className="logo-modale" src={logo} alt="Familles Rurales Saint-Georges-des-Gardes" />
    <h2 id="titre-connexion">{titres[etape]}</h2>
    {etape === 'aide' ? <>
      <p>Pour un compte de restauration, contacte la direction. Pour un compte de direction, contacte la responsable technique.</p>
      <button className="secondaire" onClick={() => changerEtape('connexion')}>Retour à la connexion</button>
    </> : <>
      {etape === 'connexion' && <p>Accède à l’espace de gestion de l’association.</p>}
      {configuration && <section aria-label="Configuration du second facteur">
        <p>Ajoute cette clé dans ton application d’authentification.</p>
        <p><code>{configuration.cle}</code></p>
        <details><summary>Codes de récupération à conserver dans un endroit sûr</summary>
          <ul>{configuration.codes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
        </details>
      </section>}
      <form onSubmit={soumettre}>
        {etape === 'connexion' && <>
          <label htmlFor="identifiant">Identifiant</label>
          <input id="identifiant" autoComplete="username" value={identifiant} onChange={event => setIdentifiant(event.target.value)} required />
        </>}
        {etape === 'totp' ? <>
          <label htmlFor="code-connexion">Code à six chiffres</label>
          <input id="code-connexion" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
            value={valeur} onChange={event => setValeur(event.target.value)} required />
        </> : <>
          <label htmlFor="mot-de-passe">Mot de passe</label>
          <div className="champ-secret">
            <input id="mot-de-passe" type={visible ? 'text' : 'password'} autoComplete="current-password"
              value={valeur} onChange={event => setValeur(event.target.value)} required />
            <button type="button" aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              aria-pressed={visible} onClick={() => setVisible(!visible)}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0z" />
              </svg>
            </button>
          </div>
        </>}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button type="submit" className="principal" disabled={attente}>{attente ? 'Vérification en cours…' :
          etape === 'connexion' ? 'Se connecter' : 'Continuer'}</button>
      </form>
      {etape === 'connexion' && <button className="lien-aide" onClick={() => changerEtape('aide')}>Accès perdu ?</button>}
    </>}
  </dialog>
}
