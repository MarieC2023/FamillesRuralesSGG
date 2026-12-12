import { useEffect, useRef, useState } from 'react'
import logo from '../../src/assets/logo.png'
import accueil from '../../src/assets/entreePeri.webp'
import '../../src/variables.css'
import './styles.css'
import { activites, connecter, indicateurs, publications } from './donnees.js'

const dessins = {
  tableau: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  repas: 'M4 3v6a3 3 0 0 0 6 0V3 M7 3v18 M17 3c-3 3-3 7 0 9h3V3z M20 12v9',
  loisirs: 'M12 2l2.8 6.7L22 9.3l-5.5 4.7 1.7 7-6.2-3.8L5.8 21l1.7-7L2 9.3l7.2-.6z',
  fichier: 'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8m-8 4h8',
  corbeille: 'M3 6h18 M8 6V3h8v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7',
  compte: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21a8 8 0 0 1 16 0',
  accueil: 'M3 11l9-8 9 8 M5 10v11h14V10 M10 21v-6h4v6',
  sortie: 'M12 3H4v18h8 M10 12h11m-4-4 4 4-4 4',
  cloche: 'M18 8a6 6 0 0 0-12 0c0 6-2 8-2 8h16s-2-2-2-8 M10 20h4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  check: 'M4 12l5 5L20 6',
  calendrier: 'M4 6h16v15H4z M8 3v6m8-6v6 M4 11h16',
  horloge: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0z M12 6v6l4 2',
  plus: 'M12 5v14M5 12h14',
  fleche: 'M4 12h15m-5-5 5 5-5 5',
  oeil: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0z'
}

function Icone({ nom, taille = 20 }) {
  return <svg aria-hidden="true" width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={dessins[nom]} /></svg>
}

