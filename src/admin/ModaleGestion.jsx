import { useEffect, useId, useRef } from 'react'
import Icone from '@/components/partials/Icone'

export default function ModaleGestion({ titre, icone, fermer, attente = false, large = false, classe, pied, onKeyDown, children }) {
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

  const classes = ['gestion-modale', large && 'gestion-modale-large', pied && 'gestion-modale-avec-pied', classe].filter(Boolean).join(' ')
  return <dialog ref={ref} className={classes} aria-labelledby={id} onKeyDown={onKeyDown} onCancel={event => {
    event.preventDefault()
    if (!attente) fermer()
  }}>
    <header className="gestion-modale-entete">
      {icone && <Icone nom={icone} taille={24} />}<h2 ref={entete} id={id} tabIndex={-1}>{titre}</h2>
      <button type="button" className="gestion-fermer" aria-label="Fermer" disabled={attente} onClick={fermer}>×</button>
    </header>
    <div className="gestion-modale-contenu">{children}</div>
    {pied && <footer className="gestion-modale-pied">{pied}</footer>}
  </dialog>
}
