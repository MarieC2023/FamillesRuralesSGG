import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { consignerProgrammationDocumentaire } from './alertes.js'
import { declarationDepotDirectValide, ErreurDocumentaire, objet } from './catalogue.js'
import { exigerInstant, instantValide, lireInstant } from './dates.js'
import { categorieConnue, documentAdministratifPermanent, emplacementValide, JOUR_MS, cheminFichier, uuidValide } from './referentiel.js'
import { exigerEcritureCatalogue, lireCatalogueOrigine, modifierCatalogue } from './stockage.js'
import { corbeilleRestaurable, normaliserPublication, publierReferences } from './regles.js'
import { categoriesVisuelles, imagesPublication, memoriserVisuel } from './visuels-publics.js'
import { contenuBrouillon, remplacerPublication, versionsRecuperables } from './versions.js'

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

function empreinteSessionValide(valeur) {
  return typeof valeur === 'string' && /^[a-f0-9]{64}$/.test(valeur)
}

function intentionNormalisee(commande, scopeKey) {
  exiger(objet(commande) && uuidValide(commande.documentId), 'INTENTION_INVALIDE')
  const { action, documentId } = commande
  if (action === 'creer' || action === 'modifier') {
    const { title, altText } = commande
    exiger(typeof title === 'string' && title.trim() && (altText == null ||
      (typeof altText === 'string' && altText.trim())), 'CONTENU_INVALIDE')
    const contenu = { title: title.trim(), ...(altText === undefined ? {} : { altText: altText?.trim() ?? null }) }
    if (action === 'creer') {
      exiger(categorieConnue(commande.category) && emplacementValide(commande.category, commande.slot), 'CATEGORIE_OU_EMPLACEMENT_INVALIDE')
      return { action, documentId, category: commande.category, slot: commande.slot, ...contenu }
    }
    exiger(Number.isSafeInteger(commande.version) && commande.version > 0, 'VERSION_INVALIDE')
    return { action, documentId, version: commande.version, ...contenu }
  }
  if (action === 'composer_dossier') {
    const { dossier, version, depots = [] } = commande
    exiger(Number.isSafeInteger(version) && version > 0 && empreinteSessionValide(scopeKey) &&
      objet(dossier) && Array.isArray(dossier.originaux) && Array.isArray(dossier.pages) && Array.isArray(dossier.annexes) &&
      dossier.originaux.every(objet) && dossier.pages.every(objet) && dossier.pages.length > 0 &&
      Array.isArray(depots) && depots.every(depot => uuidValide(depot?.id) && objet(depot.meta)), 'COMPOSITION_DOSSIER_INVALIDE')
    return { action, documentId, version, scopeKey, ...(depots.length ? { depots } : {}), dossier: {
      originaux: dossier.originaux.map(({ id, nombrePages }) => ({ id, nombrePages })),
      pages: dossier.pages.map(({ fichier, numero, apercu }) => ({ fichier, numero, apercu })),
      annexes: [...dossier.annexes],
      ...(dossier.originauxPublics ? { originauxPublics: [...dossier.originauxPublics] } : {})
    } }
  }
  if (action === 'rattacher') {
    exiger(Number.isSafeInteger(commande.version) && commande.version > 0 && uuidValide(commande.fileId) &&
      objet(commande.meta) && empreinteSessionValide(scopeKey), 'INTENTION_INVALIDE')
    const { mediaType, sizeBytes, sha256, etag, createdAt } = commande.meta
    return { action, documentId, version: commande.version, fileId: commande.fileId, scopeKey,
      meta: { mediaType, sizeBytes, sha256, etag, createdAt } }
  }
  exiger(['publier', 'retirer', 'retirer_urgence', 'annuler_programmation', 'mettre_corbeille', 'restaurer', 'recuperer_version', 'confirmer_validite', 'supprimer_definitivement'].includes(action) && Number.isSafeInteger(commande.version) &&
    commande.version > 0, 'INTENTION_INVALIDE')
  if (['supprimer_definitivement', 'retirer_urgence'].includes(action)) exiger(commande.confirmer === true, 'INTENTION_INVALIDE')
  if (action === 'recuperer_version') {
    exiger(empreinteSessionValide(commande.versionSource) &&
      (commande.remplacerBrouillon === undefined || typeof commande.remplacerBrouillon === 'boolean'), 'INTENTION_INVALIDE')
    return { action, documentId, version: commande.version, versionSource: commande.versionSource,
      remplacerBrouillon: commande.remplacerBrouillon === true }
  }
  if (action === 'publier' && (commande.startAt != null || commande.endAt != null)) {
    const { startAt, endAt } = commande
    exiger((startAt == null || instantValide(startAt)) && (endAt == null || instantValide(endAt)),
      'DATES_PUBLICATION_INVALIDES')
    return { action, documentId, version: commande.version,
      ...(startAt == null ? {} : { startAt }), ...(endAt == null ? {} : { endAt }) }
  }
  return { action, documentId, version: commande.version }
}

