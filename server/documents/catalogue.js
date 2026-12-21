import {
  CATEGORIE_BENEVOLES, ID_PAGE_BENEVOLES, CATEGORIE_EQUIPE, categorieConnue, cheminFichier, emplacementValide, identifiantsChemin, OCTETS_MAX, OCTETS_MAX_DIRECT, nomFichierValide, typeDepotDirectValide, TYPE_DOCX, TYPES_FICHIER, uuidValide
} from './referentiel.js'
import { pageEditorialeValide } from '../../shared/contenu-editorial.js'
import { instantValide, lireInstant } from './dates.js'
import { cleAlerteValide, MAX_ALERTES, MAX_LECTURES_ALERTES, typesAlertes } from '../../shared/alertes-documentaires.js'
import { categoriesVisuelles } from './visuels-publics.js'
import { emplacementsValides, estRubriqueValide } from './emplacements.js'
import { inscriptionsLoisirs, standardsLoisirs } from '../../shared/espaces-loisirs.js'

export const CHEMIN_CATALOGUE = 'catalogue/v1.json'

export class ErreurDocumentaire extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

export function objet(valeur) {
  if (valeur === null || typeof valeur !== 'object') return false
  const prototype = Object.getPrototypeOf(valeur)
  return prototype === Object.prototype || prototype === null
}

function forme(valeur, champs) {
  return objet(valeur) && Object.keys(valeur).length === champs.length &&
    champs.every(champ => Object.hasOwn(valeur, champ))
}

const entier = (valeur, min = 0) => Number.isSafeInteger(valeur) && valeur >= min
const texte = valeur => typeof valeur === 'string' && valeur.trim().length > 0
const texteOptionnel = valeur => valeur === null || texte(valeur)
const dateOptionnelle = valeur => valeur === null || instantValide(valeur)
const empreinte = valeur => typeof valeur === 'string' && /^[a-f0-9]{64}$/.test(valeur)
const CHAMPS_CONTENU = ['title', 'altText', 'fileId']
const CHAMPS_DOCUMENT = ['category', 'slot', 'version', 'manualRank', 'draft', 'current', 'next',
  'withdrawnAt', 'trash', 'createdBy', 'updatedBy', 'createdAt', 'updatedAt']
const CHAMPS_CATALOGUE = ['schemaVersion', 'revision', 'updatedAt', 'documents', 'files', 'categoryRevisions',
  'documentEvents', 'recentOperations', 'pendingUploads', 'garbage', 'maintenance']

export function catalogueVide(maintenant) {
  exiger(instantValide(maintenant), 'INSTANT_UTC_INVALIDE')
  return {
    schemaVersion: 1, revision: 0, updatedAt: maintenant,
    documents: {}, files: {}, categoryRevisions: {}, documentEvents: [], recentOperations: [],
    pendingUploads: {}, garbage: [],
    maintenance: { lock: null, scanCursor: null, lastSuccessfulAt: null, lastAttemptAt: null }
  }
}

