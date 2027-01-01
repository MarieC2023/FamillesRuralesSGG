import Icone from '@/components/partials/Icone'
import { alertesMaintenance } from './maintenance.js'

const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' })

export default function EtatTechnique({ donnees, stockage, ouvrirMaintenance }) {
  const { espace, journal } = donnees
  const alertes = alertesMaintenance(donnees)
  const releve = Date.parse(espace?.releveAu)
  return <div className="gestion-cartes gestion-technique">
    <section className="gestion-carte">
      <h2><Icone nom="horloge" /> État technique du site</h2>
      <dl className="gestion-mesures">
        <div><dt>Site public</dt><dd>Aucune mesure disponible</dd></div>
        <div><dt>Journal des comptes</dt><dd>{journal?.comptes ? 'Lecture vérifiée' : 'Lecture indisponible'}</dd></div>
        <div><dt>Stockage documentaire</dt><dd>{stockage}</dd></div>
        <div><dt>Sauvegardes</dt><dd>Aucune mesure disponible</dd></div>
      </dl>
      {Number.isFinite(releve) && <p>Relevé du catalogue le <time dateTime={espace.releveAu}>{date.format(releve)}</time></p>}
      <button type="button" onClick={ouvrirMaintenance}>Voir la maintenance <Icone nom="fleche" taille={16} /></button>
    </section>
    <section className="gestion-carte gestion-actions-techniques">
      <h2><Icone nom="fichier" /> Suivi technique</h2>
      {alertes.length ? <ul className="gestion-liste">{alertes.map(({ niveau, message }) =>
        <li key={message}><strong>{niveau}</strong><span>{message}</span></li>)}</ul> : <p>Aucune action signalée par les contrôles disponibles.</p>}
    </section>
  </div>
}