function rattacherDepotDirect(catalogue, id, meta, { documentId, version, scopeKey, dossier }, acteur, maintenant) {
  const reservation = catalogue.pendingUploads[id]
  const pathname = cheminFichier(documentId, id)
  const instant = exigerInstant(maintenant)
  const reference = dossier.originaux.some(source => source.id === id) || dossier.pages.some(page => page.apercu === id)
  exiger(reference && reservation?.direct && reservation.documentId === documentId && reservation.pathname === pathname &&
    reservation.actor === acteur && reservation.scopeKey === scopeKey && reservation.expectedVersion === version &&
    instant < exigerInstant(reservation.expiresAt) &&
    exigerInstant(meta.createdAt) >= exigerInstant(reservation.createdAt) && exigerInstant(meta.createdAt) <= instant &&
    ['mediaType', 'sizeBytes', 'sha256'].every(cle => reservation.direct[cle] === meta[cle]) &&
    !Object.hasOwn(catalogue.files, id) && !catalogue.garbage.some(marqueur => marqueur.pathname === pathname),
  'RESERVATION_INVALIDE')
  catalogue.files[id] = { ...meta, documentId, pathname }
  delete catalogue.pendingUploads[id]
}

function appliquer(catalogue, intention, document, acteur, operationId, maintenant, activerV3) {
  const { action, documentId, title, altText } = intention
  if (action === 'creer') {
    exiger(!document, 'CONFLIT_VERSION')
    catalogue.documents[documentId] = {
      category: intention.category, slot: intention.slot, version: 1, manualRank: null,
      draft: { title, altText: altText ?? null, fileId: null }, current: null, next: null, withdrawnAt: null, trash: null,
      createdBy: acteur, updatedBy: acteur, createdAt: maintenant, updatedAt: maintenant
    }
    catalogue.categoryRevisions[intention.category] = (catalogue.categoryRevisions[intention.category] ?? 0) + 1
    return catalogue.documents[documentId]
  }
  const corbeille = ['restaurer', 'supprimer_definitivement'].includes(action)
  exiger(document && (corbeille ? document.trash : !document.trash), 'DOCUMENT_INDISPONIBLE')
  exiger(document.version === intention.version, 'CONFLIT_VERSION')
  const permanent = documentAdministratifPermanent(document.slot)
  if (permanent) {
    exiger(!['retirer', 'mettre_corbeille', 'supprimer_definitivement'].includes(action) &&
      (action !== 'publier' || !intention.endAt), 'DOCUMENT_PERMANENT_PROTEGE')
  }
  if (action === 'retirer_urgence') exiger(permanent, 'DOCUMENT_PERMANENT_PROTEGE')
  const nouvelleOperation = ['confirmer_validite', 'supprimer_definitivement'].includes(action)
  if (nouvelleOperation) exiger(activerV3, 'CATALOGUE_LECTURE_SEULE')
  if (activerV3 && (action === 'publier' || nouvelleOperation)) catalogue.schemaVersion = 3
  const conserver = catalogue.schemaVersion === 3
  memoriserVisuel(catalogue, documentId, document, maintenant)
  Object.assign(document, normaliserPublication(document, maintenant, conserver))
  if (action === 'rattacher') {
    const { fileId, meta } = intention
    const reservation = catalogue.pendingUploads[fileId]
    const pathname = cheminFichier(documentId, fileId)
    exiger(reservation?.documentId === documentId && reservation.pathname === pathname && !reservation.direct &&
      reservation.actor === acteur && reservation.operationId === operationId && reservation.scopeKey === intention.scopeKey &&
      reservation.expectedVersion === intention.version &&
      exigerInstant(meta.createdAt) >= exigerInstant(reservation.createdAt) && exigerInstant(meta.createdAt) <= exigerInstant(maintenant) &&
      exigerInstant(maintenant) < exigerInstant(reservation.expiresAt) &&
      !catalogue.files[fileId] && !catalogue.garbage.some(marqueur => marqueur.pathname === pathname),
    'RESERVATION_INVALIDE')
    exiger(document.draft, 'AUCUN_BROUILLON')
    exiger(!document.draft.dossier, 'COMPOSITION_DOSSIER_INVALIDE')
    catalogue.files[fileId] = { ...meta, documentId, pathname }
    document.draft.fileId = fileId
    delete catalogue.pendingUploads[fileId]
  } else if (action === 'composer_dossier') {
    exiger(document.draft && document.slot === null, 'COMPOSITION_DOSSIER_INVALIDE')
    for (const { id, meta } of intention.depots ?? []) {
      rattacherDepotDirect(catalogue, id, meta, intention, acteur, maintenant)
    }
    catalogue.schemaVersion = Math.max(2, catalogue.schemaVersion)
    document.draft.dossier = intention.dossier
    document.draft.fileId = intention.dossier.pages[0].apercu
  } else if (action === 'modifier') {
    const contenu = document.draft?.fileId ? document.draft : document.current
    document.draft = { title, altText: altText === undefined ? document.draft?.altText ?? contenu?.altText ?? null : altText, fileId: contenu?.fileId ?? null,
      ...(contenu?.dossier ? { dossier: contenu.dossier } : {}) }
  } else if (action === 'publier') {
    const fichier = catalogue.files[document.draft?.fileId]
    exiger(fichier, 'AUCUN_FICHIER_VALIDE')
    exiger(!document.next, 'PROGRAMMATION_A_CONFIRMER')
    const startAt = intention.startAt ?? maintenant
    const endAt = intention.endAt ?? null
    exiger(lireInstant(startAt) >= lireInstant(maintenant) &&
      (endAt === null || lireInstant(endAt) > lireInstant(startAt)), 'DATES_PUBLICATION_INVALIDES')
    if (fichier.mediaType !== 'application/pdf') document.draft.altText ??= document.draft.title
    const publication = { ...document.draft, startAt, endAt }
    if (lireInstant(startAt) > lireInstant(maintenant)) {
      if (document.withdrawnAt !== null) document.current = null
      document.next = publication
    } else {
      remplacerPublication(document, publication, startAt, conserver)
    }
    document.withdrawnAt = null
    memoriserVisuel(catalogue, documentId, document, maintenant)
  } else if (action === 'confirmer_validite') {
    exiger(document.category === 'administratif' && document.current && !document.current.endAt && !document.withdrawnAt,
      'DOCUMENT_INDISPONIBLE')
    document.verifiedAt = maintenant
  } else if (action === 'supprimer_definitivement') {
    exiger(!document.trash.purgeAnticipee, 'DOCUMENT_INDISPONIBLE')
    document.trash.purgeAnticipee = true
  } else if (action === 'recuperer_version') {
    const archive = versionsRecuperables(document, maintenant).find(version => version.id === intention.versionSource)
    exiger(archive, 'VERSION_INDISPONIBLE')
    const courant = document.current && contenuBrouillon(document.current)
    exiger(!document.draft || isDeepStrictEqual(document.draft, courant) || intention.remplacerBrouillon, 'BROUILLON_A_CONFIRMER')
    document.draft = structuredClone(contenuBrouillon(archive.contenu))
  } else if (action === 'annuler_programmation') {
    exiger(document.next, 'PROGRAMMATION_ABSENTE')
    document.next = null
  } else if (action === 'mettre_corbeille') {
    document.trash = { trashedAt: maintenant }
  } else if (action === 'restaurer') {
    exiger(corbeilleRestaurable(document, maintenant), 'CORBEILLE_EXPIREE')
    document.trash = null
    if (!document.next && document.current?.endAt && exigerInstant(document.current.endAt) <= exigerInstant(maintenant)) {
      const { startAt: _debut, endAt: _fin, ...contenu } = document.current
      document.draft ??= contenu
      document.withdrawnAt ??= maintenant
    }
  } else {
    document.withdrawnAt = maintenant
    if (action === 'retirer_urgence') document.next = null
  }
  if (action === 'mettre_corbeille' || action === 'restaurer') {
    catalogue.categoryRevisions[document.category] = (catalogue.categoryRevisions[document.category] ?? 0) + 1
  }
  document.updatedAt = maintenant
  document.updatedBy = acteur
  document.version++
  return document
}

