import { ErreurDocumentaire } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { emplacementsValides, estRubriqueValide } from './emplacements.js'
import { suiviOperation } from './operations.js'
import { uuidValide } from './referentiel.js'
import { lireCatalogueOrigine, modifierCatalogue } from './stockage.js'

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

export async function lireRubriques(stockage, autoriser) {
  exiger(await autoriser(), 'DOCUMENT_INDISPONIBLE')
  const { catalogue } = await lireCatalogueOrigine(stockage)
  exiger(await autoriser(), 'DOCUMENT_INDISPONIBLE')
  return {
    revision: catalogue.revision, rubriques: catalogue.rubriques ?? {},
    emplacements: Object.fromEntries(Object.entries(catalogue.documents)
      .filter(([, doc]) => !doc.trash && doc.slot === null && (doc.category === 'administratif' || doc.category.startsWith('loisirs.')))
      .map(([id, doc]) => [id, { titre: (doc.draft ?? doc.current ?? doc.next)?.title ?? '',
        categorie: doc.category, emplacements: doc.emplacements ?? null }]))
  }
}

export async function modifierRubriques(stockage, { commande, acteur, operationId, maintenant, autoriser }) {
  const { action, id, revision, rubrique, emplacements, voisin } = commande
  exiger(uuidValide(id) && uuidValide(acteur) && uuidValide(operationId) &&
    Number.isSafeInteger(revision) && revision >= 0, 'INTENTION_INVALIDE')
  let intention = { action, id, revision }
  exiger(action === 'deplacer_rubrique' || voisin === undefined, 'INTENTION_INVALIDE')
  if (action === 'deplacer_rubrique') {
    exiger(uuidValide(voisin) && voisin !== id && rubrique === undefined && emplacements === undefined, 'INTENTION_INVALIDE')
    intention = { ...intention, voisin }
  } else if (action === 'enregistrer_rubrique') {
    exiger(estRubriqueValide(rubrique) && emplacements === undefined, 'INTENTION_INVALIDE')
    const { titre, rang, visible, debut, fin } = rubrique
    intention = { ...intention, rubrique: { titre, rang, visible, debut, fin } }
  } else if (action === 'associer_emplacements') {
    exiger(Array.isArray(emplacements) && rubrique === undefined, 'INTENTION_INVALIDE')
    intention = { ...intention, emplacements: [...emplacements] }
  } else exiger(action === 'supprimer_rubrique' && rubrique === undefined && emplacements === undefined, 'INTENTION_INVALIDE')
  const suivi = suiviOperation({ intention, acteur, operationId, instant: exigerInstant(maintenant) })
  async function verifierAcces() {
    exiger(await autoriser(), 'DOCUMENT_INDISPONIBLE')
  }

  return modifierCatalogue(stockage, {
    maintenant,
    async preparer(catalogue) {
      await verifierAcces()
      const precedent = suivi.relire(catalogue)
      if (precedent) return { changement: false, resultat: precedent }
      exiger(stockage.modeCatalogue === 'v3', 'CATALOGUE_LECTURE_SEULE')
      exiger(revision === catalogue.revision, 'CONFLIT_VERSION')
      const rubriques = catalogue.rubriques ??= {}
      let categorie = 'loisirs.ponctuel'
      if (action === 'deplacer_rubrique') {
        const ordre = Object.keys(rubriques).sort((a, b) => rubriques[a].rang - rubriques[b].rang || a.localeCompare(b))
        const depart = ordre.indexOf(id)
        const arrivee = ordre.indexOf(voisin)
        exiger(depart >= 0 && arrivee >= 0 && Math.abs(arrivee - depart) === 1, 'CONFLIT_VERSION')
        ordre[depart] = voisin
        ordre[arrivee] = id
        ordre.forEach((cle, rang) => { rubriques[cle].rang = rang })
      } else if (action === 'enregistrer_rubrique') rubriques[id] = intention.rubrique
      else if (action === 'supprimer_rubrique') {
        exiger(Object.hasOwn(rubriques, id), 'DOCUMENT_INDISPONIBLE')
        exiger(!Object.values(catalogue.documents).some(doc => doc.emplacements?.includes(id)), 'RUBRIQUE_UTILISEE')
        delete rubriques[id]
      } else {
        const document = catalogue.documents[id]
        exiger(document && !document.trash && document.slot === null, 'DOCUMENT_INDISPONIBLE')
        exiger(emplacementsValides(document, rubriques, intention.emplacements), 'INTENTION_INVALIDE')
        document.emplacements = intention.emplacements
        document.updatedBy = acteur
        document.updatedAt = maintenant
        document.version++
        categorie = document.category
      }
      catalogue.schemaVersion = 3
      const resultat = { documentId: id, version: revision + 1 }
      suivi.consigner(catalogue, { resultat, documentId: id, categorie, maintenant })
      return { changement: true, resultat }
    },
    avantEcriture: verifierAcces,
    async reconcilier(catalogue) {
      await verifierAcces()
      return suivi.relire(catalogue)
    }
  })
}
