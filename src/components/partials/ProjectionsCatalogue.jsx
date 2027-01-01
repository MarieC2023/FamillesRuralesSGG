import { useEffect, useState } from 'react'
import CardDocument from './CardDocument'
import LinkDoc from './LinkDoc'
import PlanningCarrousel from './PlanningCarrousel'
import { imagesPublication } from './imagesPublication.js'
import { CATEGORIES_DOCUMENTAIRES } from '../../../shared/categories-documentaires.js'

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

export function VisuelsPublications({ publications, titre, modeAdministration }) {
  const groupes = titre ? [{ id: titre, titre, publications }] :
    publications.map(publication => ({ id: publication.id, titre: publication.title, publications: [publication] }))
  return groupes.map(groupe => {
    const images = groupe.publications.flatMap(imagesPublication)
    const liens = groupe.publications.flatMap(publication =>
      fichiersPublication(publication).slice(imagesPublication(publication).length ? 1 : 0))
    return <div key={groupe.id}>
      {!images.length && <h3 className="planning-titre">{groupe.titre}</h3>}
      {images.length > 0 && <PlanningCarrousel titre={groupe.titre} images={images} modeAdministration={modeAdministration} />}
      {liens.length > 0 && <ul aria-label="Documents à télécharger">{liens.map(({ href, label }) =>
        <li key={href}><LinkDoc href={href} label={label} /></li>)}</ul>}
    </div>
  })
}

export default function ProjectionsCatalogue({ emplacement, categorie, titre, enfantsHistoriques, presentation = 'documents', inclureRubriques = true, publicationsFournies }) {
  const [donnees, setDonnees] = useState(null)
  const [indisponible, setIndisponible] = useState(false)
  const active = Boolean(document.querySelector('meta[name="catalogue-public"][content="actif"]'))

  useEffect(() => {
    if (!active || publicationsFournies !== undefined) return
    const controleur = new AbortController()
    async function lire(parametre) {
      const reponse = await fetch('/api/documents?' + parametre, {
        credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controleur.signal
      })
      if (!reponse.ok) throw new Error('Publications indisponibles')
      return reponse.json()
    }
    setDonnees(null)
    setIndisponible(false)
    const chargement = categorie ? lire('categorie=' + encodeURIComponent(categorie))
      .then(publications => ({ publications, rubriques: [] })) : lire('emplacement=' + encodeURIComponent(emplacement))
    chargement.then(resultat => {
      if (!controleur.signal.aborted) setDonnees(resultat)
    }).catch(() => {
      if (!controleur.signal.aborted) setIndisponible(true)
    })
    return () => controleur.abort()
  }, [active, emplacement, categorie, publicationsFournies])

  const catalogue = publicationsFournies === undefined ? donnees :
    publicationsFournies && { publications: publicationsFournies, rubriques: [] }
  if (!active || !catalogue || indisponible) return enfantsHistoriques ?? null
  // Les alias gardent leur place dans les cartes historiques.
  const conserverNouveaux = documents => documents.filter(document => !document.alias)
  const publications = conserverNouveaux(catalogue.publications)
  const rubriques = (inclureRubriques ? catalogue.rubriques : []).map(rubrique => ({ ...rubrique,
    publications: conserverNouveaux(rubrique.publications) })).filter(rubrique => rubrique.publications.length)
  if (!publications.length && !rubriques.length) return null
  if (presentation === 'liens') return publications.length > 0 && <ul aria-label={titre}>
    {publications.flatMap(fichiersPublication).map(({ href, label }) => <li key={href}><LinkDoc href={href} label={label} /></li>)}
  </ul>
  if (presentation === 'inscriptions') return publications.filter(publication => !imagesPublication(publication).length)
    .flatMap(fichiersPublication).map(({ href, label }) => <li key={href}><LinkDoc href={href} label={label} /></li>)
  if (presentation === 'visuels') {
    const visuels = publications.filter(publication => imagesPublication(publication).length)
    if (!visuels.length) return null
    return <section aria-label={titre}><VisuelsPublications publications={visuels} titre={titre} /></section>
  }
  if (presentation === 'espaces') return <section aria-label={titre} className="plannings-container d-flex justify-content-center flex-wrap">
    <VisuelsPublications publications={publications} />
    {rubriques.map(rubrique => <section key={rubrique.id} aria-label={rubrique.titre}>
      <VisuelsPublications publications={rubrique.publications} titre={rubrique.titre} />
    </section>)}
  </section>
  return <section className="documents-section mt-4" aria-label={titre}>
    <h3>{titre}</h3>
    <CartesPubliques publications={publications} />
    {rubriques.map(rubrique => <section key={rubrique.id}>
      <h4>{rubrique.titre}</h4>
      <CartesPubliques publications={rubrique.publications} />
    </section>)}
  </section>
}
