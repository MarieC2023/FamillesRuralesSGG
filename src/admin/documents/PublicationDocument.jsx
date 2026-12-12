import { useState } from 'react'
import { instantParDefautParis, instantsParis } from '../../../server/documents/dates.js'

function DatePublication({ id, label, champ, changer }) {
  const [date, heure] = champ.valeur.split('T')
  const candidats = instantsParis(date, heure)
  return <>
    <label htmlFor={id} className="form-label">{label}</label>
    <input id={id} type="datetime-local" className="form-control mb-2"
      value={champ.valeur} onChange={event => changer({ valeur: event.target.value })} />
    {candidats.length > 1 && <p role="status">Cette heure se produit deux fois. La seconde occurrence sera retenue.</p>}
    {champ.valeur && !candidats.length && <p role="status">Si cette heure tombe dans le saut horaire, elle sera décalée de sa durée.</p>}
  </>
}

function convertir(champ) {
  if (!champ.valeur) return null
  const instant = instantParDefautParis(...champ.valeur.split('T'))
  if (!instant) throw new Error('Choisis une date valide.')
  return instant
}

const initial = { valeur: '' }

export default function PublicationDocument({ document, source, confirmer, desactive }) {
  const [debut, setDebut] = useState(initial)
  const [fin, setFin] = useState(initial)
  const [attente, setAttente] = useState(null)
  const [actif, setActif] = useState(false)
  const [erreur, setErreur] = useState('')

  async function soumettre(evenement) {
    evenement.preventDefault()
    if (actif || desactive) return
    let demande = attente
    if (!demande) {
      try {
        const startAt = convertir(debut)
        const endAt = convertir(fin)
        if (startAt && endAt && endAt <= startAt) throw new Error('La fin doit suivre le début.')
        const commande = { action: 'publier', documentId: document.id, version: document.version, startAt, endAt }
        demande = { commande, operation: source.creerOperation(document) }
      } catch (echec) {
        setErreur(echec.message)
        return
      }
    }
    setActif(true)
    setErreur('')
    try {
      confirmer(await source.publier(demande.commande, demande.operation))
      setAttente(null)
    } catch (echec) {
      if (echec?.code === 'CONFLIT_VERSION') {
        setAttente(null)
        setErreur('Ce document a changé. Recharge sa version avant de publier.')
      } else {
        setAttente(demande)
        setErreur('La publication reste à confirmer.')
      }
    } finally { setActif(false) }
  }

  return <form className="mt-4" onSubmit={soumettre}>
    <h3 className="h5">Publication</h3>
    <p>Les dates sont saisies en heure de Paris. Sans date de début, la publication est immédiate.</p>
    <fieldset disabled={desactive || actif || Boolean(attente)}>
      <DatePublication id="publication-debut" label="Début facultatif" champ={debut} changer={setDebut} />
      <DatePublication id="publication-fin" label="Fin facultative" champ={fin} changer={setFin} />
    </fieldset>
    {erreur && <p role="alert">{erreur}</p>}
    <button className="btn atelier-documents-action" disabled={desactive || actif}>
      {attente ? 'Vérifier la publication' : 'Publier'}
    </button>
  </form>
}
