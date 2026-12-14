import { useEffect, useState } from 'react'
import { sourceDocuments } from './documents/clientDocuments.js'
import Icone from '@/components/partials/Icone'

const dates = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' })
const tailles = new Intl.NumberFormat('fr-FR', { style: 'unit', unit: 'megabyte', maximumFractionDigits: 2 })
const etats = { operationnel: 'Opérationnel', avertissement: 'Avertissement', incident: 'Incident', non_verifie: 'Non vérifié' }
const services = {
  sitePublic: ['Site public', 'Aucun contrôle indépendant du site public n’a été relevé.'],
  api: ['API', 'Cette réponse provient du point de contrôle réservé à Admin+.'],
  neon: ['Neon', 'Aucun contrôle de disponibilité indépendant de Neon n’a été relevé.'],
  blob: ['Vercel Blob', 'Aucun contrôle direct des fichiers, du quota ou de l’origine Blob n’a été relevé.']
}
const repartition = { originaux: 'Originaux', visuelsOptimises: 'Visuels optimisés', archives: 'Anciennes versions seules',
  corbeille: 'Corbeille seule', autres: 'Autres objets du catalogue' }
const categories = { base: 'Base de données', fichiers: 'Fichiers', code: 'Code source' }
const date = valeur => valeur ? dates.format(new Date(valeur)) : 'Non renseigné'
const volume = octets => octets === null ? 'Non mesuré' : tailles.format(octets / 1e6)

function recommandations(rapport) {
  const actions = []
  if (['critique', 'alerte'].includes(rapport.stockage.seuil)) {
    const critique = rapport.stockage.seuil === 'critique'
    actions.push({ niveau: critique ? 'Action urgente' : 'Action à prévoir',
      probleme: critique ? 'Le stockage mesuré atteint 90 % du quota.' : 'Le stockage mesuré atteint 80 % du quota.',
      consequence: 'La marge disponible pour les prochains dépôts diminue.',
      procedure: 'Vérifier le compteur fournisseur et examiner les suppressions déjà confirmées.' })
  }
  if (rapport.stockage.dernierNettoyage?.statut === 'echec') actions.push({
    niveau: 'Action urgente', probleme: 'Le dernier nettoyage documentaire a échoué.',
    consequence: 'Des suppressions physiques peuvent être en attente.',
    procedure: 'Vérifier le dernier passage et la file de purge avant une relance autorisée.'
  })
  if (!rapport.stockage.releveAu || rapport.stockage.dernierNettoyage?.statut === 'partiel') actions.push({
    niveau: 'Action à prévoir', probleme: 'Le relevé du stockage est indisponible ou le nettoyage est partiel.',
    consequence: 'La reprise du nettoyage reste à confirmer.',
    procedure: 'Actualiser le rapport, puis consulter le détail du passage avant toute action.'
  })
  if (Object.values(rapport.sauvegardes).some(item => !item.testReussiAu)) actions.push({
    niveau: 'Entretien courant', probleme: 'Les dates de vérification des sauvegardes ne sont pas renseignées ici.',
    consequence: 'Le rapport ne permet pas de confirmer la capacité de reprise.',
    procedure: 'Utiliser les procédures de restauration approuvées sur une cible jetable.'
  })
  return actions
}

