import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { appelAuth, messageAuth } from './client.js'
import GestionDocumentaire from './GestionDocumentaire.jsx'

const roles = { ADMIN: 'Direction', MANAGER: 'Responsable restauration', SUPER_ADMIN: 'Admin+' }

export default function Administration() {
  const navigate = useNavigate()
  const [acces, setAcces] = useState({ verification: true })
  const [erreur, setErreur] = useState('')
  const [depart, setDepart] = useState(false)
  const [vue, setVue] = useState('Tableau de bord')

  useEffect(() => {
    let controleur
    const verifier = async () => {
      controleur?.abort()
      controleur = new AbortController()
      const { signal } = controleur
      try {
        const { session } = await appelAuth('/get-session', { signal })
        if (!signal.aborted) setAcces({ session: Object.hasOwn(roles, session?.role) ? session : null })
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
  }, [])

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

  if (!acces.session) return <main className="gestion-contenu">
    <h1>Espace de gestion</h1>
    <p role="status">{acces.verification ? 'Vérification de la session…' : acces.indisponible ?
      'La session n’a pas pu être vérifiée.' : 'Connecte-toi depuis le site pour accéder à l’administration.'}</p>
    <Link to="/">Retour au site public</Link>
  </main>

  const { role, utilisateur, nom } = acces.session
  const entrees = ['Tableau de bord', 'Restauration scolaire']
  if (role !== 'MANAGER') entrees.push('Centre de loisirs', 'Documents administratifs')
  entrees.push('Corbeille')
  if (role !== 'MANAGER') entrees.push('Utilisateurs')
  if (role === 'SUPER_ADMIN') entrees.push('Maintenance')
  return <GestionDocumentaire key={utilisateur + ':' + role} entrees={entrees}
    vue={entrees.includes(vue) ? vue : entrees[0]} changerVue={setVue} role={role} libelleRole={roles[role]} nom={nom}
    surMotDePasseModifie={() => navigate('/', { replace: true })} surDeconnexion={deconnexion} erreurSession={erreur} />
}
