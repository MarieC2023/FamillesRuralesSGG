const fragments = texte => [{ texte }]
const p = texte => ({ type: 'p', fragments: fragments(texte) })
const titre = texte => ({ type: 'h2', fragments: fragments(texte) })
const liste = (...elements) => ({ type: 'ul', elements: elements.map(fragments) })

const section = (id, blocs) => ({ id, visible: true, blocs, images: [], bouton: null })

export function pageBenevolesHistorique() {
  return {
    titre: "Rejoignez l'équipe des bénévoles\u00a0!",
    sections: [
      {
        id: 'presentation',
        visible: true,
        images: [
          { reference: 'benevoles', alt: 'Illustration bénévoles 1' },
          { reference: 'benevoles2', alt: 'Illustration bénévoles 2' }
        ],
        bouton: null,
        blocs: [
          p("Vous souhaitez partager vos talents, donner un peu de votre temps et vous engager pour la vie locale\u00a0?\nDevenez bénévole au sein de Familles Rurales Saint-Georges-des-Gardes\u00a0!"),
          p("Le bénévolat, c'est avant tout une aventure humaine riche de sens, où solidarité, échange et entraide prennent tout leur sens.")
        ]
      },
      section('pourquoi', [
          titre('Pourquoi devenir bénévole\u00a0?'),
          liste('Donner du sens à son quotidien', 'Créer des liens avec les habitants de votre territoire',
            'Participer à des projets concrets et valorisants', "S'enrichir personnellement et collectivement")
      ]),
      section('ou-agir', [
          titre('Où agir\u00a0?'),
          liste('Restaurant scolaire', 'Périscolaire', 'Accueil de loisirs',            'Animations et évènements (spectacle de Noël, journée «\u00a0Gonflée\u00a0», etc.)')
      ]),
      section('questions', [
          titre('Vos questions\u00a0?'),
          liste('Vous avez des idées, ou êtes curieux de découvrir celles des autres\u00a0?',
            'Vous souhaitez vous intégrer localement\u00a0?', 'Vous disposez de temps libre\u00a0?',
            'Vous partagez des valeurs de solidarité et de participation\u00a0?')
      ]),
      section('echanger', [
          titre("Envie d'échanger\u00a0?"),
          p("N'hésitez pas à contacter notre équipe de bénévoles ou les salariés de Familles Rurales.\nEnsemble, faisons vivre notre territoire\u00a0!\nÀ bientôt parmi nous\u00a0!")
      ]),
      { id: 'contact', visible: true, images: [], blocs: [], bouton: { libelle: 'Nous contacter', lien: '/Contact' } }
    ]
  }
}
