import { useEffect, useRef, useState } from 'react'
import { ActionPrincipale } from '@/components/partials/Buttons'
import Icone from '@/components/partials/Icone'
import ContenuBenevoles from '../components/ContenuBenevoles.jsx'
import { deplacer, urlImageBenevoles } from '../editorialBenevoles.js'
import { imagesEditoriales, NB_SECTIONS_MAX, pageEditorialeValide } from '../../shared/contenu-editorial.js'
import { lirePortrait } from './equipe/clientEquipe.js'
import ModaleGestion from './ModaleGestion.jsx'
import EditeurSection, { OrdreEditorial } from './EditeurSectionBenevoles.jsx'

const racine = '/api/admin/benevoles'
const libelles = {
  reprendre_publication: 'Repartir de la version publiée', recuperer_titre: 'Reprendre uniquement le titre',
  initialiser: 'Initialiser la page historique', publier: 'Publier le brouillon', supprimer: 'Placer la section en corbeille',
  recuperer: 'Récupérer cette version dans le brouillon', restaurer: 'Restaurer la section',
  purger: 'Supprimer définitivement la section', recharger: 'Annuler les modifications en cours'
}
const consequences = {
  reprendre_publication: 'Le brouillon enregistré sera remplacé par la version actuellement publiée. Le site public restera identique.',
  recuperer_titre: 'Le titre historique remplacera uniquement le titre du brouillon. Le site public restera identique.',
  initialiser: 'Les textes et images historiques seront repris dans une première version.',
  publier: 'Le brouillon enregistré remplacera la page visible par les visiteurs.',
  supprimer: 'La section reste récupérable pendant sept jours. La page publique reste identique jusqu’à la publication du brouillon.',
  recuperer: 'La page publique reste accessible. Cette version remplacera le brouillon enregistré.',
  restaurer: 'Cette section est ajoutée au brouillon et reste masquée jusqu’à sa réactivation et à la publication.',
  purger: 'Cette entrée ne sera plus récupérable. Les images inutilisées pourront être traitées lors du nettoyage du stockage.',
  recharger: 'Les modifications non enregistrées de la page seront abandonnées.'
}

async function appeler(chemin = '', options) {
  const reponse = await fetch(racine + chemin, { ...options, credentials: 'same-origin', cache: 'no-store', redirect: 'error' })
  const corps = await reponse.json().catch(() => null)
  if (!reponse.ok || !corps) throw Object.assign(new Error('Demande indisponible'), { statut: reponse.status })
  return corps
}

