import { useEffect, useId, useRef } from 'react'
import Icone from '@/components/partials/Icone'

export default function ModaleGestion({ titre, icone, fermer, attente = false, large = false, children }) {
  const ref = useRef(null)
  const entete = useRef(null)
  const id = useId()

  useEffect(() => {
    const modale = ref.current
    const declencheur = document.activeElement
    modale.showModal()
    entete.current?.focus()
    return () => {
      modale.close()
      if (declencheur?.isConnected) declencheur.focus()
    }
  }, [])

  return <dialog ref={ref} className={large ? 'gestion-modale gestion-modale-large' : 'gestion-modale'} aria-labelledby={id} onCancel={event => {
    event.preventDefault()
    if (!attente) fermer()
  }}>
    <header className="gestion-modale-entete">
      <Icone nom={icone} taille={24} /><h2 ref={entete} id={id} tabIndex={-1}>{titre}</h2>
      <button type="button" className="gestion-fermer" aria-label="Fermer" disabled={attente} onClick={fermer}>×</button>
    </header>
    <div className="gestion-modale-contenu">{children}</div>
  </dialog>
}
