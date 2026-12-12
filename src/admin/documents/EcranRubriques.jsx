import { useEffect, useState } from 'react'
import { instantParDefautParis } from '../../../server/documents/dates.js'
import { sourceRubriques } from './clientDocuments.js'

const vide = { titre: '', rang: 0, visible: true, debut: null, fin: null }
const heureParis = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })
const champDate = date => date ? heureParis.format(new Date(date)).replace(' ', 'T') : ''
const lireDate = texte => texte ? instantParDefautParis(...texte.split('T')) : null

export default function EcranRubriques() {
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState('')
  const [message, setMessage] = useState('')
  const [courante, setCourante] = useState('')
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
    } catch (echec) {
      if (echec.code === 'RUBRIQUE_UTILISEE') setErreur('Retire les associations à cette rubrique avant de la supprimer.')
      else if (echec.statut === 409) {
        setErreur('Les rubriques ont changé. Vérifie la liste actualisée avant de recommencer.')
        setDonnees(await sourceRubriques.lire().catch(() => donnees))
      } else if (echec.code === 'CATALOGUE_LECTURE_SEULE') setErreur('Le catalogue est en lecture seule.')
      else if (echec.statut >= 400 && echec.statut < 500) setErreur('Vérifie les champs et tes droits avant de recommencer.')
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

  return <section className="gestion-carte" aria-labelledby="titre-rubriques">
    <h2 id="titre-rubriques">Rubriques du centre de loisirs</h2>
    {erreur && <p role="alert">{erreur}</p>}
    {message && <p role="status">{message}</p>}
    {!donnees && !erreur && <p role="status">Chargement des rubriques…</p>}
    {aVerifier && <button type="button" disabled={attente} onClick={() =>
      enregistrer(aVerifier.commande, aVerifier.operation)}>Vérifier la même demande</button>}
    {donnees && <fieldset disabled={attente || Boolean(aVerifier)}>
      <label className="form-label" htmlFor="rubrique">Choisir une rubrique</label>
      <select className="form-select mb-2" id="rubrique" value={courante} onChange={event => setCourante(event.target.value)}>
        <option value="">Nouvelle rubrique</option>
        {rubriques.map(([id, r]) => <option key={id} value={id}>{r.titre}</option>)}
      </select>
      <form key={courante + ':' + donnees.revision} onSubmit={event => {
        event.preventDefault()
        const champs = new FormData(event.currentTarget)
        envoyer('enregistrer_rubrique', courante || crypto.randomUUID(), { rubrique: {
          titre: champs.get('titre').trim(), rang: Number(champs.get('rang')), visible: champs.has('visible'),
          debut: lireDate(champs.get('debut')), fin: lireDate(champs.get('fin'))
        } })
      }}>
        <label className="form-label" htmlFor="rubrique-titre">Titre</label>
        <input className="form-control mb-2" id="rubrique-titre" name="titre" maxLength={120} required defaultValue={rubrique.titre} />
        <label className="form-label" htmlFor="rubrique-rang">Position dans la liste</label>
        <input className="form-control mb-2" id="rubrique-rang" name="rang" type="number" min="0" required defaultValue={rubrique.rang} />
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
          setCourante('')
        }}>Supprimer la rubrique</button>}
      </form>
      <form className="mt-4" key={document + ':' + donnees.revision} onSubmit={event => {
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
      </form>
      <form className="mt-4" onSubmit={async event => {
        event.preventDefault()
        const date = lireDate(new FormData(event.currentTarget).get('date'))
        try { setApercu((await sourceRubriques.previsualiser(date)).loisirs); setErreur('') }
        catch { setErreur('L’aperçu est indisponible.'); setApercu(null) }
      }}>
        <label className="form-label" htmlFor="rubrique-apercu">Date de prévisualisation (Paris)</label>
        <input className="form-control mb-2" id="rubrique-apercu" type="datetime-local" name="date" required />
        <button type="submit">Voir la composition publique</button>
      </form>
      {apercu && <section><h3>Composition des rubriques</h3>
        {apercu.rubriques.length ? <ul>{apercu.rubriques.map(r => <li key={r.id}>{r.titre}
          <ul>{r.publications.map(p => <li key={p.id}>{p.title}</li>)}</ul>
        </li>)}</ul> : <p>Aucune rubrique visible à cette date.</p>}
      </section>}
    </fieldset>}
  </section>
}
