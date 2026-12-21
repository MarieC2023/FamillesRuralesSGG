import ModifierMotDePasse from './ModifierMotDePasse.jsx'
import AlertesMetier from './AlertesMetier.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import logo from '@/assets/logo.png'
import Footer from '@/components/layout/Footer'
import Icone from '@/components/partials/Icone'

const icones = { 'Tableau de bord': 'tableau', 'Restauration scolaire': 'repas', 'Centre de loisirs': 'loisirs',
  'Documents administratifs': 'fichier', 'Équipe salariée': 'compte', Bénévoles: 'compte', Corbeille: 'corbeille', Utilisateurs: 'compte', Maintenance: 'horloge', 'Journal d’activité': 'fichier' }
import './cadre-administration.css'
import './maquettes-administration.css'

const entreesAdministration = new Set(['Utilisateurs', 'Maintenance', 'Journal d’activité'])

export default function CadreAdministration({ entrees, vue, changerVue, role, nom, roleTechnique, surMotDePasseModifie, surDeconnexion, stockage, notifications, ouvrirDocument, alertes, alertesTechniques, ouvrirAlerte, sujetAlerte, marquerLues, rafraichirNotifications, children }) {
  const [menu, setMenu] = useState(false)
  const [modifierMotDePasse, setModifierMotDePasse] = useState(false)
  const [panneau, setPanneau] = useState('')
  const bouton = useRef(null)
  const navigation = useRef(null)
  const titre = useRef(null)
  const contenuPanneau = useRef(null)
  const changement = useRef(false)

  useEffect(() => {
    if (changement.current) titre.current?.focus()
  }, [vue])

  useEffect(() => {
    if (menu) navigation.current?.querySelector('button')?.focus()
  }, [menu])

  useEffect(() => {
    if (!panneau) return
    const controleur = new AbortController()
    document.addEventListener('pointerdown', event => {
      if (event.target.closest('dialog[open]') || contenuPanneau.current?.contains(event.target) ||
          event.target.closest('.gestion-commandes')) return
      setPanneau('')
    }, { capture: true, signal: controleur.signal })
    return () => controleur.abort()
  }, [panneau])

  function fermerMenu() {
    setMenu(false)
    bouton.current?.focus()
  }

  function fermerPanneau() {
    document.getElementById('bouton-gestion-' + panneau)?.focus()
    setPanneau('')
  }

  const nonLues = alertes?.filter(alerte => !alerte.lue) ?? []

  return <div className="gestion-cadre" onKeyDown={event => {
    if (event.key === 'Escape' && menu) fermerMenu()
    else if (event.key === 'Escape' && panneau && !event.target.closest('dialog')) {
      fermerPanneau()
    }
  }}>
    {modifierMotDePasse && <ModifierMotDePasse confirmer={surMotDePasseModifie}
      fermer={() => {
        setModifierMotDePasse(false)
        requestAnimationFrame(() => document.getElementById('bouton-gestion-compte')?.focus())
      }} />}
    <header className="gestion-bandeau">
      <div className="gestion-marque">
        <button type="button" className="gestion-burger" ref={bouton} aria-expanded={menu} aria-controls="gestion-lateral"
          onClick={() => menu ? fermerMenu() : setMenu(true)}><Icone nom="menu" /> Menu</button>
        <img src={logo} alt="Familles Rurales Saint-Georges-des-Gardes" /><span>Espace de gestion</span>
      </div>
      <div className="gestion-commandes">
        <button id="bouton-gestion-notifications" aria-label="Notifications" aria-expanded={panneau === 'notifications'}
          onClick={() => {
            if (panneau !== 'notifications') rafraichirNotifications()
            setPanneau(panneau === 'notifications' ? '' : 'notifications')
          }}><Icone nom="cloche" />
          {nonLues.length > 0 && <span aria-label={nonLues.length + ' non lues'}>{nonLues.length}</span>}</button>
        <button id="bouton-gestion-compte" className="gestion-avatar" aria-label="Mon compte" aria-expanded={panneau === 'compte'}
          onClick={() => setPanneau(panneau === 'compte' ? '' : 'compte')}><span aria-hidden="true">{role[0]}</span></button>
      </div>
      {panneau && <section ref={contenuPanneau} id="panneau-gestion" className={'gestion-panneau' + (panneau === 'notifications' ? ' gestion-panneau-notifications' : '')} aria-label={panneau === 'compte' ? 'Mon compte' : 'Notifications'}>
        <div className="gestion-panneau-entete">
          <h2>{panneau === 'compte' ? nom || role : 'Notifications'}</h2>
          <button type="button" className="gestion-panneau-fermer" aria-label="Fermer le panneau"
            onClick={fermerPanneau}>×</button>
        </div>
        {panneau === 'compte' && (nom || roleTechnique) && <p>{nom && role}
          {roleTechnique && <><br />Le mot de passe Admin+ suit la procédure de secours technique.</>}</p>}
        {panneau === 'compte' && !roleTechnique && <button type="button" onClick={() => {
          setPanneau(''); setModifierMotDePasse(true)
        }}>Modifier mon mot de passe</button>}
        {panneau === 'notifications' && alertesTechniques.length > 0 && <button type="button" onClick={() => {
          setPanneau(''); changerVue('Maintenance')
        }}>Suivi technique · {alertesTechniques.length} à consulter</button>}
        {panneau === 'notifications' && <AlertesMetier alertes={alertes} nonLues={nonLues} marquerLues={marquerLues}
          sujetAlerte={sujetAlerte} rappels={notifications}
          ouvrir={alerte => { if (ouvrirAlerte(alerte)) setPanneau('') }}
          ouvrirDocument={document => { setPanneau(''); ouvrirDocument(document) }} />}
        {panneau === 'compte' && <button type="button" onClick={surDeconnexion}>Se déconnecter</button>}
      </section>}
    </header>
    <div className="gestion-espace">
      <aside className="gestion-lateral" id="gestion-lateral" data-ouvert={menu}>
        <nav ref={navigation} aria-label="Administration">
          <button type="button" className="gestion-burger" onClick={fermerMenu}>Fermer le menu</button>
          {entrees.map((libelle, index) => <div key={libelle} className="gestion-entree-nav">
            {index === 1 && <p className="gestion-groupe-nav">Gestion des contenus</p>}
            {entreesAdministration.has(libelle) && !entreesAdministration.has(entrees[index - 1]) &&
              <p className="gestion-groupe-nav">Administration</p>}
            <button type="button" key={libelle} aria-current={libelle === vue ? 'page' : undefined}
            onClick={() => {
              changement.current = true
              setMenu(false)
              if (vue === libelle) titre.current?.focus()
              else changerVue(libelle)
            }}><Icone nom={icones[libelle]} /> {libelle}</button></div>)}
        </nav>
        <div className="gestion-accès">
          <div className="gestion-stockage"><strong>Stockage</strong>{stockage}</div>
          <Link to="/" state={{ depuisAdministration: true }}><Icone nom="accueil" /> Retour au site</Link>
          <button type="button" onClick={surDeconnexion}><Icone nom="sortie" /> Déconnexion</button>
        </div>
      </aside>
      <main className="gestion-contenu">
        <div className="gestion-titre"><h1 ref={titre} tabIndex={-1}>{vue}</h1><span>{role}</span></div>
        {children}
      </main>
    </div>
    <Footer />
  </div>
}
