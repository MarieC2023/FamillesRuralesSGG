import { useEffect, useState } from 'react'
import { VisuelsPublications } from '@/components/partials/ProjectionsCatalogue'

export default function ApercuFichierDocument({ apercu, titre = apercu.title }) {
  const [pdfLocal, setPdfLocal] = useState(null)
  const pdf = apercu.mediaType === 'application/pdf'
  useEffect(() => {
    if (!pdf || !apercu.href) return
    const controleur = new AbortController()
    let url
    fetch(apercu.href, { credentials: 'same-origin', cache: 'no-store', signal: controleur.signal })
      .then(reponse => {
        if (!reponse.ok || reponse.headers.get('content-type') !== 'application/pdf') throw Error('Aperçu indisponible')
        return reponse.blob()
      }).then(blob => {
        if (controleur.signal.aborted) return
        url = URL.createObjectURL(blob)
        setPdfLocal({ apercu, url })
      }).catch(() => {})
    return () => {
      controleur.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [apercu, pdf])

  return pdf && pdfLocal?.apercu === apercu ?
    <object className="w-100" height="500" type="application/pdf" data={pdfLocal.url} aria-label="Aperçu du PDF">
      <a href={apercu.href}>Télécharger le PDF privé</a>
    </object> :
    <VisuelsPublications modeAdministration titre={titre} publications={[{ ...apercu, id: apercu.documentId }]} />
}
