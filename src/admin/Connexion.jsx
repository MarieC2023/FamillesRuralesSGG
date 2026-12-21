import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import logo from '@/assets/logo.png'
import { ActionPrincipale } from '@/components/partials/Buttons'
import ChampMotDePasse from './ChampMotDePasse.jsx'
import useFermetureModale from './useFermetureModale.js'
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
  const traitement = useRef(null)
  const [etape, setEtape] = useState('connexion')
  const [configuration, setConfiguration] = useState(null)
  const [identifiant, setIdentifiant] = useState('')
  const [valeur, setValeur] = useState('')
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState('')
  const [echeance, setEcheance] = useState(0)
  const [secondes, setSecondes] = useState(0)

  useEffect(() => {
    if (!echeance) return
    let minuteur
    function afficher() {
      const reste = Math.max(0, Math.ceil((echeance - performance.now()) / 1000))
      setSecondes(reste)
      if (reste > 0) minuteur = window.setTimeout(afficher, Math.max(1, echeance - performance.now() - (reste - 1) * 1000))
    }
    afficher()
    document.addEventListener('visibilitychange', afficherAuRetour)
    function afficherAuRetour() {
      window.clearTimeout(minuteur)
      afficher()
    }
    return () => { window.clearTimeout(minuteur); document.removeEventListener('visibilitychange', afficherAuRetour) }
  }, [echeance])

  useEffect(() => {
    const element = dialogue.current
    if (!element.open) element.showModal()
    return () => {
      traitement.current?.abort()
      element.close()
    }
  }, [])
  useEffect(() => {
    if (attente) return
    const selecteur = {
      connexion: '#identifiant', enrollement: '#mot-de-passe',
      totp: '#code-connexion', verification: '#code-connexion',
      aide: '.secondaire', secours: '.principal'
    }[etape]
    dialogue.current?.querySelector(selecteur)?.focus()
  }, [attente, etape])

  const interactions = useFermetureModale(fermer)

  function changerEtape(suivante) {
    setEtape(suivante)
    setValeur('')
    setErreur('')
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    if (traitement.current || performance.now() < echeance) return
    const controleur = new AbortController()
    traitement.current = controleur
    setAttente(true)
    setErreur('')
    setValeur('')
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
      if (!controleur.signal.aborted) {
        if (echec?.statut === 429 && Number.isFinite(echec.delai) && echec.delai > 0) {
          setSecondes(Math.ceil(echec.delai))
          setEcheance(performance.now() + echec.delai * 1000)
        } else setErreur(messageErreur(echec))
      }
    } finally {
      traitement.current = null
      if (!controleur.signal.aborted) setAttente(false)
    }
  }

  function fermer() {
    if (traitement.current) return
    setConfiguration(null)
    surFermeture()
  }

  return <dialog className="gestion-connexion" ref={dialogue} aria-labelledby="titre-connexion" {...interactions}>
    <button type="button" className="fermer" aria-label="Fermer" disabled={attente} onClick={fermer}>×</button>
    <img className="logo-modale" src={logo} alt="Familles Rurales Saint-Georges-des-Gardes" />
    <h2 id="titre-connexion">{titres[etape]}</h2>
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
            <ChampMotDePasse key={etape + String(attente)} id="mot-de-passe" autoComplete="current-password"
              value={valeur} onChange={event => setValeur(event.target.value)} required />
          </>}
          <ActionPrincipale type="submit" className="principal" disabled={secondes > 0}>{actions[etape]}</ActionPrincipale>
        </fieldset>
        {attente && <p role="status">Vérification en cours…</p>}
        {secondes > 0 && <p className="erreur" role="timer">{messageErreur({ statut: 429, delai: secondes })}</p>}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </form>
      {etape === 'connexion' && <button type="button" className="lien-aide" onClick={() => changerEtape('aide')}>Accès perdu ?</button>}
    </>}
  </dialog>
}
