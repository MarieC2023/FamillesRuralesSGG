import { useEffect, useState } from 'react'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { espacesAdministrables, restaurationHistorique } from '../../shared/espaces-administrables.js'
import { identifiantCanonique } from '../../shared/identifiant-compte.js'
import { appelComptes, messageAuth } from './client.js'
import ModaleGestion from './ModaleGestion.jsx'
import Icone from '@/components/partials/Icone'

const libellesRoles = { MANAGER: 'Responsable restauration', ADMIN: 'Direction' }
const libellesEtats = { actif: 'Actif', invite: 'Invitation en attente', desactive: 'Désactivé' }
const titresActions = { permissions: 'Modifier les espaces autorisés', recuperation: 'Réinitialiser les accès', invitation: 'Réémettre le code d’activation',
  desactiver: 'Désactiver le compte', reactiver: 'Réactiver le compte', role: 'Modifier le profil', nom: 'Modifier le nom d’affichage' }

function OptionsEspaces({ selection, choisir }) {
  return <fieldset className="mt-3 mb-3">
    <legend className="h6">Espaces autorisés</legend>
    <div className="d-flex flex-wrap gap-2 mb-2">
      <button type="button" className="gestion-neutre" onClick={() => choisir(restaurationHistorique)}>Restauration uniquement</button>
      <button type="button" className="gestion-neutre" onClick={() => choisir(['benevoles'])}>Bénévoles uniquement</button>
      <button type="button" className="gestion-neutre" onClick={() => choisir(Object.keys(espacesAdministrables))}>Tous les espaces</button>
    </div>
    {Object.entries(espacesAdministrables).map(([id, libelle]) =>
      <label key={id} className="d-block mb-1">
        <input type="checkbox" className="form-check-input me-2" value={id} checked={selection.includes(id)}
          onChange={event => choisir(event.target.checked ? [...selection, id] : selection.filter(espace => espace !== id))} />
        {libelle}
      </label>)}
    <p className="small mb-0">Sélectionnez au moins un espace.</p>
  </fieldset>
}