export async function executerIntention(stockage, { commande, acteur, operationId, maintenant, autoriser, scopeKey, exigerVisuel = false }) {
  const instant = exigerInstant(maintenant)
  exiger(uuidValide(acteur) && uuidValide(operationId) && typeof autoriser === 'function', 'AUTORISATION_REQUISE')
  const intention = intentionNormalisee(commande, scopeKey)
  const { action, documentId } = intention
  const suivi = suiviOperation({ intention, acteur, operationId, instant })

  async function verifierAcces(catalogue) {
    const document = catalogue.documents[documentId]
    const categorie = document?.category ?? intention.category
    exiger(categorie && await autoriser({ action, acteur, documentId, categorie, slot:document?.slot }) === true, 'DOCUMENT_INDISPONIBLE')
    return document
  }

  let cible, emplacement
  return modifierCatalogue(stockage, {
    maintenant,
    async preparer(catalogue) {
      const document = await verifierAcces(catalogue)
      const precedent = suivi.relire(catalogue)
      if (precedent) return { changement: false, resultat: precedent }

      cible = document?.category ?? intention.category
      emplacement = document?.slot
      if (exigerVisuel && action === 'publier' && categoriesVisuelles.includes(cible) && document?.draft?.fileId) {
        exiger(imagesPublication(catalogue, documentId, document.draft).length > 0, 'VISUEL_PUBLIC_REQUIS')
      }
      const modifie = appliquer(catalogue, intention, document, acteur, operationId, maintenant, stockage.modeCatalogue === 'v3')
      const resultat = { documentId, version: modifie.version }
      suivi.consigner(catalogue, { resultat, documentId, categorie: cible, maintenant })
      if (stockage.modeCatalogue === 'v3' && action === 'publier' && modifie.next) {
        consignerProgrammationDocumentaire(catalogue, { documentId, categorie:cible, operationId, maintenant })
      }
      return { changement: true, resultat }
    },
    async avantEcriture() {
      exiger(await autoriser({ action, acteur, documentId, categorie: cible, slot:emplacement }) === true, 'DOCUMENT_INDISPONIBLE')
    },
    async reconcilier(catalogue) {
      await verifierAcces(catalogue)
      return suivi.relire(catalogue)
    }
  })
}