function validerComposition(contenu, files, id) {
  const { dossier } = contenu
  const champs = ['originaux', 'pages', 'annexes']
  if (Object.hasOwn(dossier ?? {}, 'originauxPublics')) champs.push('originauxPublics')
  exiger(forme(dossier, champs) &&
    Array.isArray(dossier.originaux) && dossier.originaux.length > 0 &&
    Array.isArray(dossier.pages) && dossier.pages.length > 0 &&
    Array.isArray(dossier.annexes), 'COMPOSITION_DOSSIER_INVALIDE')

  const originaux = new Map()
  for (const original of dossier.originaux) {
    exiger(forme(original, ['id', 'nombrePages']) && uuidValide(original.id) &&
      Object.hasOwn(files, original.id) && files[original.id].documentId === id && !originaux.has(original.id) &&
      (files[original.id].mediaType === 'application/pdf'
        ? entier(original.nombrePages, 1)
        : original.nombrePages === null), 'REFERENCE_FICHIER_INVALIDE')
    originaux.set(original.id, original)
  }
  const pages = new Set()
  const apercus = new Set()
  for (const page of dossier.pages) {
    const original = originaux.get(page?.fichier)
    const cle = page?.fichier + '/' + page?.numero
    exiger(forme(page, ['fichier', 'numero', 'apercu']) && original &&
      files[original.id].mediaType !== TYPE_DOCX && entier(page.numero, 1) &&
      page.numero <= (original.nombrePages ?? 1) && !pages.has(cle) &&
      uuidValide(page.apercu) && Object.hasOwn(files, page.apercu) &&
      files[page.apercu].documentId === id && files[page.apercu].mediaType === 'image/webp' &&
      !apercus.has(page.apercu), 'PAGE_DOSSIER_INVALIDE')
    pages.add(cle)
    apercus.add(page.apercu)
  }

  const annexes = new Set()
  for (const annexe of dossier.annexes) {
    exiger(originaux.has(annexe) && !annexes.has(annexe) &&
      ['application/pdf', TYPE_DOCX].includes(files[annexe].mediaType), 'ANNEXE_DOSSIER_INVALIDE')
    annexes.add(annexe)
  }
  if (Object.hasOwn(dossier, 'originauxPublics')) {
    exiger(Array.isArray(dossier.originauxPublics) &&
      new Set(dossier.originauxPublics).size === dossier.originauxPublics.length &&
      dossier.originauxPublics.every(id => originaux.has(id) && !annexes.has(id) && files[id].mediaType !== TYPE_DOCX),
    'ORIGINAL_PUBLIC_INVALIDE')
  }
  exiger([...apercus].every(id => !originaux.has(id) || dossier.originauxPublics?.includes(id)), 'ORIGINAL_PRIVE_UTILISE_COMME_APERCU')
  exiger(contenu.fileId === dossier.pages[0].apercu, 'REFERENCE_FICHIER_INVALIDE')
}

function validerContenu(contenu, files, id, publication, slot, version, categorie) {
  if (contenu === null) return
  const champs = publication ? [...CHAMPS_CONTENU, 'startAt', 'endAt'] : [...CHAMPS_CONTENU]
  if (categorie === CATEGORIE_BENEVOLES) {
    exiger(version === 3 && forme(contenu, [...champs, 'editorial']) && pageEditorialeValide(contenu.editorial) &&
      contenu.title === contenu.editorial.titre && contenu.fileId === null && contenu.altText === null &&
      [...ajouterReferencesContenu(contenu)].every(fichier => files[fichier]?.documentId === id && files[fichier].mediaType === 'image/webp') &&
      (!publication || instantValide(contenu.startAt) && contenu.endAt === null), 'CONTENU_EDITORIAL_INVALIDE')
    return
  }
  if (Object.hasOwn(contenu ?? {}, 'dossier')) champs.push('dossier')
  exiger(forme(contenu, champs) && texte(contenu.title) && texteOptionnel(contenu.altText), 'CONTENU_INVALIDE')
  if (contenu.fileId !== null || publication) {
    exiger(uuidValide(contenu.fileId) && Object.hasOwn(files, contenu.fileId) &&
      files[contenu.fileId].documentId === id && TYPES_FICHIER.includes(files[contenu.fileId].mediaType),
    'REFERENCE_FICHIER_INVALIDE')
  }
  if (Object.hasOwn(contenu, 'dossier')) {
    exiger(version >= 2 && slot === null, 'COMPOSITION_DOSSIER_INVALIDE')
    validerComposition(contenu, files, id)
  }
  if (publication) {
    const fichier = files[contenu.fileId]
    exiger(fichier.mediaType === 'application/pdf' || texte(contenu.altText), 'ALTERNATIVE_IMAGE_REQUISE')
    exiger(instantValide(contenu.startAt) && dateOptionnelle(contenu.endAt) &&
      (contenu.endAt === null || lireInstant(contenu.endAt) > lireInstant(contenu.startAt)), 'DATES_PUBLICATION_INVALIDES')
  }
}

