import { useEffect, useRef, useState } from 'react'
import TeamCard from '@/components/partials/TeamCard'
import Icone from '@/components/partials/Icone'
import { ActionPrincipale } from '@/components/partials/Buttons'
import ModaleGestion from '../ModaleGestion'
import ConfirmationGestion from '../ConfirmationGestion'
import FlechesOrdre from '../documents/FlechesOrdre'
import { ecrireEquipe, limitePortrait, lireEquipe, lirePortrait, messageEquipe, typePortrait } from './clientEquipe'
import '@/pages/teamanim.css'
import './equipe.css'

function useEquipe(autorise) {
  const [lecture, setLecture] = useState({ attente: true })
  const [compteur, setCompteur] = useState(0)
  useEffect(() => {
    if (!autorise) return
    const controleur = new AbortController()
    lireEquipe(controleur.signal).then(resultat => {
      if (!controleur.signal.aborted) setLecture({ resultat })
    }).catch(() => {
      if (!controleur.signal.aborted) setLecture({ erreur: true })
    })
    return () => controleur.abort()
  }, [autorise, compteur])
  return { ...lecture, relire: () => setCompteur(compteur => compteur + 1) }
}

function EtatLecture({ lecture }) {
  if (lecture.resultat) return null
  return lecture.erreur ? <div>
    <p role="alert">La liste de l’équipe n’a pas pu être chargée.</p>
    <button type="button" onClick={lecture.relire}>Réessayer</button>
  </div> : <p role="status">Chargement de l’équipe…</p>
}

function useOperation(terminer, relire) {
  const requete = useRef(null)
  const enCours = useRef(false)
  const [etat, setEtat] = useState({})
  async function agir(construire) {
    if (enCours.current || etat.conflit) return
    enCours.current = true
    setEtat({ attente: true })
    try {
      if (!requete.current) requete.current = { id: crypto.randomUUID(), objet: await construire() }
      const commande = requete.current.objet
      await ecrireEquipe(commande, requete.current.id)
      terminer(commande)
    } catch (erreur) {
      const preparation = !requete.current
      const conflit = erreur.statut === 409
      if (preparation || erreur.statut >= 400 && erreur.statut < 500) requete.current = null
      if (conflit) relire()
      setEtat({ erreur: preparation ? erreur.message : messageEquipe(erreur), conflit, reprise: !!requete.current })
    } finally {
      enCours.current = false
    }
  }
  return { ...etat, agir }
}

function BoutonsEquipe({ fermer, operation, formulaire, libelle = 'Enregistrer' }) {
  return <>
    <button type="button" className="gestion-confirmation-annuler" onClick={fermer} disabled={operation.attente}>Annuler</button>
    <ActionPrincipale type="submit" form={formulaire} disabled={operation.attente || operation.conflit}>
      {operation.reprise ? 'Réessayer' : libelle}
    </ActionPrincipale>
  </>
}

