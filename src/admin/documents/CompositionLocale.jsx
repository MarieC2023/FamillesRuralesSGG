import { useEffect, useState } from 'react'
import { titreComposition } from '../../../shared/titre-import.js'
import { OCTETS_MAX, OCTETS_MAX_PDF_COMPOSITION } from '../../../server/documents/referentiel.js'

const webp = '.pdf,.jpg,.jpeg,.png,.webp'
const base = '/api/admin/documents/'
const messageExpiration = 'La préparation a expiré. Recommencez pour sélectionner de nouveau vos fichiers.'

function miniature(document, id, numero) {
  return base + document.id + '/composer-local/' + id + '/' + numero + '?version=' + document.version
}

export default function CompositionLocale({ document, source, confirmer, fermer, fichierInitial }) {
  const [fichiers, setFichiers] = useState([])
  const [pages, setPages] = useState([])
  const [annexes, setAnnexes] = useState([])
  const [enCours, setEnCours] = useState(false)
  const [operation, setOperation] = useState(null)
  const [message, setMessage] = useState('')
  const [charge, setCharge] = useState(false)
  const [expiree, setExpiree] = useState(false)
  const [revision, setRevision] = useState(null)

  function appliquerEtat(etat, pieceTerminee) {
    setRevision(etat.revision)
    setFichiers(anciens => [...etat.fichiers.map(fichier => ({ ...fichier, pret:true })),
      ...(pieceTerminee ? anciens.filter(fichier => !fichier.pret && fichier.id !== pieceTerminee) : [])])
    setPages(etat.pages)
    setAnnexes(etat.annexes)
    if (etat.finalisation) setOperation({ operation:{ id:etat.finalisation.operationId }, commande:{ revision:etat.revision } })
  }

  function afficherEchec(echec, messageParDefaut) {
    if (echec.code === 'PREPARATION_EXPIREE') {
      setExpiree(true)
      setMessage(messageExpiration)
    } else setMessage(messageParDefaut)
  }

  const { id, version } = document
  useEffect(() => {
    const controle = new AbortController()
    source.reprendreComposition({ id, version }, controle.signal).then(etat => {
      if (etat && !controle.signal.aborted) appliquerEtat(etat)
    }).catch(echec => {
      if (!controle.signal.aborted) afficherEchec(echec, 'La préparation ne peut pas être chargée.')
    }).finally(() => { if (!controle.signal.aborted) setCharge(true) })
    return () => controle.abort()
  }, [source, id, version])

  async function actualiser(fichiersChoisis, pagesChoisies, annexesChoisies) {
    if (revision === null) {
      setFichiers(fichiersChoisis)
      setPages(pagesChoisies)
      setAnnexes(annexesChoisies)
      return
    }
    setEnCours(true)
    setMessage('')
    try {
      appliquerEtat(await source.ordonnerComposition(document, {
        revision, fichiers:fichiersChoisis.filter(fichier => fichier.pret).map(fichier => fichier.id),
        pages:pagesChoisies, annexes:annexesChoisies
      }))
    } catch (echec) {
      afficherEchec(echec, 'La préparation a changé. Fermez puis rouvrez le dossier pour reprendre.')
    } finally { setEnCours(false) }
  }

  async function recommencer() {
    setEnCours(true)
    try {
      appliquerEtat(await source.recommencerComposition(document))
      setExpiree(false)
      setOperation(null)
      setMessage('')
    } catch (echec) {
      afficherEchec(echec, 'Fermez puis rouvrez le dossier avant de recommencer.')
    } finally { setEnCours(false) }
  }

  async function preparer(elements, remplacer = null) {
    setEnCours(true)
    setMessage('')
    try {
      for (const element of elements) {
        const resultat = await source.preparerPiece(document, element)
        if (!Array.isArray(resultat)) {
          appliquerEtat(resultat, element.id)
          continue
        }
        const numeros = resultat
        setFichiers(anciens => anciens.map(fichier=>fichier.id === element.id ? { ...fichier, pret:true } : fichier)
          .filter(fichier=>fichier.id !== remplacer))
        setPages(anciennes => [...anciennes.filter(page=>page.fichier !== remplacer),
          ...numeros.map(numero=>({ fichier:element.id, numero, retiree:false }))])
        if (element.usage === 'annexe') setAnnexes(anciennes => [...anciennes.filter(id=>id !== remplacer),element.id])
      }
    } catch (echec) {
      if (echec.code === 'PREPARATION_EXPIREE') {
        afficherEchec(echec)
        return
      }
      setMessage(({ PLAFOND_DEPOTS_ATTEINT:'Le traitement est occupé. Réessayez le fichier.',
        STRUCTURE_FICHIER_INVALIDE:'Ce fichier ne respecte pas les contrôles de contenu.',
        TAILLE_FICHIER_INVALIDE:'Ce fichier dépasse la limite de la composition locale.',
        TAILLE_DOSSIER_INVALIDE:'La composition dépasse le volume autorisé.',
        CONFLIT_VERSION:'Le brouillon a changé. Rouvrez sa version à jour.' })[echec.code] ??
        'Le fichier n’a pas pu être préparé. Réessayez ou remplacez-le.')
    } finally { setEnCours(false) }
  }

  function ajouter(entree, usage, remplacer) {
    const fichiersChoisis = Array.from(entree.files)
    entree.value = ''
    ajouterFichiers(fichiersChoisis, usage, remplacer)
  }

  function ajouterFichiers(fichiersChoisis, usage, remplacer) {
    const elements = fichiersChoisis.map(fichier => ({ id: crypto.randomUUID(), fichier, usage, pret: false, remplacer }))
    if (!elements.length) return
    const depotDirect = import.meta.env.VITE_FR_CATALOGUE_CONNECTE === true
    if (elements.some(({ fichier }) => fichier.size < 1 ||
      fichier.size > (depotDirect && fichier.type === 'application/pdf' ? OCTETS_MAX_PDF_COMPOSITION : OCTETS_MAX))) {
      setMessage(depotDirect ? 'Choisissez des fichiers non vides. Les PDF sont limités à 16 Mo et les autres fichiers à 4 Mo.'
        : 'Choisissez des fichiers non vides de 4 Mo maximum chacun.')
      return
    }
    setFichiers(anciens=>[...anciens,...elements])
    preparer(elements, remplacer)
  }

  function deplacer(position, delta) {
    const voisin = position+delta
    const copie = [...pages]
    const [page] = copie.splice(position,1)
    copie.splice(voisin,0,page)
    return actualiser(fichiers, copie, annexes)
  }

  function retirerFichier(id) {
    if (!fichiers.find(fichier => fichier.id === id)?.pret) {
      setFichiers(anciens => anciens.filter(fichier => fichier.id !== id))
      return
    }
    return actualiser(fichiers.filter(fichier=>fichier.id!==id), pages.filter(page=>page.fichier!==id),
      annexes.filter(annexe=>annexe!==id))
  }

  async function enregistrer() {
    setEnCours(true)
    setMessage('')
    const choix = pages.filter(page=>!page.retiree).map(({ fichier,numero })=>({ fichier,numero }))
    const utilises = new Set([...choix.map(page=>page.fichier),...annexes])
    const commande = revision === null ? {
      fichiers:fichiers.filter(fichier=>utilises.has(fichier.id)).map(({ id,fichier })=>({ id,nom:fichier.name })),
      pages:choix, annexes
    } : { revision }
    const demande = operation ?? { operation:source.creerOperation(document), commande }
    setOperation(demande)
    try { confirmer(await source.enregistrerComposition(document, demande.commande, demande.operation)) }
    catch (echec) {
      if (echec.statut >= 400 && echec.statut < 500) setOperation(null)
      if (echec.code === 'PREPARATION_EXPIREE') {
        afficherEchec(echec)
        return
      }
      setMessage(echec.code === 'CONFLIT_VERSION' ? 'Le document a changé. Rouvrez-le avant de poursuivre.' :
        echec.statut >= 400 && echec.statut < 500 ? ({
          TAILLE_DOSSIER_INVALIDE:'La composition dépasse le volume autorisé.',
          APERCU_NON_VERIFIE:'Les pages n’ont pas pu être vérifiées.',
          RESERVATION_INVALIDE:'La préparation a expiré. Ajoutez de nouveau les fichiers.',
          DOCUMENT_INDISPONIBLE:'Le brouillon ou les fichiers préparés ne sont plus accessibles.',
          COMPOSITION_DOSSIER_INVALIDE:'Vérifiez la sélection et évitez d’ajouter deux fois la même page.'
        })[echec.code] ?? 'Vérifiez les fichiers et les pages sélectionnées.' :
          'Le résultat reste à vérifier. Relancez la même demande pour éviter un doublon.')
    } finally { setEnCours(false) }
  }

  const verrou = !charge || expiree || enCours || Boolean(operation)
  const nom = id => {
    const element = fichiers.find(fichier=>fichier.id===id)
    return element?.nom ?? element?.fichier?.name
  }
  const titrePropose = titreComposition(fichiers.map(({ id }) => ({ id, nom: nom(id) })), pages)
  return <section className="gestion-carte mt-3" aria-label="Pages et annexes">
    <h3>Pages et annexes</h3>
    <p>Chaque fichier de cette composition locale est limité à 4 Mo.</p>
    {message && <p role="alert">{message}</p>}
    {enCours && <p role="status">Préparation en cours…</p>}
    {expiree && <button type="button" disabled={enCours} onClick={recommencer}>Recommencer la préparation</button>}
    {titrePropose && <p>Titre proposé : <strong>{titrePropose}</strong></p>}
    <fieldset disabled={verrou}>
      {fichierInitial && !fichiers.some(element => (element.fichier?.name ?? element.nom) === fichierInitial.name) &&
        <button type="button" className="mb-2" onClick={() => ajouterFichiers([fichierInitial], 'visuel')}>
          Ajouter le fichier déjà sélectionné aux pages
        </button>}
      <div className="d-flex flex-wrap gap-3">
        <label>Ajouter des PDF ou des images<input className="form-control" type="file" multiple accept={webp}
          onChange={event=>ajouter(event.target,'visuel')} /></label>
        <label>Ajouter des annexes<input className="form-control" type="file" multiple accept=".pdf,.docx"
          onChange={event=>ajouter(event.target,'annexe')} /></label>
      </div>
      {fichiers.length > 0 && <ul className="gestion-liste mt-3">{fichiers.map(element=><li key={element.id}>
        <strong>{nom(element.id)}</strong>
        <div className="d-flex flex-wrap gap-2">
          {!element.pret && <button type="button" onClick={()=>preparer([element],element.remplacer)}>Réessayer</button>}
          <button type="button" onClick={()=>retirerFichier(element.id)}>Enlever le fichier</button>
          {element.pret && <label>Remplacer <span className="visually-hidden">{nom(element.id)}</span>
            <input type="file" accept={element.usage==='annexe'?'.pdf,.docx':webp}
              onChange={event=>ajouter(event.target,element.usage,element.id)} />
          </label>}
        </div>
      </li>)}</ul>}
      {pages.length > 0 && <ol className="gestion-liste">{pages.map((page,position)=>{
        const libelle = nom(page.fichier) + ' · page ' + page.numero
        return <li key={page.fichier+'/'+page.numero}>
          {!page.retiree && <img loading="lazy" src={miniature(document,page.fichier,page.numero)}
            alt={libelle} width="120" className="img-fluid" />}
          <div>
            <strong>{libelle}</strong>
            <div className="d-flex flex-wrap gap-2">
              {!page.retiree && <><button type="button" aria-label={'Monter '+libelle} disabled={position===0} onClick={()=>deplacer(position,-1)}>Monter</button>
                <button type="button" aria-label={'Descendre '+libelle} disabled={position===pages.length-1}
                  onClick={()=>deplacer(position,1)}>Descendre</button></>}
              <button type="button" aria-label={(page.retiree?'Restaurer ':'Retirer ')+libelle}
                onClick={()=>actualiser(fichiers, pages.map(element=>element===page ? { ...page,retiree:!page.retiree } : element), annexes)}>
                {page.retiree?'Restaurer':'Retirer'}</button>
            </div>
          </div>
        </li>
      })}</ol>}
    </fieldset>
    <div className="d-flex flex-wrap gap-2">
      <button type="button" disabled={!charge || expiree || enCours || !pages.some(page=>!page.retiree) || fichiers.some(fichier=>!fichier.pret)}
        onClick={enregistrer}>{operation?'Vérifier la même demande':'Enregistrer et prévisualiser'}</button>
      <button type="button" disabled={enCours || Boolean(operation)} onClick={fermer}>Fermer</button>
    </div>
  </section>
}