function validerDocuments(documents, files, version, rubriques) {
  const emplacements = new Set()
  for (const [id, document] of Object.entries(documents)) {
    const historique = Object.hasOwn(document ?? {}, 'anciennesVersions')
    const champs = [...CHAMPS_DOCUMENT]
    if (historique && version === 3) champs.push('anciennesVersions')
    if (version === 3 && Object.hasOwn(document ?? {}, 'emplacements')) champs.push('emplacements')
    if (version === 3 && Object.hasOwn(document ?? {}, 'premierePublicationAt')) {
      champs.push('premierePublicationAt')
      exiger(instantValide(document.premierePublicationAt), 'DOCUMENT_INVALIDE')
    }
    if (version === 3 && Object.hasOwn(document ?? {}, 'rangsRubriques')) {
      champs.push('rangsRubriques')
      exiger(objet(document.rangsRubriques) && Object.entries(document.rangsRubriques)
        .every(([id, rang]) => uuidValide(id) && entier(rang)), 'ORDRE_INVALIDE')
    }
    if (version === 3 && Object.hasOwn(document ?? {}, 'verifiedAt')) {
      champs.push('verifiedAt')
      exiger(document.category === 'administratif' && instantValide(document.verifiedAt), 'VERIFICATION_DOCUMENT_INVALIDE')
    }
    if (document?.category === CATEGORIE_EQUIPE && version === 3) {
      champs.push('equipe')
      const fiche = document.equipe
      const brouillonSepare = Object.hasOwn(fiche ?? {}, 'publiee')
      const metaPublique = fiche?.publiee
      exiger((!brouillonSepare || (document.current === null && metaPublique === null) ||
        (document.current && (forme(metaPublique, ['fonction','citation']) || metaPublique?.visible === false && forme(metaPublique, ['fonction','citation','visible'])) && texte(metaPublique.fonction) &&
          metaPublique.fonction.length <= 180 && (metaPublique.citation === null || texte(metaPublique.citation) && metaPublique.citation.length <= 300))) &&
        forme(fiche, brouillonSepare ? ['fonction','citation','visible','publiee'] : ['fonction','citation','visible']) && texte(fiche.fonction) && fiche.fonction.length <= 180 &&
        (fiche.citation === null || texte(fiche.citation) && fiche.citation.length <= 300) &&
        typeof fiche.visible === 'boolean' && (brouillonSepare || document.current === null) && document.next === null &&
        document.slot === null && Number.isSafeInteger(document.manualRank) &&
        (!document.draft || (document.draft.title.length <= 80 && document.draft.dossier?.pages.length === 1 &&
          document.draft.dossier.originaux.length === 1 && document.draft.dossier.annexes.length === 0 &&
          !document.draft.dossier.originauxPublics)), 'EQUIPE_INVALIDE')
    }
    if (document?.category === CATEGORIE_BENEVOLES) {
      exiger(id === ID_PAGE_BENEVOLES && document.slot === null && document.trash === null && document.next === null &&
        document.withdrawnAt === null && document.draft && document.current, 'CONTENU_EDITORIAL_INVALIDE')
    }
    exiger(uuidValide(id) && forme(document, champs), 'DOCUMENT_INVALIDE')
    exiger(categorieConnue(document.category) && emplacementValide(document.category, document.slot), 'CATEGORIE_OU_EMPLACEMENT_INVALIDE')
    if (Object.hasOwn(document, 'emplacements')) {
      exiger(emplacementsValides(document, rubriques, document.emplacements), 'EMPLACEMENTS_INVALIDES')
    }
    if (document.slot !== null) {
      exiger(!emplacements.has(document.slot), 'EMPLACEMENT_DEJA_OCCUPE')
      emplacements.add(document.slot)
    }
    exiger(entier(document.version, 1) && (document.manualRank === null || entier(document.manualRank)) &&
      uuidValide(document.createdBy) && uuidValide(document.updatedBy) &&
      instantValide(document.createdAt) && instantValide(document.updatedAt) &&
      lireInstant(document.updatedAt) >= lireInstant(document.createdAt) &&
      dateOptionnelle(document.withdrawnAt), 'METADONNEES_DOCUMENT_INVALIDES')
    const champsCorbeille = version === 3 && document.trash?.purgeAnticipee === true ? ['trashedAt', 'purgeAnticipee'] : ['trashedAt']
    exiger(document.trash === null || (forme(document.trash, champsCorbeille) &&
      instantValide(document.trash.trashedAt)), 'CORBEILLE_INVALIDE')
    validerContenu(document.draft, files, id, false, document.slot, version, document.category)
    validerContenu(document.current, files, id, true, document.slot, version, document.category)
    validerContenu(document.next, files, id, true, document.slot, version, document.category)
    if (historique) {
      const ids = new Set()
      exiger(Array.isArray(document.anciennesVersions), 'VERSION_REMPLACEE_INVALIDE')
      for (const archive of document.anciennesVersions) {
        const champsArchive = ['id', 'remplaceeLe', 'contenu']
        if (archive?.corbeille === true) champsArchive.push('corbeille')
        if (document.category === CATEGORIE_EQUIPE) {
          champsArchive.push('ficheEquipe')
          const fiche = archive?.ficheEquipe
          exiger(forme(fiche, ['fonction', 'citation', 'visible']) && texte(fiche.fonction) && fiche.fonction.length <= 180 &&
            (fiche.citation === null || texte(fiche.citation) && fiche.citation.length <= 300) && typeof fiche.visible === 'boolean',
          'EQUIPE_INVALIDE')
        }
        const corbeilleDatee = Object.hasOwn(archive ?? {}, 'corbeilleLe')
        if (corbeilleDatee) champsArchive.push('corbeilleLe')
        exiger(forme(archive, champsArchive) && empreinte(archive.id) && !ids.has(archive.id) &&
          instantValide(archive.remplaceeLe) && objet(archive.contenu) &&
          (corbeilleDatee ? archive.corbeille === true && instantValide(archive.corbeilleLe) :
            lireInstant(archive.contenu.startAt) <= lireInstant(archive.remplaceeLe)), 'VERSION_REMPLACEE_INVALIDE')
        validerContenu(archive.contenu, files, id, true, document.slot, version, document.category)
        ids.add(archive.id)
      }
    }
    if (document.current && document.next) {
      exiger(lireInstant(document.next.startAt) > lireInstant(document.current.startAt), 'ORDRE_PUBLICATIONS_INVALIDE')
    }
  }
}

