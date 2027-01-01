import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { appelAuth, authentifierAdministration, messageAuth } from './client.js'
import { espacesAdministrables, peutVoirEspace } from '../../shared/espaces-administrables.js'
import GestionDocumentaire from './GestionDocumentaire.jsx'
import Connexion from './Connexion.jsx'
import logo from '@/assets/logo.png'
import { ActionPrincipale } from '@/components/partials/Buttons'

const roles = { ADMIN: 'Direction', MANAGER: 'Responsable restauration', SUPER_ADMIN: 'Admin+' }

export default function Administration() {
  const navigate = useNavigate()
  const [acces, setAcces] = useState({ verification: true })
  const [erreur, setErreur] = useState('')
  const [depart, setDepart] = useState(false)
  const [vue, setVue] = useState('Tableau de bord')
  const [connexion, setConnexion] = useState(false)
  const boutonConnexion = useRef(null)
  const [lecture, relire] = useState(0)

  useEffect(() => {
    let controleur
    const verifier = async () => {
      controleur?.abort()
      controleur = new AbortController()
      const { signal } = controleur
      try {
        const { session } = await appelAuth('/get-session', { signal })
        if (!signal.aborted) setAcces(ancien => ({ session: Object.hasOwn(roles, session?.role) ? session : null,
          expiree: !session && Boolean(ancien.session || ancien.expiree) }))
      } catch {
        if (!signal.aborted) setAcces({ indisponible: true })
      }
    }
    const verifierAuRetour = () => {
      if (document.visibilityState === 'visible') verifier()
    }
    verifier()
    window.addEventListener('pageshow', verifierAuRetour)
    document.addEventListener('visibilitychange', verifierAuRetour)
    return () => {
      controleur?.abort()
      window.removeEventListener('pageshow', verifierAuRetour)
      document.removeEventListener('visibilitychange', verifierAuRetour)
    }
  }, [lecture])

  async function deconnexion() {
    if (depart) return
    setDepart(true)
    setErreur('')
    try {
      await appelAuth('/sign-out', { method: 'POST' })
      navigate('/', { replace: true })
    } catch (echec) {
      setErreur(messageAuth(echec))
      setDepart(false)
    }
  }

  if (!acces.session) return <main className="gestion-entree-publique">
    <section className="gestion-carte">
      <img src={logo} alt="Familles Rurales Saint-Georges-des-Gardes" />
      <h1>Espace de gestion</h1>
      <p role="status">{acces.verification ? 'Vérification de la session.' : acces.indisponible ?
        'La session n’a pas pu être vérifiée. Tu peux te reconnecter.' : acces.expiree ?
          'Ta session a pris fin. Reconnecte-toi pour reprendre.' :
          'Connecte-toi avec ton compte pour accéder aux outils de gestion de l’association.'}</p>
      <div className="gestion-entree-actions">
        <ActionPrincipale ref={boutonConnexion} disabled={acces.verification} onClick={() => setConnexion(true)}>Se connecter</ActionPrincipale>
        <Link to="/">Retour au site public</Link>
      </div>
    </section>
    {connexion && <Connexion authentifier={authentifierAdministration} messageErreur={messageAuth}
      surFermeture={() => {
        setConnexion(false)
        requestAnimationFrame(() => boutonConnexion.current?.focus())
      }} surConnexion={() => { setConnexion(false); relire(n => n + 1) }} />}
  </main>

  const { role, utilisateur, nom, espaces } = acces.session
  const entrees = ['Tableau de bord', ...Object.entries(espacesAdministrables)
    .filter(([id]) => (id !== 'benevoles' || Array.isArray(espaces)) && peutVoirEspace(role, espaces, id)).map(([, libelle]) => libelle), 'Corbeille']
  const libelleRole = role === 'MANAGER' && Array.isArray(espaces) ? 'Gestionnaire' : roles[role]
  if (role !== 'MANAGER') entrees.push('Utilisateurs')
  if (role === 'SUPER_ADMIN') entrees.push('Maintenance')
  return <GestionDocumentaire key={[utilisateur, role, ...(espaces ?? [])].join(':')} entrees={entrees}
    vue={entrees.includes(vue) ? vue : entrees[0]} changerVue={setVue} role={role} libelleRole={libelleRole} espaces={espaces} nom={nom}
    surMotDePasseModifie={() => navigate('/', { replace: true })} surDeconnexion={deconnexion} erreurSession={erreur} />
}
