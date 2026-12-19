import { useEffect, useId, useRef, useState } from 'react'
import './planningCarrousel.css'

function Agrandissement({ images, titre, fermer }) {
  const dialogue = useRef(null)
  const entete = useRef(null)
  const titreId = useId()

  useEffect(() => {
    const element = dialogue.current
    const bandeau = entete.current
    element.showModal()
    const mesurerEntete = () => element.style.setProperty('--planning-hauteur-entete', bandeau.getBoundingClientRect().height + 'px')
    mesurerEntete()
    const mesure = new ResizeObserver(mesurerEntete)
    mesure.observe(bandeau)
    return () => {
      mesure.disconnect()
      element.close()
    }
  }, [])

  return <dialog ref={dialogue} className="modal-overlay planning-agrandissement" aria-labelledby={titreId}
    onCancel={event => {
      event.preventDefault()
      event.stopPropagation()
      fermer()
    }}
    onClick={event => {
      if (event.target !== event.currentTarget) return
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) fermer()
    }}>
    <header ref={entete}>
      <h3 id={titreId}>{titre}</h3>
      <div>
        <button type="button" className="close-btn" aria-label="Fermer l’agrandissement" autoFocus onClick={fermer}>×</button>
      </div>
    </header>
    <div className="carousel" tabIndex={0} role="region" aria-label="Pages du visuel">
      {images.map((src, index) => <div className="planning-page" key={index}>
        <img key={src} src={src} alt={`Page\u00A0${index + 1}\u00A0du planning\u00A0${titre}`}
          onLoad={({ currentTarget: image }) => {
            image.style.setProperty('--planning-largeur-image', image.naturalWidth + 'px')
            image.style.setProperty('--planning-ratio-image', image.naturalWidth / image.naturalHeight)
          }} />
      </div>)}
    </div>
  </dialog>
}

export default function PlanningCarrousel({ images, titre, modeAdministration = false }) {
  const [ouvert, setOuvert] = useState(false)
  const declencheur = useRef(null)
  const ouvrir = () => setOuvert(true)
  function ouvrirAuClavier(event) {
    if (event.key === 'Enter' || (!modeAdministration && event.key === ' ')) {
      event.preventDefault()
      ouvrir()
    }
  }
  function fermer() {
    setOuvert(false)
    requestAnimationFrame(() => declencheur.current?.focus())
  }
  const classe = 'planning-miniature-container'

  return <div className="planning-wrapper d-flex flex-column align-items-center text-center">
    <h3 className="planning-titre mb-3">{titre}</h3>
    {modeAdministration ?
      <button ref={declencheur} className={classe} type="button" aria-label={'Agrandir · ' + titre}
        onClick={ouvrir} onKeyDown={ouvrirAuClavier}>
        <img src={images[0]} alt="" className="planning-miniature" />
      </button> :
      <div ref={declencheur} className={classe} role="button" tabIndex={0} onClick={ouvrir} onKeyDown={ouvrirAuClavier}>
        <img src={images[0]} alt={`Aperçu du planning\u00A0${titre}`} className="planning-miniature" />
      </div>}
    {ouvert && <Agrandissement images={images} titre={titre} fermer={fermer} />}
  </div>
}
