import { useState } from 'react'

const webp = '.pdf,.jpg,.jpeg,.png,.webp'
const base = '/api/admin/documents/'

function miniature(document, id, numero) {
  return base + document.id + '/composer-local/' + id + '/' + numero + '?version=' + document.version
}

export default function CompositionLocale({ document, source, confirmer, fermer }) {
  const [fichiers, setFichiers] = useState([])
  const [pages, setPages] = useState([])
  const [annexes, setAnnexes] = useState([])
  const [enCours, setEnCours] = useState(false)
  const [operation, setOperation] = useState(null)
  const [message, setMessage] = useState('')

  async function preparer(elements, remplacer = null) {
    setEnCours(true)
    setMessage('')
    try {
      for (const element of elements) {
        const numeros = await source.preparerPiece(document, element)
        setFichiers(anciens => anciens.map(fichier=>fichier.id === element.id ? { ...fichier, pret:true } : fichier)
          .filter(fichier=>fichier.id !== remplacer))
        setPages(anciennes => [...anciennes.filter(page=>page.fichier !== remplacer),
          ...numeros.map(numero=>({ fichier:element.id, numero, retiree:false }))])
        if (element.usage === 'annexe') setAnnexes(anciennes => [...anciennes.filter(id=>id !== remplacer),element.id])
      }
    } catch (echec) {
      setMessage(({ PLAFOND_DEPOTS_ATTEINT:'Le traitement est occupé. Réessayez le fichier.',
        STRUCTURE_FICHIER_INVALIDE:'Ce fichier ne respecte pas les contrôles de contenu.',
        TAILLE_DOSSIER_INVALIDE:'La composition dépasse le volume autorisé.',
        CONFLIT_VERSION:'Le brouillon a changé. Rouvrez sa version à jour.' })[echec.code] ??
        'Le fichier n’a pas pu être préparé. Réessayez ou remplacez-le.')
    } finally { setEnCours(false) }
  }

  function ajouter(entree, usage, remplacer) {
    const elements = Array.from(entree.files, fichier=>({ id:crypto.randomUUID(),fichier,usage,pret:false,remplacer }))
    entree.value = ''
    if (!elements.length) return
    setFichiers(anciens=>[...anciens,...elements])
    preparer(elements, remplacer)
  }

  function deplacer(position, delta) {
    const voisin = position+delta
    setPages(anciennes => {
      const copie = [...anciennes]
      const [page] = copie.splice(position,1)
      copie.splice(voisin,0,page)
      return copie
    })
  }

  function retirerFichier(id) {
    setFichiers(anciens=>anciens.filter(fichier=>fichier.id!==id))
    setPages(anciennes=>anciennes.filter(page=>page.fichier!==id))
    setAnnexes(anciennes=>anciennes.filter(annexe=>annexe!==id))
  }

  async function enregistrer() {
    setEnCours(true)
    setMessage('')
    const choix = pages.filter(page=>!page.retiree).map(({ fichier,numero })=>({ fichier,numero }))
    const utilises = new Set([...choix.map(page=>page.fichier),...annexes])
    const demande = operation ?? { operation:source.creerOperation(document), commande:{
      fichiers:fichiers.filter(fichier=>utilises.has(fichier.id)).map(({ id,fichier })=>({ id,nom:fichier.name })),
      pages:choix, annexes
    } }
    setOperation(demande)
    try { confirmer(await source.enregistrerComposition(document, demande.commande, demande.operation)) }
    catch (echec) {
      if (echec.statut >= 400 && echec.statut < 500) setOperation(null)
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

  const verrou = enCours || Boolean(operation)
  const nom = id => fichiers.find(fichier=>fichier.id===id)?.fichier.name
  return <section className="gestion-carte mt-3" aria-label="Pages et annexes">
    <h3>Pages et annexes</h3>
    {message && <p role="alert">{message}</p>}
    {enCours && <p role="status">Préparation en cours…</p>}
    <fieldset disabled={verrou}>
      <div className="d-flex flex-wrap gap-3">
        <label>Ajouter des PDF ou des images<input className="form-control" type="file" multiple accept={webp}
          onChange={event=>ajouter(event.target,'visuel')} /></label>
        <label>Ajouter des annexes<input className="form-control" type="file" multiple accept=".pdf,.docx"
          onChange={event=>ajouter(event.target,'annexe')} /></label>
      </div>
      {fichiers.length > 0 && <ul className="gestion-liste mt-3">{fichiers.map(element=><li key={element.id}>
        <strong>{element.fichier.name}</strong>
        <div className="d-flex flex-wrap gap-2">
          {!element.pret && <button type="button" onClick={()=>preparer([element],element.remplacer)}>Réessayer</button>}
          <button type="button" onClick={()=>retirerFichier(element.id)}>Enlever le fichier</button>
          {element.pret && <label>Remplacer <span className="visually-hidden">{element.fichier.name}</span>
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
                onClick={()=>setPages(anciennes=>anciennes.map(element=>element===page ? { ...page,retiree:!page.retiree } : element))}>
                {page.retiree?'Restaurer':'Retirer'}</button>
            </div>
          </div>
        </li>
      })}</ol>}
    </fieldset>
    <div className="d-flex flex-wrap gap-2">
      <button type="button" disabled={enCours || !pages.some(page=>!page.retiree) || fichiers.some(fichier=>!fichier.pret)}
        onClick={enregistrer}>{operation?'Vérifier la même demande':'Enregistrer et prévisualiser'}</button>
      <button type="button" disabled={enCours || Boolean(operation)} onClick={fermer}>Fermer</button>
    </div>
  </section>
}