function useBenevoles() {
  const [lecture, setLecture] = useState(null)
  const [message, setMessage] = useState(null)
  const [attente, setAttente] = useState(false)
  const [relecture, setRelecture] = useState(0)
  const operation = useRef(null)
  const verrou = useRef(false)
  useEffect(() => {
    const controleur = new AbortController()
    appeler('', { signal: controleur.signal }).then(setLecture).catch(erreur => {
      if (erreur.name !== 'AbortError') setMessage({ erreur: 'Le brouillon est indisponible.' })
    })
    return () => controleur.abort()
  }, [relecture])

  async function agir(commande, chemin = '') {
    if (verrou.current) return false
    verrou.current = true
    setMessage(null)
    setAttente(true)
    const corps = JSON.stringify({ ...commande, version: lecture.version })
    if (operation.current?.corps !== corps) operation.current = { corps, id: crypto.randomUUID() }
    try {
      await appeler(chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': operation.current.id }, body: corps })
      setLecture(await appeler())
      operation.current = null
      setMessage({ confirmation: commande.action === 'publier' ? 'La page est publiée.' : 'La modification est enregistrée.' })
      return true
    } catch (erreur) {
      setMessage({ erreur: erreur.statut === 409 ? 'Le brouillon a changé. Vérifiez la dernière version avant de recommencer.' :
        erreur.statut === 403 ? 'Votre session ne permet plus cette action.' :
          erreur.statut === 400 ? 'Vérifiez les informations saisies ou le format de l’image.' :
            'L’enregistrement n’a pas été confirmé. Vous pouvez réessayer la même demande.' })
      return false
    } finally {
      verrou.current = false
      setAttente(false)
    }
  }
  return { lecture, message, attente, agir, relire: () => setRelecture(valeur => valeur + 1) }
}

function Etat({ message }) {
  return message?.erreur ? <p role="alert" className="fr-admin-erreur">{message.erreur}</p> :
    message?.confirmation ? <p role="status">{message.confirmation}</p> : null
}

function Confirmation({ demande, fermer, agir, attente, message }) {
  return <ModaleGestion titre={libelles[demande.action]} icone="fichier" fermer={fermer} attente={attente}>
    <p>{consequences[demande.action]}</p>
    <Etat message={message} />
    <div className="gestion-pied-modale">
      <button type="button" className="gestion-neutre" onClick={fermer} disabled={attente}>Annuler</button>
      <ActionPrincipale disabled={attente} onClick={async () => { if (await agir(demande)) fermer() }}>
        {libelles[demande.action]}
      </ActionPrincipale>
    </div>
  </ModaleGestion>
}

function DeposerImage({ cible, fermer, agir, modifier, bloque, attente, message }) {
  const [source, setSource] = useState(null)
  const [erreur, setErreur] = useState('')
  const [alt, setAlt] = useState(cible.image?.alt ?? '')
  const [visible, setVisible] = useState(cible.image?.visible !== false)
  const [retrait, setRetrait] = useState(false)
  const [lecture, setLecture] = useState(false)
  async function choisir(fichiers) {
    if (bloque || fichiers.length !== 1) return
    setLecture(true)
    setSource(null)
    setErreur('')
    try { setSource(await lirePortrait(fichiers[0])) }
    catch (erreur) { setErreur(erreur.message) }
    finally { setLecture(false) }
  }
  const apercu = source ? 'data:' + source.mediaType + ';base64,' + source.base64 :
    cible.image && urlImageBenevoles(cible.image.reference, true)
  const occupation = lecture || attente
  return <ModaleGestion titre={cible.image ? 'Modifier l’image' : 'Ajouter une image'} icone="fichier" fermer={fermer}
    attente={occupation} protegerSaisie modifications={Boolean(source) || alt !== (cible.image?.alt ?? '') || visible !== (cible.image?.visible !== false)}>
    <form onSubmit={async event => {
      event.preventDefault()
      if (source) {
        if (await agir({ source, alt, visible, sectionId: cible.section.id, remplacer: cible.image?.reference,
          ...(cible.creerSection && { creerSection: true }) }, '/image')) fermer()
      } else if (cible.image) {
        modifier({ ...cible.image, alt: alt.trim(), visible })
        fermer()
      }
    }}>
      <Etat message={message} />
      {erreur && <p role="alert" className="fr-admin-erreur">{erreur}</p>}
      {apercu && <img className="editorial-apercu-image mb-3" alt={alt} src={apercu} />}
      {!bloque && <label className="editorial-depot-image mb-3"
        onDragOver={event => event.preventDefault()} onDrop={event => {
          event.preventDefault()
          if (!occupation) choisir(event.dataTransfer.files)
        }}>Déposer ou sélectionner une image JPG, PNG ou WebP, 1,5 Mo maximum
        <input type="file" className="form-control" accept=".jpg,.jpeg,.png,.webp" disabled={occupation}
          onChange={event => choisir(event.target.files)} />
      </label>}
      {bloque && <p>Enregistrez le brouillon pour transférer un nouveau fichier.</p>}
      <label className="d-block mb-2">Texte alternatif
        <input className="form-control" value={alt} onChange={event => setAlt(event.target.value)} required maxLength={220} />
      </label>
      <label className="d-block mb-2"><input className="form-check-input me-2" type="checkbox" checked={visible}
        onChange={event => setVisible(event.target.checked)} />Afficher l’image après publication</label>
      {cible.image && <button type="button" className="gestion-neutre" disabled={occupation} onClick={() => setRetrait(true)}>Retirer l’image</button>}
      <div className="gestion-pied-modale">
        <button type="button" className="gestion-neutre" onClick={fermer} disabled={occupation}>Annuler</button>
        <ActionPrincipale type="submit" disabled={(!source && !cible.image) || !alt.trim() || occupation}>Appliquer au brouillon</ActionPrincipale>
      </div>
    </form>
    {retrait && <ModaleGestion titre="Retirer l’image du brouillon" icone="corbeille" fermer={() => setRetrait(false)}>
      <p>L’image restera visible sur le site jusqu’à la publication du brouillon.</p>
      <div className="gestion-pied-modale">
        <button type="button" className="gestion-neutre" onClick={() => setRetrait(false)}>Annuler</button>
        <ActionPrincipale onClick={() => { modifier(null); fermer() }}>Retirer l’image</ActionPrincipale>
      </div>
    </ModaleGestion>}
  </ModaleGestion>
}

function crayon(libelle, action) {
  return <button type="button" className="gestion-icone-action" onClick={action} aria-label={libelle} title={libelle}>
    <Icone nom="crayon" />
  </button>
}

function ModifierTitre({ titre, fermer, enregistrer }) {
  const [libelle, setLibelle] = useState(titre)
  return <ModaleGestion titre="Modifier le titre" fermer={fermer} protegerSaisie>
    <form onSubmit={event => { event.preventDefault(); enregistrer(libelle.trim()) }}>
      <label className="d-block mb-2">Titre
        <input className="form-control" value={libelle} onChange={event => setLibelle(event.target.value)} required maxLength={180} />
      </label>
      <div className="gestion-pied-modale">
        <button type="button" className="gestion-neutre" onClick={fermer}>Annuler</button>
        <ActionPrincipale type="submit" disabled={!libelle.trim()}>Appliquer</ActionPrincipale>
      </div>
    </form>
  </ModaleGestion>
}

function OrdrePage({ images, elements, fermer, enregistrer }) {
  const [lignes, setLignes] = useState(elements)
  return <ModaleGestion titre={images ? 'Ordre des images' : 'Ordre des textes'} fermer={fermer}>
    <ol className="list-unstyled">
      {lignes.map(({ id, libelle }, index) => <li key={id} className="d-flex align-items-center gap-2 mb-2">
        <OrdreEditorial index={index} libelle={libelle} total={lignes.length}
          deplacer={sens => setLignes(lignes => deplacer(lignes, index, sens))} />
        {libelle}
      </li>)}
    </ol>
    <div className="gestion-pied-modale">
      <button type="button" className="gestion-neutre" onClick={fermer}>Annuler</button>
      <ActionPrincipale onClick={() => enregistrer(lignes.map(({ id }) => id))}>Appliquer</ActionPrincipale>
    </div>
  </ModaleGestion>
}

function titreSection(section) {
  const premier = section.blocs.find(bloc => ['h2', 'h3', 'p'].includes(bloc.type))
  return premier?.fragments.map(fragment => fragment.texte).join('').split('\n')[0].slice(0, 100) ??
    section.bouton?.libelle ?? 'Nouvelle section'
}

export default function GestionBenevoles({ actualiser, signalerSaisie }) {
  const { lecture, message, attente, agir, relire } = useBenevoles()
  const [local, setLocal] = useState(null)
  const [edition, setEdition] = useState(null)
  const [designation, setDesignation] = useState(null)
  const [ordre, setOrdre] = useState(null)
  const [image, setImage] = useState(null)
  const [demande, setDemande] = useState(null)
  const [apercu, setApercu] = useState(null)
  const [erreurArchive, setErreurArchive] = useState('')
  const saisie = local !== null && JSON.stringify(local) !== JSON.stringify(lecture?.page)
  useEffect(() => {
    signalerSaisie(saisie)
    if (!saisie) return
    function prevenir(event) { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', prevenir)
    return () => { window.removeEventListener('beforeunload', prevenir); signalerSaisie(false) }
  }, [saisie, signalerSaisie])

  async function enregistrer(commande, chemin) {
    if (!await agir(commande, chemin)) return false
    setLocal(null)
    actualiser?.()
    return true
  }
  function fermer() { setDemande(null); setImage(null); setEdition(null); setApercu(null); setDesignation(null); setOrdre(null) }
  if (!lecture) return <><Etat message={message} />{!message && <p role="status">Chargement du brouillon.</p>}</>
  const page = saisie ? local : lecture.page
  const valide = pageEditorialeValide(page)
  const bloque = attente || saisie
  const images = imagesEditoriales(page)
  const textes = page.sections.filter(section => section.id !== 'contact' && (section.blocs.length || section.bouton))
  const idsTextes = new Set(textes.map(section => section.id))
  const supportImage = page.sections.find(section => section.id !== 'contact' && (section.imagesVisibles ?? section.visible) && (section.images.length || page.sections.length >= NB_SECTIONS_MAX) && section.images.length < 6)
  function modifierSection(section) {
    const sections = page.sections.some(ancienne => ancienne.id === section.id) ?
      page.sections.map(ancienne => ancienne.id === section.id ? section : ancienne) : [...page.sections, section]
    const conservees = new Set(imagesEditoriales({ ...page, sections }).map(({ cle }) => cle))
    setLocal({ ...page, sections, ...(page.ordreImages && { ordreImages: page.ordreImages.filter(cle => conservees.has(cle)) }) })
  }

  return <section className="gestion-carte">
    {!demande && !image && <Etat message={message} />}
    {lecture.version === 0 ? <ActionPrincipale onClick={() => setDemande({ action: 'initialiser' })}>
      Initialiser la page historique
    </ActionPrincipale> : <>
      {(saisie || lecture.brouillonDifferent) && <p role="status" className="gestion-note">
        {saisie ? 'Modifications non enregistrées' : 'Brouillon enregistré, en attente de publication'}
      </p>}
      <div className="d-flex flex-wrap gap-2 mb-3">
        <button className="gestion-neutre" type="button" onClick={() => setApercu(page)} disabled={!valide}>Prévisualiser</button>
        <ActionPrincipale onClick={() => enregistrer({ action: 'enregistrer', page })} disabled={!saisie || !valide || attente}>
          Enregistrer le brouillon
        </ActionPrincipale>
        <ActionPrincipale onClick={() => setDemande({ action: 'publier' })} disabled={bloque}>Publier</ActionPrincipale>
        {lecture.brouillonDifferent && <button type="button" className="gestion-neutre" disabled={bloque}
          onClick={() => setDemande({ action: 'reprendre_publication' })}>Repartir de la version publiée</button>}
        {saisie && <button className="gestion-neutre" type="button" onClick={() => setDemande({ action: 'recharger' })}>Annuler la saisie</button>}
      </div>
      {saisie && <p className="gestion-note">Enregistrez le brouillon avant de publier, transférer une image ou supprimer une section.</p>}
      <div className="wrapper equipe-page editorial-page-en-place"
        onClick={event => { if (event.target.closest('a')) event.preventDefault() }}>
        <ContenuBenevoles page={page} prive edition={{
          titre: () => crayon('Modifier le titre', () => setDesignation({})),
          image: (section, image) => crayon('Modifier l’image : ' + image.alt, () => setImage({ section, image })),
          section: section => crayon('Modifier : ' + titreSection(section), () => setEdition(section)),
          commandesImages: () => <div className="d-flex flex-wrap gap-2 mb-2">
            <button type="button" className="gestion-neutre" disabled={bloque || (!supportImage && page.sections.length >= NB_SECTIONS_MAX)}
              onClick={() => setImage(supportImage ? { section: supportImage } :
                { section: { id: crypto.randomUUID() }, creerSection: true })}>Ajouter une image</button>
            <button type="button" className="gestion-neutre" disabled={images.length < 2}
              onClick={() => setOrdre('images')}>Ordre des images</button>
          </div>,
          commandesTextes: () => <div className="d-flex flex-wrap gap-2 mb-2">
            <button type="button" className="gestion-neutre" disabled={page.sections.length >= NB_SECTIONS_MAX}
              onClick={() => setEdition({ id: crypto.randomUUID(), visible: true, blocs: [], images: [], bouton: null })}>Ajouter une section</button>
            <button type="button" className="gestion-neutre" disabled={textes.length < 2}
              onClick={() => setOrdre('textes')}>Ordre des textes</button>
          </div>
        }} />
      </div>
      {lecture.archives.some(archive => !archive.corbeille) && <div className="mt-3">
        <h3 className="h6">Versions publiées précédentes</h3>
        {lecture.archives.filter(archive => !archive.corbeille).slice().reverse().map(archive => <details key={archive.id} className="mb-2">
          <summary><strong>{archive.titre}</strong>{' · '}<time dateTime={archive.date}>
            {new Date(archive.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</time></summary>
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className="gestion-neutre" onClick={async () => {
              setErreurArchive('')
              try { setApercu((await appeler('/versions/' + archive.id)).page) }
              catch { setErreurArchive('Cette version ne peut plus être consultée.') }
            }}>Consulter la version</button>
            <button type="button" className="gestion-neutre" disabled={bloque}
              onClick={() => setDemande({ action: 'recuperer', archive: archive.id })}>Récupérer la version</button>
            <button type="button" className="gestion-neutre" disabled={bloque}
              onClick={() => setDemande({ action: 'recuperer_titre', archive: archive.id })}>Reprendre uniquement le titre</button>
          </div>
        </details>)}
      </div>}
    </>}
    {edition && <EditeurSection section={edition} fermer={fermer} enregistrer={section => {
      modifierSection(section)
      fermer()
    }} supprimer={!bloque && idsTextes.has(edition.id) ?
      () => { const section = edition.id; fermer(); setDemande({ action: 'supprimer', section }) } : undefined} />}
    {designation && <ModifierTitre titre={page.titre} fermer={fermer} enregistrer={titre => {
      setLocal({ ...page, titre })
      fermer()
    }} />}
    {ordre && <OrdrePage images={ordre === 'images'} fermer={fermer}
      elements={ordre === 'images' ? images.map(({ cle, image }) => ({ id: cle, libelle: image.alt })) :
        textes.map(section => ({ id: section.id, libelle: titreSection(section) }))}
      enregistrer={ids => {
        if (ordre === 'images') setLocal({ ...page, ordreImages: ids })
        else {
          const sectionsParId = new Map(textes.map(section => [section.id, section]))
          let index = 0
          const sections = page.sections.map(section => idsTextes.has(section.id) ? sectionsParId.get(ids[index++]) : section)
          setLocal({ ...page, sections, ordreImages: images.map(({ cle }) => cle) })
        }
        fermer()
      }} />}
    {erreurArchive && <p role="alert">{erreurArchive}</p>}
    {apercu && <ModaleGestion titre="Aperçu de la page Bénévoles" fermer={fermer} large>
      <ContenuBenevoles page={apercu} prive />
    </ModaleGestion>}
    {image && <DeposerImage cible={image} fermer={fermer} agir={enregistrer} bloque={bloque && !attente} attente={attente} message={message}
      modifier={nouvelle => modifierSection({ ...image.section, images: image.section.images.flatMap(element =>
        element.reference !== image.image.reference ? [element] : nouvelle ? [nouvelle] : []) })} />}
    {demande && <Confirmation demande={demande} fermer={fermer} attente={attente} message={message}
      agir={commande => {
        if (commande.action !== 'recharger') return enregistrer(commande)
        setLocal(null)
        relire()
        return true
      }} />}
  </section>
}

export function BenevolesCorbeille({ direction, actualiser }) {
  const { lecture, message, agir, attente } = useBenevoles()
  const [demande, setDemande] = useState(null)
  const archives = lecture?.archives.filter(archive => archive.corbeille) ?? []
  return <section className="gestion-carte">
    <h3 className="h5">Sections Bénévoles</h3>
    {!demande && <Etat message={message} />}
    {lecture && !archives.length && <p>Aucune section dans la corbeille.</p>}
    <ul className="list-unstyled">
      {archives.map(archive => <li className="border rounded p-2 mb-2" key={archive.id}>
        <strong className="d-block mb-2">{archive.titre}</strong>
        <button className="gestion-neutre me-2" type="button"
          onClick={() => setDemande({ action: 'restaurer', archive: archive.id })}>Restaurer</button>
        {direction && <button className="gestion-neutre" type="button"
          onClick={() => setDemande({ action: 'purger', archive: archive.id })}>Supprimer définitivement</button>}
      </li>)}
    </ul>
    {demande && <Confirmation demande={demande} fermer={() => setDemande(null)} attente={attente} message={message}
      agir={async commande => { if (!await agir(commande)) return false; actualiser(); return true }} />}
  </section>
}