export function suiviOperation({ intention, acteur, operationId, instant }) {
  const digest = createHash('sha256').update(JSON.stringify(intention)).digest('hex')
  const { action } = intention
  return {
    relire(catalogue) {
      const precedent = catalogue.recentOperations.find(operation => operation.id === operationId)
      if (!precedent) return null
      exiger(precedent.actor === acteur && precedent.digest === digest &&
        precedent.action === action, 'CLE_OPERATION_DEJA_UTILISEE')
      exiger(instant < lireInstant(precedent.expiresAt), 'INTENTION_EXPIREE')
      return precedent.result
    },
    consigner(catalogue, { resultat, documentId, categorie, maintenant }) {
      exiger(!catalogue.documentEvents.some(evenement => evenement.id === operationId), 'INTENTION_EXPIREE')
      catalogue.recentOperations.push({
        id: operationId, actor: acteur, action, digest, result: resultat,
        expiresAt: new Date(instant + JOUR_MS).toISOString()
      })
      catalogue.documentEvents.push({ id: operationId, actor: acteur, action, documentId, category: categorie, at: maintenant })
    }
  }
}

export async function reordonnerCategorie(stockage, options) {
  const { categorie, categoryRevision, documentIds, acteur, operationId, maintenant, autoriser } = options
  const instant = exigerInstant(maintenant)
  exiger(categorieConnue(categorie) && Number.isSafeInteger(categoryRevision) && categoryRevision >= 0 &&
    Array.isArray(documentIds) && documentIds.every(uuidValide) && new Set(documentIds).size === documentIds.length &&
    uuidValide(acteur) && uuidValide(operationId) && typeof autoriser === 'function', 'ORDRE_INVALIDE')

  const action = 'reordonner'
  const intention = { action, categorie, categoryRevision, documentIds: [...documentIds] }
  const suivi = suiviOperation({ intention, acteur, operationId, instant })
  const rangs = new Map(intention.documentIds.map((id, rang) => [id, rang]))
  async function autoriserOrdre() {
    exiger(await autoriser({ action, acteur, categorie }) === true, 'DOCUMENT_INDISPONIBLE')
  }
  return modifierCatalogue(stockage, {
    maintenant,
    async preparer(catalogue) {
      await autoriserOrdre()
      const precedent = suivi.relire(catalogue)
      if (precedent) return { changement: false, resultat: precedent }
      exiger((catalogue.categoryRevisions[categorie] ?? 0) === categoryRevision, 'CONFLIT_ORDRE')
      for (const id of rangs.keys()) {
        const document = catalogue.documents[id]
        exiger(document?.category === categorie && !document.trash, 'DOCUMENT_INDISPONIBLE')
      }
      for (const [id, document] of Object.entries(catalogue.documents)) {
        if (document.category === categorie && !document.trash) document.manualRank = rangs.get(id) ?? null
      }
      catalogue.categoryRevisions[categorie] = categoryRevision + 1
      const resultat = { category: categorie, categoryRevision: categoryRevision + 1 }
      suivi.consigner(catalogue, { resultat, documentId: null, categorie, maintenant })
      return { changement: true, resultat }
    },
    avantEcriture: autoriserOrdre,
    async reconcilier(catalogue) {
      await autoriserOrdre()
      return suivi.relire(catalogue)
    }
  })
}

