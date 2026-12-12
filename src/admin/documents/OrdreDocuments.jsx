import { useState } from 'react'

export default function OrdreDocuments({ categorie, documents, source, confirmer, desactive }) {
  const elements = documents.filter(doc => doc.category === categorie && !doc.trashedAt)
    .sort((a, b) => (a.manualRank ?? Infinity) - (b.manualRank ?? Infinity) || a.title.localeCompare(b.title))
  const [demande, setDemande] = useState(null)
  const [etat, setEtat] = useState('')
  const [actif, setActif] = useState(false)
  const ids = demande?.ids ?? elements.map(doc => doc.id)

  function deplacer(index, sens) {
    const ordre = [...ids]
    const destination = index + sens
    ;[ordre[index], ordre[destination]] = [ordre[destination], ordre[index]]
    setDemande({ ids: ordre })
    setEtat('')
  }

  async function enregistrer(chronologique) {
    if (actif || desactive) return
    const action = demande?.operation ? demande : {
      ids: chronologique ? [] : ids, operation: source.creerOperation({}),
      version: elements[0].categoryRevision
    }
    setDemande(action)
    setActif(true)
    setEtat('')
    try {
      confirmer(await source.reordonner(categorie, action.ids, action.version, action.operation))
      setDemande(null)
      setEtat('Ordre enregistré.')
    } catch (echec) {
      if (echec.statut >= 400 && echec.statut < 500) setDemande(null)
      setEtat(echec.code === 'CONFLIT_ORDRE'
        ? 'L’ordre a changé. Rechargez les documents avant de recommencer.'
        : 'Ordre non confirmé.')
    } finally { setActif(false) }
  }

  if (!elements.length) return null
  return <section className="mt-4" aria-label="Ordre de la catégorie">
    <h3 className="h5">Ordre de la catégorie</h3>
    <ol>
      {(ids.length ? ids : elements.map(doc => doc.id)).map((id, index) => {
        const document = elements.find(doc => doc.id === id)
        if (!document) return null
        return <li key={id}>
          <div className="d-flex align-items-center justify-content-between gap-2 py-1">
            <span className="text-break">{document.title}</span>
            <div className="d-flex flex-shrink-0">
              <button type="button" className="btn btn-link btn-sm" aria-label={'Monter ' + document.title}
                disabled={desactive || actif || Boolean(demande?.operation) || index === 0} onClick={() => deplacer(index, -1)}>↑</button>
              <button type="button" className="btn btn-link btn-sm" aria-label={'Descendre ' + document.title}
                disabled={desactive || actif || Boolean(demande?.operation) || index === ids.length - 1} onClick={() => deplacer(index, 1)}>↓</button>
            </div>
          </div>
        </li>
      })}
    </ol>
    <button type="button" className="btn btn-outline-dark" disabled={desactive || actif || !demande}
      onClick={() => enregistrer(false)}>{demande?.operation ? 'Vérifier l’ordre' : 'Enregistrer l’ordre manuel'}</button>{' '}
    <button type="button" className="btn btn-outline-dark" disabled={desactive || actif || Boolean(demande?.operation)}
      onClick={() => enregistrer(true)}>Classer par date de publication</button>
    {etat && <p role="status">{etat}</p>}
  </section>
}