function EditeurEquipe({ membre, fermer, terminer, relire, supprimer }) {
  const [photo, setPhoto] = useState(null)
  const [apercu, setApercu] = useState('')
  const operation = useOperation(terminer, relire)
  useEffect(() => {
    if (!photo || !typePortrait(photo) || !photo.size || photo.size > limitePortrait) {
      setApercu('')
      return
    }
    const url = URL.createObjectURL(photo)
    setApercu(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function enregistrer(event) {
    event.preventDefault()
    const saisie = new FormData(event.currentTarget)
    operation.agir(async () => ({
      action: membre ? 'modifier' : 'creer',
      ...(membre && { id: membre.id, version: membre.version }),
      prenom: saisie.get('prenom').trim(),
      fonction: saisie.get('fonction').trim(),
      citation: saisie.get('citation').trim(),
      visible: membre?.brouillon ? membre.visible : saisie.has('visible'),
      ...(photo && { portrait: await lirePortrait(photo) })
    }))
  }
  const image = apercu || membre?.photo
  return <ModaleGestion titre={membre ? 'Modifier le salarié' : 'Ajouter un salarié'} icone={membre ? 'crayon' : 'plus'}
    fermer={fermer} attente={operation.attente} protegerSaisie
    pied={<BoutonsEquipe fermer={fermer} operation={operation} formulaire="formulaire-equipe" />}>
    <form className="equipe-formulaire" id="formulaire-equipe" onSubmit={enregistrer}>
      <fieldset disabled={operation.attente || operation.reprise || operation.conflit}>
        <label>Prénom<input className="form-control" name="prenom" maxLength={80} required defaultValue={membre?.prenom} /></label>
        <label>Fonction<input className="form-control" name="fonction" maxLength={180} required defaultValue={membre?.fonction} /></label>
        <label>Citation (facultative)<textarea className="form-control" name="citation" rows={3} maxLength={300} defaultValue={membre?.citation} /></label>
        <label>{membre ? 'Remplacer la photographie' : 'Photographie'}
          <input className="form-control" type="file" accept=".jpg,.jpeg,.png,.webp" required={!membre} onChange={event => {
            setPhoto(event.currentTarget.files[0] ?? null)
          }} />
        </label>
        <p>JPG, PNG ou WebP · 1,5 Mo maximum.</p>
        {image && <div className="team-image equipe-apercu">
          <img className="photo" src={image} alt="Aperçu de la photographie" />
        </div>}
        {!membre?.brouillon && <label className="equipe-visibilite">
          <input type="checkbox" name="visible" defaultChecked={membre?.visible ?? true} />Afficher cette fiche sur le site
        </label>}
        {membre && <div><button type="button" onClick={supprimer}><Icone nom="corbeille" /> Supprimer la fiche</button></div>}
      </fieldset>
      {operation.erreur && <p role="alert">{operation.erreur}</p>}
    </form>
  </ModaleGestion>
}

function OrdreEquipe({ membres, revision, fermer, terminer, relire }) {
  const [ordre, setOrdre] = useState(membres)
  const operation = useOperation(terminer, relire)
  function deplacer(index, sens) {
    setOrdre(precedent => {
      const copie = [...precedent]
      const [membre] = copie.splice(index, 1)
      copie.splice(index + sens, 0, membre)
      return copie
    })
  }
  const bloque = operation.attente || operation.reprise || operation.conflit
  return <ModaleGestion titre="Modifier l’ordre de l’équipe" icone="ordre" fermer={fermer} attente={operation.attente}
    modifications={ordre.some((membre, index) => membre.id !== membres[index]?.id)}
    pied={<BoutonsEquipe fermer={fermer} operation={operation} formulaire="ordre-equipe" />}>
    <form id="ordre-equipe" onSubmit={event => {
      event.preventDefault()
      operation.agir(() => ({ action: 'reordonner', revision, ordre: ordre.map(membre => membre.id) }))
    }}>
      <ol>{ordre.map((membre, index) => <li key={membre.id}>
        <div className="d-flex align-items-center justify-content-between gap-2 py-1">
          <span className="text-break">{membre.prenom}{!membre.visible && ' (masqué)'}</span>
          <FlechesOrdre titre={membre.prenom} monter={!bloque && index > 0 ? () => deplacer(index, -1) : undefined}
            descendre={!bloque && index < ordre.length - 1 ? () => deplacer(index, 1) : undefined} />
        </div>
      </li>)}</ol>
      {operation.erreur && <p role="alert">{operation.erreur}</p>}
    </form>
  </ModaleGestion>
}

const confirmations = {
  conserver_masque: { titre: 'Conserver la fiche masquée', libelle: 'Conserver masquée',
    message: 'La version d’origine est indisponible. Le contenu et le portrait du brouillon seront conservés dans une fiche masquée. Ils resteront absents du site public.' },
  abandonner_brouillon: { titre: 'Abandonner le brouillon', libelle: 'Abandonner le brouillon',
    message: 'Les modifications du brouillon seront abandonnées. La fiche publique restera en place.' },
  publier: { titre: 'Publier le brouillon', libelle: 'Publier la fiche', message: 'La fiche modifiée et son portrait remplaceront la version publique.' },
  recuperer_version: { titre: 'Récupérer la version précédente', libelle: 'Récupérer la version',
    message: 'Le portrait et le texte précédents seront copiés dans un brouillon modifiable. La fiche publique restera en place.' },
  supprimer: { titre: 'Placer la fiche en corbeille', libelle: 'Supprimer la fiche',
    message: 'La fiche cessera d’être visible sur le site. Elle restera en corbeille pendant 7 jours.' },
  restaurer: { titre: 'Restaurer la fiche', libelle: 'Restaurer',
    message: 'La fiche sera restaurée dans la gestion de l’équipe. Vous pourrez choisir de la rendre de nouveau visible sur le site.' },
  purger: { titre: 'Supprimer définitivement la fiche', libelle: 'Supprimer définitivement',
    message: 'Cette fiche ne pourra plus être restaurée.' }
}

function ConfirmationEquipe({ membre, action, fermer, terminer, relire }) {
  const operation = useOperation(terminer, relire)
  const { titre, libelle, message } = confirmations[action]
  return <ConfirmationGestion titre={titre} icone={['restaurer','recuperer_version'].includes(action) ? 'restauration' : action === 'publier' ? 'check' : 'corbeille'}
    valider={() => operation.conflit ? fermer() : operation.agir(() => ({ action, id: membre.id, version: membre.version }))}
    annuler={fermer} afficherAnnuler={!operation.conflit}
    libelle={operation.conflit ? 'Fermer' : operation.reprise ? 'Réessayer' : libelle}
    attente={operation.attente}>
    <p><strong>{membre.prenom}</strong></p><p>{message}</p>
    {action === 'recuperer_version' && <p>Version récupérable du <time dateTime={membre.versionPrecedente}>
      {new Date(membre.versionPrecedente).toLocaleString('fr-FR')}</time>.</p>}
    {operation.erreur && <p role="alert">{operation.erreur}</p>}
  </ConfirmationGestion>
}

export default function GestionEquipe({ autorise }) {
  const lecture = useEquipe(autorise)
  const [dialogue, setDialogue] = useState(null)
  const [succes, setSucces] = useState('')
  useEffect(() => {
    if (!succes) return
    const minuteur = setTimeout(() => setSucces(''), 9000)
    return () => clearTimeout(minuteur)
  }, [succes])
  if (!autorise) return null
  const fermer = () => setDialogue(null)
  const terminer = commande => {
    const confirmations = { creer: 'Fiche créée.', reordonner: 'Ordre enregistré.', supprimer: 'Fiche placée en corbeille.',
      recuperer_version: 'Version récupérée. Sur la fiche concernée, ouvre « Modifier le brouillon ».',
      abandonner_brouillon: 'Brouillon abandonné.', conserver_masque: 'Contenu conservé dans la fiche masquée.', publier: 'Fiche publiée.' }
    const visibilite = dialogue?.membre?.visible !== commande.visible
    const modification = [commande.portrait && 'Portrait remplacé.', visibilite && (commande.visible ? 'Fiche affichée sur le site.' : 'Fiche masquée.')]
      .filter(Boolean).join(' ')
    fermer(); lecture.relire(); setSucces(confirmations[commande.action] ?? (dialogue?.membre?.brouillon ? 'Brouillon enregistré.' : modification || 'Fiche modifiée.'))
  }
  const ouvrir = (action, membre) => { setSucces(''); setDialogue({ action, membre }) }
  const membres = lecture.resultat?.membres.filter(membre => !membre.corbeilleLe) ?? []
  const modale = { fermer, terminer, relire: lecture.relire, membre: dialogue?.membre }
  return <section className="equipe-gestion" aria-label="Gestion de l’équipe">
    <EtatLecture lecture={lecture} />
    {lecture.resultat && <>
      <div className="equipe-commandes">
        <ActionPrincipale onClick={() => ouvrir('creer')}><Icone nom="plus" /> Ajouter un salarié</ActionPrincipale>
        {membres.length > 1 && <button type="button" onClick={() => ouvrir('reordonner')}>
          <Icone nom="ordre" /> Modifier l’ordre</button>}
      </div>
      <div className="equipe-confirmation-action" role="status" aria-atomic="true">{succes && <p className="alert alert-success">{succes}</p>}</div>
      {!membres.length && <p>Aucune fiche dans l’équipe.</p>}
      <div className="team-grid">
        {membres.map(membre => <TeamCard key={membre.id} prenom={(membre.publication ?? membre).prenom} fonction={(membre.publication ?? membre).fonction}
          presentation={(membre.publication ?? membre).citation} photo={(membre.publication ?? membre).photo} typeImage="photo">
          <div className="equipe-carte-actions">
            <div className="equipe-carte-etat">
              <span>{membre.publie || (!membre.brouillon && membre.visible) ? 'Publié' : 'Masqué'}</span>
              {membre.brouillon && <strong className="badge text-bg-warning">Brouillon disponible</strong>}
            </div>
            <div className="equipe-carte-outils" role="group" aria-label={'Commandes de ' + membre.prenom}>
              <button type="button" className="gestion-neutre equipe-action-icone" onClick={() => ouvrir('modifier', membre)}
                title={membre.brouillon ? 'Modifier le brouillon' : 'Modifier la fiche'}
                aria-label={(membre.brouillon ? 'Modifier le brouillon de ' : 'Modifier ') + membre.prenom}>
                <Icone nom="crayon" />
              </button>
              {membre.brouillon && <button type="button" className="gestion-neutre equipe-action-icone" title="Prévisualiser le brouillon"
                aria-label={'Prévisualiser le brouillon de ' + membre.prenom} onClick={() => ouvrir('apercu', membre)}><Icone nom="oeil" /></button>}
              {membre.brouillon && membre.abandonPossible !== false && <button type="button" className="gestion-neutre equipe-action-icone"
                title="Abandonner le brouillon" aria-label={'Abandonner le brouillon de ' + membre.prenom}
                onClick={() => ouvrir('abandonner_brouillon', membre)}><Icone nom="annuler" /></button>}
              {!membre.brouillon && membre.versionPrecedente && membre.raccourciRecuperation !== false && <button type="button"
                className="gestion-neutre equipe-action-icone" onClick={() => ouvrir('recuperer_version', membre)}
                aria-label={'Récupérer la version précédente de ' + membre.prenom} title="Récupérer la version précédente">
                <Icone nom="restauration" />
              </button>}
              {!membre.brouillon && <button type="button" className="gestion-neutre equipe-action-icone"
                onClick={() => ouvrir('supprimer', membre)} title="Placer en corbeille" aria-label={'Supprimer ' + membre.prenom}><Icone nom="corbeille" /></button>}
            </div>
            {membre.brouillon && membre.abandonPossible === false && <div>
              <p>La version d’origine n’est plus disponible. Le brouillon reste privé. Tu peux conserver son contenu dans une fiche masquée.</p>
              <button type="button" onClick={() => ouvrir('conserver_masque', membre)}><Icone nom="oeilBarre" /> Conserver masquée</button>
            </div>}
            {membre.brouillon && <ActionPrincipale className="equipe-publier-brouillon" title="Publier le brouillon"
              aria-label={'Publier le brouillon de ' + membre.prenom} onClick={() => ouvrir('publier', membre)}>
              Publier le brouillon
            </ActionPrincipale>}
          </div>
        </TeamCard>)}
      </div>
      {dialogue?.action === 'reordonner' && <OrdreEquipe {...modale} membres={membres} revision={lecture.resultat.revision} />}
      {['creer', 'modifier'].includes(dialogue?.action) && <EditeurEquipe {...modale} supprimer={() => ouvrir('supprimer', dialogue.membre)} />}
      {dialogue?.action === 'apercu' && <ModaleGestion titre="Aperçu du brouillon de la fiche" fermer={fermer}>
        <p>Contenu en attente de publication.</p>
        <TeamCard prenom={dialogue.membre.prenom} fonction={dialogue.membre.fonction}
          presentation={dialogue.membre.citation} photo={dialogue.membre.photo} typeImage="photo" />
      </ModaleGestion>}
      {['supprimer', 'recuperer_version', 'publier', 'abandonner_brouillon', 'conserver_masque'].includes(dialogue?.action) && <ConfirmationEquipe {...modale} action={dialogue.action} />}
    </>}
  </section>
}

export function EquipeCorbeille({ autorise, direction, actualiser }) {
  const lecture = useEquipe(autorise)
  const [dialogue, setDialogue] = useState(null)
  const [succes, setSucces] = useState('')
  useEffect(() => {
    if (!succes) return
    const minuteur = setTimeout(() => setSucces(''), 9000)
    return () => clearTimeout(minuteur)
  }, [succes])
  if (!autorise) return null
  const membres = lecture.resultat?.membres.filter(membre => membre.corbeilleLe) ?? []
  if (lecture.resultat && !membres.length && !succes) return null
  const fermer = () => setDialogue(null)
  function terminer(commande) {
    fermer()
    lecture.relire()
    actualiser?.()
    setSucces(commande.action === 'restaurer' ? 'Fiche restaurée et masquée.' : 'La fiche ne peut plus être restaurée. Les fichiers inutilisés restent en attente de nettoyage.')
  }
  return <section className="equipe-corbeille" aria-label="Fiches de l’équipe salariée">
    <h2>Fiches de l’équipe salariée</h2>
    <EtatLecture lecture={lecture} />
    <div className="equipe-confirmation-action" role="status" aria-atomic="true">{succes && <p className="alert alert-success">{succes}</p>}</div>
    {membres.length > 0 && <ul>{membres.map(membre => <li key={membre.id}>
      <strong>{membre.prenom}</strong>
      {membre.recuperable ? <div className="equipe-commandes">
        <button type="button" onClick={() => setDialogue({ membre, action: 'restaurer' })}>Restaurer</button>
        {direction && <button type="button" onClick={() => setDialogue({ membre, action: 'purger' })}>Supprimer définitivement</button>}
      </div> : <p>Délai de restauration écoulé, en attente de purge.</p>}
    </li>)}</ul>}
    {dialogue && <ConfirmationEquipe {...dialogue} fermer={fermer} terminer={terminer} relire={lecture.relire} />}
  </section>
}
