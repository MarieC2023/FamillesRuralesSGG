import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { pageBenevolesHistorique } from '../../shared/benevoles-historiques.js'
import { cleImageEditoriale, imageEditorialeVisible, MAX_IMAGE_EDITORIALE, NB_SECTIONS_MAX, pageEditorialeValide } from '../../shared/contenu-editorial.js'
import { ErreurDocumentaire } from './catalogue.js'
import { deposerPortrait, produirePortrait } from './equipe.js'
import { suiviOperation } from './operations.js'
import { CATEGORIE_BENEVOLES, ID_PAGE_BENEVOLES, cheminFichier, uuidValide } from './referentiel.js'
import { lireCatalogueOrigine, modifierCatalogue } from './stockage.js'
import { contenuBrouillon, remplacerPublication, versionsRecuperables } from './versions.js'
import { identifierTypeFichier } from './validation-contenu.js'

const id = ID_PAGE_BENEVOLES
const categorie = CATEGORIE_BENEVOLES
const types = new Set(['image/jpeg', 'image/png', 'image/webp'])
const actions = new Set(['initialiser', 'enregistrer', 'publier', 'supprimer', 'recuperer', 'reprendre_publication', 'recuperer_titre', 'restaurer', 'purger'])
const contenu = page => ({ title: page.titre, fileId: null, altText: null, editorial: page })
const hash = valeur => createHash('sha256').update(valeur).digest('hex')

function exiger(condition, code = 'INTENTION_INVALIDE') {
  if (!condition) throw new ErreurDocumentaire(code)
}

function initialiser(acteur, instant) {
  const page = contenu(pageBenevolesHistorique())
  return {
    category: categorie, slot: null, version: 1, manualRank: null, draft: page,
    current: { ...structuredClone(page), startAt: instant, endAt: null },
    next: null, withdrawnAt: null, trash: null,
    createdBy: acteur, updatedBy: acteur, createdAt: instant, updatedAt: instant
  }
}

export function lireBenevoles(catalogue, prive, instant) {
  const document = catalogue.documents[id]
  if (!document) return prive ? { version: 0, page: pageBenevolesHistorique(), archives: [] } : { page: null }
  if (!prive) {
    const { titre, sections, ordreImages } = document.current.editorial
    const visibles = sections.flatMap(section => {
      const images = section.images.filter(image => imageEditorialeVisible(section, image))
      if (section.visible) return [{ ...section, images }]
      return images.length ? [{ ...section, blocs: [], bouton: null, images }] : []
    })
    const cles = new Set(visibles.flatMap(section => section.images.map(image => cleImageEditoriale(section, image))))
    return { page: { titre, sections: visibles, ...(ordreImages && { ordreImages: ordreImages.filter(cle => cles.has(cle)) }) } }
  }
  return {
    version: document.version, page: document.draft.editorial,
    publiee: { titre: document.current.title, date: document.current.startAt },
    brouillonDifferent: JSON.stringify(document.draft.editorial) !== JSON.stringify(document.current.editorial),
    archives: versionsRecuperables(document, instant).map(({ id, contenu, remplaceeLe, corbeille }) => ({
      id, date: remplaceeLe, titre: corbeille ? contenu.editorial.sections[0].blocs
        .find(bloc => ['h2', 'h3', 'p'].includes(bloc.type))?.fragments.map(fragment => fragment.texte).join('').slice(0, 100) ?? 'Section' : contenu.title,
      corbeille: corbeille === true
    }))
  }
}

export function lireVersionBenevoles(catalogue, reference, instant) {
  const document = catalogue.documents[id]
  if (!document) return null
  return versionsRecuperables(document, instant).find(archive => archive.id === reference && !archive.corbeille)?.contenu.editorial ?? null
}

export function fichierBenevoles(catalogue, fichier, prive, instant) {
  const document = catalogue.documents[id]
  if (!document || !uuidValide(fichier)) return null
  const publications = prive ? [document.draft, document.current, ...versionsRecuperables(document, instant).map(archive => archive.contenu)] : [document.current]
  return publications.some(contenu => contenu.editorial.sections.some(section => section.images.some(image => image.reference === fichier && (prive || imageEditorialeVisible(section, image))))) ? catalogue.files[fichier] : null
}

function archiverSection(document, section, maintenant) {
  const page = { titre: document.draft.title, sections: [section] }
  const extrait = { ...contenu(page), startAt: maintenant, endAt: null }
  const archive = { id: hash(JSON.stringify([page, maintenant])), contenu: extrait, remplaceeLe: maintenant,
    corbeille: true, corbeilleLe: maintenant }
  const archives = document.anciennesVersions ??= []
  if (!archives.some(version => version.id === archive.id)) archives.push(archive)
}

