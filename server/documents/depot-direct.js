import { createHash } from 'node:crypto'
import { ErreurDocumentaire } from './catalogue.js'
import { composerDossierValide } from './composer-dossier.js'
import { exigerInstant } from './dates.js'
import { reserverDepot } from './operations.js'
import { cheminFichier, DUREE_DEPOT_DIRECT_MS, identifiantsChemin, OCTETS_MAX_PDF_COMPOSITION, uuidValide } from './referentiel.js'
import { exigerEcritureCatalogue, lireCatalogueOrigine } from './stockage.js'
import { identifierTypeFichier } from './validation-contenu.js'

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

// Le signataire reçoit uniquement les contraintes de la réservation contrôlée par le serveur.
export async function reserverDepotDirect(stockage, { horloge, plafonds, ...demande }, emettreAutorisation = stockage.emettreAutorisationDepotDirect) {
  const maintenant = horloge()
  const direct = demande.direct
  exiger(direct && Object.hasOwn(plafonds.octetsParType, direct.mediaType) &&
    Number.isSafeInteger(plafonds.octetsParType[direct.mediaType]) &&
    direct.sizeBytes <= plafonds.octetsParType[direct.mediaType] &&
    exigerInstant(demande.expiresAt) - exigerInstant(maintenant) <= DUREE_DEPOT_DIRECT_MS,
  'RESERVATION_INVALIDE')
  const { pathname, expiresAt } = await reserverDepot(stockage, {
    ...demande, maintenant, limitesDirectes: { fichiers: plafonds.fichiersDirects, octets: plafonds.octetsDossier }
  })
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const depot = catalogue.pendingUploads[demande.fileId]
  const document = catalogue.documents[demande.documentId]
  exiger(depot?.operationId === demande.operationId && depot.direct && document && !document.trash &&
    document.version === depot.expectedVersion && exigerInstant(horloge()) < exigerInstant(expiresAt) &&
    await demande.autoriser({ action: 'rattacher', acteur: depot.actor, documentId: depot.documentId, categorie: document.category }) === true,
  'RESERVATION_INVALIDE')
  exigerEcritureCatalogue(stockage, catalogue.schemaVersion)
  const autorisation = await emettreAutorisation({
    pathname, operationId: depot.operationId, access: 'private', addRandomSuffix: false, allowOverwrite: false,
    allowedContentTypes: [depot.direct.mediaType], maximumSizeInBytes: depot.direct.sizeBytes,
    validUntil: exigerInstant(expiresAt)
  })
  exigerEcritureCatalogue(stockage, catalogue.schemaVersion)
  return { pathname: stockage.cheminTeleversement?.(pathname) ?? pathname, expiresAt, autorisation }
}

export async function lireOriginalCompositionDirect(stockage, { documentId, fichierId, version, acteur, scopeKey, autoriser, maintenant }) {
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const depot = catalogue.pendingUploads[fichierId]
  const document = catalogue.documents[documentId]
  exiger(uuidValide(fichierId) && depot?.direct?.mediaType === 'application/pdf' &&
    depot.direct.sizeBytes <= OCTETS_MAX_PDF_COMPOSITION && document?.draft && !document.trash &&
    document.version === version && depot.documentId === documentId && depot.expectedVersion === version &&
    depot.pathname === cheminFichier(documentId, fichierId) && depot.actor === acteur && depot.scopeKey === scopeKey &&
    exigerInstant(maintenant) < exigerInstant(depot.expiresAt) &&
    await autoriser({ action: 'rattacher', acteur, documentId, categorie: document.category }) === true,
  'RESERVATION_INVALIDE')
  const objet = await stockage.lireDepotDirect(depot.pathname, { limite: depot.direct.sizeBytes })
  exiger(objet?.octets instanceof Uint8Array && objet.octets.length === depot.direct.sizeBytes &&
    createHash('sha256').update(objet.octets).digest('hex') === depot.direct.sha256, 'DEPOT_INCOMPLET')
  exiger(identifierTypeFichier(objet.octets) === 'application/pdf', 'TYPE_FICHIER_INVALIDE')
  return objet.octets
}

// Une notification authentifiée peut annoncer un objet. Seule la relecture à l’origine fait foi.
export async function releverRetourDepotDirect(stockage, evenement, authentifierRetour, maintenant) {
  const retour = await (authentifierRetour ?? stockage.authentifierRetourDepotDirect)(evenement)
  const cible = identifiantsChemin(retour?.pathname)
  exiger(cible && uuidValide(retour.operationId), 'RETOUR_DEPOT_REFUSE')
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const depot = catalogue.pendingUploads[cible.fichierId]
  return { enAttente: depot?.pathname === retour.pathname && depot.operationId === retour.operationId && !!depot.direct &&
    exigerInstant(maintenant) < exigerInstant(depot.expiresAt) }
}

