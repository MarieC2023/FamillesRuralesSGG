import { useEffect, useState } from 'react'
import ContenuBenevoles from '../components/ContenuBenevoles.jsx'
import { pageBenevolesHistorique } from '../../shared/benevoles-historiques.js'
import { pageEditorialeValide } from '../../shared/contenu-editorial.js'

export default function Benevoles() {
  const dynamique = import.meta.env.VITE_FR_CATALOGUE_CONNECTE === true ||
    Boolean(document.querySelector('meta[name="catalogue-public"][content="actif"]'))
  const [lecture, setLecture] = useState(null)

  useEffect(() => {
    if (!dynamique) return
    const controleur = new AbortController()
    async function lire() {
      const reponse = await fetch('/api/documents/benevoles', {
        credentials: 'omit', signal: controleur.signal, cache: 'no-store', redirect: 'error'
      })
      if (!reponse.ok) throw new Error('Publications indisponibles')
      const { page } = await reponse.json()
      if (page !== null && !pageEditorialeValide(page)) throw new Error('Publication invalide')
      if (!controleur.signal.aborted) setLecture({ page: page ?? pageBenevolesHistorique() })
    }
    lire().catch(() => { if (!controleur.signal.aborted) setLecture({ erreur: true }) })
    return () => controleur.abort()
  }, [dynamique])

  const page = dynamique ? lecture?.page : pageBenevolesHistorique()
  return <div className="wrapper equipe-page">
    <title>Bénévoles - Familles Rurales Saint-Georges-des-Gardes</title>
    <meta
      name="description"
      content="Les bénévoles sont au cœur de Familles Rurales.&nbsp;
      Découvrez leur rôle, leur engagement et comment rejoindre l’association&nbsp;
      à Saint-Georges-des-Gardes."
    />
    {page ? <ContenuBenevoles page={page} /> :
      <p role="status">{lecture?.erreur ? 'La page Bénévoles est temporairement indisponible.' : 'Chargement de la page Bénévoles.'}</p>}
  </div>
}