export async function reserverDepot(stockage, options) {
  const { documentId, fileId, acteur, operationId, scopeKey, version, maintenant, expiresAt, autoriser,
    controleReprise, direct, limitesDirectes, reconcilierSeulement = false } = options
  const instant = exigerInstant(maintenant)
  const expiration = exigerInstant(expiresAt)
  exiger([documentId, fileId, acteur, operationId].every(uuidValide) &&
    empreinteSessionValide(scopeKey) &&
    Number.isSafeInteger(version) && version > 0 && expiration > instant && expiration <= instant + JOUR_MS &&
    typeof autoriser === 'function' && (direct === undefined || (declarationDepotDirectValide(direct) &&
      Number.isSafeInteger(limitesDirectes?.fichiers) && limitesDirectes.fichiers > 0 &&
      Number.isSafeInteger(limitesDirectes?.octets) && limitesDirectes.octets > 0)), 'RESERVATION_INVALIDE')
  const pathname = cheminFichier(documentId, fileId)
  let categorie

  async function verifierAcces() {
    exiger(categorie && await autoriser({ action: 'rattacher', acteur, documentId, categorie }) === true,
      'DOCUMENT_INDISPONIBLE')
  }

  function correspond(depot) {
    return depot?.pathname === pathname && depot.operationId === operationId && depot.actor === acteur &&
      depot.scopeKey === scopeKey && depot.expectedVersion === version && instant < lireInstant(depot.expiresAt) &&
      (direct === undefined ? depot.direct === undefined : depot.direct &&
        ['mediaType', 'sizeBytes', 'sha256'].every(cle => depot.direct[cle] === direct[cle]))
  }

  function rattachementConfirme(catalogue) {
    if (!controleReprise || !catalogue.recentOperations.some(operation => operation.id === operationId)) return null
    const meta = catalogue.files[fileId]
    exiger(meta?.documentId === documentId && meta.pathname === pathname, 'CLE_OPERATION_DEJA_UTILISEE')
    const intention = intentionNormalisee({ action: 'rattacher', documentId, fileId, version, meta }, scopeKey)
    const resultat = suiviOperation({ intention, acteur, operationId, instant }).relire(catalogue)
    if (controleReprise.sha256 !== undefined) {
      exiger(meta.sha256 === controleReprise.sha256 && meta.sizeBytes === controleReprise.sizeBytes &&
        meta.mediaType === controleReprise.mediaType, 'CLE_OPERATION_DEJA_UTILISEE')
    }
    return { rattachement: resultat }
  }

  return modifierCatalogue(stockage, {
    maintenant,
    async preparer(catalogue) {
      const document = catalogue.documents[documentId]
      categorie = document?.category
      await verifierAcces()
      exiger(document && !document.trash, 'DOCUMENT_INDISPONIBLE')
      const confirme = rattachementConfirme(catalogue)
      if (confirme) return { changement: false, resultat: confirme }
      exigerEcritureCatalogue(stockage, direct === undefined ? catalogue.schemaVersion : Math.max(2, catalogue.schemaVersion))
      exiger(document.draft && document.version === version, 'CONFLIT_VERSION')
      exiger(direct !== undefined || !document.draft.dossier, 'COMPOSITION_DOSSIER_INVALIDE')
      const precedent = catalogue.pendingUploads[fileId]
      if (correspond(precedent)) return { changement: false, resultat: { pathname, expiresAt: precedent.expiresAt } }
      exiger(!reconcilierSeulement, 'DEPOT_A_RECONCILIER')
      const depots = Object.values(catalogue.pendingUploads)
      exiger(!precedent && !catalogue.recentOperations.some(operation => operation.id === operationId) && !catalogue.files[fileId] &&
        !depots.some(depot => depot.operationId === operationId) &&
        !catalogue.garbage.some(marqueur => marqueur.pathname === pathname), 'RESERVATION_INVALIDE')
      const actifs = depots.filter(depot => depot.scopeKey === scopeKey && instant < lireInstant(depot.expiresAt))
      const groupes = new Set(actifs.map(depot => depot.direct ? 'direct:' + depot.documentId : 'simple:' + depot.operationId))
      if (direct === undefined) exiger(groupes.size < 2, 'PLAFOND_DEPOTS_ATTEINT')
      else {
        const groupe = depots.filter(depot => depot.direct && depot.documentId === documentId && instant < lireInstant(depot.expiresAt))
        exiger((groupes.has('direct:' + documentId) || groupes.size < 2) && groupe.length < limitesDirectes.fichiers &&
          groupe.reduce((taille, depot) => taille + depot.direct.sizeBytes, direct.sizeBytes) <= limitesDirectes.octets,
        'PLAFOND_DEPOTS_ATTEINT')
      }
      catalogue.pendingUploads[fileId] = {
        documentId, pathname, operationId, actor: acteur, scopeKey, expectedVersion: version,
        createdAt: maintenant, expiresAt, ...(direct === undefined ? {} : { direct })
      }
      if (direct !== undefined) catalogue.schemaVersion = Math.max(2, catalogue.schemaVersion)
      return { changement: true, resultat: { pathname, expiresAt } }
    },
    avantEcriture: verifierAcces,
    async reconcilier(catalogue) {
      categorie = catalogue.documents[documentId]?.category
      await verifierAcces()
      const depot = catalogue.pendingUploads[fileId]
      return rattachementConfirme(catalogue) ?? (correspond(depot) ? { pathname, expiresAt: depot.expiresAt } : null)
    }
  })
}