export async function modifierBenevoles(stockage, { commande, acteur, operationId, horloge, autoriser }) {
  const { action, version, page, section: sectionId, archive: archiveId } = commande ?? {}
  exiger(actions.has(action) && uuidValide(acteur) && uuidValide(operationId) &&
    Number.isSafeInteger(version) && version >= 0)
  if (action === 'enregistrer') exiger(pageEditorialeValide(page), 'CONTENU_EDITORIAL_INVALIDE')
  const maintenant = horloge()
  const suivi = suiviOperation({ intention: { ...commande, action: 'benevoles_' + action }, acteur, operationId, instant: Date.parse(maintenant) })
  async function verifierAcces() {
    exiger(await autoriser(), 'DOCUMENT_INDISPONIBLE')
  }
  return modifierCatalogue(stockage, {
    maintenant, avantEcriture: verifierAcces,
    async preparer(catalogue) {
      await verifierAcces()
      exiger(stockage.modeCatalogue === 'v3', 'CATALOGUE_LECTURE_SEULE')
      const precedent = suivi.relire(catalogue)
      if (precedent) return { changement: false, resultat: precedent }
      let document = catalogue.documents[id]
      if (action === 'initialiser') {
        if (document) return { changement: false, resultat: { documentId: id, version: document.version } }
        exiger(version === 0, 'CONFLIT_VERSION')
        catalogue.schemaVersion = 3
        document = catalogue.documents[id] = initialiser(acteur, maintenant)
      } else {
        exiger(document && version === document.version, 'CONFLIT_VERSION')
        const brouillon = document.draft.editorial
        if (action === 'enregistrer') {
          const avant = new Set(brouillon.sections.map(section => section.id))
          exiger([...avant].every(id => page.sections.some(section => section.id === id)), 'INTENTION_INVALIDE')
          document.draft = contenu(page)
        } else if (action === 'supprimer') {
          const section = brouillon.sections.find(section => section.id === sectionId)
          exiger(section && section.id !== 'contact' && (section.blocs.length || section.bouton), 'DOCUMENT_INDISPONIBLE')
          archiverSection(document, { ...section, images: [] }, maintenant)
          if (section.images.length) {
            section.blocs = []
            section.bouton = null
          } else brouillon.sections = brouillon.sections.filter(section => section.id !== sectionId)
        } else if (action === 'publier') {
          remplacerPublication(document, { ...structuredClone(document.draft), startAt: maintenant, endAt: null }, maintenant, true)
        } else if (action === 'reprendre_publication') {
          document.draft = structuredClone(contenuBrouillon(document.current))
        } else {
          const archive = versionsRecuperables(document, maintenant).find(version => version.id === archiveId)
          exiger(archive && (['recuperer', 'recuperer_titre'].includes(action) ? !archive.corbeille : archive.corbeille), 'DOCUMENT_INDISPONIBLE')
          if (action === 'recuperer') {
            document.draft = structuredClone(contenuBrouillon(archive.contenu))
          } else if (action === 'recuperer_titre') {
            document.draft = contenu({ ...brouillon, titre: archive.contenu.editorial.titre })
          } else {
            if (action === 'restaurer') {
              const section = structuredClone(archive.contenu.editorial.sections[0])
              const existante = brouillon.sections.find(autre => autre.id === section.id)
              exiger(!existante || (!existante.blocs.length && !existante.bouton && !section.images.length), 'CONFLIT_VERSION')
              section.visible = false
              if (existante) {
                existante.imagesVisibles ??= existante.visible
                Object.assign(existante, { blocs: section.blocs, bouton: section.bouton, visible: false })
              } else brouillon.sections.push(section)
            }
            document.anciennesVersions = document.anciennesVersions.filter(version => version.id !== archiveId)
          }
        }
        document.version++
        document.updatedAt = maintenant
        document.updatedBy = acteur
      }
      const resultat = { documentId: id, version: document.version }
      suivi.consigner(catalogue, { resultat, documentId: id, categorie, maintenant })
      return { changement: true, resultat }
    },
    async reconcilier(catalogue) {
      await verifierAcces()
      return suivi.relire(catalogue)
    }
  })
}

