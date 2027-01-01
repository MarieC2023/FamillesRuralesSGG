import { useState } from 'react'
import ModaleGestion from './ModaleGestion.jsx'
import ConfirmationIdentite from './ConfirmationIdentite.jsx'
import PolitiqueAlertes from './PolitiqueAlertes.jsx'
import { appelAuth, messageAuth } from './client.js'
import { categoriesAlertesMaintenance } from '../../shared/parametres-maintenance.js'
import { ActionPrincipale } from '@/components/partials/Buttons'

const chemin = '/api/admin/documents/maintenance/parametres'
async function demander(parametres) {
  const reponse = await fetch(chemin, parametres ? {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(parametres)
  } : {})
  const resultat = await reponse.json()
  if (!reponse.ok) throw Object.assign(new Error('Paramètres indisponibles'), { code: resultat.erreur ?? resultat.code })
  return resultat
}

export default function ParametresMaintenance({ section, fermer, actualiser }) {
  // La lecture privée est déclenchée explicitement depuis la modale.
  const [donnees, setDonnees] = useState(null)
  const [origine, setOrigine] = useState(null)
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirmation, setConfirmation] = useState(null)
  const [message, setMessage] = useState('')
  const stockage = section === 'stockage'
  const [unite, setUnite] = useState('Mo')
  const facteur = unite === 'Go' ? 1e9 : 1e6

  async function executer(intention) {
    setAttente(true)
    setErreur('')
    setMessage('')
    try {
      const resultat = await demander(intention)
      setOrigine(resultat)
      setDonnees(resultat)
      if (intention) { setMessage('Paramètres enregistrés.'); actualiser() }
    } catch (echec) {
      if (echec.code === 'PREUVE_COMPTE_ANCIENNE') { setConfirmation({ intention }); return }
      setErreur(echec.code === 'PARAMETRES_MODIFIES' ? 'Les paramètres ont changé. Rechargez-les avant une nouvelle modification.' :
        echec.code === 'PARAMETRES_MAINTENANCE_INVALIDES' ? 'Vérifiez les adresses, les catégories et l’ordre des seuils.' :
          'Les paramètres de maintenance sont indisponibles.')
    } finally { setAttente(false) }
  }
  async function confirmer(corps) {
    setAttente(true)
    setErreur('')
    try {
      await appelAuth('/reauthentifier', { corps })
      const { intention } = confirmation
      setConfirmation(null)
      await executer(intention)
    } catch (echec) { setErreur(messageAuth(echec)) } finally { setAttente(false) }
  }
  function modifierDestinataire(index, modif) {
    setDonnees({ ...donnees, destinataires: donnees.destinataires.map((item, i) => i === index ? modif(item) : item) })
  }
  function enregistrer(event) {
    event.preventDefault()
    void executer(donnees)
  }
  return <ModaleGestion titre={stockage ? 'Gérer le stockage' : 'Configurer les alertes'} fermer={fermer} attente={attente} large
    modifications={donnees !== null && JSON.stringify(donnees) !== JSON.stringify(origine)}>
    {!stockage && <PolitiqueAlertes />}
    {message && <p role="status">{message}</p>}
    {erreur && <p role="alert">{erreur}</p>}
    {confirmation ? <ConfirmationIdentite role="SUPER_ADMIN" attente={attente} confirmer={confirmer}
      annuler={() => setConfirmation(null)} /> :
      !donnees ? <button type="button" disabled={attente} onClick={() => executer(null)}>Charger les paramètres</button> :
        <form onSubmit={enregistrer}>
          <fieldset disabled={attente}>
            {stockage ? <>
              <legend>Budget et seuils d’occupation</legend>
              <p>Le budget est une référence de gestion. Le quota fournisseur reste affiché séparément lorsqu’il est attesté.</p>
              <div className="gestion-filtres">
                <label>Budget de référence<input className="form-control" type="number" min="0" step="any"
                  value={donnees.budgetOctets == null ? '' : donnees.budgetOctets / facteur} onChange={event => {
                    const nombre = event.target.valueAsNumber
                    setDonnees({ ...donnees, budgetOctets: Number.isNaN(nombre) ? null : Math.round(nombre * facteur) })
                  }} /></label>
                <label>Unité<select className="form-select" value={unite} onChange={event => setUnite(event.target.value)}>
                  <option value="Mo">Mo</option><option value="Go">Go</option>
                </select></label>
              </div>
              <div className="gestion-filtres mt-3">{Object.entries({ vigilance: 'Vigilance', attention: 'Attention', critique: 'Critique' }).map(([cle, nom]) =>
                <label key={cle}>{nom} (%)<input className="form-control" type="number" min="1" max="100" step="1" required
                  value={donnees.seuils[cle] ?? ''} onChange={event => {
                    const nombre = event.target.valueAsNumber
                    setDonnees({ ...donnees, seuils: { ...donnees.seuils, [cle]: Number.isNaN(nombre) ? null : nombre } })
                  }} /></label>)}</div>
            </> : <>
              <legend>Destinataires des alertes techniques</legend>
              {donnees.destinataires.map((item, index) => <fieldset className="gestion-carte mb-2" key={index}>
                <legend>Destinataire {index + 1}</legend>
                <label className="d-block w-100">Adresse e-mail<input className="form-control" type="email" required maxLength={254} value={item.adresse}
                  onChange={event => modifierDestinataire(index, actuel => ({ ...actuel, adresse: event.target.value }))} /></label>
                <div className="gestion-maintenance-categories">{Object.entries(categoriesAlertesMaintenance).map(([cle, nom]) =>
                  <label key={cle}><input type="checkbox" checked={item.categories.includes(cle)} onChange={event =>
                    modifierDestinataire(index, actuel => ({ ...actuel, categories: event.target.checked ?
                      [...actuel.categories, cle] : actuel.categories.filter(valeur => valeur !== cle) }))} /> {nom}</label>)}</div>
                <button type="button" onClick={() => setDonnees({ ...donnees,
                  destinataires: donnees.destinataires.filter((_item, i) => i !== index) })}>Supprimer le destinataire</button>
              </fieldset>)}
              <button type="button" disabled={donnees.destinataires.length >= 5} onClick={() =>
                setDonnees({ ...donnees, destinataires: [...donnees.destinataires, { adresse: '', categories: [] }] })}>Ajouter un destinataire</button>
            </>}
            <div className="gestion-maintenance-commandes mt-3">
              <button type="button" className="gestion-neutre" onClick={() => executer(null)}>Recharger les paramètres</button>
              <ActionPrincipale type="submit">Enregistrer</ActionPrincipale>
            </div>
          </fieldset>
        </form>}
  </ModaleGestion>
}
