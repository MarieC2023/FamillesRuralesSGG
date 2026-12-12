import { useEffect, useState } from 'react'
import CardDocument from './CardDocument'
import { CATEGORIES_DOCUMENTAIRES } from '../../../shared/categories-documentaires.js'

const categorieRestauration = ['restauration.menus', 'restauration.allergenes', 'restauration.fermetures']

function fichiersPublication(document) {
  const href = document.href ?? '/api/documents/' + document.id
  return [{ href, label: document.title }, ...(document.dossier?.annexes ?? []).map(({ href }, index) =>
    ({ href, label: document.title + ' · Annexe ' + (index + 1) })),
  ...(document.dossier?.originaux ?? []).map(({ href }, index) =>
    ({ href, label: document.title + ' · Original ' + (index + 1) }))]
}

export function CartesPubliques({ publications, afficherVisuel = true }) {
  return <div className="documents d-flex flex-wrap gap-3">{publications.map(document => <div key={document.id}>
    <CardDocument titre={document.title} description={CATEGORIES_DOCUMENTAIRES[document.category] ?? ''}
      fichiers={fichiersPublication(document)} />
    {afficherVisuel && (document.dossier?.pages?.length ? document.dossier.pages : document.mediaType.startsWith('image/') ?
      [{ href: document.href ?? '/api/documents/' + document.id }] : []).map(({ href, numero }) =>
      <img key={href} className="img-fluid" loading="lazy" src={href}
        alt={(document.altText ?? document.title) + (numero ? ' · Page ' + numero : '')} />)}
  </div>)}</div>
}

export default function ProjectionsCatalogue({ emplacement, enfantsHistoriques }) {
  const [donnees, setDonnees] = useState(null)
  const [indisponible, setIndisponible] = useState(false)
  const active = Boolean(document.querySelector('meta[name="catalogue-public"][content="actif"]'))

  useEffect(() => {
    if (!active) return
    const controleur = new AbortController()
    async function lire(parametre) {
      const reponse = await fetch('/api/documents?' + parametre, {
        credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controleur.signal
      })
      if (!reponse.ok) throw new Error('Publications indisponibles')
      return reponse.json()
    }
    const chargement = emplacement === 'restauration' ?
      Promise.all(categorieRestauration.map(categorie => lire('categorie=' + categorie)))
        .then(sources => ({ publications: sources.flat(), rubriques: [] })) :
      lire('emplacement=' + emplacement)
    chargement.then(resultat => {
      if (!controleur.signal.aborted) setDonnees(resultat)
    }).catch(() => {
      if (!controleur.signal.aborted) setIndisponible(true)
    })
    return () => controleur.abort()
  }, [active, emplacement])

  if (!active) return enfantsHistoriques ?? null
  if (indisponible) return <p role="status">Les publications du catalogue sont momentanément indisponibles.</p>
  if (!donnees) return <p role="status">Chargement des publications…</p>
  // Les liens historiques restent affichés dans les blocs d’inscription du site.
  const conserverNouveaux = documents => documents.filter(document => !document.alias)
  const publications = conserverNouveaux(donnees.publications)
  const rubriques = donnees.rubriques.map(rubrique => ({ ...rubrique,
    publications: conserverNouveaux(rubrique.publications) })).filter(rubrique => rubrique.publications.length)
  if (!publications.length && !rubriques.length) return null
  return <section className="documents-section mt-5" aria-label="Publications du catalogue">
    <h2>{emplacement === 'restauration' ? 'Restauration scolaire' :
      emplacement === 'loisirs' ? 'Publications du centre de loisirs' : 'Autres documents administratifs'}</h2>
    <CartesPubliques publications={publications} />
    {rubriques.map(rubrique => <section key={rubrique.id}>
      <h3>{rubrique.titre}</h3>
      <CartesPubliques publications={rubrique.publications} />
    </section>)}
  </section>
}
