import { createHash, randomUUID } from 'node:crypto'
import { ErreurDocumentaire } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { emplacementsValides, estRubriqueValide } from './emplacements.js'
import { suiviOperation } from './operations.js'
import { uuidValide } from './referentiel.js'
import { lireCatalogueOrigine, modifierCatalogue } from './stockage.js'
import { contenuBrouillon } from './versions.js'
import { appartientAuxInscriptions, inscriptionsLoisirs, lireInscriptionsLoisirs, listerEspacesLoisirs,
  standardsLoisirs } from '../../shared/espaces-loisirs.js'

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

export async function lireRubriques(stockage, autoriser, { autoriserDocument = () => true, loisirs = true } = {}) {
  exiger(await autoriser(), 'DOCUMENT_INDISPONIBLE')
  const { catalogue } = await lireCatalogueOrigine(stockage)
  exiger(await autoriser(), 'DOCUMENT_INDISPONIBLE')
  const categories = [...new Set(Object.values(catalogue.documents).map(doc => doc.category))]
  const autorisees = new Set((await Promise.all(categories.map(async categorie =>
    await autoriserDocument(categorie) ? categorie : null))).filter(Boolean))
  exiger(await autoriser(), 'DOCUMENT_INDISPONIBLE')
  return {
    revision: catalogue.revision, rubriques: loisirs ? catalogue.rubriques ?? {} : {},
    espaces: loisirs ? listerEspacesLoisirs(catalogue.rubriques, catalogue.espacesLoisirs, lireInscriptionsLoisirs(catalogue)) : [],
    emplacements: Object.fromEntries(Object.entries(catalogue.documents)
      .filter(([, doc]) => autorisees.has(doc.category) && !doc.trash && doc.slot === null && (doc.category === 'administratif' || doc.category.startsWith('loisirs.')))
      .map(([id, doc]) => [id, { titre: (doc.draft ?? doc.current ?? doc.next)?.title ?? '',
        categorie: doc.category, emplacements: appartientAuxInscriptions(doc) ? [inscriptionsLoisirs] : doc.emplacements ?? null }]))
  }
}

