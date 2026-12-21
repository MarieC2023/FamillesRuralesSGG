import { Fragment } from 'react'
import Buttons from '@partials/Buttons'
import BlocImageTexte from '@partials/BlocImageTexte'
import { urlImageBenevoles } from '../editorialBenevoles.js'
import { imageEditorialeVisible, imagesEditoriales, lienEditorialValide } from '../../shared/contenu-editorial.js'
import '../pages/equipe.css'

function Fragments({ fragments }) {
  return fragments.map(({ texte, lien, gras, italique, souligne }, index) => {
    let enfant = texte.split('\n').map((ligne, i) => <Fragment key={i}>{i > 0 && <br />}{ligne}</Fragment>)
    if (gras) enfant = <strong>{enfant}</strong>
    if (italique) enfant = <em>{enfant}</em>
    if (souligne) enfant = <u>{enfant}</u>
    if (lienEditorialValide(lien)) enfant = <a href={lien}>{enfant}</a>
    return <Fragment key={index}>{enfant}</Fragment>
  })
}

function Bloc({ bloc }) {
  const Tag = bloc.type
  return Tag === 'ul' || Tag === 'ol' ? <Tag>{bloc.elements.map((fragments, index) =>
    <li key={index}><Fragments fragments={fragments} /></li>)}</Tag> :
    <Tag><Fragments fragments={bloc.fragments} /></Tag>
}

export default function ContenuBenevoles({ page, prive = false, edition }) {
  const images = imagesEditoriales(page).filter(({ section, image }) => edition || imageEditorialeVisible(section, image))
  const blocs = page.sections.filter(section => section.id !== 'contact' && (edition || section.visible)).flatMap(section => {
    const contenu = section.blocs.map((bloc, index) => <Bloc key={section.id + ':' + index} bloc={bloc} />)
    const bouton = section.bouton && lienEditorialValide(section.bouton.lien) &&
      (section.bouton.lien.startsWith('/') ? <Buttons to={section.bouton.lien}>{section.bouton.libelle}</Buttons> :
        <a className="bouton" href={section.bouton.lien}>{section.bouton.libelle}</a>)
    if (!contenu.length && !bouton) return []
    if (!edition && !bouton) return contenu
    return <section className={edition ? 'editorial-section-en-place' : undefined} key={section.id}>
      {edition && <div className="editorial-crayon">{edition.section(section)}</div>}
      {edition && !section.visible && <p className="editorial-masque">Section masquée</p>}
      {contenu}{bouton}
    </section>
  })
  const titre = <h1 className="text-center mb-5">{page.titre}</h1>
  return <>
    {edition ? <div className="editorial-section-en-place">{titre}<div className="editorial-crayon">{edition.titre()}</div></div> : titre}
    {(blocs.length > 0 || images.length > 0 || edition) && <BlocImageTexte
      imageSrc={images.map(({ image }) => urlImageBenevoles(image.reference, prive))}
      imageAlt={images.map(({ image }) => image.alt)} className="bloc-texte-benevoles"
      contenuImages={edition && <>
        {edition.commandesImages()}
        {images.map(({ section, image, cle }) => <figure className="editorial-image-en-place" key={cle}>
          <img className="img-multiple" src={urlImageBenevoles(image.reference, true)} alt={image.alt} />
          <div className="editorial-crayon">{edition.image(section, image)}</div>
          {!imageEditorialeVisible(section, image) && <figcaption className="editorial-masque">Image masquée</figcaption>}
        </figure>)}
      </>}>
      {edition?.commandesTextes()}{blocs}
    </BlocImageTexte>}
    <div className="text-center editorial-contact"><Buttons to="/Contact">Nous contacter</Buttons></div>
  </>
}