// validerContenu contrôle les octets réels. verifierCorrespondance contrôle chaque dérivé de la source.
export async function finaliserDossierDirect(stockage, { categorie, documentId, version, sources, pages,
  annexes, originauxPublics }, { validerContenu, verifierCorrespondance, horloge, ...contexte }) {
  const { acteur, scopeKey, operationId, plafonds, autoriser } = contexte
  const acces = () => autoriser({ action: 'composer_dossier', acteur, documentId, categorie })
  exiger(await acces() === true, 'DOCUMENT_INDISPONIBLE')
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const document = catalogue.documents[documentId]
  exiger(document?.category === categorie && !document.trash, 'DOCUMENT_INDISPONIBLE')
  const recu = catalogue.recentOperations.find(operation => operation.id === operationId)
  if (recu) exiger(recu.actor === acteur && recu.action === 'composer_dossier' &&
    recu.result.documentId === documentId && exigerInstant(horloge()) < exigerInstant(recu.expiresAt), 'CLE_OPERATION_DEJA_UTILISEE')
  else {
    exigerEcritureCatalogue(stockage, Math.max(2, catalogue.schemaVersion))
    exiger(version === document.version && document.draft, 'CONFLIT_VERSION')
  }

  exiger(Array.isArray(sources) && sources.length > 0 && sources.length <= plafonds.fichiers &&
    Array.isArray(pages) && pages.length > 0 && pages.length <= plafonds.fichiersDirects, 'COMPOSITION_DOSSIER_INVALIDE')
  const ids = [...new Set([...sources.map(source => source?.id), ...pages.map(page => page?.apercu)])]
  exiger(ids.length <= plafonds.fichiersDirects && ids.every(uuidValide), 'COMPOSITION_DOSSIER_INVALIDE')
  const maintenant = exigerInstant(horloge())
  let total = 0
  const cibles = ids.map(id => {
    const depot = catalogue.pendingUploads[id]
    const pathname = cheminFichier(documentId, id)
    const existant = recu && catalogue.files[id]
    exiger(existant?.pathname === pathname || (depot?.direct && depot.pathname === pathname &&
      depot.actor === acteur && depot.scopeKey === scopeKey && depot.expectedVersion === version &&
      maintenant < exigerInstant(depot.expiresAt)), 'RESERVATION_INVALIDE')
    const attendu = existant || depot.direct
    total += attendu.sizeBytes
    exiger(Number.isSafeInteger(total) && total <= plafonds.octetsDossier, 'TAILLE_DOSSIER_INVALIDE')
    return { id, pathname, attendu, existant, depot }
  })
  const verifies = new Map()
  for (const { id, pathname, attendu, existant, depot } of cibles) {
    exiger(await acces() === true, 'DOCUMENT_INDISPONIBLE')
    const objet = await stockage.lireDepotDirect(pathname, { limite: attendu.sizeBytes })
    exiger(objet?.octets instanceof Uint8Array && objet.octets.length === attendu.sizeBytes, 'DEPOT_INCOMPLET')
    const sha256 = createHash('sha256').update(objet.octets).digest('hex')
    exiger(sha256 === attendu.sha256 && objet.mediaType === attendu.mediaType &&
      typeof objet.etag === 'string' && /^"[!#-~]+"$/.test(objet.etag) &&
      (existant ? objet.etag === existant.etag && objet.createdAt === existant.createdAt :
        exigerInstant(objet.createdAt) >= exigerInstant(depot.createdAt) &&
        exigerInstant(objet.createdAt) < exigerInstant(depot.expiresAt) &&
        exigerInstant(objet.createdAt) <= exigerInstant(horloge())), 'OBJET_MODIFIE')
    const validation = await validerContenu(objet.octets, { mediaType: attendu.mediaType, id, sha256 })
    exiger(validation?.mediaType === attendu.mediaType, 'TYPE_FICHIER_INVALIDE')
    verifies.set(id, {
      meta: { documentId, mediaType: validation.mediaType, sizeBytes: objet.octets.length, sha256,
        etag: objet.etag, createdAt: objet.createdAt },
      nombrePages: validation.nombrePages, preuve: validation.preuve
    })
  }
  const sourcesParId = new Set(sources.map(source => source.id))
  const apercusVerifies = []
  for (const { fichier, numero, apercu } of pages) {
    const original = verifies.get(fichier)
    const derive = verifies.get(apercu)
    exiger(sourcesParId.has(fichier) && original && derive?.meta.mediaType === 'image/webp' &&
      await verifierCorrespondance({ fichier, numero, apercu, original: original.preuve, derive: derive.preuve }) === true,
    'APERCU_NON_VERIFIE')
    apercusVerifies.push({ fichier, numero, apercu, sha256Original: original.meta.sha256, sha256Apercu: derive.meta.sha256 })
  }
  return composerDossierValide(stockage, {
    categorie, documentId, version, pages, annexes, originauxPublics, apercusVerifies,
    fichiersVerifies: sources.map(({ id, nom }) => {
      const { meta, nombrePages } = verifies.get(id)
      return { id, nom, mediaType: meta.mediaType, taille: meta.sizeBytes, sha256: meta.sha256, nombrePages }
    }),
    depotsVerifies: [...verifies].map(([id, { meta }]) => ({ id, meta }))
  }, { ...contexte, maintenant: horloge() })
}
