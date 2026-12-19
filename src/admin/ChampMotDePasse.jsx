import { useState } from 'react'
import Icone from '@/components/partials/Icone'
import './champ-mot-de-passe.css'

export default function ChampMotDePasse({ id, libelle = 'le mot de passe', className = '', inputClassName, ...champ }) {
  const [visible, setVisible] = useState(false)
  const basculer = () => setVisible(valeur => !valeur)
  return <div className={['champ-secret', className].filter(Boolean).join(' ')}>
    <input {...champ} className={inputClassName} id={id} type={visible ? 'text' : 'password'} />
    <button type="button" aria-controls={id} aria-label={(visible ? 'Masquer ' : 'Afficher ') + libelle}
      onMouseDown={event => event.preventDefault()} onClick={basculer} onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        if (!event.repeat) basculer()
      }}>
      <Icone nom={visible ? 'oeilBarre' : 'oeil'} />
    </button>
  </div>
}
