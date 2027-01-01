import { useEffect, useRef, useState } from 'react'
import Icone from '@/components/partials/Icone'
import ModaleGestion from './ModaleGestion.jsx'
import { lienEditorialValide } from '../../shared/contenu-editorial.js'

function noeudsFragments(parent, fragments) {
  for (const fragment of fragments) {
    let enfant = document.createTextNode(fragment.texte)
    for (const [condition, nom] of [[fragment.gras, 'strong'], [fragment.italique, 'em'], [fragment.souligne, 'u'], [fragment.lien, 'a']]) {
      if (!condition) continue
      const element = document.createElement(nom)
      if (nom === 'a' && lienEditorialValide(fragment.lien)) element.setAttribute('href', fragment.lien)
      element.append(enfant)
      enfant = element
    }
    parent.append(enfant)
  }
}

export default function SaisieEditoriale({ blocs, surface, modifier }) {
  const selection = useRef(null)
  const [lien, setLien] = useState(null)
  const [message, setMessage] = useState('')
  useEffect(() => {
    const champ = surface.current
    for (const bloc of blocs) {
      const element = document.createElement(bloc.type)
      if (bloc.elements) {
        for (const fragments of bloc.elements) {
          const item = document.createElement('li')
          noeudsFragments(item, fragments)
          element.append(item)
        }
      } else noeudsFragments(element, bloc.fragments)
      champ.append(element)
    }
    function memoriser() {
      const curseur = document.getSelection()
      if (curseur?.rangeCount && champ.contains(curseur.anchorNode) && champ.contains(curseur.focusNode)) {
        selection.current = curseur.getRangeAt(0).cloneRange()
      }
    }
    document.addEventListener('selectionchange', memoriser)
    return () => { document.removeEventListener('selectionchange', memoriser); champ.replaceChildren() }
  }, [blocs, surface])

  function appliquer(commande, valeur) {
    const champ = surface.current
    const curseur = document.getSelection()
    if (commande === 'createLink' && (!lienEditorialValide(valeur) || !selection.current || selection.current.collapsed)) {
      setMessage('Sélectionne le texte du lien et saisis une adresse interne ou HTTPS.')
      return
    }
    setMessage('')
    champ.focus()
    if (selection.current && champ.contains(selection.current.commonAncestorContainer)) {
      curseur.removeAllRanges()
      curseur.addRange(selection.current)
    }
    document.execCommand(commande, false, valeur)
    if (curseur?.rangeCount && champ.contains(curseur.anchorNode)) selection.current = curseur.getRangeAt(0).cloneRange()
    modifier()
  }

  function ouvrirLien() {
    const plage = selection.current
    if (!plage || !surface.current.contains(plage.commonAncestorContainer)) {
      setMessage('Sélectionnez le texte du lien.')
      return
    }
    const noeud = plage.commonAncestorContainer
    const ancre = (noeud.nodeType === Node.ELEMENT_NODE ? noeud : noeud.parentElement)?.closest('a')
    if (ancre && surface.current.contains(ancre)) plage.selectNodeContents(ancre)
    if (plage.collapsed) {
      setMessage('Sélectionnez le texte du lien.')
      return
    }
    setMessage('')
    setLien(ancre?.getAttribute('href') ?? '')
  }

  function enregistrerLien() {
    if (!lienEditorialValide(lien.trim())) return
    setLien(null)
    requestAnimationFrame(() => appliquer('createLink', lien.trim()))
  }

  return <>
    <div className="editorial-outils" role="group" aria-label="Mise en forme">
      <select className="form-select" defaultValue="" aria-label="Style du texte" onChange={event => {
        appliquer('formatBlock', event.target.value)
        event.target.value = ''
      }}>
        <option value="" disabled>Style du texte</option>
        <option value="p">Paragraphe</option>
        <option value="h2">Titre</option>
        <option value="h3">Sous-titre</option>
      </select>
      {[
        ['Gras', 'bold', <strong>B</strong>], ['Italique', 'italic', <em>I</em>], ['Souligné', 'underline', <u>U</u>],
        ['Liste à puces', 'insertUnorderedList', <Icone nom="liste" />],
        ['Liste numérotée', 'insertOrderedList', <Icone nom="numerotee" />],
        ['Annuler la frappe', 'undo', <Icone nom="annuler" />], ['Rétablir la frappe', 'redo', <Icone nom="retablir" />]
      ].map(([libelle, commande, icone]) => <button key={libelle} className="gestion-neutre" type="button" aria-label={libelle}
        title={libelle} onMouseDown={event => event.preventDefault()} onClick={() => appliquer(commande)}>{icone}</button>)}
      <button type="button" className="gestion-neutre" aria-label="Ajouter ou modifier un lien" title="Ajouter ou modifier un lien"
        onMouseDown={event => event.preventDefault()} onClick={ouvrirLien}><Icone nom="lien" /></button>
    </div>
    {lien !== null && <ModaleGestion titre="Lien du texte" fermer={() => setLien(null)}>
      <div>
        <label className="d-block mb-2">Adresse du lien
          <input className="form-control" value={lien} maxLength={400} onChange={event => setLien(event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); enregistrerLien() }
          }} />
        </label>
        <div className="gestion-pied-modale">
          <button type="button" className="gestion-neutre" onClick={() => setLien(null)}>Annuler</button>
          <button type="button" className="gestion-neutre" onClick={() => {
            setLien(null)
            requestAnimationFrame(() => appliquer('unlink'))
          }}>Retirer le lien</button>
          <button type="button" className="gestion-neutre" disabled={!lienEditorialValide(lien.trim())}
            onClick={enregistrerLien}>Appliquer</button>
        </div>
      </div>
    </ModaleGestion>}
    {message && <p role="alert">{message}</p>}
    <div ref={surface} className="editorial-saisie" contentEditable role="textbox" aria-label="Contenu de la section"
      aria-multiline="true" suppressContentEditableWarning onInput={modifier}
      onClick={event => { if (event.target.closest('a')) event.preventDefault() }}
      onDrop={event => event.preventDefault()} onPaste={event => {
        event.preventDefault()
        document.execCommand('insertText', false, event.clipboardData.getData('text/plain'))
        modifier()
      }} />
  </>
}