export default function GestionComptes({ role, permissionsPersonnalisees }) {
  const [roleInvitation, setRoleInvitation] = useState('MANAGER')
  const [espacesInvitation, setEspacesInvitation] = useState(restaurationHistorique)
  const [espacesEdition, setEspacesEdition] = useState(restaurationHistorique)
  const libelleRole = profil => profil === 'MANAGER' && permissionsPersonnalisees ? 'Gestionnaire' : libellesRoles[profil]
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
  const verrou = enCours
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
      if (erreur.statut === 409 && chemin) {
        try { setComptes((await appelComptes()).comptes); setDemande(null) } catch { /* La demande reste visible. */ }
      }
      setMessage(messageAuth(erreur))
    } finally {
      setEnCours(false)
    }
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
    const espaces = permissionsPersonnalisees && roleInvitation === 'MANAGER' ? espacesInvitation : undefined
    if (espaces && !espaces.length) return setMessage('Sélectionnez au moins un espace.')
    agir('', { identifiant, nom, role: valeurs.get('role'), espaces })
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
    setMessage('')
  }
  const erreurAffichee = message && <p role="alert" className="fr-admin-erreur">{message}</p>

  return (
    <section className="gestion-comptes">
      <div className="gestion-entete-vue"><p>Gérez les comptes et les accès à l’espace de gestion.</p>
        <ActionPrincipale onClick={() => { setMessage(''); setRoleInvitation('MANAGER'); setEspacesInvitation(restaurationHistorique); setInvitation(true) }} disabled={verrou}>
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
      {invitation && <ModaleGestion titre="Ajouter un utilisateur" icone="compte" fermer={fermerModale} attente={enCours} protegerSaisie>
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
          <select className="form-select mb-2" id="role-compte" name="role" value={roleInvitation} onChange={event => setRoleInvitation(event.target.value)}>
            <option value="MANAGER">{libelleRole('MANAGER')}</option>
            {role === 'SUPER_ADMIN' && <option value="ADMIN">Direction</option>}
          </select>
          {permissionsPersonnalisees && roleInvitation === 'MANAGER' &&
            <OptionsEspaces selection={espacesInvitation} choisir={setEspacesInvitation} />}
          <p className="gestion-note">Le code d’activation est utilisable immédiatement, valable 48 heures et à usage unique.</p>
          <div className="gestion-pied-modale"><button type="button" className="gestion-neutre" onClick={fermerModale}>Annuler</button>
            <ActionPrincipale type="submit">Créer l’invitation</ActionPrincipale></div>
        </fieldset>
        </form>
      </ModaleGestion>}

      {comptes && <>
        <div className="gestion-filtres">
          <label>Rechercher un utilisateur<input type="search" className="form-control" value={recherche}
            placeholder="Nom ou identifiant" onChange={event => setRecherche(event.target.value)} /></label>
          {role === 'SUPER_ADMIN' && <label>Rôle<select className="form-select" value={profil} onChange={event => setProfil(event.target.value)}>
            <option value="">Tous les rôles</option>
            {Object.keys(libellesRoles).map(id => <option value={id} key={id}>{libelleRole(id)}</option>)}
          </select></label>}
          <label>Statut<select className="form-select" value={etat} onChange={event => setEtat(event.target.value)}>
            <option value="">Tous les statuts</option>
            {Object.entries(libellesEtats).map(([id, libelle]) => <option value={id} key={id}>{libelle}</option>)}
          </select></label>
        </div>
        <div className="gestion-table-defilement" tabIndex={0} role="region" aria-label="Liste des comptes">
          <table className="gestion-table" role="table">
            <thead><tr><th scope="col">Utilisateur</th><th scope="col">Rôle</th><th scope="col">Statut</th><th scope="col">Actions</th></tr></thead>
            <tbody>{visibles.map(compte => <tr key={compte.id}>
              <th scope="row"><div className="gestion-identite">
                <span aria-hidden="true" className="gestion-initiale">{compte.nom.charAt(0).toUpperCase()}</span>
                <span><strong>{compte.nom}</strong><small>{compte.identifiant}</small></span>
              </div></th>
              <td data-libelle="Rôle">{libelleRole(compte.role)}
                {permissionsPersonnalisees && compte.role === 'MANAGER' &&
                  <details className="gestion-espaces-compte">
                    <summary>{compte.espaces?.length ?? 0} espace(s) autorisé(s)</summary>
                    <ul>{compte.espaces?.map(id => <li key={id}>{espacesAdministrables[id]}</li>)}</ul>
                  </details>}
              </td>
              <td data-libelle="Statut"><span className="gestion-statut" data-etat={compte.etat}>{libellesEtats[compte.etat]}</span></td>
              <td data-libelle="Actions"><div className="gestion-commandes-compte">
                <button type="button" className="gestion-neutre" disabled={verrou}
                  onClick={() => setDemande({ compte, action: 'nom' })}>Modifier le nom</button>
                {permissionsPersonnalisees && compte.role === 'MANAGER' &&
                  <button type="button" className="gestion-neutre" disabled={verrou} onClick={() => {
                    setEspacesEdition(compte.espaces)
                    setDemande({ compte, action: 'permissions' })
                  }}>Modifier les espaces</button>}
                {compte.etat === 'desactive' ? <button type="button" disabled={verrou}
                  onClick={() => setDemande({ compte, action: 'reactiver' })}>Réactiver</button> : <>
                  <button type="button" disabled={verrou} onClick={() => setDemande({ compte, action: compte.etat === 'invite' ? 'invitation' : 'recuperation' })}>
                    {compte.etat === 'invite' ? 'Renouveler l’invitation' : 'Réinitialiser les accès'}</button>
                  <button type="button" className="gestion-neutre" disabled={verrou}
                    onClick={() => setDemande({ compte, action: 'desactiver' })}>Désactiver</button>
                  {role === 'SUPER_ADMIN' && <button type="button" className="gestion-neutre" disabled={verrou}
                    onClick={() => { setEspacesEdition(restaurationHistorique); setDemande({ compte, action: 'role' }) }}>Changer le profil</button>}
                </>}
              </div></td>
            </tr>)}</tbody>
          </table>
        </div>
        <p role="status">{visibles.length ? visibles.length + (visibles.length === 1 ? ' utilisateur' : ' utilisateurs') : 'Aucun utilisateur à afficher.'}</p>
      </>}
      {!comptes && !message && <p role="status">Chargement des comptes.</p>}
      {demande && <ModaleGestion titre={titresActions[demande.action]} icone="compte" fermer={fermerModale} attente={enCours}
        protegerSaisie={permissionsPersonnalisees && ['permissions', 'role'].includes(demande.action)}
        modifications={demande.action === 'permissions' && espacesEdition.join(',') !== demande.compte.espaces?.join(',')}>
        {erreurAffichee}
        <p className="gestion-note"><strong>{demande.compte.nom}</strong> · {demande.compte.identifiant}</p>
        {demande.action === 'recuperation' && <p>Un nouveau code d’activation valable 48 heures sera généré.
          Les accès précédents seront invalidés. Le titulaire devra choisir un nouveau mot de passe.</p>}
        {demande.action === 'invitation' && <p>Le nouveau code remplace le précédent. Il est valable 48 heures et à usage unique.</p>}
        {demande.action === 'desactiver' && <p>Les accès seront révoqués immédiatement. Les publications et l’historique seront conservés. Tu pourras réactiver le compte en générant un nouveau code d’activation.</p>}
        {demande.action === 'reactiver' && <p>Un nouveau code d’activation valable 48 heures sera généré.
          Le compte sera accessible après saisie de ce code et choix d’un nouveau mot de passe.</p>}
        {demande.action === 'role' && <p>Nouveau profil · {libelleRole(demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN')}.
          Les sessions seront révoquées.</p>}
        {demande.action === 'permissions' && <p>Les sessions du compte seront révoquées après enregistrement.</p>}
        <form onSubmit={event => {
          event.preventDefault()
          if (verrou) return
          const { id, revision } = demande.compte
          const route = '/' + id
          if (demande.action === 'recuperation' || demande.action === 'invitation') agir(route + '/recuperation', { revision })
          else if (demande.action === 'nom') agir(route, { nom: new FormData(event.currentTarget).get('nom'), revision }, 'PATCH')
          else if (demande.action === 'permissions' || demande.action === 'role') {
            const role = demande.action === 'role' ? (demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN') : undefined
            const espaces = permissionsPersonnalisees && role !== 'ADMIN' ? espacesEdition : undefined
            if (espaces && !espaces.length) return setMessage('Sélectionnez au moins un espace.')
            agir(route, { role, espaces, revision }, 'PATCH')
          }
          else agir(route, { etat: demande.action === 'reactiver' ? 'actif' : 'desactive', revision }, 'PATCH')
        }}>
          {permissionsPersonnalisees && (demande.action === 'permissions' || demande.action === 'role' && demande.compte.role === 'ADMIN') &&
            <OptionsEspaces selection={espacesEdition} choisir={setEspacesEdition} />}
          {demande.action === 'nom' && <>
            <label className="form-label" htmlFor="modifier-nom-compte">Nouveau nom d’affichage</label>
            <input id="modifier-nom-compte" name="nom" className="form-control" required maxLength={120}
              defaultValue={demande.compte.nom} disabled={verrou} />
          </>}
          <div className="gestion-pied-modale">
            <button type="button" className="gestion-neutre" disabled={verrou} onClick={fermerModale}>Annuler</button>
            <ActionPrincipale type="submit" disabled={verrou}>
              {['nom', 'role', 'permissions'].includes(demande.action) ? 'Enregistrer' : titresActions[demande.action]}
            </ActionPrincipale>
          </div>
        </form>
      </ModaleGestion>}
    </section>
  )
}
