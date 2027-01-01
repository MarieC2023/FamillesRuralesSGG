import IndicateurStockage from './IndicateurStockage.jsx'
import { useEffect, useState } from 'react'
import { sourceDocuments } from './documents/clientDocuments.js'
import { ActionPrincipale } from '@/components/partials/Buttons'
import ArchivesMaintenance from './ArchivesMaintenance.jsx'
import ModaleGestion from './ModaleGestion.jsx'
import ConfirmationGestion from './ConfirmationGestion.jsx'
import ConfirmationIdentite from './ConfirmationIdentite.jsx'
import { appelAuth, messageAuth } from './client.js'
import ParametresMaintenance from './ParametresMaintenance.jsx'
import { actionsMaintenance, etatsMaintenance, exporterMaintenanceMarkdown, libellesRepartition,
  diagnosticsMaintenance, libellesEtatsDocumentaires, nomServiceMaintenance, nomsSauvegardes, nomsServicesMaintenance, porteesMaintenance, promptMaintenance, volumeMaintenance } from './rapportMaintenance.js'
import './maintenance-admin.css'

const dates = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' })
const date = valeur => valeur ? dates.format(new Date(valeur)) : 'Non renseigné'
const volume = volumeMaintenance
const nombre = valeur => valeur ?? 'Non vérifié'

