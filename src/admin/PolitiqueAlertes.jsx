import { useState } from 'react'
import ConfirmationIdentite from './ConfirmationIdentite.jsx'
import { appelAuth, messageAuth } from './client.js'

const chemin = '/api/admin/documents/maintenance/politique-alertes'
const champs = { jour: 'Plafond quotidien', mois: 'Plafond mensuel', essais: 'Tentatives par alerte' }
const libelles = { transport_incertain: 'À vérifier', remis: 'Remis', temporaire: 'Erreur temporaire',
  rejet_definitif: 'Rejet définitif', quota_atteint: 'Quota fournisseur atteint', annulee: 'Réservation annulée' }

export default function PolitiqueAlertes() {
  const [politique, setPolitique] = useState(null)
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirmation, setConfirmation] = useState(null)
  async function executer(commande, identite) {
    setAttente(true)
    setErreur('')
    try {
      if (identite) await appelAuth('/reauthentifier', { corps: identite })
      if (commande) {
        const resultat = await fetch(chemin, { method: 'PUT', headers: { 'content-type': 'application/json' },
          body: JSON.stringify(commande) })
        if (!resultat.ok) {
          const corps = await resultat.json()
          if (corps.erreur === 'PREUVE_COMPTE_ANCIENNE' || corps.code === 'PREUVE_COMPTE_ANCIENNE') {
            setConfirmation(commande)
            return
          }
          throw new Error(resultat.status === 409 ? 'Rechargez le relevé. Un plafond a changé ou n’est plus attesté.' :
            'La politique des alertes est indisponible.')
        }
      }
      setConfirmation(null)
      const reponse = await fetch(chemin)
      if (!reponse.ok) throw new Error('La politique des alertes est indisponible.')
      setPolitique(await reponse.json())
    } catch (echec) { setErreur(echec.code ? messageAuth(echec) : echec.message) }
    finally { setAttente(false) }
  }
  function enregistrer(suspendu) {
    const { revision, jour, mois, essais } = politique
    void executer({ revision, suspendu, jour, mois, essais })
  }
  const valide = politique?.fournisseur && Object.keys(champs).every(cle =>
    Number.isInteger(politique[cle]) && politique[cle] >= 1 && politique[cle] <= politique.fournisseur[cle]) &&
    politique.jour <= politique.mois
  return <section className="gestion-carte mb-3" aria-label="Politique d’envoi des alertes">
    <h3>Politique d’envoi</h3>
    {erreur && <p role="alert">{erreur}</p>}
    {confirmation ? <ConfirmationIdentite role="SUPER_ADMIN" attente={attente}
      confirmer={corps => executer(confirmation, corps)} annuler={() => setConfirmation(null)} /> :
      !politique ? <button type="button" disabled={attente} onClick={() => executer()}>Charger la politique d’envoi</button> :
        <>
          <p role="status">{politique.suspendu ? 'File suspendue.' : 'File autorisée par la politique.'} Le transport automatique reste désactivé.</p>
          {!politique.fournisseur && <p>Aucun plafond fournisseur attesté.</p>}
          <div className="gestion-filtres">{Object.entries(champs).map(([cle, libelle]) =>
            <label key={cle}>{libelle}<input className="form-control" type="number" min="1"
              max={politique.fournisseur?.[cle]} disabled={attente || !politique.fournisseur} value={politique[cle] ?? ''}
              onChange={event => {
                const nombre = event.target.valueAsNumber
                setPolitique({ ...politique, [cle]: Number.isFinite(nombre) ? nombre : null })
              }} /></label>)}</div>
          <div className="gestion-maintenance-commandes mt-3">
            <button type="button" disabled={attente} onClick={() => executer({ revision: politique.revision, suspendu: true })}>Arrêt d’urgence</button>
            <button type="button" disabled={attente || !valide} onClick={() => enregistrer(politique.suspendu)}>Enregistrer les plafonds</button>
            {politique.suspendu && <button type="button" disabled={attente || !valide} onClick={() => enregistrer(false)}>Autoriser la reprise de la file</button>}
          </div>
          <details className="mt-3"><summary>Dernières décisions et tentatives</summary>
            <ul>{politique.historique.decisions.map((item, index) => <li key={'d'+index}>
              {new Date(item.instant).toLocaleString('fr-FR')} · {item.suspendu ? 'File suspendue' : 'File autorisée'}
              {' · '}{item.jour} par jour, {item.mois} par mois, {item.essais} tentatives
            </li>)}
            {politique.historique.tentatives.map((item, index) => <li key={'t'+index}>
              {new Date(item.instant).toLocaleString('fr-FR')} · {libelles[item.statut] ?? 'État inconnu'}
            </li>)}</ul>
          </details>
        </>}
  </section>
}
