import { useEffect, useState } from 'react'
import ModaleGestion from './ModaleGestion.jsx'
import ApercuFichierDocument from './documents/ApercuFichierDocument.jsx'
import { sourceDocuments } from './documents/clientDocuments.js'
import { CATEGORIES_DOCUMENTAIRES } from '../../shared/categories-documentaires.js'

const dates = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' })
const tailles = new Intl.NumberFormat('fr-FR', { style: 'unit', unit: 'megabyte', maximumFractionDigits: 2 })
const taille = octets => tailles.format(octets / 1e6)
const nettoyage = {
  validation_particuliere: 'Conservation particulière à valider',
  candidat: 'Éligible selon la politique envisagée',
  conserve: 'À conserver selon la simulation'
}

export default function ArchivesMaintenance({ fermer }) {
  const [rapport, setRapport] = useState(null)
  const [apercu, setApercu] = useState(null)
  const [attente, setAttente] = useState(true)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    const controleur = new AbortController()
    sourceDocuments.archives(controleur.signal).then(resultat => {
      if (!controleur.signal.aborted) setRapport(resultat)
    }).catch(() => {
      if (!controleur.signal.aborted) setErreur('Les archives sont indisponibles.')
    }).finally(() => {
      if (!controleur.signal.aborted) setAttente(false)
    })
    return () => controleur.abort()
  }, [])

  async function consulter(archive) {
    setAttente(true)
    setErreur('')
    try {
      const resultat = await sourceDocuments.previsualiser({ id: archive.documentId, version: archive.versionDocument },
        { vue: 'archive', archive: archive.id })
      if (!resultat.href) throw Error('Aperçu indisponible')
      setApercu(resultat)
    } catch { setErreur('La version archivée est indisponible. Rouvrez les archives pour actualiser la liste.') }
    finally { setAttente(false) }
  }

  return <ModaleGestion titre={apercu?.title ?? 'Archives documentaires'} icone="fichier" large={Boolean(apercu)} fermer={fermer}>
    {attente && <p role="status">Lecture des archives.</p>}
    {erreur && <p role="alert">{erreur}</p>}
    {apercu ? <>
      <button type="button" className="mb-3" onClick={() => setApercu(null)}>Retour aux archives</button>
      <ApercuFichierDocument apercu={apercu} />
      <ul className="mt-3">
        {apercu.originauxArchives?.length ? apercu.originauxArchives.map(({ href, nom }, index) =>
          <li key={href}><a href={href} download>{nom ?? ('Télécharger l’original ' + (index + 1))}</a></li>) :
          <li><a href={apercu.href} download>Télécharger la version archivée</a></li>}
      </ul>
    </> : rapport && <>
      <p>Stockage des archives · {taille(rapport.octetsArchivesUniques)} de fichiers distincts</p>
      <details className="gestion-carte">
        <summary>Simulation de conservation</summary>
        <p>Délais envisagés, à valider. Simulation en lecture seule.</p>
        <ul className="mb-0">
          <li>Archives éligibles · {rapport.simulation.archivesEligibles}</li>
          <li>Documents expirés éligibles à la corbeille · {rapport.simulation.expiresEligibles}</li>
          <li>Fichiers archivés sans autre référence dans le catalogue simulé · {taille(rapport.simulation.octetsSansAutreReference)}</li>
        </ul>
        {rapport.documentsExpires.length > 0 && <ul className="gestion-liste mt-2" aria-label="Documents expirés éligibles dans la simulation">
          {rapport.documentsExpires.map(document => <li key={document.id}>
            <strong>{document.title}</strong>
            <span>{CATEGORIES_DOCUMENTAIRES[document.categorie]} · <time dateTime={document.date}>{dates.format(new Date(document.date))}</time></span>
          </li>)}
        </ul>}
      </details>
      {rapport.archives.length ? <ul className="gestion-liste">{rapport.archives.map(archive =>
        <li key={archive.documentId + '/' + archive.id}>
          <div>
            <strong>{archive.title}</strong>
            <div>{CATEGORIES_DOCUMENTAIRES[archive.categorie]} · <time dateTime={archive.date}>{dates.format(new Date(archive.date))}</time></div>
            <small>{taille(archive.octets)} · {nettoyage[archive.nettoyage]}</small>
          </div>
          <button type="button" disabled={attente} onClick={() => consulter(archive)}>Consulter</button>
        </li>)}</ul> : <p>Aucune version archivée disponible.</p>}
    </>}
  </ModaleGestion>
}
