import { useEffect, useState } from 'react'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { identifiantCanonique } from '../../shared/identifiant-compte.js'
import { appelAuth, appelComptes, messageAuth } from './client.js'
import ConfirmationIdentite from './ConfirmationIdentite.jsx'
import ModaleGestion from './ModaleGestion.jsx'
import Icone from '@/components/partials/Icone'

const libellesRoles = { MANAGER: 'Responsable restauration', ADMIN: 'Direction' }
const libellesEtats = { actif: 'Actif', invite: 'Invitation en attente', desactive: 'Désactivé' }
const titresActions = { recuperation: 'Réinitialiser les accès', desactiver: 'Désactiver le compte', role: 'Modifier le profil' }

export default function GestionComptes({ role }) {
  const [comptes, setComptes] = useState(null)
  const [message, setMessage] = useState('')
  const [jeton, setJeton] = useState(null)
  const [remise, setRemise] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [demande, setDemande] = useState(null)
  const [invitation, setInvitation] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [profil, setProfil] = useState('')
  const [etat, setEtat] = useState('')
  const [confirmation, setConfirmation] = useState(null)
  const verrou = enCours || Boolean(confirmation)
  const lienInvitation = remise && new URL('/administration/activation#' + remise.reference, location.origin).href

  useEffect(() => {
    const controleur = new AbortController()
    appelComptes('', { signal: controleur.signal }).then(resultat => setComptes(resultat.comptes))
      .catch(erreur => { if (erreur.name !== 'AbortError') setMessage(messageAuth(erreur)) })
    return () => controleur.abort()
  }, [])

  async function agir(chemin, corps, method = 'POST') {
    setEnCours(true)
    setMessage('')
    setJeton(null)
    setRemise(null)
    try {
      const resultat = await appelComptes(chemin, { corps, method })
      if (resultat.jeton) setJeton(resultat.jeton)
      if (resultat.invitation) setRemise(resultat.invitation)
      setInvitation(false)
      setDemande(null)
      setComptes((await appelComptes()).comptes)
    } catch (erreur) {
      if (erreur.code === 'PREUVE_COMPTE_ANCIENNE') setConfirmation({ chemin, corps, method })
      else setMessage(messageAuth(erreur))
    } finally {
      setEnCours(false)
    }
  }

  async function confirmerIdentite(corps) {
    if (!confirmation || enCours) return
    setEnCours(true)
    setMessage('')
    try {
      await appelAuth('/reauthentifier', { corps })
      const { chemin, corps:action, method } = confirmation
      setConfirmation(null)
      await agir(chemin, action, method)
    } catch (erreur) {
      setMessage(messageAuth(erreur))
    } finally { setEnCours(false) }
  }

  function creer(evenement) {
    evenement.preventDefault()
    const formulaire = evenement.currentTarget
    const valeurs = new FormData(formulaire)
    const identifiant = identifiantCanonique(valeurs.get('identifiant'))
    if (!identifiant) {
      setMessage('L’identifiant doit comporter 3 à 30 lettres, chiffres, points ou tirets bas. Les espaces internes et les accents sont refusés.')
      formulaire.querySelector('#identifiant-compte')?.focus()
      return
    }
    const nom = valeurs.get('nom').trim()
    if (!nom) {
      setMessage('Renseignez le nom du titulaire.')
      formulaire.querySelector('#nom-compte')?.focus()
      return
    }
    agir('', { identifiant, nom, role: valeurs.get('role') })
  }

  async function copierInvitation(valeur, confirmationCopie) {
    try {
      await navigator.clipboard.writeText(valeur)
      setMessage(confirmationCopie)
    } catch {
      setMessage('La copie automatique est indisponible sur ce navigateur.')
    }
  }

  const terme = recherche.trim().toLocaleLowerCase('fr')
  const visibles = comptes?.filter(compte => (!profil || compte.role === profil) && (!etat || compte.etat === etat) &&
    [compte.nom, compte.identifiant].some(champ => champ.toLocaleLowerCase('fr').includes(terme)))
  function fermerModale() {
    setInvitation(false)
    setDemande(null)
    setConfirmation(null)
    setMessage('')
  }
  const confirmationEnCours = confirmation && <ConfirmationIdentite role={role} attente={enCours} confirmer={confirmerIdentite}
    annuler={() => { setConfirmation(null); setMessage('') }} />
  const erreurAffichee = message && <p role="alert" className="fr-admin-erreur">{message}</p>

  return (
    <section className="gestion-comptes">
      <div className="gestion-entete-vue"><p>Gérez les comptes et les accès à l’espace de gestion.</p>
        <ActionPrincipale onClick={() => { setMessage(''); setInvitation(true) }} disabled={verrou}>
          <Icone nom="plus" /> Inviter un utilisateur
        </ActionPrincipale></div>
      {!invitation && !demande && erreurAffichee}
      {remise && (
        <div className="fr-admin-revelation">
          <p>Cette invitation est valable 48 heures. Transmettez le lien et le code séparément après avoir vérifié l’identité du titulaire.</p>
          <label htmlFor="lien-invitation">Lien d’activation</label>
          <input id="lien-invitation" className="form-control mb-2" value={lienInvitation} readOnly />
          <p>Code d’activation <code>{remise.code}</code></p>
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline-dark"
              onClick={() => copierInvitation(lienInvitation, 'Lien copié.')}>Copier le lien</button>
            <button type="button" className="btn btn-outline-dark"
              onClick={() => copierInvitation(remise.code, 'Code copié.')}>Copier le code</button>
            <button type="button" className="btn btn-outline-dark"
              onClick={() => { setRemise(null); setMessage('') }}>Masquer l’invitation</button>
          </div>
        </div>
      )}
      {jeton && (
        <div className="fr-admin-revelation">
          <p>Ce code est confidentiel. Transmettez-le uniquement au titulaire après avoir vérifié son identité. Il est valable 30 minutes.</p>
          <p><code>{jeton}</code></p>
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline-dark" onClick={async () => {
              try {
                await navigator.clipboard.writeText(jeton)
                setMessage('Code copié. Transmettez-le uniquement au titulaire.')
              } catch {
                setMessage('La copie automatique est indisponible sur ce navigateur.')
              }
            }}>Copier le code</button>
            <button type="button" className="btn btn-outline-dark" onClick={() => setJeton(null)}>Masquer le code</button>
          </div>
        </div>
      )}
      {invitation && <ModaleGestion titre="Ajouter un utilisateur" icone="compte" fermer={fermerModale} attente={enCours}>
        {erreurAffichee}
        <form onSubmit={creer}>
        <fieldset disabled={verrou} aria-label="Informations du compte">
          <label className="form-label" htmlFor="nom-compte">Nom d’affichage</label>
          <input className="form-control mb-2" id="nom-compte" name="nom" required maxLength={120} />
          <label className="form-label" htmlFor="identifiant-compte">Identifiant de connexion</label>
          <input className="form-control mb-1" id="identifiant-compte" name="identifiant" required maxLength={30}
            autoCapitalize="none" spellCheck={false} aria-describedby="aide-identifiant" />
          <p id="aide-identifiant" className="small">3 à 30 lettres sans accent, chiffres, points ou tirets bas. Aucun espace interne.</p>
          <label className="form-label" htmlFor="role-compte">Profil</label>
          <select className="form-select mb-2" id="role-compte" name="role">
            <option value="MANAGER">Responsable restauration</option>
            {role === 'SUPER_ADMIN' && <option value="ADMIN">Direction</option>}
          </select>
          <p className="gestion-note">Le code d’activation est utilisable immédiatement, valable 48 heures et à usage unique.</p>
          <div className="gestion-pied-modale"><button type="button" className="gestion-neutre" onClick={fermerModale}>Annuler</button>
            <ActionPrincipale type="submit">Créer l’invitation</ActionPrincipale></div>
        </fieldset>
        </form>
        {confirmationEnCours}
      </ModaleGestion>}

      {comptes && <>
        <div className="gestion-filtres">
          <label>Rechercher un utilisateur<input type="search" className="form-control" value={recherche}
            placeholder="Nom ou identifiant" onChange={event => setRecherche(event.target.value)} /></label>
          {role === 'SUPER_ADMIN' && <label>Rôle<select className="form-select" value={profil} onChange={event => setProfil(event.target.value)}>
            <option value="">Tous les rôles</option>
            {Object.entries(libellesRoles).map(([id, libelle]) => <option value={id} key={id}>{libelle}</option>)}
          </select></label>}
          <label>Statut<select className="form-select" value={etat} onChange={event => setEtat(event.target.value)}>
            <option value="">Tous les statuts</option>
            {Object.entries(libellesEtats).map(([id, libelle]) => <option value={id} key={id}>{libelle}</option>)}
          </select></label>
        </div>
        <div className="gestion-table-defilement" tabIndex={0} role="region" aria-label="Liste des comptes">
          <table className="gestion-table">
            <thead><tr><th scope="col">Utilisateur</th><th scope="col">Rôle</th><th scope="col">Statut</th><th scope="col">Actions</th></tr></thead>
            <tbody>{visibles.map(compte => <tr key={compte.id}>
              <th scope="row"><div className="gestion-identite">
                <span aria-hidden="true" className="gestion-initiale">{compte.nom.charAt(0).toUpperCase()}</span>
                <span><strong>{compte.nom}</strong><small>{compte.identifiant}</small></span>
              </div></th>
              <td>{libellesRoles[compte.role]}</td>
              <td><span className="gestion-statut" data-etat={compte.etat}>{libellesEtats[compte.etat]}</span></td>
              <td>{compte.etat !== 'desactive' && <div className="gestion-commandes-compte">
                <button type="button" disabled={verrou} onClick={() => setDemande({ compte, action: 'recuperation' })}>
                  {compte.etat === 'invite' ? 'Renouveler l’invitation' : 'Réinitialiser les accès'}</button>
                <button type="button" className="gestion-neutre" disabled={verrou} onClick={() => setDemande({ compte, action: 'desactiver' })}>
                  Désactiver</button>
                {role === 'SUPER_ADMIN' && <button type="button" className="gestion-neutre" disabled={verrou}
                  onClick={() => setDemande({ compte, action: 'role' })}>Changer le profil</button>}
              </div>}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p role="status">{visibles.length ? visibles.length + (visibles.length === 1 ? ' utilisateur' : ' utilisateurs') : 'Aucun utilisateur à afficher.'}</p>
      </>}
      {!comptes && !message && <p role="status">Chargement des comptes.</p>}
      {demande && <ModaleGestion titre={titresActions[demande.action]} icone="compte" fermer={fermerModale} attente={enCours}>
        {erreurAffichee}
        <p className="gestion-note"><strong>{demande.compte.nom}</strong> · {demande.compte.identifiant}</p>
        {demande.action === 'recuperation' && <p>{demande.compte.etat === 'invite'
          ? 'Le nouveau code d’activation remplace le précédent. Il est valable 48 heures, immédiatement utilisable et à usage unique.'
          : 'Le code de récupération est valable 30 minutes. Vérifiez l’identité du titulaire avant de le transmettre.'}</p>}
        {demande.action === 'desactiver' && <p>Les sessions seront révoquées. Les publications et l’historique sont conservés.</p>}
        {demande.action === 'role' && <p>Nouveau profil · {libellesRoles[demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN']}. Les sessions seront révoquées.</p>}
        {!confirmation && <div className="gestion-pied-modale">
          <button type="button" className="gestion-neutre" disabled={enCours} onClick={fermerModale}>Annuler</button>
          <ActionPrincipale disabled={verrou} onClick={() => {
            const { id, revision } = demande.compte
            if (demande.action === 'recuperation') agir(`/${id}/recuperation`, { revision })
            else if (demande.action === 'desactiver') agir(`/${id}`, { etat: 'desactive', revision }, 'PATCH')
            else agir(`/${id}`, { role: demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN', revision }, 'PATCH')
          }}>{demande.action === 'recuperation' ? 'Générer le code' : demande.action === 'role' ? 'Enregistrer' : 'Désactiver le compte'}</ActionPrincipale>
        </div>}
        {confirmationEnCours}
      </ModaleGestion>}
    </section>
  )
}