function exporter(rapport, actions) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ ...rapport, actions }, null, 2) + '\n'],
    { type: 'application/json' }))
  const lien = document.createElement('a')
  lien.href = url
  lien.download = 'rapport-maintenance.json'
  lien.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function MaintenanceAdmin() {
  const [rapport, setRapport] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [cycle, setCycle] = useState(0)
  useEffect(() => {
    const controleur = new AbortController()
    sourceDocuments.maintenance(controleur.signal).then(resultat => {
      if (!controleur.signal.aborted) setRapport(resultat)
    }, () => {
      if (!controleur.signal.aborted) setRapport(null)
    }).finally(() => {
      if (!controleur.signal.aborted) setChargement(false)
    })
    return () => controleur.abort()
  }, [cycle])

  const actions = rapport ? recommandations(rapport) : []
  return <section aria-label="Maintenance Admin+" className="gestion-maintenance">
    <div className="gestion-entete-vue">
      <h2>Rapport de maintenance</h2>
      <div className="gestion-commandes-compte">
        <button type="button" disabled={chargement} onClick={() => {
          setRapport(null)
          setChargement(true)
          setCycle(cycle + 1)
        }}>Actualiser</button>
        <button type="button" disabled={!rapport || chargement} className="gestion-neutre"
          onClick={() => exporter(rapport, actions)}>Exporter le rapport</button>
      </div>
    </div>
    {chargement ? <p role="status">Lecture du rapport de maintenance.</p> : !rapport ? <p role="alert">Rapport indisponible.</p> :
      <div className="gestion-cartes gestion-technique">
        <section className="gestion-carte">
          <h3><Icone nom="horloge" /> État du site</h3>
          {Object.entries(services).map(([id, [nom, detail]]) => {
            const service = rapport.services[id]
            return <details key={id}><summary>{nom} <span className="gestion-statut" data-etat={service.etat}>
              {etats[service.etat]}</span></summary>
              <p>{detail}</p><p>Dernier contrôle · {date(service.controleAu)}</p>
            </details>
          })}
        </section>
        <section className="gestion-carte">
          <h3>Mises à jour</h3>
          <p>Révision déployée · {rapport.revisionDeployee ? <code>{rapport.revisionDeployee}</code> : 'Non renseignée'}</p>
          <p>Surveillance des versions et des vulnérabilités · {etats[rapport.misesAJour.etat]}</p>
          <p>Les mises à jour passent par les contrôles de recette avant publication.</p>
        </section>
        <section className="gestion-carte">
          <h3>Sauvegardes et restauration</h3>
          {Object.entries(categories).map(([id, nom]) => <details key={id}><summary>{nom}</summary>
            <p>Dernier contrôle · {date(rapport.sauvegardes[id].controleAu)}</p>
            <p>Dernier test réussi · {date(rapport.sauvegardes[id].testReussiAu)}</p>
          </details>)}
        </section>
        <section className="gestion-carte">
          <h3>Gestion du stockage</h3>
          <p>Catalogue · {volume(rapport.stockage.octetsCatalogue)}</p>
          <p>Capacité fournisseur · {volume(rapport.stockage.quotaOctets)}</p>
          {rapport.stockage.quotaOctets > 0 && rapport.stockage.octetsPhysiques !== null && <progress
            aria-label="Utilisation du quota fournisseur" value={rapport.stockage.octetsPhysiques} max={rapport.stockage.quotaOctets} />}
          <dl className="gestion-mesures">{Object.entries(repartition).map(([id, nom]) => <div key={id}>
            <dt>{nom}</dt><dd>{volume(rapport.stockage.repartition[id])}</dd></div>)}</dl>
          <p>Suppressions confirmées en attente · {rapport.stockage.suppressionsEnAttente ?? 'Non mesuré'}</p>
          <p>Objets orphelins déjà marqués · {rapport.stockage.objetsOrphelinsMarques ?? 'Non mesuré'}</p>
          <p>Marques arrivées à échéance · {rapport.stockage.marquesEligibles ?? 'Non mesuré'}</p>
          <p>Dernier inventaire réussi · {date(rapport.stockage.dernierInventaireReussi)}</p>
          <p>Dernier passage · {date(rapport.stockage.dernierNettoyage?.controleAu)}</p>
          <p>Dernier nettoyage réussi · {date(rapport.stockage.dernierNettoyageReussi)}</p>
        </section>
        <section className="gestion-carte">
          <h3>Alertes par e-mail</h3>
          <p>Transport à configurer avant activation des alertes et de l’envoi de test.</p>
          <p>Dernier envoi réussi · {date(rapport.alertesMail.dernierSuccesAu)}</p>
        </section>
        <section className="gestion-carte gestion-actions-techniques">
          <h3>Actions recommandées</h3>
          {actions.length ? <ul className="gestion-liste">{actions.map(action => <li key={action.probleme}>
            <div><strong>{action.niveau}</strong><p>{action.probleme}</p><p>{action.consequence}</p><p>{action.procedure}</p></div>
          </li>)}</ul> : <p>Aucune action signalée par les contrôles disponibles.</p>}
        </section>
      </div>}
  </section>
}
