import { useEffect, useId, useRef, useState } from 'react'
import Icone from '@/components/partials/Icone'
import { ActionPrincipale } from '@/components/partials/Buttons'
import useFermetureModale from './useFermetureModale.js'

export default function ModaleGestion({ titre, icone, fermer, attente = false, large = false, classe, pied, onKeyDown, modifications = false, protegerSaisie = false, children }) {
  const ref = useRef(null)
  const entete = useRef(null)
  const id = useId()
  const saisie = useRef(false)
  const [abandon, setAbandon] = useState(false)
  function demanderFermeture() {
    if (attente || abandon) return
    if (modifications || saisie.current) setAbandon(true)
    else fermer()
  }
  const interactions = useFermetureModale(demanderFermeture)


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
  return <><dialog ref={ref} className={classes} aria-labelledby={id} onKeyDown={onKeyDown}
    {...interactions} onChangeCapture={protegerSaisie ? event => {
      if (event.target.closest('dialog') === event.currentTarget) saisie.current = true
    } : undefined}>
    <header className="gestion-modale-entete">
      {icone && <Icone nom={icone} taille={24} />}<h2 ref={entete} id={id} tabIndex={-1}>{titre}</h2>
      <button type="button" className="gestion-fermer" aria-label="Fermer" disabled={attente} onClick={demanderFermeture}>×</button>
    </header>
    <div className="gestion-modale-contenu">{children}</div>
    {pied && <footer className="gestion-modale-pied">{typeof pied === 'function' ? pied(demanderFermeture) : pied}</footer>}
  </dialog>
    {abandon && <ModaleGestion titre="Abandonner les modifications ?" icone="fichier"
      fermer={() => setAbandon(false)} classe="gestion-confirmation" pied={<>
        <button type="button" className="gestion-confirmation-annuler" onClick={() => setAbandon(false)}>Reprendre la saisie</button>
        <ActionPrincipale onClick={fermer}>Abandonner les modifications</ActionPrincipale>
      </>}>
      <p>Les modifications non enregistrées seront perdues.</p>
    </ModaleGestion>}
  </>
}