function validerFichiers(files, documents, version) {
  for (const [id, fichier] of Object.entries(files)) {
    const champs = ['documentId', 'pathname', 'mediaType', 'sizeBytes', 'sha256', 'etag', 'createdAt']
    if (Object.hasOwn(fichier ?? {}, 'nomOriginal')) champs.push('nomOriginal')
    exiger(uuidValide(id) && forme(fichier, champs) &&
      (!Object.hasOwn(fichier, 'nomOriginal') || nomFichierValide(fichier.nomOriginal)), 'FICHIER_INVALIDE')
    exiger(uuidValide(fichier.documentId) && Object.hasOwn(documents, fichier.documentId) &&
      fichier.pathname === cheminFichier(fichier.documentId, id) &&
      (TYPES_FICHIER.includes(fichier.mediaType) || version >= 2 && fichier.mediaType === TYPE_DOCX) &&
      entier(fichier.sizeBytes, 1) && fichier.sizeBytes <= (version >= 2 ? OCTETS_MAX_DIRECT : OCTETS_MAX) &&
      empreinte(fichier.sha256) && texte(fichier.etag) && instantValide(fichier.createdAt), 'METADONNEES_FICHIER_INVALIDES')
  }
}

function validerOperations(catalogue) {
  for (const [categorie, revision] of Object.entries(catalogue.categoryRevisions)) {
    exiger(categorieConnue(categorie) && entier(revision), 'REVISION_CATEGORIE_INVALIDE')
  }
  const evenements = new Set()
  for (const evenement of catalogue.documentEvents) {
    exiger(forme(evenement, ['id', 'actor', 'action', 'documentId', 'category', 'at']) &&
      uuidValide(evenement.id) && !evenements.has(evenement.id) && uuidValide(evenement.actor) &&
      (evenement.action === 'reordonner' ? evenement.documentId === null : uuidValide(evenement.documentId)) &&
      texte(evenement.action) &&
      categorieConnue(evenement.category) && instantValide(evenement.at), 'EVENEMENT_INVALIDE')
    evenements.add(evenement.id)
  }
  const operations = new Set()
  for (const operation of catalogue.recentOperations) {
    exiger(forme(operation, ['id', 'actor', 'action', 'digest', 'result', 'expiresAt']) &&
      uuidValide(operation.id) && !operations.has(operation.id) &&
      uuidValide(operation.actor) && texte(operation.action) && empreinte(operation.digest) &&
      instantValide(operation.expiresAt), 'OPERATION_INVALIDE')
    operations.add(operation.id)
    const resultat = operation.result
    if (operation.action === 'reordonner') {
      exiger(forme(resultat, ['category', 'categoryRevision']) && categorieConnue(resultat.category) &&
        entier(resultat.categoryRevision, 1), 'OPERATION_INVALIDE')
    } else {
      exiger(forme(resultat, ['documentId', 'version']) && uuidValide(resultat.documentId) &&
        entier(resultat.version, 1), 'OPERATION_INVALIDE')
    }
  }
}

