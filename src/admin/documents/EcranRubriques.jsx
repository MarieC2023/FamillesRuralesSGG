import { useEffect, useState } from 'react'
import ModaleGestion from '../ModaleGestion.jsx'
import { CartesPubliques } from '@/components/partials/ProjectionsCatalogue'
import { instantParDefautParis } from '../../../server/documents/dates.js'
import { sourceRubriques } from './clientDocuments.js'

const vide = { titre: '', rang: 0, visible: true, debut: null, fin: null }
const heureParis = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })
const champDate = date => date ? heureParis.format(new Date(date)).replace(' ', 'T') : ''
const lireDate = texte => texte ? instantParDefautParis(...texte.split('T')) : null

export default function EcranRubriques({ previsualisation = false, creationImmediate = false }) {
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState('')
  const [message, setMessage] = useState('')
  const [courante, setCourante] = useState(creationImmediate ? '' : null)
  const [association, setAssociation] = useState(false)
  const [document, setDocument] = useState('')
  const [apercu, setApercu] = useState(null)
  const [attente, setAttente] = useState(false)
  const [aVerifier, setAVerifier] = useState(null)

  useEffect(() => {
    let actif = true
    sourceRubriques.lire().then(resultat => { if (actif) setDonnees(resultat) })
      .catch(() => { if (actif) setErreur('Les rubriques sont indisponibles.') })
    return () => { actif = false }
  }, [])

  async function enregistrer(commande, operation) {
    setAttente(true)
    setErreur('')
    setMessage('')
    try {
      await sourceRubriques.ecrire(commande, operation)
      setAVerifier(null)
      setDonnees(await sourceRubriques.lire())
      setApercu(null)
      setMessage('Modification enregistrée.')
      setCourante(null)
    } catch (echec) {
      if (echec.code === 'RUBRIQUE_UTILISEE') setErreur('Retirez les associations à cette rubrique avant de la supprimer.')
      else if (echec.statut === 409) {
        setErreur('Les rubriques ont changé. Vérifiez la liste actualisée avant de recommencer.')
        setDonnees(await sourceRubriques.lire().catch(() => donnees))
      } else if (echec.code === 'CATALOGUE_LECTURE_SEULE') setErreur('Le catalogue est en lecture seule.')
      else if (echec.statut >= 400 && echec.statut < 500) setErreur('Vérifiez les champs et vos droits avant de recommencer.')
      else {
        setAVerifier({ commande, operation })
        setErreur('La modification reste à confirmer.')
      }
    } finally { setAttente(false) }
  }

  function envoyer(action, id, champs = {}) {
    return enregistrer({ action, id, revision: donnees.revision, ...champs }, { id: crypto.randomUUID() })
  }

  const rubrique = donnees?.rubriques[courante] ?? vide
  const publications = donnees?.emplacements[document]
  const rubriques = Object.entries(donnees?.rubriques ?? {}).sort(([, a], [, b]) => a.rang - b.rang)

  const contenu = <section className="gestion-carte" aria-labelledby="titre-rubriques">
    <h2 id="titre-rubriques">Rubriques du centre de loisirs</h2>
    {erreur && <p role="alert">{erreur}</p>}
    {message && <p role="status">{message}</p>}
    {!donnees && !erreur && <p role="status">Chargement des rubriques…</p>}
    {aVerifier && <button type="button" disabled={attente} onClick={() =>
      enregistrer(aVerifier.commande, aVerifier.operation)}>Vérifier la même demande</button>}
    {donnees && <fieldset disabled={attente || Boolean(aVerifier)}>
      {!previsualisation && courante === null && !association && <>
        <button type="button" onClick={() => setCourante('')}>Ajouter une rubrique</button>
        <button type="button" onClick={() => setAssociation(true)}>Gérer les associations</button>
        <ul className="gestion-liste">{rubriques.map(([id, r], index) => <li key={id}>
          <div><strong>{r.titre}</strong><p>{r.visible ? 'Visible selon sa période' : 'Masquée'}
            {r.debut && ' · Début ' + champDate(r.debut).replace('T', ' ')}
            {r.fin && ' · Fin ' + champDate(r.fin).replace('T', ' ')}</p>
            <p>{Object.values(donnees.emplacements).filter(doc => doc.emplacements?.includes(id)).map(doc => doc.titre).join(', ') || 'Aucun document associé'}</p>
          </div>
          <div><button type="button" onClick={() => setCourante(id)}>Modifier</button>
            {[-1, 1].map(sens => <button key={sens} type="button" disabled={!rubriques[index + sens]}
              onClick={() => envoyer('deplacer_rubrique', id, { voisin: rubriques[index + sens][0] })}>
              {sens < 0 ? 'Monter' : 'Descendre'}</button>)}</div>
        </li>)}</ul>
      </>}
      {!previsualisation && courante !== null && <form key={courante + ':' + donnees.revision} onSubmit={event => {
        event.preventDefault()
        const champs = new FormData(event.currentTarget)
        envoyer('enregistrer_rubrique', courante || crypto.randomUUID(), { rubrique: {
          titre: champs.get('titre').trim(), rang: courante ? rubrique.rang : 1 + Math.max(-1, ...rubriques.map(([, r]) => r.rang)), visible: champs.has('visible'),
          debut: lireDate(champs.get('debut')), fin: lireDate(champs.get('fin'))
        } })
      }}>
        <label className="form-label" htmlFor="rubrique-titre">Titre</label>
        <input className="form-control mb-2" id="rubrique-titre" name="titre" maxLength={120} required defaultValue={rubrique.titre} />
        <div className="row">
          <div className="col-sm"><label className="form-label" htmlFor="rubrique-debut">Visible à partir de (Paris)</label>
            <input className="form-control" id="rubrique-debut" type="datetime-local" name="debut" defaultValue={champDate(rubrique.debut)} /></div>
          <div className="col-sm"><label className="form-label" htmlFor="rubrique-fin">Visible jusqu’au (Paris)</label>
            <input className="form-control" id="rubrique-fin" type="datetime-local" name="fin" defaultValue={champDate(rubrique.fin)} /></div>
        </div>
        <label className="my-2 d-block"><input type="checkbox" name="visible" defaultChecked={rubrique.visible} /> Afficher cette rubrique</label>
        <button type="submit">Enregistrer la rubrique</button>
        {courante && <button className="ms-2" type="button" onClick={async () => {
          if (!window.confirm('Supprimer cette rubrique vide ?')) return
          await envoyer('supprimer_rubrique', courante)
          setCourante(null)
        }}>Supprimer la rubrique</button>}
        <button type="button" onClick={() => setCourante(null)}>Retour aux rubriques</button>
      </form>}
      {!previsualisation && association && <form className="mt-4" key={document + ':' + donnees.revision} onSubmit={event => {
        event.preventDefault()
        envoyer('associer_emplacements', document, { emplacements: new FormData(event.currentTarget).getAll('emplacements') })
      }}>
        <label className="form-label" htmlFor="rubrique-document">Document à associer</label>
        <select className="form-select mb-2" id="rubrique-document" value={document} onChange={event => setDocument(event.target.value)}>
          <option value="">Sélectionner un document</option>
          {Object.entries(donnees.emplacements).map(([id, doc]) => <option key={id} value={id}>{doc.titre}</option>)}
        </select>
        {publications && <>
          {publications.categorie === 'administratif' && [['loisirs', 'Bloc public du centre de loisirs'],
            ['documents-administratifs', 'Bloc des documents administratifs']].map(([id, titre]) => <label key={id} className="d-block">
            <input type="checkbox" name="emplacements" value={id} defaultChecked={publications.emplacements?.includes(id)} /> {titre}
          </label>)}
          {rubriques.map(([id, r]) => <label key={id} className="d-block">
            <input type="checkbox" name="emplacements" value={id} defaultChecked={publications.emplacements?.includes(id)} /> {r.titre}
          </label>)}
          <button type="submit">Enregistrer les associations</button>
        </>}
        <button type="button" onClick={() => setAssociation(false)}>Retour aux rubriques</button>
      </form>}
      {previsualisation && <form className="mt-4" onSubmit={async event => {
        event.preventDefault()
        const date = lireDate(new FormData(event.currentTarget).get('date'))
        try { setApercu((await sourceRubriques.previsualiser(date)).loisirs); setErreur('') }
        catch { setErreur('L’aperçu est indisponible.'); setApercu(null) }
      }}>
        <label className="form-label" htmlFor="rubrique-apercu">Date de prévisualisation (Paris)</label>
        <input className="form-control mb-2" id="rubrique-apercu" type="datetime-local" name="date" required />
        <button type="submit">Voir la composition publique</button>
      </form>}
      {previsualisation && apercu && <section><h3>Composition des rubriques</h3>
        <CartesPubliques publications={apercu.publications} />
        {apercu.rubriques.length ? apercu.rubriques.map(r => <section key={r.id}><h4>{r.titre}</h4>
          <CartesPubliques publications={r.publications} />
        </section>) : <p>Aucune rubrique visible à cette date.</p>}
      </section>}
    </fieldset>}
  </section>
  return courante === '' ? <ModaleGestion titre="Créer un nouvel espace" icone="loisirs" attente={attente || Boolean(aVerifier)}
    fermer={() => setCourante(null)}>{contenu}</ModaleGestion> : contenu
}
