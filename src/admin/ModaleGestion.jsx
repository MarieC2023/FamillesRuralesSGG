import { useEffect, useId, useRef } from 'react'
import Icone from '@/components/partials/Icone'

export default function ModaleGestion({ titre, icone, fermer, attente = false, large = false, children }) {
  const ref = useRef(null)
  const id = useId()

  useEffect(() => {
    const modale = ref.current
    modale.showModal()
    return () => modale.close()
  }, [])

  return <dialog ref={ref} className={large ? 'gestion-modale gestion-modale-large' : 'gestion-modale'} aria-labelledby={id} onCancel={event => {
    event.preventDefault()
    if (!attente) fermer()
  }}>
    <header className="gestion-modale-entete">
      <Icone nom={icone} taille={24} /><h2 id={id}>{titre}</h2>
      <button type="button" className="gestion-fermer" aria-label="Fermer" disabled={attente} onClick={fermer}>×</button>
    </header>
    <div className="gestion-modale-contenu">{children}</div>
  </dialog>
}