export function ajouterReferencesContenu(contenu, ids = new Set()) {
  if (contenu?.fileId) ids.add(contenu.fileId)
  for (const section of contenu?.editorial?.sections ?? []) {
    for (const image of section.images) if (uuidValide(image.reference)) ids.add(image.reference)
  }
  for (const original of contenu?.dossier?.originaux ?? []) ids.add(original.id)
  for (const page of contenu?.dossier?.pages ?? []) ids.add(page.apercu)
  return ids
}

export function referencesFichiers(catalogue) {
  const ids = new Set()
  for (const document of Object.values(catalogue.documents)) {
    for (const contenu of [document.draft, document.current, document.next]) {
      ajouterReferencesContenu(contenu, ids)
    }
    for (const archive of document.anciennesVersions ?? []) ajouterReferencesContenu(archive.contenu, ids)
  }
  return ids
}

export function declarationDepotDirectValide(direct) {
  return forme(direct, ['mediaType', 'sizeBytes', 'sha256']) && typeDepotDirectValide(direct.mediaType) &&
    entier(direct.sizeBytes, 1) && direct.sizeBytes <= OCTETS_MAX_DIRECT && empreinte(direct.sha256)
}

function validerMaintenance(catalogue) {
  const { maintenance, pendingUploads, garbage, files } = catalogue
  const champsMaintenance = ['lock', 'scanCursor', 'lastSuccessfulAt', 'lastAttemptAt']
  if (Object.hasOwn(maintenance ?? {}, 'purge')) {
    champsMaintenance.push('purge')
    const { purge } = maintenance
    exiger(forme(purge, ['lease', 'cutoff', 'cursor', 'hadFailures', 'lastRun', 'lastSuccess']) &&
      typeof purge.hadFailures === 'boolean' &&
      dateOptionnelle(purge.cutoff) && dateOptionnelle(purge.lastSuccess) &&
      (purge.cursor === null || (forme(purge.cursor, ['eligibleAt', 'pathname']) &&
        instantValide(purge.cursor.eligibleAt) && identifiantsChemin(purge.cursor.pathname))) &&
      (purge.lease === null || (forme(purge.lease, ['id', 'expiresAt']) &&
        uuidValide(purge.lease.id) && instantValide(purge.lease.expiresAt))) &&
      (purge.lastRun === null || (forme(purge.lastRun, ['id', 'at', 'status', 'resolved', 'failed']) &&
        uuidValide(purge.lastRun.id) && instantValide(purge.lastRun.at) &&
        ['termine', 'partiel', 'echec'].includes(purge.lastRun.status) &&
        entier(purge.lastRun.resolved) && entier(purge.lastRun.failed))), 'PURGE_INVALIDE')
  }
  exiger(forme(maintenance, champsMaintenance) &&
    texteOptionnel(maintenance.scanCursor) && dateOptionnelle(maintenance.lastSuccessfulAt) &&
    dateOptionnelle(maintenance.lastAttemptAt) && (maintenance.lock === null ||
      (forme(maintenance.lock, ['owner', 'expiresAt']) && uuidValide(maintenance.lock.owner) &&
        instantValide(maintenance.lock.expiresAt))), 'MAINTENANCE_INVALIDE')

  const operationsEnCours = new Set()
  for (const [id, depot] of Object.entries(pendingUploads)) {
    const champs = ['documentId', 'pathname', 'operationId', 'actor', 'scopeKey', 'expectedVersion', 'createdAt', 'expiresAt']
    if (Object.hasOwn(depot ?? {}, 'direct')) {
      exiger(catalogue.schemaVersion >= 2 && declarationDepotDirectValide(depot.direct), 'DEPOT_INVALIDE')
      champs.push('direct')
    }
    exiger(uuidValide(id) && forme(depot, champs) &&
      uuidValide(depot.documentId) && depot.pathname === cheminFichier(depot.documentId, id) &&
      Object.hasOwn(catalogue.documents, depot.documentId) && !Object.hasOwn(files, id) &&
      uuidValide(depot.operationId) && !operationsEnCours.has(depot.operationId) && uuidValide(depot.actor) && empreinte(depot.scopeKey) &&
      entier(depot.expectedVersion, 1) && instantValide(depot.createdAt) && instantValide(depot.expiresAt) &&
      lireInstant(depot.expiresAt) > lireInstant(depot.createdAt), 'DEPOT_INVALIDE')
    operationsEnCours.add(depot.operationId)
  }

  const references = referencesFichiers(catalogue)
  const chemins = new Set()
  for (const objetMarque of garbage) {
    exiger(forme(objetMarque, ['pathname', 'etag', 'eligibleAt', 'markedAt', 'reason']), 'MARQUAGE_INVALIDE')
    const chemin = identifiantsChemin(objetMarque.pathname)
    exiger(chemin && !chemins.has(objetMarque.pathname) && !references.has(chemin.fichierId) &&
      !Object.hasOwn(pendingUploads, chemin.fichierId) && texte(objetMarque.etag) &&
      ['orphelin', 'depot_abandonne', 'version_sans_reference'].includes(objetMarque.reason) &&
      instantValide(objetMarque.eligibleAt) && instantValide(objetMarque.markedAt) &&
      lireInstant(objetMarque.markedAt) >= lireInstant(objetMarque.eligibleAt), 'MARQUAGE_INVALIDE')
    const fichier = files[chemin.fichierId]
    exiger(!fichier || (fichier.pathname === objetMarque.pathname && fichier.etag === objetMarque.etag), 'MARQUAGE_INCOHERENT')
    chemins.add(objetMarque.pathname)
  }
}

