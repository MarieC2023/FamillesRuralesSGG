import { useEffect, useState } from 'react'
import { parametresApercu } from './parametresApercu.js'

export function usePublicationsAdministratives() {
  const [publications, setPublications] = useState(null)
  const actif = Boolean(document.querySelector('meta[name="catalogue-public"][content="actif"]'))
  const apercu = Boolean(parametresApercu())

  useEffect(() => {
    if (!actif || apercu) return
    const controleur = new AbortController()
    async function lire() {
      const reponse = await fetch('/api/documents?categorie=administratif', {
        credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controleur.signal
      })
      if (!reponse.ok) return
      const resultat = await reponse.json()
      if (Array.isArray(resultat) && !controleur.signal.aborted) setPublications(resultat)
    }
    lire().catch(() => { /* Les liens historiques restent utilisables au chargement et en cas d'indisponibilité. */ })
    return () => controleur.abort()
  }, [actif, apercu])

  return actif && !apercu ? publications : null
}
