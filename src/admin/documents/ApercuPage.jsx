import { useState } from 'react'
import { instantsParis } from '../../../server/documents/dates.js'

export default function ApercuPage({ chemin, brouillon }) {
  const [date,setDate] = useState('')
  const [heure,setHeure] = useState('12:00')
  const [url,setUrl] = useState('')
  const [erreur,setErreur] = useState('')
  if (!document.querySelector('meta[name="composition-locale"][content="active"]')) return null
  return <details className="gestion-carte mb-3">
    <summary>Prévisualiser la page publique à une date choisie</summary>
    <p>Aperçu privé. Cette action ne publie aucun document.</p>
    <form className="d-flex flex-wrap gap-2 align-items-end" onSubmit={event => {
      event.preventDefault()
      const instant = instantsParis(date,heure).at(-1)?.instant
      if (!instant) {
        setUrl('')
        setErreur('Choisissez une date et une heure valides à Paris.')
        return
      }
      const parametres = new URLSearchParams({ 'apercu-date':instant })
      if (brouillon) parametres.set('apercu-brouillon',brouillon)
      setErreur('')
      setUrl(chemin+'?'+parametres)
    }}>
      <label>Date<input type="date" className="form-control" value={date} required onChange={event=>setDate(event.target.value)} /></label>
      <label>Heure de Paris<input type="time" className="form-control" value={heure} required onChange={event=>setHeure(event.target.value)} /></label>
      <button type="submit">Afficher l’aperçu</button>
    </form>
    {erreur && <p role="alert">{erreur}</p>}
    {url && <iframe src={url} title="Aperçu privé de la page choisie" className="w-100 mt-3" height="700" />}
  </details>
}
