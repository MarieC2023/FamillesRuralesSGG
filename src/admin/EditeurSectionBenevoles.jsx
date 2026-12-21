import { useId, useMemo, useRef, useState } from 'react'
import { ActionPrincipale } from '@/components/partials/Buttons'
import Icone from '@/components/partials/Icone'
import ModaleGestion from './ModaleGestion.jsx'
import { sectionEditorialeValide } from '../../shared/contenu-editorial.js'

import SaisieEditoriale from './SaisieEditoriale.jsx'
import { lireBlocsEditorial } from './lireBlocsEditorial.js'

export function OrdreEditorial({ index, total, deplacer, libelle }) {
  return <div className="d-flex gap-1">
    <button className="gestion-neutre" type="button" disabled={index === 0} onClick={() => deplacer(-1)}
      aria-label={'Monter ' + libelle}><Icone nom="monter" /></button>
    <button className="gestion-neutre" type="button" disabled={index === total - 1} onClick={() => deplacer(1)}
      aria-label={'Descendre ' + libelle}><Icone nom="descendre" /></button>
  </div>
}

export default function EditeurSection({ section, fermer, enregistrer, supprimer }) {
  const formulaire = useId()
  const entete = section.blocs[0]?.type === 'h2' ? section.blocs[0] : null
  const texteEntete = entete?.fragments.map(({ texte }) => texte).join('') ?? ''
  const [titre, setTitre] = useState(texteEntete)
  const blocs = useMemo(() => entete ? section.blocs.slice(1) : section.blocs, [entete, section.blocs])
  const [etat, setEtat] = useState(section)
  const surface = useRef(null)
  const [saisie, setSaisie] = useState(false)
  const [message, setMessage] = useState('')
  function valider(event) {
    event.preventDefault()
    const contenu = saisie ? lireBlocsEditorial(surface.current) : blocs
    const titreSaisi = titre.trim()
    const heading = titre === texteEntete && entete ? entete : titreSaisi ? { type: 'h2', fragments: [{ texte: titreSaisi }] } : null
    const nettoye = { ...etat, blocs: heading ? [heading, ...contenu] : contenu,
      ...(section.images.length && etat.visible !== section.visible && { imagesVisibles: section.imagesVisibles ?? section.visible }) }
    if (!nettoye.blocs.length && !nettoye.bouton) {
      setMessage('Ajoutez un texte ou un bouton avant d’appliquer la section.')
      return
    }
    if (sectionEditorialeValide(nettoye)) enregistrer(nettoye)
    else setMessage('Vérifiez les textes, les liens et les alternatives des images.')
  }
  return <ModaleGestion titre="Modifier la section" icone="crayon" fermer={fermer}
    large classe="editorial-modale" protegerSaisie modifications={saisie || etat !== section || titre !== texteEntete} pied={demanderFermeture => <>
      <button type="button" className="gestion-neutre" onClick={demanderFermeture}>Annuler</button>
      <ActionPrincipale type="submit" form={formulaire}>Appliquer au brouillon</ActionPrincipale>
    </>}>
    <form id={formulaire} onSubmit={valider}>
      {message && <p role="alert" className="fr-admin-erreur">{message}</p>}
      <label className="d-block mb-3"><input type="checkbox" className="form-check-input me-2" checked={etat.visible}
        onChange={event => setEtat({ ...etat, visible: event.target.checked })} />Afficher cette section après publication</label>
      <label className="d-block mb-3">Titre de la section (facultatif)
        <input className="form-control" value={titre} onChange={event => setTitre(event.target.value)} maxLength={180} />
      </label>
      <SaisieEditoriale blocs={blocs} surface={surface} modifier={() => setSaisie(true)} />
      <label className="d-block mb-2"><input type="checkbox" className="form-check-input me-2" checked={etat.bouton !== null}
        onChange={event => setEtat({ ...etat, bouton: event.target.checked ? { libelle: '', lien: '' } : null })} />Ajouter un bouton</label>
      {etat.bouton && <>
        <label className="d-block mb-2">Libellé<input className="form-control" required maxLength={100} value={etat.bouton.libelle}
          onChange={event => setEtat({ ...etat, bouton: { ...etat.bouton, libelle: event.target.value } })} /></label>
        <label className="d-block mb-2">Lien du bouton<input className="form-control" required maxLength={400} value={etat.bouton.lien}
          onChange={event => setEtat({ ...etat, bouton: { ...etat.bouton, lien: event.target.value } })} /></label>
      </>}
      {supprimer && !saisie && etat === section && titre === texteEntete &&
        <button type="button" className="gestion-neutre mt-2" onClick={supprimer}>Supprimer cette section</button>}
    </form>
  </ModaleGestion>
}
