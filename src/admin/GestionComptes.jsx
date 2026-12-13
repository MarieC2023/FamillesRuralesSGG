import { useEffect, useState } from 'react'
import { ActionPrincipale } from '@/components/partials/Buttons'
import { identifiantCanonique } from '../../shared/identifiant-compte.js'
import { appelAuth, appelComptes, messageAuth } from './client.js'
import ConfirmationIdentite from './ConfirmationIdentite.jsx'

export default function GestionComptes({ role }) {
  const [comptes, setComptes] = useState(null)
  const [message, setMessage] = useState('')
  const [jeton, setJeton] = useState(null)
  const [remise, setRemise] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [demande, setDemande] = useState(null)
  const [invitation, setInvitation] = useState(false)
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

  return (
    <section>
      {!invitation && <ActionPrincipale onClick={() => setInvitation(true)} disabled={verrou}>Inviter un utilisateur</ActionPrincipale>}
      {message && <p role="alert" className="fr-admin-erreur">{message}</p>}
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
      {invitation && <form className="gestion-carte mt-3" onSubmit={creer}>
        <fieldset disabled={verrou}>
          <legend>Inviter un compte</legend>
          <label className="form-label" htmlFor="nom-compte">Nom</label>
          <input className="form-control mb-2" id="nom-compte" name="nom" required maxLength={120} />
          <label className="form-label" htmlFor="identifiant-compte">Identifiant</label>
          <input className="form-control mb-1" id="identifiant-compte" name="identifiant" required maxLength={30}
            autoCapitalize="none" spellCheck={false} aria-describedby="aide-identifiant" />
          <p id="aide-identifiant" className="small">3 à 30 lettres sans accent, chiffres, points ou tirets bas. Aucun espace interne.</p>
          <label className="form-label" htmlFor="role-compte">Profil</label>
          <select className="form-select mb-2" id="role-compte" name="role">
            <option value="MANAGER">Responsable restauration</option>
            {role === 'SUPER_ADMIN' && <option value="ADMIN">Admin</option>}
          </select>
          <ActionPrincipale type="submit">Créer l’invitation</ActionPrincipale>{' '}
          <button type="button" onClick={() => setInvitation(false)}>Annuler</button>
        </fieldset>
      </form>}

      {confirmation && <ConfirmationIdentite role={role} attente={enCours} confirmer={confirmerIdentite}
        annuler={() => { setConfirmation(null); setMessage('') }} />}

      {comptes?.length === 0 && <p>Aucun compte à afficher.</p>}
      {!comptes && !message && <p role="status">Chargement des comptes…</p>}
      {comptes?.map(compte => (
        <article className="gestion-carte mt-3" key={compte.id}>
          <h3>{compte.nom}</h3>
          <p>{compte.identifiant} · {compte.role === 'MANAGER' ? 'Responsable restauration' : 'Direction'}{' '}
            <span className="gestion-badge">{{ actif: 'Actif', invite: 'Invitation en attente', desactive: 'Désactivé' }[compte.etat] ?? compte.etat}</span></p>
          {compte.etat !== 'desactive' && (
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className="btn btn-outline-dark" disabled={verrou}
                onClick={() => setDemande({ compte, action: 'recuperation' })}>Émettre un code</button>
              <button type="button" className="btn btn-outline-dark" disabled={verrou}
                onClick={() => setDemande({ compte, action: 'desactiver' })}>Désactiver</button>
              {role === 'SUPER_ADMIN' && (
                <button type="button" className="btn btn-outline-dark" disabled={verrou}
                  onClick={() => setDemande({ compte, action: 'role' })}>Changer le profil</button>
              )}
            </div>
          )}
        </article>
      ))}
      {demande && (
        <section className="fr-admin-revelation" aria-label="Confirmation du changement">
          <p>Confirmer l’action pour {demande.compte.nom} ?</p>
          <button type="button" disabled={verrou} className="btn btn-dark me-2" onClick={() => {
            const { id, revision } = demande.compte
            if (demande.action === 'recuperation') agir(`/${id}/recuperation`, { revision })
            else if (demande.action === 'desactiver') agir(`/${id}`, { etat: 'desactive', revision }, 'PATCH')
            else agir(`/${id}`, { role: demande.compte.role === 'ADMIN' ? 'MANAGER' : 'ADMIN', revision }, 'PATCH')
          }}>Confirmer</button>
          <button type="button" disabled={verrou} className="btn btn-link" onClick={() => setDemande(null)}>Annuler</button>
        </section>
      )}
    </section>
  )
}