function exporter(rapport) {
  const url = URL.createObjectURL(new Blob([exporterMaintenanceMarkdown(rapport)], { type: 'text/markdown;charset=utf-8' }))
  const lien = document.createElement('a')
  lien.href = url
  lien.download = 'rapport-maintenance.md'
  lien.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Bloc({ titre, actions, children }) {
  return <section className="gestion-carte gestion-maintenance-bloc">
    <h3>{titre}</h3>
    <div>{children}</div>
    <div className="gestion-maintenance-commandes">{actions}</div>
  </section>
}

function DetailsSauvegardes({ rapport }) {
  return <>
    <section className="gestion-carte mb-2">
      <h3>Restauration PostgreSQL locale</h3>
      {rapport.restaurationLocale ? <p>{date(rapport.restaurationLocale.date)} · {rapport.restaurationLocale.perimetre} ·
        {rapport.restaurationLocale.relations} relations comparées · Résultat conforme</p> :
        <p>Aucune preuve locale enregistrée pour cet environnement.</p>}
    </section>
    {Object.entries(nomsSauvegardes).map(([id, nom]) => {
      const sauvegarde = rapport.sauvegardes[id]
      return <section key={id} className="gestion-carte mb-2">
        <h3>{nom}</h3>
        <p>Protection attestée · {sauvegarde.protection ?? 'Non vérifiée'}</p>
        <p>Dernière sauvegarde confirmée · {date(sauvegarde.confirmeeAu)}</p>
        <p>Dernier contrôle d’intégrité · {date(sauvegarde.controleAu)}</p>
        <p>Durée de récupération · {sauvegarde.recuperationJours == null ? 'Non vérifiée' : sauvegarde.recuperationJours + ' jours'}</p>
        <p>Dernier test réussi · {date(sauvegarde.testReussiAu)}</p>
      </section>
    })}
    <p>Vérifier la restauration sur une cible isolée en rapprochant la base, le catalogue, les fichiers et leurs empreintes.</p>
  </>
}

export default function MaintenanceAdmin() {
  const [rapport, setRapport] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [cycle, setCycle] = useState(0)
  const [vue, setVue] = useState(null)
  const [message, setMessage] = useState('')
  const [verification, setVerification] = useState(false)
  const [inventaire, setInventaire] = useState(null)
  const [retourMail, setRetourMail] = useState('')
  const [confirmationNettoyage, setConfirmationNettoyage] = useState(null)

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

  function actualiser() {
    setChargement(true)
    setCycle(valeur => valeur + 1)
  }

  async function verifier(cible) {
    setVerification(true)
    setMessage('')
    try {
      const reponse = await fetch('/api/admin/documents/maintenance/verifier', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cible })
      })
      if (!reponse.ok) throw new Error('Controle indisponible')
      const actualise = await reponse.json()
      setRapport(actualise)
      setMessage(cible === 'misesAJour' && actualise.misesAJour?.diagnostic ? diagnosticsMaintenance[actualise.misesAJour.diagnostic] : 'Rapport actualisé. Les contrôles sans preuve restent non vérifiés.')
    } catch { setMessage('La réponse de maintenance est indisponible. Vérifie la session et la disponibilité de l’API locale.') }
    finally { setVerification(false) }
  }

  async function calculerInventaire() {
    setVue('nettoyage')
    setInventaire(null)
    setVerification(true)
    try {
      const reponse = await fetch('/api/admin/documents/maintenance/nettoyage')
      if (!reponse.ok) throw new Error('Inventaire indisponible')
      setInventaire(await reponse.json())
    } catch { setInventaire({ indisponible: true }) }
    finally { setVerification(false) }
  }

  async function appliquerNettoyage(preuve) {
    setVerification(true)
    setMessage('')
    try {
      if (preuve) await appelAuth('/reauthentifier', { corps: preuve })
      const reponse = await fetch('/api/admin/documents/maintenance/nettoyage', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ confirmer: true, instant: inventaire.instant, revision: inventaire.revision })
      })
      const bilan = await reponse.json()
      if (bilan.erreur === 'PREUVE_COMPTE_ANCIENNE' && !preuve) {
        setConfirmationNettoyage('identite')
        return
      }
      setConfirmationNettoyage(null)
      setInventaire(null)
      setVue(null)
      if (!reponse.ok) {
        setMessage(bilan.erreur === 'PLAN_NETTOYAGE_MODIFIE' ?
          'L’inventaire a changé. Consultez un nouvel aperçu avant de confirmer.' :
          'Le résultat du nettoyage doit être vérifié. Consultez un nouvel inventaire.')
      } else {
        const reste = bilan.suite || bilan.aReprendre || bilan.journalComptesAReprendre
        setMessage(bilan.supprimes + ' fichiers supprimés, ' + bilan.dejaAbsents + ' déjà absents, ' +
          bilan.misEnCorbeille + ' documents placés en corbeille. ' +
          bilan.journalDocumentsSupprimes + ' événements documentaires et ' +
          bilan.journalComptesSupprimes + ' événements des comptes retirés.' +
          (reste ? ' Un autre aperçu permettra de vérifier les éléments restant à traiter.' : ''))
      }
      actualiser()
    } catch (echec) {
      if (preuve && confirmationNettoyage === 'identite' && echec.code) {
        setMessage(messageAuth(echec))
      } else {
        setConfirmationNettoyage(null)
        setInventaire(null)
        setVue(null)
        setMessage('Le résultat du nettoyage doit être vérifié. Consultez un nouvel inventaire.')
        actualiser()
      }
    } finally { setVerification(false) }
  }

  async function copier(action) {
    try {
      await navigator.clipboard.writeText(promptMaintenance(action))
      setMessage('Prompt Codex copié.')
    } catch { setMessage('Impossible de copier le prompt. Il reste sélectionnable dans les détails.') }
  }

  const actions = actionsMaintenance(rapport)
  const stockage = rapport?.stockage

  return <section aria-label="Maintenance Admin+" className="gestion-maintenance">
    {vue === 'archives' && <ArchivesMaintenance fermer={() => setVue(null)} />}
    {['stockage', 'alertes'].includes(vue) && <ParametresMaintenance section={vue} fermer={() => setVue(null)} actualiser={actualiser} />}
    {vue === 'nettoyage' && confirmationNettoyage === 'confirmer' && <ConfirmationGestion
      titre="Confirmer le nettoyage" icone="corbeille" libelle="Exécuter le nettoyage"
      annuler={() => setConfirmationNettoyage(null)} valider={() => appliquerNettoyage()} attente={verification}>
      <p>Les fichiers et les événements éligibles de cet aperçu seront supprimés définitivement.</p>
    </ConfirmationGestion>}
    {vue === 'nettoyage' && confirmationNettoyage !== 'confirmer' && <ModaleGestion titre="Inventaire de nettoyage"
      fermer={() => { setVue(null); setConfirmationNettoyage(null) }} attente={verification}>
      {confirmationNettoyage === 'identite' ? <>
        {message && <p role="alert">{message}</p>}
        <ConfirmationIdentite role="SUPER_ADMIN" attente={verification} confirmer={appliquerNettoyage}
          annuler={() => setConfirmationNettoyage(null)} />
      </> : verification ? <p role="status">Calcul de l'inventaire.</p> : inventaire?.indisponible ?
        <p role="alert">Inventaire indisponible.</p> : inventaire && <>
          <p>Fichiers éligibles dans ce lot · {nombre(inventaire.nb)}</p>
          <p>Volume récupérable estimé · {volume(inventaire.octets)}</p>
          {!!inventaire.candidats?.length && <ul>
            {inventaire.candidats.map(({ raison, objets }) => <li key={raison}>{objets} · {{
              orphelin: 'fichiers orphelins', depot_abandonne: 'dépôts abandonnés', version_sans_reference: 'versions sans référence'
            }[raison]}</li>)}
          </ul>}
          {!!inventaire.corbeille?.length && <>
            <p>Documents expirés à placer en corbeille pour sept jours</p>
            <ul>{inventaire.corbeille.map((titre, index) => <li key={index}>{titre}</li>)}</ul>
          </>}
          {!!inventaire.corbeillesEchues && <p>Corbeilles arrivées à échéance · {inventaire.corbeillesEchues}</p>}
          {!!inventaire.archives && <p>Anciennes versions arrivées à échéance · {inventaire.archives}</p>}
          {!!inventaire.operations && <p>Reçus d’opérations expirés · {inventaire.operations}</p>}
          {inventaire.journalDocuments !== undefined && <p>Événements expirés · documents {inventaire.journalDocuments} · comptes {nombre(inventaire.journalComptes)}</p>}
          {inventaire.suite && <p>D’autres éléments pourront apparaître dans un nouvel aperçu.</p>}
          {inventaire.executable ? <ActionPrincipale disabled={!inventaire.travail}
            onClick={() => setConfirmationNettoyage('confirmer')}>Nettoyer ce lot</ActionPrincipale> :
            <p>Le nettoyage est en prévisualisation dans cet environnement.</p>}
        </>}
    </ModaleGestion>}
    {vue === 'misesAJour' && <ModaleGestion titre="Mises à jour et sécurité" large fermer={() => setVue(null)}>
      <dl className="gestion-mesures">{Object.entries({
        correctifsSecurite: 'Correctifs de sécurité', recommandees: 'Mises à jour recommandées',
        facultatives: 'Évolutions facultatives', finsSupport: 'Fins de support'
      }).map(([id, nom]) => <div key={id}><dt>{nom}</dt><dd>{nombre(rapport?.misesAJour[id])}</dd></div>)}</dl>
      <p>Les avis de sécurité et les nouvelles versions restent à vérifier auprès de leurs sources.</p>
      {rapport?.misesAJour.details?.length > 0 && <details>
        <summary>Dépendances directes installées</summary>
        <div className="gestion-dependances">
          <table className="gestion-table" aria-label="Dépendances directes">
            <thead><tr>{['Nom', 'Installée', 'Disponible', 'Nature', 'Criticité', 'Action recommandée'].map(titre =>
              <th key={titre} scope="col">{titre}</th>)}</tr></thead>
            <tbody>{rapport.misesAJour.details.map(item => {
              const avis = rapport.misesAJour.avis?.find(avis => avis.nom === item.nom)
              const nature = { correctif: 'Correctif', mineure: 'Évolution mineure', majeure: 'Évolution majeure',
                aucune: 'À jour selon le relevé' }[item.evolution]
              const recommandation = avis ? 'Vérifier l’avis et la version corrigée.' :
                nature && item.evolution !== 'aucune' ? 'Vérifier la compatibilité et le journal des changements.' :
                  item.evolution === 'aucune' ? 'Aucune selon le relevé.' : 'Obtenir un relevé vérifié.'
              return <tr key={item.nom}><th scope="row">{item.nom}</th>
                <td data-libelle="Installée">{item.version}</td>
                <td data-libelle="Disponible">{item.derniere ?? 'Non vérifiée'}</td>
                <td data-libelle="Nature">{avis ? 'Sécurité' : nature ?? 'Non vérifiée'}</td>
                <td data-libelle="Criticité">{avis?.severite ?? 'Non vérifiée'}</td>
                <td data-libelle="Action recommandée">{recommandation}</td></tr>
            })}</tbody>
          </table>
        </div>
      </details>}
    </ModaleGestion>}
    {vue === 'sauvegardes' && rapport && <ModaleGestion titre="Sauvegardes et restauration" fermer={() => setVue(null)}>
      <DetailsSauvegardes rapport={rapport} />
    </ModaleGestion>}
    {vue === 'testMail' && <ModaleGestion titre="Envoyer un e-mail de test" fermer={() => setVue(null)} attente={verification}>
      <form onSubmit={async event => {
        event.preventDefault()
        const adresse = new FormData(event.currentTarget).get('adresse')
        setVerification(true)
        setRetourMail('')
        try {
          const reponse = await fetch('/api/admin/documents/maintenance/email-test', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ adresse, confirmer: true })
          })
          setRetourMail(reponse.status === 202 ? 'Message accepté par le prestataire. La livraison reste à vérifier.' :
            reponse.status === 403 ? 'Une confirmation récente de ton identité est nécessaire.' :
              'Le prestataire n’a pas confirmé le test. Vérifie le destinataire autorisé et la configuration.')
        } catch { setRetourMail('La demande de test n’a pas pu être confirmée.') }
        finally { setVerification(false) }
      }}>
        <label className="d-block mb-3">Destinataire autorisé<input name="adresse" type="email" className="form-control" required maxLength={254} /></label>
        <ActionPrincipale type="submit" disabled={verification}>Confirmer l’envoi de test</ActionPrincipale>
        {retourMail && <p role="status">{retourMail}</p>}
      </form>
    </ModaleGestion>}
    <div className="gestion-entete-vue">
      <p>Dernière vérification générale · {date(rapport?.releveAu)}</p>
      <ActionPrincipale disabled={chargement} onClick={actualiser}>Actualiser</ActionPrincipale>
    </div>
    {chargement && <p role="status">Lecture du rapport de maintenance.</p>}
    {!chargement && !rapport && <p role="alert">Rapport indisponible.</p>}
    <section className="gestion-carte gestion-actions-techniques">
      <h3>Actions recommandées</h3>
      {message && <p role="status">{message}</p>}
      {actions.length ? <ul className="gestion-liste">{actions.map(action => <li key={action.id}>
        <details>
          <summary><strong>{action.niveau}</strong> · {action.titre}</summary>
          <p>{action.probleme}</p>
          <p>{action.consequence}</p>
          <p>{action.procedure}</p>
          <button type="button" className="gestion-neutre" onClick={() => copier(action)}>Copier le prompt Codex</button>
          <details className="mt-2"><summary>Consulter le prompt Codex</summary>
            <pre className="gestion-maintenance-prompt">{promptMaintenance(action)}</pre></details>
        </details>
      </li>)}</ul> : <p>Aucune intervention issue des résultats disponibles. Les contrôles non vérifiés restent à effectuer.</p>}
    </section>
    <div className="gestion-maintenance-commandes">
      <button type="button" className="gestion-neutre" disabled={verification} onClick={() => verifier('services')}>Vérifier les services</button>
    </div>
    <div className="gestion-maintenance-services" aria-label="État des services">
      {Object.keys(nomsServicesMaintenance).map(id => {
        const service = rapport?.services[id]
        return <article className="gestion-carte" key={id}>
          <h3>{nomServiceMaintenance(id, rapport?.environnement)}</h3>
          <p className="gestion-statut" data-etat={service?.etat}>{etatsMaintenance[service?.etat] ?? etatsMaintenance.non_verifie}</p>
          <p>{porteesMaintenance[service?.portee] ?? 'Non vérifié'}</p>
          {service?.diagnostic && <p>{diagnosticsMaintenance[service.diagnostic]}</p>}
          <p>Dernière tentative · {date(service?.tentativeAu)}</p>
          <p>Dernier succès attesté · {date(service?.reussiteAu)}</p>
        </article>
      })}
      {rapport?.postgresLocal && <article className="gestion-carte">
        <h3>PostgreSQL local</h3>
        <p className="gestion-statut" data-etat={rapport.postgresLocal.operationnel ? 'operationnel' : 'non_verifie'}>
          {rapport.postgresLocal.operationnel ? 'Lecture vérifiée' : 'Lecture non vérifiée'}
        </p>
        <p>Requête sur la base de cette recette · {date(rapport.postgresLocal.controleAu)}</p>
      </article>}
    </div>
    <div className="gestion-maintenance-grille">
      <Bloc titre="Mises à jour et sécurité" actions={<>
        <button type="button" className="gestion-neutre" onClick={() => setVue('misesAJour')}>Voir les détails</button>
        <button type="button" disabled={verification} onClick={() => verifier('misesAJour')}>Vérifier les mises à jour</button>
      </>}>
        <p>Révision déployée · {rapport?.revisionDeployee ? <code>{rapport.revisionDeployee}</code> : 'Non renseignée'}</p>
        <p>Dernier déploiement · {date(rapport?.deploiementAu)}</p>
        <p>Dernière tentative · {date(rapport?.misesAJour.controleAu)}</p>
        <p>Dernier relevé disponible · {date(rapport?.misesAJour.releveAu)}</p>
        <p>Vulnérabilités · {nombre(rapport?.misesAJour.vulnerabilites)}</p>
        {rapport?.misesAJour.diagnostic && <p>{diagnosticsMaintenance[rapport.misesAJour.diagnostic]}</p>}
        <p>Mises à jour disponibles · {nombre(rapport?.misesAJour.misesAJour ?? rapport?.misesAJour.disponibles)}</p>
        <p>Environnement serveur · {rapport?.misesAJour.node ?? 'Non vérifié'}</p>
      </Bloc>
      <Bloc titre="Sauvegardes et restauration" actions={<>
        <button type="button" className="gestion-neutre" disabled={!rapport} onClick={() => setVue('sauvegardes')}>Voir les détails</button>
        <button type="button" disabled={verification} onClick={() => verifier('sauvegardes')}>Vérifier les sauvegardes</button>
      </>}>
        {Object.entries(nomsSauvegardes).map(([id, nom]) => <p key={id}>{nom} · {date(rapport?.sauvegardes[id].confirmeeAu)}</p>)}
        <p>Dernier test PostgreSQL local · {date(rapport?.restaurationLocale?.date)}
          {rapport?.restaurationLocale && ' · ' + rapport.restaurationLocale.relations + ' relations comparées'}</p>
        <p>Dernier test fournisseur · {date(Object.values(rapport?.sauvegardes ?? {}).map(item =>
          item.testReussiAu).filter(Boolean).sort().at(-1))}</p>
        <p>Prochaine échéance recommandée · {date(Object.values(rapport?.sauvegardes ?? {}).map(item =>
          item.prochainTestAu).filter(Boolean).sort()[0])}</p>
      </Bloc>
      <Bloc titre="Gestion du stockage" actions={<>
        <button type="button" className="gestion-neutre" onClick={() => setVue('archives')}>Consulter les archives</button>
        <button type="button" onClick={() => setVue('stockage')}>Gérer le stockage</button>
        <button type="button" className="gestion-neutre" disabled={verification} onClick={calculerInventaire}>Examiner le nettoyage</button>
      </>}>
        <IndicateurStockage octets={stockage?.octetsCatalogue} budget={stockage?.budgetOctets}
          seuils={stockage?.seuils} portee="Catalogue complet, portraits compris" />
        <p>Archives documentaires · {volume(stockage?.octetsArchivesDocumentaires)} de fichiers distincts</p>
        <p>La ventilation classe chaque fichier une seule fois. Un fichier archivé encore utilisé peut figurer dans une autre catégorie.</p>
        {stockage?.archivesDansVentilation && <details>
          <summary>Comparer les montants sur le même relevé</summary>
          <p>Révision {stockage.revisionCatalogue ?? 'non renseignée'} · {date(stockage.releveAu)}</p>
          <p>Sous-total des documents hors portraits · {volume(stockage.octetsTableauDocuments)}</p>
          <p>Photographies d’équipe incluses dans le total · {volume(stockage.repartition.photosEquipe)}</p>
          <p>Répartition des fichiers du résumé Archives dans la ventilation :</p>
          <ul>{Object.entries(stockage.archivesDansVentilation).map(([id, octets]) =>
            <li key={id}>{libellesRepartition[id] ?? 'Hors périmètre'} · {volume(octets)} ({octets.toLocaleString('fr-FR')} octets)</li>)}</ul>
          <p>Ventilation Archives hors résumé documentaire · {volume(stockage.octetsArchivesVentilationHorsResume)}</p>
        </details>}
        <p>Images historiques Bénévoles intégrées au site, hors catalogue · {volume(stockage?.octetsImagesBenevolesHistoriques)}</p>
        <p>Utilisation physique · {volume(stockage?.octetsPhysiques)}</p>
        <p>Quota fournisseur · {volume(stockage?.quotaOctets)}</p>
        {stockage?.quotaOctets != null && <IndicateurStockage octets={stockage.octetsPhysiques} budget={stockage.quotaOctets}
          seuils={stockage.seuils} portee="Mesure physique du fournisseur" reference="Quota fournisseur" />}
        {stockage?.seuils && <p>Seuils · Vigilance {stockage.seuils.vigilance} % · Attention {stockage.seuils.attention} % · Critique {stockage.seuils.critique} %</p>}
        <details><summary>Ventilation du catalogue</summary><dl className="gestion-mesures">{Object.entries(libellesRepartition)
          .filter(([id]) => stockage?.repartition?.[id] != null).map(([id, nom]) => <div key={id}>
            <dt>{nom}</dt><dd>{volume(stockage.repartition[id])}</dd></div>)}</dl></details>
        {stockage?.ventilation && <details>
          <summary>Volumes par état documentaire</summary>
          <dl className="gestion-mesures">{Object.entries(libellesEtatsDocumentaires).filter(([id]) => stockage.ventilation[id]).map(([id, nom]) => <div key={id}>
            <dt>{nom}</dt><dd>{volume(stockage.ventilation[id].octetsUniques)}</dd></div>)}</dl>
          <p>Un fichier partagé peut être compté dans plusieurs états. Le total du catalogue déduplique chaque fichier.</p>
        </details>}
        <p>Dernier nettoyage réussi · {date(stockage?.dernierNettoyageReussi)}</p>
      </Bloc>
      <Bloc titre="Alertes par e-mail" actions={<>
        <button type="button" className="gestion-neutre" disabled={!rapport?.alertesMail.testDisponible}
          onClick={() => { setRetourMail(''); setVue('testMail') }}>Envoyer un e-mail de test</button>
        <button type="button" onClick={() => setVue('alertes')}>Configurer les alertes</button>
      </>}>
        <p>Les destinataires et le transport sont configurés séparément. Le test exige un fournisseur qualifié et une autorisation d’envoi.</p>
        <p>Service d’envoi · {etatsMaintenance[rapport?.alertesMail.etat] ?? 'Non vérifié'}</p>
        <p>Destinataires · {nombre(rapport?.alertesMail.nombreDestinataires)}</p>
        <p>Alertes en attente · {nombre(rapport?.alertesMail.enAttente)}</p>
        <p>Dernier envoi réussi · {date(rapport?.alertesMail.dernierSuccesAu)}</p>
      </Bloc>
    </div>
    <div className="gestion-maintenance-commandes gestion-maintenance-export">
      <ActionPrincipale disabled={!rapport || chargement} onClick={() => exporter(rapport)}>Exporter le rapport technique</ActionPrincipale>
    </div>
  </section>
}