export async function deposerImageBenevoles(stockage, { commande, acteur, scopeKey, operationId, horloge, autoriser, optimiser }) {
  const { version, sectionId, remplacer, alt, source, visible, creerSection } = commande ?? {}
  exiger(uuidValide(operationId) && uuidValide(acteur) && /^[a-f0-9]{64}$/.test(scopeKey) &&
    Number.isSafeInteger(version) && version > 0 && typeof sectionId === 'string' &&
    (visible === undefined || typeof visible === 'boolean') &&
    (creerSection === undefined || creerSection === true && !remplacer && uuidValide(sectionId)) &&
    typeof alt === 'string' && alt.trim() && alt.length <= 220 &&
    types.has(source?.mediaType) && typeof source.base64 === 'string' &&
    source.base64.length <= 4 * Math.ceil(MAX_IMAGE_EDITORIALE / 3))
  const octets = Buffer.from(source.base64, 'base64')
  exiger(octets.length && octets.length <= MAX_IMAGE_EDITORIALE && octets.toString('base64') === source.base64,
    'TAILLE_FICHIER_INVALIDE')
  exiger(identifierTypeFichier(octets) === source.mediaType, 'TYPE_FICHIER_INVALIDE')
  const maintenant = horloge()
  const suivi = suiviOperation({
    intention: { action: 'benevoles_image', version, sectionId, remplacer, alt, ...(visible !== undefined && { visible }), ...(creerSection && { creerSection }), mediaType: source.mediaType, empreinte: hash(octets) },
    acteur, operationId, instant: Date.parse(maintenant)
  })
  async function verifierAcces() {
    exiger(await autoriser(), 'DOCUMENT_INDISPONIBLE')
  }
  function section(catalogue) {
    const document = catalogue.documents[id]
    exiger(document?.version === version, 'CONFLIT_VERSION')
    const sections = document.draft.editorial.sections
    const section = sections.find(section => section.id === sectionId)
    if (creerSection) {
      exiger(!section && sections.length < NB_SECTIONS_MAX, 'DOCUMENT_INDISPONIBLE')
      return { document, section: { id: sectionId, visible: true, blocs: [], images: [], bouton: null } }
    }
    exiger(section && (remplacer ? section.images.some(image => image.reference === remplacer) : section.images.length < 6),
      'DOCUMENT_INDISPONIBLE')
    return { document, section }
  }
  await verifierAcces()
  const avant = (await lireCatalogueOrigine(stockage)).catalogue
  const resultatDeja = suivi.relire(avant)
  if (resultatDeja) return resultatDeja
  section(avant)
  const [, webp] = await produirePortrait({ octets, mediaType: source.mediaType }, optimiser)
  const empreinte = hash(operationId + '/benevoles/webp')
  const fileId = [empreinte.slice(0, 8), empreinte.slice(8, 12), empreinte.slice(12, 16), empreinte.slice(16, 20), empreinte.slice(20, 32)].join('-')
  const pathname = cheminFichier(id, fileId)
  const piece = { ...webp, fileId, documentId: id, pathname }
  function reservationValide(catalogue, instant) {
    const depot = catalogue.pendingUploads[fileId]
    return depot?.scopeKey === scopeKey && depot.operationId === operationId && depot.expectedVersion === version && depot.expiresAt > instant
  }
  const reservation = await modifierCatalogue(stockage, {
    maintenant, avantEcriture: verifierAcces,
    preparer(catalogue) {
      const deja = suivi.relire(catalogue)
      if (deja) return { changement: false, resultat: { deja } }
      section(catalogue)
      exiger(!catalogue.garbage.some(objet => objet.pathname === pathname), 'RESERVATION_INVALIDE')
      if (catalogue.pendingUploads[fileId]) {
        exiger(reservationValide(catalogue, maintenant), 'RESERVATION_INVALIDE')
        return { changement: false, resultat: {} }
      }
      exiger(Object.values(catalogue.pendingUploads).filter(depot => depot.documentId === id && depot.expiresAt > maintenant).length < 6,
        'PLAFOND_DEPOTS_ATTEINT')
      catalogue.pendingUploads[fileId] = { documentId: id, pathname, operationId, actor: acteur, scopeKey, expectedVersion: version,
        createdAt: maintenant, expiresAt: new Date(Date.parse(maintenant) + 600_000).toISOString() }
      return { changement: true, resultat: {} }
    },
    reconcilier: catalogue => reservationValide(catalogue, maintenant) ? {} : null
  })
  if (reservation.deja) return reservation.deja
  await deposerPortrait(stockage, [piece], horloge(), autoriser)
  const fin = horloge()
  return modifierCatalogue(stockage, {
    maintenant: fin, avantEcriture: verifierAcces, reconcilier: catalogue => suivi.relire(catalogue),
    preparer(catalogue) {
      const deja = suivi.relire(catalogue)
      if (deja) return { changement: false, resultat: deja }
      const { document, section: cible } = section(catalogue)
      exiger(reservationValide(catalogue, fin), 'RESERVATION_INVALIDE')
      const image = { reference: fileId, alt: alt.trim(), ...(visible !== undefined && { visible }) }
      if (remplacer) {
        const index = cible.images.findIndex(ancienne => ancienne.reference === remplacer)
        const precedente = cible.images[index]
        cible.images[index] = { ...precedente, ...image }
        const page = document.draft.editorial
        if (page.ordreImages) page.ordreImages = page.ordreImages.map(cle =>
          cle === cleImageEditoriale(cible, precedente) ? cleImageEditoriale(cible, image) : cle)
      } else cible.images.push(image)
      if (creerSection) document.draft.editorial.sections.push(cible)
      delete catalogue.pendingUploads[fileId]
      catalogue.files[fileId] = piece.meta
      document.version++
      document.updatedAt = fin
      document.updatedBy = acteur
      const resultat = { documentId: id, version: document.version }
      suivi.consigner(catalogue, { resultat, documentId: id, categorie, maintenant: fin })
      return { changement: true, resultat }
    }
  })
}
