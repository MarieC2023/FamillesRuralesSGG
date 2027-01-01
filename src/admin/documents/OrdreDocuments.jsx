import { useState } from 'react'
import ModaleGestion from '../ModaleGestion.jsx'
import { ActionPrincipale } from '@/components/partials/Buttons'
import FlechesOrdre from './FlechesOrdre.jsx'
import { sourceDocuments } from './clientDocuments.js'

export default function OrdreDocuments({ documents, espace, fermer, actualiser }) {
  const [ordre, setOrdre] = useState(documents)
  const [demande, setDemande] = useState(null)
  const [attente, setAttente] = useState(false)
  const [message, setMessage] = useState('')
  const [conflit, setConflit] = useState(false)

  function deplacer(index, sens) {
    const copie = [...ordre]
    const [element] = copie.splice(index, 1)
    copie.splice(index + sens, 0, element)
    setOrdre(copie)
  }

  async function enregistrer() {
    const reference = [...documents].sort((a, b) => a.category.localeCompare(b.category))[0]
    const operation = demande ?? sourceDocuments.creerOperation({})
    setDemande(operation)
    setAttente(true)
    setMessage('')
    try {
      await sourceDocuments.reordonner(reference.category, ordre.map(doc => doc.id),
        reference.categoryRevision, operation, espace)
      actualiser()
      fermer()
    } catch (echec) {
      if (echec.statut >= 400 && echec.statut < 500) {
        setConflit(true)
        actualiser()
        setMessage('L’ordre ou les publications ont changé. Fermez puis rouvrez la fenêtre.')
      } else setMessage('Enregistrement non confirmé. Vous pouvez vérifier la même demande.')
    } finally { setAttente(false) }
  }

  return <ModaleGestion titre="Modifier l’ordre des documents" icone="ordre" fermer={fermer} attente={attente}
    modifications={ordre.some((doc, index) => doc.id !== documents[index]?.id)}>
    <ol>{ordre.map((doc, index) => {
      const titre = doc.titrePublie ?? doc.title
      return <li key={doc.id}>
        <div className="d-flex align-items-center justify-content-between gap-2 py-1">
          <span className="text-break">{titre}</span>
          <FlechesOrdre titre={titre} monter={!demande && index > 0 ? () => deplacer(index, -1) : undefined}
            descendre={!demande && index < ordre.length - 1 ? () => deplacer(index, 1) : undefined} />
        </div>
      </li>
    })}</ol>
    {message && <p role="alert">{message}</p>}
    <div className="d-flex flex-wrap gap-2">
      <button type="button" disabled={attente} onClick={fermer}>Annuler</button>
      <ActionPrincipale disabled={attente || conflit} onClick={enregistrer}>Enregistrer l’ordre</ActionPrincipale>
    </div>
  </ModaleGestion>
}
