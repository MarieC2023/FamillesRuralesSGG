import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import logo from '@/assets/logo.png'
import { ActionPrincipale } from '@/components/partials/Buttons'
import Icone from '@/components/partials/Icone'
import './connexion.css'

const ConfigurationTotp = lazy(() => import('./ConfigurationTotp.jsx'))
const titres = {
  connexion: 'Se connecter', aide: 'Accès perdu ?', totp: 'Vérification en deux étapes',
  enrollement: 'Configurer la double authentification',
  verification: 'Associer votre application', secours: 'Conserver les codes de récupération'
}
const actions = {
  connexion: 'Se connecter', enrollement: 'Configurer la double authentification',
  verification: 'Vérifier le code à six chiffres', totp: 'Vérifier le code à six chiffres'
}

export default function Connexion({ authentifier, surConnexion, surFermeture, messageErreur }) {
  const dialogue = useRef(null)
  const titre = useRef(null)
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
  useEffect(() => { titre.current?.focus() }, [etape])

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
    setVisible(false)
    try {
      const etapeServeur = etape === 'verification' ? 'totp' : etape
      const resultat = await authentifier({ etape: etapeServeur, identifiant, valeur, signal: controleur.signal })
      if (controleur.signal.aborted) return
      if (resultat.etape === 'connecte') {
        if (etape === 'verification') {
          setConfiguration({ codes: configuration.codes })
          changerEtape('secours')
        } else surConnexion()
      } else {
        setConfiguration(resultat.configuration ?? null)
        changerEtape(resultat.configuration ? 'verification' : resultat.etape)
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
    setConfiguration(null)
    surFermeture()
  }

  return <dialog className="gestion-connexion" ref={dialogue} aria-labelledby="titre-connexion" onClose={fermer}>
    <button type="button" className="fermer" aria-label="Fermer" onClick={() => dialogue.current.close()}>×</button>
    <img className="logo-modale" src={logo} alt="Familles Rurales Saint-Georges-des-Gardes" />
    <h2 id="titre-connexion" ref={titre} tabIndex={-1}>{titres[etape]}</h2>
    {etape === 'secours' ? <>
      <p className="progression-auth">Étape 3 sur 3</p>
      <p>La double authentification est activée. Conservez ces codes dans un endroit sûr et séparé de votre téléphone.</p>
      <ul className="codes-recuperation">{configuration.codes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
      <ActionPrincipale type="button" className="principal" onClick={surConnexion}>Accéder au tableau de bord</ActionPrincipale>
    </> : etape === 'aide' ? <>
      <p>Pour un compte de restauration, contactez la direction. Pour un compte de direction, contactez la responsable technique.</p>
      <button type="button" className="secondaire" onClick={() => changerEtape('connexion')}>Retour à la connexion</button>
    </> : <>
      {etape === 'connexion' && <p>Accédez à l’espace de gestion de l’association.</p>}
      {etape === 'enrollement' && <>
        <p className="progression-auth">Étape 1 sur 3</p>
        <p>La double authentification protège votre compte avec un code généré sur votre téléphone.</p>
        <p>Pour commencer, confirmez le même mot de passe que celui utilisé pour vous connecter.</p>
      </>}
      {etape === 'verification' && <>
        <p className="progression-auth">Étape 2 sur 3</p>
        <Suspense fallback={<p role="status">Préparation du QR code…</p>}>
          <ConfigurationTotp uri={configuration.uri} cle={configuration.cle} />
        </Suspense>
      </>}
      {etape === 'totp' && <p>Saisissez le code à six chiffres affiché dans votre application d’authentification.</p>}
      <form onSubmit={soumettre} aria-busy={attente}>
        <fieldset disabled={attente}>
          {etape === 'connexion' && <>
            <label htmlFor="identifiant">Identifiant</label>
            <input id="identifiant" autoComplete="username" value={identifiant} onChange={event => setIdentifiant(event.target.value)} required />
          </>}
          {['totp', 'verification'].includes(etape) ? <>
            <label htmlFor="code-connexion">Code à six chiffres</label>
            <input id="code-connexion" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
              value={valeur} onChange={event => setValeur(event.target.value)} required />
          </> : <>
            <label htmlFor="mot-de-passe">{etape === 'enrollement' ? 'Confirmer votre mot de passe' : 'Mot de passe'}</label>
            <div className="champ-secret">
              <input id="mot-de-passe" type={visible ? 'text' : 'password'} autoComplete="current-password"
                value={valeur} onChange={event => setValeur(event.target.value)} required />
              <button type="button" aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                aria-pressed={visible} onClick={() => setVisible(!visible)}>
                <Icone nom="oeil" />
              </button>
            </div>
          </>}
          <ActionPrincipale type="submit" className="principal">{actions[etape]}</ActionPrincipale>
        </fieldset>
        {attente && <p role="status">Vérification en cours…</p>}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </form>
      {etape === 'connexion' && <button type="button" className="lien-aide" onClick={() => changerEtape('aide')}>Accès perdu ?</button>}
    </>}
  </dialog>
}