export async function chargerPrevisualisation(stockage, { documentId, acteur, version, vue, fichierId, pieceId, autoriser }) {
  exiger(uuidValide(documentId) && uuidValide(acteur) && ['draft', 'current', 'next'].includes(vue) &&
    typeof autoriser === 'function', 'PREVISUALISATION_INVALIDE')
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const document = catalogue.documents[documentId]
  exiger(document && !document.trash &&
    await autoriser({ action: 'previsualiser', acteur, documentId, categorie: document.category }) === true,
  'DOCUMENT_INDISPONIBLE')
  exiger(document.version === version, 'CONFLIT_VERSION')
  const contenu = document[vue]
  exiger(contenu, 'VERSION_INDISPONIBLE')
  const fileId = fichierId ?? pieceId ?? contenu.fileId
  if (pieceId !== undefined) {
    exiger(uuidValide(pieceId) && (contenu.dossier?.pages.some(page => page.apercu === pieceId) ||
      contenu.dossier?.annexes.includes(pieceId) || contenu.dossier?.originauxPublics?.includes(pieceId)), 'DOCUMENT_INDISPONIBLE')
  }
  if (fichierId !== undefined) {
    exiger(uuidValide(fichierId) && contenu.dossier?.originaux.some(original => original.id === fichierId),
      'DOCUMENT_INDISPONIBLE')
  }
  return { document, contenu, fichier: catalogue.files[fileId], fichiers: catalogue.files }
}