function Connexion({ surConnexion }) {
  const dialogue = useRef(null)
  const bouton = useRef(null)
  const [recuperation, setRecuperation] = useState(false)
  const [afficher, setAfficher] = useState(false)
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState(false)
  const [secret, setSecret] = useState('')
  const [identifiant, setIdentifiant] = useState('')
  useEffect(() => { dialogue.current.showModal() }, [])

  async function soumettre(evenement) {
    evenement.preventDefault()
    if (attente) return
    setAttente(true)
    setErreur(false)
    if (await connecter({ identifiant, motDePasse: secret })) surConnexion()
    else {
      setSecret('')
      setErreur(true)
      setAttente(false)
    }
  }

  return <>
    <header className="entete"><a className="marque" href="./"><img src={logo} alt="" /><span>Familles Rurales<small>Saint-Georges-des-Gardes</small></span></a>
      <nav aria-label="Navigation de démonstration"><a href="#accueil">Accueil</a><a href="#contact">Contact</a><button ref={bouton} onClick={() => dialogue.current.showModal()}>Connexion</button></nav>
    </header>
    <main id="accueil" className="fond-connexion"><img src={accueil} alt="" />
      <div><h1>Grandir et vivre ensemble</h1><p>Accueil périscolaire, centre de loisirs et restauration scolaire.</p></div>
    </main>
    <footer id="contact">Familles Rurales · Saint-Georges-des-Gardes</footer>
    <dialog ref={dialogue} aria-labelledby="titre-connexion" onClose={() => {
      setRecuperation(false)
      setErreur(false)
      setSecret('')
      bouton.current?.focus()
    }}>
      <button className="fermer" aria-label="Fermer" onClick={() => dialogue.current.close()}>×</button>
      <img className="logo-modale" src={logo} alt="Familles Rurales" />
      {recuperation ? <section>
        <h2 id="titre-connexion">Accès perdu ?</h2>
        <p>Pour un compte de restauration, contacte la direction. Pour un compte de direction, contacte la responsable technique.</p>
        <button className="secondaire" onClick={() => setRecuperation(false)}>Retour à la connexion</button>
      </section> : <>
        <h2 id="titre-connexion">Se connecter</h2>
        <p>Accède à l’espace de gestion de l’association.</p>
        <form onSubmit={soumettre}>
          <label htmlFor="identifiant">Identifiant</label>
          <input id="identifiant" autoComplete="username" value={identifiant} onChange={event => setIdentifiant(event.target.value)} required />
          <label htmlFor="mot-de-passe">Mot de passe</label>
          <div className="champ-secret">
            <input id="mot-de-passe" type={afficher ? 'text' : 'password'} autoComplete="current-password" value={secret} onChange={event => setSecret(event.target.value)} required />
            <button type="button" aria-label={afficher ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={afficher} onClick={() => setAfficher(!afficher)}><Icone nom="oeil" /></button>
          </div>
          {erreur && <p className="erreur" role="alert">Identifiant ou mot de passe incorrect.</p>}
          <button type="submit" className="principal" disabled={attente}>{attente ? 'Connexion en cours…' : 'Se connecter'} <Icone nom="fleche" /></button>
        </form>
        <button className="lien-aide" onClick={() => { setSecret(''); setErreur(false); setRecuperation(true) }}>Accès perdu ?</button>
      </>}
    </dialog>
  </>
}

const navigation = [['tableau', 'Tableau de bord'], ['repas', 'Restauration scolaire'], ['loisirs', 'Centre de loisirs'],
  ['fichier', 'Documents administratifs'], ['corbeille', 'Corbeille'], ['compte', 'Utilisateurs']]
const actions = ['Ajouter un menu', 'Ajouter une fiche d’allergènes', 'Ajouter un planning', 'Actualiser un document']

function Tableau({ surDeconnexion }) {
  const [menu, setMenu] = useState(() => window.innerWidth > 900)
  const [filtre, setFiltre] = useState('')
  const [message, setMessage] = useState('')
  const [panneau, setPanneau] = useState('')
  const titre = useRef(null)
  useEffect(() => { titre.current.focus() }, [])
  const visibles = publications.filter(publication => !filtre || publication.statut === filtre)
  function annoncer(nom) {
    setMessage('« ' + nom + ' » sera disponible dans son écran dédié.')
    if (window.innerWidth <= 900) setMenu(false)
  }
  return <div className="administration">
    <header className="entete administration-entete">
      <div className="entete-gauche"><button className="icone-bouton" aria-label="Navigation" aria-expanded={menu} aria-controls="navigation" onClick={() => setMenu(!menu)}><Icone nom="menu" /></button>
        <div className="marque"><img src={logo} alt="" /><span>Familles Rurales<small>Espace de gestion</small></span></div></div>
      <div className="entete-droite">
        <button className="icone-bouton" aria-label="Notifications" aria-expanded={panneau === 'Notifications'} onClick={() => setPanneau(panneau === 'Notifications' ? '' : 'Notifications')}><Icone nom="cloche" /></button>
        <button className="avatar" aria-label="Mon compte" aria-expanded={panneau === 'Mon compte'} onClick={() => setPanneau(panneau === 'Mon compte' ? '' : 'Mon compte')}>D</button>
      </div>
      {panneau && <section className="panneau-entete" aria-label={panneau}><strong>{panneau}</strong>
        <p>{panneau === 'Notifications' ? 'Un menu et une fiche arrivent à échéance le 18 décembre.' : 'Direction · Compte de démonstration'}</p>
        {panneau === 'Mon compte' && <button className="secondaire" onClick={surDeconnexion}>Se déconnecter</button>}
      </section>}
    </header>
    <div className={menu ? 'espace avec-menu' : 'espace'}>
      <aside className="barre" id="navigation" hidden={!menu}>
        <nav aria-label="Administration">{navigation.map(([icone, libelle], index) => <button key={libelle} aria-current={index === 0 ? 'page' : undefined}
          onClick={() => index ? annoncer(libelle) : (setFiltre(''), setMessage(''))}><Icone nom={icone} />{libelle}</button>)}</nav>
        <div className="barre-bas">
          <div className="stockage"><strong>Stockage</strong><progress value="286" max="1000" aria-label="Stockage fictif utilisé" /><small>286 Mo utilisés sur 1 000 Mo</small></div>
          <button onClick={surDeconnexion}><Icone nom="accueil" />Retour au site</button>
          <button onClick={surDeconnexion}><Icone nom="sortie" />Déconnexion</button>
        </div>
      </aside>
      <main className="tableau">
        <div className="titre-tableau"><div><h1 ref={titre} tabIndex={-1}>Tableau de bord</h1><p>Bienvenue dans votre espace de gestion</p></div><span className="profil">Direction</span></div>
        <div className="indicateurs" aria-label="Publications par statut">{indicateurs.map(({ titre: libelle, valeur, icone, ton, filtre: valeurFiltre = libelle }) =>
          <button key={libelle} className="indicateur" aria-pressed={filtre === valeurFiltre} onClick={() => setFiltre(filtre === valeurFiltre ? '' : valeurFiltre)}>
            <span className={'pastille ' + ton}><Icone nom={icone} /></span><span>{libelle}<strong>{valeur}</strong></span>
          </button>)}</div>
        <div className="disposition">
          <section className="carte suivis"><div className="titre-carte"><h2>Publications à suivre</h2>{filtre && <button className="lien-aide" onClick={() => setFiltre('')}>Effacer le filtre</button>}</div>
            <ul>{visibles.map(item => <li key={item.titre}><Icone nom="fichier" /><div><strong>{item.titre}</strong><small>{item.rubrique} · {item.date}</small></div>
              <span className={'statut ' + item.ton}>{item.statut}</span></li>)}</ul>
          </section>
          <div className="colonne">
            <section className="carte raccourcis"><h2>Actions rapides</h2>
              {actions.map(action => <button key={action} onClick={() => annoncer(action)}><Icone nom="plus" taille={17} />{action}</button>)}
              <span role="status">{message}</span>
            </section>
            <section className="carte entretien"><h2>Nettoyage</h2><p><Icone nom="check" taille={17} /> Dernier passage réussi · aujourd’hui</p><p><strong>2 documents</strong> à vérifier · 8 Mo récupérables</p></section>
          </div>
        </div>
        <section className="carte activites"><h2>Dernières activités</h2><ul>{activites.map(([objet, auteur, date]) =>
          <li key={objet}><strong>{objet}</strong><span>{auteur}</span><small>{date}</small></li>)}</ul></section>
      </main>
    </div>
    <footer>Familles Rurales · Saint-Georges-des-Gardes</footer>
  </div>
}

export function Atelier() {
  const [session, setSession] = useState(false)
  return session ? <Tableau surDeconnexion={() => setSession(false)} /> : <Connexion surConnexion={() => setSession(true)} />
}