export function validerCatalogue(catalogue) {
  exiger(objet(catalogue) && [1, 2, 3].includes(catalogue.schemaVersion), 'VERSION_CATALOGUE_INCONNUE')
  const rubriques = catalogue.rubriques ?? {}
  const avecRubriques = catalogue.schemaVersion === 3 && Object.hasOwn(catalogue, 'rubriques')
  const champs = [...CHAMPS_CATALOGUE]
  if (avecRubriques) champs.push('rubriques')
  if (catalogue.schemaVersion === 3 && Object.hasOwn(catalogue, 'equipeInitialisee')) {
    champs.push('equipeInitialisee')
    exiger(instantValide(catalogue.equipeInitialisee), 'EQUIPE_INVALIDE')
  }
  if (catalogue.schemaVersion === 3 && Object.hasOwn(catalogue, 'espacesLoisirs')) {
    champs.push('espacesLoisirs')
    const configuration = catalogue.espacesLoisirs
    const listeValide = (liste, autorise) => Array.isArray(liste) && new Set(liste).size === liste.length &&
      liste.every(id => typeof id === 'string' && autorise(id))
    const avecInscriptions = Object.hasOwn(configuration ?? {}, 'inscriptions')
    exiger(objet(configuration) && forme(configuration, avecInscriptions ? ['ordre', 'inactifs', 'inscriptions'] : ['ordre', 'inactifs']) &&
      (!avecInscriptions || configuration.inscriptions === null || estRubriqueValide(configuration.inscriptions)) &&
      listeValide(configuration.ordre, id => Object.hasOwn(standardsLoisirs, id) || Object.hasOwn(rubriques, id) ||
        id === inscriptionsLoisirs && configuration.inscriptions !== null) &&
      listeValide(configuration.inactifs, id => Object.hasOwn(standardsLoisirs, id) || !avecInscriptions && id === inscriptionsLoisirs),
    'RUBRIQUES_INVALIDES')
  }
  if (catalogue.schemaVersion === 3 && Object.hasOwn(catalogue, 'visuelsPublics')) {
    champs.push('visuelsPublics')
    exiger(objet(catalogue.visuelsPublics) && Object.entries(catalogue.visuelsPublics)
      .every(([categorie, actif]) => categoriesVisuelles.includes(categorie) && actif === true), 'CATALOGUE_INVALIDE')
  }
  if (catalogue.schemaVersion === 3 && Object.hasOwn(catalogue, 'notificationsMetier')) {
    champs.push('notificationsMetier')
    const bloc = catalogue.notificationsMetier
    exiger(objet(bloc) && forme(bloc, ['evenements','lectures',
      ...(bloc.incidentsTechniques === undefined ? [] : ['incidentsTechniques'])]) &&
      Array.isArray(bloc.evenements) && bloc.evenements.length <= MAX_ALERTES &&
      Array.isArray(bloc.lectures) && bloc.lectures.length <= MAX_LECTURES_ALERTES &&
      bloc.evenements.every(ev=>objet(ev) && forme(ev, ['id','type','categorie','documentId','at',
        ...(ev.resolueLe === undefined ? [] : ['resolueLe']), ...(ev.titre === undefined ? [] : ['titre'])]) &&
        (ev.titre === undefined || typeof ev.titre === 'string' && ev.titre.trim().length > 0) &&
        (ev.resolueLe === undefined || (ev.type === 'visuel_absent' && instantValide(ev.resolueLe))) &&
        cleAlerteValide(ev.id) && typesAlertes.includes(ev.type) && categorieConnue(ev.categorie) &&
        (ev.documentId === null || uuidValide(ev.documentId)) && instantValide(ev.at)), 'NOTIFICATIONS_INVALIDES')
    const ids = new Set(bloc.evenements.map(ev=>ev.id))
    exiger(ids.size === bloc.evenements.length && bloc.lectures.every(ligne=>objet(ligne) &&
      forme(ligne, ['id','acteur', ...(ligne.lueLe === undefined ? [] : ['lueLe'])]) &&
      (ligne.lueLe === undefined || instantValide(ligne.lueLe)) && ids.has(ligne.id) && uuidValide(ligne.acteur)) &&
      new Set(bloc.lectures.map(ligne=>ligne.acteur+'/'+ligne.id)).size === bloc.lectures.length, 'NOTIFICATIONS_INVALIDES')
    if (bloc.incidentsTechniques !== undefined) {
      exiger(Array.isArray(bloc.incidentsTechniques) && bloc.incidentsTechniques.every(incident =>
        forme(incident, ['code', 'detecteeLe', 'resolueLe']) && ['echec', 'partiel', 'retard'].includes(incident.code) &&
        instantValide(incident.detecteeLe) && dateOptionnelle(incident.resolueLe)), 'NOTIFICATIONS_INVALIDES')
    }
  }
  exiger(!avecRubriques || objet(catalogue.rubriques) && Object.entries(rubriques)
    .every(([id, rubrique]) => uuidValide(id) && objet(rubrique) && estRubriqueValide(rubrique)), 'RUBRIQUES_INVALIDES')
  exiger(forme(catalogue, champs) && entier(catalogue.revision) && instantValide(catalogue.updatedAt) &&
    [catalogue.documents, catalogue.files, catalogue.categoryRevisions, catalogue.pendingUploads].every(objet) &&
    Array.isArray(catalogue.recentOperations) && Array.isArray(catalogue.documentEvents) &&
    Array.isArray(catalogue.garbage), 'CATALOGUE_INVALIDE')
  validerFichiers(catalogue.files, catalogue.documents, catalogue.schemaVersion)
  validerDocuments(catalogue.documents, catalogue.files, catalogue.schemaVersion, rubriques)
  validerOperations(catalogue)
  validerMaintenance(catalogue)
  return catalogue
}