export async function modifierRubriques(stockage, { commande, acteur, operationId, maintenant, autoriser, autoriserDocument = () => true, autoriserDestination = () => true }) {
  const { action, revision, rubrique, emplacements, voisin, espaces, suppressions, associations = [] } = commande
  const id = action === 'configurer_espaces' ? operationId : commande.id
  exiger(uuidValide(id) && uuidValide(acteur) && uuidValide(operationId) &&
    Number.isSafeInteger(revision) && revision >= 0, 'INTENTION_INVALIDE')
  let intention = { action, id, revision }
  exiger(action === 'deplacer_rubrique' || voisin === undefined, 'INTENTION_INVALIDE')
  exiger(action === 'configurer_espaces' || espaces === undefined && suppressions === undefined &&
    commande.associations === undefined, 'INTENTION_INVALIDE')
  if (action === 'configurer_espaces') {
    exiger(commande.id === undefined && rubrique === undefined && emplacements === undefined &&
      Array.isArray(espaces) && Array.isArray(suppressions) &&
      Array.isArray(associations) && associations.every(association => association && Object.keys(association).length === 2 &&
        uuidValide(association.document) && Array.isArray(association.emplacements)) &&
      new Set(associations.map(association => association.document)).size === associations.length &&
      suppressions.every(id => uuidValide(id) || id === inscriptionsLoisirs) &&
      new Set(suppressions).size === suppressions.length, 'INTENTION_INVALIDE')
    exiger(espaces.every(espace => {
      if (!espace || typeof espace !== 'object' || typeof espace.id !== 'string' || typeof espace.actif !== 'boolean') return false
      if (Object.hasOwn(standardsLoisirs, espace.id)) return Object.keys(espace).length === 2
      const { titre, debut, fin, actif } = espace
      return (uuidValide(espace.id) || espace.id === inscriptionsLoisirs) && Object.keys(espace).length === 5 &&
        estRubriqueValide({ titre, rang: 0, visible: actif, debut, fin })
    }) && new Set(espaces.map(espace => espace.id)).size === espaces.length, 'INTENTION_INVALIDE')
    intention = { ...intention, espaces, suppressions, associations }
  } else if (action === 'deplacer_rubrique') {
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
      async function verifierDocument(document, destinations = []) {
        exiger(document && await autoriserDocument(document.category), 'DOCUMENT_INDISPONIBLE')
        for (const destination of destinations) {
          exiger(await autoriserDestination(destination), 'DOCUMENT_INDISPONIBLE')
        }
      }
      async function verifierDocumentsTouches(espacesSupprimes, rattachements) {
        if (!espacesSupprimes.size) return
        for (const [id, document] of Object.entries(catalogue.documents)) {
          if (rattachements.has(id) || Object.keys(document.rangsRubriques ?? {}).some(espace => espacesSupprimes.has(espace))) {
            await verifierDocument(document)
          }
        }
      }
      const rubriques = catalogue.rubriques ??= {}
      let categorie = 'loisirs.ponctuel'
      if (action === 'configurer_espaces') {
        const restants = new Set([...Object.keys(standardsLoisirs), ...Object.keys(rubriques)])
        let inscriptions = lireInscriptionsLoisirs(catalogue)
        const conserverEtatInscriptions = Boolean(inscriptions) || Object.hasOwn(catalogue.espacesLoisirs ?? {}, 'inscriptions')
        if (inscriptions) restants.add(inscriptionsLoisirs)
        const espacesSupprimes = new Set(suppressions)
        const rattachements = suppressions.length ? releverRattachements(catalogue, espacesSupprimes) : new Set()
        await verifierDocumentsTouches(espacesSupprimes, rattachements)
        for (const association of associations) {
          const document = catalogue.documents[association.document]
          await verifierDocument(document, [...(document ? emplacementsDocument(document) : []), ...association.emplacements])
          associer(document, rubriques, association.emplacements, acteur, maintenant)
        }
        for (const suppression of suppressions) {
          if (suppression === inscriptionsLoisirs) {
            exiger(inscriptions, 'DOCUMENT_INDISPONIBLE')
            inscriptions = null
          } else {
            exiger(Object.hasOwn(rubriques, suppression), 'DOCUMENT_INDISPONIBLE')
            supprimerRubrique(catalogue, suppression)
          }
          restants.delete(suppression)
        }
        exiger(espaces.length === restants.size && espaces.every(espace => restants.has(espace.id)), 'INTENTION_INVALIDE')
        traiterDocumentsDesEspacesSupprimes(catalogue, espacesSupprimes, rattachements, acteur, maintenant)
        espaces.forEach(({ id, titre, debut, fin, actif }, rang) => {
          if (id === inscriptionsLoisirs) inscriptions = { titre, rang, visible: actif, debut, fin }
          else if (Object.hasOwn(rubriques, id)) rubriques[id] = { titre, rang, visible: actif, debut, fin }
        })
        catalogue.espacesLoisirs = {
          ordre: espaces.map(espace => espace.id),
          inactifs: espaces.filter(espace => !espace.actif && Object.hasOwn(standardsLoisirs, espace.id)).map(espace => espace.id),
          ...(conserverEtatInscriptions && { inscriptions })
        }
      } else if (action === 'deplacer_rubrique') {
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
        const espacesSupprimes = new Set([id])
        await verifierDocumentsTouches(espacesSupprimes, releverRattachements(catalogue, espacesSupprimes))
        traiterDocumentsDesEspacesSupprimes(catalogue, espacesSupprimes, new Set(), acteur, maintenant)
        supprimerRubrique(catalogue, id)
      } else {
        const document = catalogue.documents[id]
        await verifierDocument(document, [...(document ? emplacementsDocument(document) : []), ...intention.emplacements])
        associer(document, rubriques, intention.emplacements, acteur, maintenant)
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

function associer(document, rubriques, emplacements, acteur, maintenant) {
  exiger(document && !document.trash && document.slot === null, 'DOCUMENT_INDISPONIBLE')
  exiger(emplacementsValides(document, rubriques, emplacements), 'INTENTION_INVALIDE')
  document.emplacements = emplacements
  document.updatedBy = acteur
  document.updatedAt = maintenant
  document.version++
}

function supprimerRubrique(catalogue, id) {
  delete catalogue.rubriques[id]
  if (catalogue.espacesLoisirs) catalogue.espacesLoisirs.ordre = catalogue.espacesLoisirs.ordre.filter(cle => cle !== id)
}

function emplacementsDocument(document) {
  return appartientAuxInscriptions(document) ? [inscriptionsLoisirs] : document.emplacements ?? []
}

function releverRattachements(catalogue, espacesSupprimes) {
  return new Set(Object.entries(catalogue.documents)
    .filter(([, document]) => emplacementsDocument(document).some(id => espacesSupprimes.has(id)))
    .map(([id]) => id))
}

function traiterDocumentsDesEspacesSupprimes(catalogue, espacesSupprimes, rattachements, acteur, maintenant) {
  if (!espacesSupprimes.size) return
  for (const [documentId, document] of Object.entries(catalogue.documents)) {
    const destinations = emplacementsDocument(document)
    const conservees = destinations.filter(id => !espacesSupprimes.has(id))
    for (const id of espacesSupprimes) {
      if (document.rangsRubriques) delete document.rangsRubriques[id]
    }
    if (destinations.length === conservees.length && (conservees.length || !rattachements.has(documentId))) continue
    document.emplacements = conservees
    const aMettreEnCorbeille = !conservees.length && document.slot === null && document.category.startsWith('loisirs.')
    if (aMettreEnCorbeille) {
      mettreEnCorbeilleAvecVersions(document, maintenant)
      catalogue.documentEvents.push({ id: randomUUID(), actor: acteur, action: 'mettre_corbeille',
        documentId, category: document.category, at: maintenant })
    }
    document.updatedBy = acteur
    document.updatedAt = maintenant
    document.version++
    catalogue.categoryRevisions[document.category] = (catalogue.categoryRevisions[document.category] ?? 0) + 1
  }
}

function mettreEnCorbeilleAvecVersions(document, maintenant) {
  if (document.trash?.purgeAnticipee) {
    document.next = null
    return
  }
  const dateCorbeille = document.trash?.trashedAt ?? maintenant
  const versions = (document.anciennesVersions ?? []).map(archive =>
    archive.corbeille ? archive : { ...archive, corbeille: true, corbeilleLe: dateCorbeille })
  for (const contenu of [document.current, document.next].filter(Boolean)) {
    const id = createHash('sha256').update(JSON.stringify([contenu, maintenant])).digest('hex')
    if (!versions.some(archive => archive.id === id)) {
      versions.push({ id, contenu, remplaceeLe: maintenant, corbeille: true, corbeilleLe: dateCorbeille })
    }
  }
  const aRestaurer = document.next ?? document.current
  if (aRestaurer) document.draft ??= contenuBrouillon(aRestaurer)
  if (document.draft) document.trash ??= { trashedAt: maintenant }
  if (versions.length) document.anciennesVersions = versions
  document.current = document.next = null
}