export async function listerVersionsDocument(stockage, { documentId, acteur, autoriser, maintenant }) {
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const document = catalogue.documents[documentId]
  exiger(document && !document.trash &&
    await autoriser({ action: 'consulter_versions', acteur, documentId, categorie: document.category }) === true,
  'DOCUMENT_INDISPONIBLE')
  const courant = normaliserPublication(document, maintenant, catalogue.schemaVersion === 3)
  return versionsRecuperables(courant, maintenant).map(({ id, remplaceeLe, contenu }) =>
    ({ id, remplaceeLe, title: contenu.title, startAt: contenu.startAt, endAt: contenu.endAt })).reverse()
}

export async function previsualiserDocument(stockage, options) {
  const { document, contenu, fichier, fichiers } = await chargerPrevisualisation(stockage, options)
  const { documentId, version, vue } = options
  const base = '/api/admin/documents/' + documentId + '/previsualisation?version=' + version + '&vue=' + vue
  return {
    documentId, version, vue, category: document.category, title: contenu.title, altText: contenu.altText ?? contenu.title,
    mediaType: fichier?.mediaType ?? null, startAt: contenu.startAt ?? null, endAt: contenu.endAt ?? null,
    ...(contenu.dossier ? { dossier: publierReferences(fichiers, contenu.dossier, piece => base + '&piece=' + piece) } : {})
  }
}

export async function lireFluxPrevisualisation(stockage, options) {
  const { fichier } = await chargerPrevisualisation(stockage, options)
  exiger(fichier, 'VERSION_INDISPONIBLE')
  const stream = await stockage.lireFichier(fichier.pathname, fichier)
  if (!stream) throw new ErreurDocumentaire('FICHIER_INDISPONIBLE')
  return { stream, mediaType: fichier.mediaType, taille: fichier.sizeBytes }
}
