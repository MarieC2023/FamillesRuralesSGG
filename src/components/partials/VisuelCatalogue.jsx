import { useEffect, useState } from 'react'
import PlanningCarrousel from './PlanningCarrousel'

import { titresVisuels } from '../../../shared/visuels-documentaires.js'

export default function VisuelCatalogue({ categorie, images }) {
  const titre = titresVisuels[categorie]
  const [visuel, setVisuel] = useState(null)
  const actif = Boolean(document.querySelector('meta[name="catalogue-public"][content="actif"]'))

  useEffect(() => {
    if (!actif) return
    const controleur = new AbortController()
    fetch('/api/documents?visuel=' + encodeURIComponent(categorie), {
      credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controleur.signal
    }).then(reponse => {
      if (!reponse.ok) throw new Error('Visuel indisponible')
      return reponse.json()
    }).then(resultat => {
      if (!controleur.signal.aborted) setVisuel(resultat)
    }).catch(() => {
      if (!controleur.signal.aborted) setVisuel({ etat: 'indisponible' })
    })
    return () => controleur.abort()
  }, [actif, categorie])

  if (!actif || visuel?.etat === 'historique') return <PlanningCarrousel titre={titre} images={images} />
  if (visuel?.etat === 'publie' && !visuel.annexes?.length) return <PlanningCarrousel titre={titre} images={visuel.images} />
  if (visuel?.etat === 'publie') return <div>
    <PlanningCarrousel titre={titre} images={visuel.images} />
    {visuel.annexes?.length > 0 && <ul aria-label={'Annexes — ' + titre}>
      {visuel.annexes.map(({ href, mediaType }, index) => {
        const numero = index + 1
        const format = mediaType === 'application/pdf' ? 'PDF' : 'DOCX'
        return <li key={href}><a href={href} download={'annexe-' + numero + '.' + format.toLowerCase()}>
          {titre} · Annexe {numero} ({format})
        </a></li>
      })}
    </ul>}
  </div>
  if (visuel?.etat === 'masque') return null
  return <p role="status" aria-busy={!visuel}>{titre} · {visuel ? 'visuel momentanément indisponible' : 'chargement…'}</p>
}
