import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import logo from '@/assets/logo.png'
import './cadre-administration.css'

export default function CadreAdministration({ entrees, vue, changerVue, role, surDeconnexion, stockage, children }) {
  const [menu, setMenu] = useState(false)
  const [panneau, setPanneau] = useState('')
  const bouton = useRef(null)
  const navigation = useRef(null)
  const titre = useRef(null)
  const changement = useRef(false)

  useEffect(() => {
    if (changement.current) titre.current?.focus()
  }, [vue])

  useEffect(() => {
    if (menu) navigation.current?.querySelector('button')?.focus()
  }, [menu])

  function fermerMenu() {
    setMenu(false)
    bouton.current?.focus()
  }

  return <div className="gestion-cadre" onKeyDown={event => {
    if (event.key === 'Escape' && menu) fermerMenu()
    else if (event.key === 'Escape' && panneau) {
      document.getElementById('bouton-gestion-' + panneau)?.focus()
      setPanneau('')
    }
  }}>
    <header className="gestion-bandeau">
      <div className="gestion-marque">
        <button type="button" className="gestion-burger" ref={bouton} aria-expanded={menu} aria-controls="gestion-lateral"
          onClick={() => menu ? fermerMenu() : setMenu(true)}>Menu</button>
        <img src={logo} alt="Familles Rurales Saint-Georges-des-Gardes" /><span>Espace de gestion</span>
      </div>
      <div className="gestion-commandes">
        <button id="bouton-gestion-notifications" aria-expanded={panneau === 'notifications'}
          onClick={() => setPanneau(panneau === 'notifications' ? '' : 'notifications')}>Notifications</button>
        <button id="bouton-gestion-compte" aria-expanded={panneau === 'compte'}
          onClick={() => setPanneau(panneau === 'compte' ? '' : 'compte')}>Mon compte</button>
      </div>
      {panneau && <section className="gestion-panneau" aria-label={panneau === 'compte' ? 'Mon compte' : 'Notifications'}>
        <strong>{panneau === 'compte' ? role : 'Notifications'}</strong>
        {panneau === 'compte' ? <button type="button" onClick={surDeconnexion}>Se déconnecter</button> :
          <p>Les notifications ne sont pas encore raccordées.</p>}
      </section>}
    </header>
    <div className="gestion-espace">
      <aside className="gestion-lateral" id="gestion-lateral" data-ouvert={menu}>
        <nav ref={navigation} aria-label="Administration">
          <button type="button" className="gestion-burger" onClick={fermerMenu}>Fermer le menu</button>
          {entrees.map(libelle => <button type="button" key={libelle} aria-current={libelle === vue ? 'page' : undefined}
            onClick={() => {
              changement.current = true
              setMenu(false)
              if (vue === libelle) titre.current?.focus()
              else changerVue(libelle)
            }}>{libelle}</button>)}
        </nav>
        <div className="gestion-accès">
          <div className="gestion-stockage"><strong>Stockage</strong><p>{stockage}</p></div>
          <Link to="/" state={{ depuisAdministration: true }}>Retour au site</Link>
          <button type="button" onClick={surDeconnexion}>Déconnexion</button>
        </div>
      </aside>
      <main className="gestion-contenu">
        <div className="gestion-titre"><h1 ref={titre} tabIndex={-1}>{vue}</h1><span>{role}</span></div>
        {children}
      </main>
    </div>
    <footer className="gestion-pied">Familles Rurales – Saint-Georges-des-Gardes</footer>
  </div>
}
