import { Buffer } from 'node:buffer'
import { isDeepStrictEqual } from 'node:util'
import { contenuBrouillon, premierePublication } from './versions.js'
import { lireContexteDocumentaire } from '../auth/documentaire.js'
import { cleAlerteValide, MAX_ALERTES } from '../../shared/alertes-documentaires.js'
import { collecterAlertesDocumentaires, lireAlertesDocumentaires, marquerAlertesLues } from './alertes.js'
import { creerPointEntreeActionsDocuments } from './actions-http.js'
import { creerPointEntreeDocuments } from './diffusion.js'
import { creerCronDocumentaire } from './cron.js'
import { echeanceJournal, entretenirDocumentsBlob } from './maintenance.js'
import { purgerJournalSecurite } from '../auth/maintenance.js'
import { lireCatalogueOrigine } from './stockage.js'
import { lireOriginalParPlage } from './lecture-originale.js'
import { creerRoutesBenevoles } from './benevoles-http.js'
import { creerRoutesEquipe } from './equipe-http.js'
import { lireBudgetMaintenance } from './parametres-maintenance.js'
import { lireIndicateursStockage } from './indicateurs-stockage.js'
import { creerRoutesMaintenance, racineMaintenance } from './maintenance-http.js'
import { corbeilleRestaurable, listerPublications, projeterEmplacement, projeterVisuel, publicationVisible } from './regles.js'
import { categoriesVisuelles } from './visuels-publics.js'
import { BLOCS_PUBLICS, categorieLoisirsVisible } from './emplacements.js'
import { inscriptionsLoisirs, lireInscriptionsLoisirs, listerEspacesLoisirs } from '../../shared/espaces-loisirs.js'
import { lireRubriques, modifierRubriques } from './rubriques.js'
import { executerIntention, lireFluxPrevisualisation, listerVersionsDocument, previsualiserDocument, reordonnerCategorie, versionPrecedenteRecuperable } from './operations.js'
import { anniversaireParis, instantValide } from './dates.js'
import { deposerDocumentValide } from './depot.js'
import { finaliserDossierDirect, lireOriginalCompositionDirect, releverRetourDepotDirect, reserverDepotDirect } from './depot-direct.js'
import { CATEGORIES, DUREE_DEPOT_DIRECT_MS, EMPLACEMENTS, JOUR_MS, OCTETS_MAX, TYPE_DOCX, nomFichierValide, uuidValide } from './referentiel.js'

const api = '/api/admin/documents'
const retourDepotDirect = '/api/documents/retour-depot-direct'
const actionsComptes = new Set(['compte_cree', 'compte_active', 'role_modifie', 'permissions_modifiees', 'compte_desactive', 'compte_reactive', 'acces_reinitialise', 'nom_modifie', 'acces_recupere', 'double_authentification_configuree', 'mot_de_passe_modifie'])
const prive = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
const json = (statut, data) => Response.json(data, { status: statut, headers: prive })
const erreur = (statut, code) => json(statut, { erreur: code })
const trouver = (url, expression) => expression.exec(url.pathname)
const versionValide = version => Number.isSafeInteger(version) && version > 0
const erreursMetier = new Map([
  ['ACCES_EQUIPE_REFUSE', 403], ['EQUIPE_NON_INITIALISEE', 503], ['INTENTION_EXPIREE', 409], ['INTENTION_INVALIDE', 400],
  ['CONTENU_EDITORIAL_INVALIDE', 400], ['CATALOGUE_LECTURE_SEULE', 503], ['DOCUMENT_INDISPONIBLE', 404], ['CONFLIT_VERSION', 409], ['CONFLIT_ORDRE', 409], ['CONFLIT_CATALOGUE', 409],
  ['CLE_OPERATION_DEJA_UTILISEE', 409], ['DEPOT_A_RECONCILIER', 503], ['ECRITURE_A_RECONCILIER', 503],
  ['VERSION_INDISPONIBLE', 404], ['PREVISUALISATION_INVALIDE', 400],
  ['VISUEL_PUBLIC_REQUIS', 422], ['DESTINATION_PUBLIQUE_REQUISE', 422], ['DATES_PUBLICATION_INVALIDES', 400], ['STRUCTURE_FICHIER_INVALIDE', 400], ['NOMBRE_PAGES_INVALIDE', 400], ['DIMENSIONS_FICHIER_INVALIDES', 400],
  ['ALTERNATIVE_IMAGE_REQUISE', 400], ['EMPLACEMENT_DEJA_OCCUPE', 409], ['METADONNEES_FICHIER_INVALIDES', 400], ['TAILLE_FICHIER_INVALIDE', 400], ['TYPE_FICHIER_INVALIDE', 400],
  ['CONTENU_INVALIDE', 400], ['ORDRE_INVALIDE', 400], ['CATEGORIE_OU_EMPLACEMENT_INVALIDE', 400],
  ['RETOUR_DEPOT_REFUSE', 403], ['DEPOT_INCOMPLET', 409], ['OBJET_MODIFIE', 409], ['APERCU_NON_VERIFIE', 422],
  ['TAILLE_DOSSIER_INVALIDE', 413], ['USAGE_FICHIER_REFUSE', 403], ['ORIGINAL_PUBLIC_INVALIDE', 400],
  ['PREPARATION_EXPIREE', 410], ['PREPARATION_EN_FINALISATION', 409],
  ['COMPOSITION_DOSSIER_INVALIDE', 409], ['RESERVATION_INVALIDE', 409], ['PLAFOND_DEPOTS_ATTEINT', 429]
])

async function lireOctets(request, maximum) {
  if (Number(request.headers.get('content-length')) > maximum) {
    throw Object.assign(new Error('CORPS_TROP_VOLUMINEUX'), { code: 'CORPS_TROP_VOLUMINEUX' })
  }
  const lecteur = request.body?.getReader()
  if (!lecteur) return null
  let taille = 0
  const blocs = []
  try {
    for (;;) {
      const { done, value } = await lecteur.read()
      if (done) return taille ? Buffer.concat(blocs, taille) : null
      taille += value.byteLength
      if (taille > maximum) {
        await lecteur.cancel().catch(() => {})
        throw Object.assign(new Error('CORPS_TROP_VOLUMINEUX'), { code: 'CORPS_TROP_VOLUMINEUX' })
      }
      blocs.push(value)
    }
  } finally { lecteur.releaseLock() }
}

async function lireObjet(request, champs, maximum = 16384) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return null
  const octets = await lireOctets(request, maximum)
  if (!octets) return null
  try {
    const objet = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(octets))
    return objet && !Array.isArray(objet) && typeof objet === 'object' &&
      Object.keys(objet).every(champ => champs.includes(champ)) ? objet : null
  } catch { return null }
}

export function projection(id, doc, revisions, maintenant, fichiers = {}, conserver = false) {
  const publication = publicationVisible(doc, maintenant)
  const borne = Date.parse(maintenant)
  const programme = Boolean(doc.next && Date.parse(doc.next.startAt) > borne && !doc.trash && !doc.withdrawnAt)
  const fin = (doc.next && Date.parse(doc.next.startAt) <= borne ? doc.next : doc.current)?.endAt
  const expire = Boolean(fin && !doc.trash && !doc.withdrawnAt && !publication && Date.parse(fin) <= borne)
  const versionDejaPubliee = doc.current && !(doc.withdrawnAt && doc.current.endAt &&
    Date.parse(doc.current.endAt) <= Date.parse(doc.withdrawnAt)) ? doc.current : null
  const brouillonDistinct = Boolean(doc.draft && ![versionDejaPubliee, doc.next].some(version =>
    version && isDeepStrictEqual(doc.draft, contenuBrouillon(version))))
  const statut = doc.trash ? null : programme ? 'programme' : publication ? 'publie' : expire ? 'expire' :
    brouillonDistinct ? 'brouillonDistinct' : null
  const contenu = doc.draft ?? (programme ? doc.next : doc.current) ?? doc.next
  const brouillonDiffereDuProgramme = programme && Boolean(doc.draft && !isDeepStrictEqual(doc.draft, contenuBrouillon(doc.next)))
  const precedente = versionPrecedenteRecuperable(doc, maintenant, conserver)
  const retire = Boolean(doc.withdrawnAt && !doc.trash)
  const publicationFuture = !doc.trash && doc.next && Date.parse(doc.next.startAt) > borne ?
    { title: doc.next.title, startAt: doc.next.startAt } : null
  const vueExpiree = doc.next && Date.parse(doc.next.startAt) <= borne ? 'next' : 'current'
  const versionExpiree = !doc.trash && !doc.withdrawnAt && !publication && fin && Date.parse(fin) <= borne ? doc[vueExpiree] : null
  const nomOriginal = version => {
    const principal = version?.dossier?.originaux.find(({ id }) => version.dossier.pages.some(page => page.fichier === id))
    return fichiers[principal?.id ?? version?.fileId]?.nomOriginal ?? null
  }
  const verificationDueAt = doc.category === 'administratif' && publication?.endAt === null
    ? anniversaireParis(doc.verifiedAt ?? publication.startAt) : null
  const echeanceCorbeille = doc.trash ? Date.parse(doc.trash.trashedAt) + 7 * JOUR_MS : null
  const delaiCorbeille = echeanceCorbeille === null ? null : echeanceCorbeille - Date.parse(maintenant)
  return { id, version: doc.version, category: doc.category, slot: doc.slot, title: contenu?.title ?? '',
    titrePublie: publication?.title ?? null, altText: contenu?.altText ?? null, avecBrouillon: Boolean(doc.draft), avecFichier: Boolean(contenu?.fileId),
    publicationRetablie: Boolean(doc.trash && publicationVisible({ ...doc, trash: null }, maintenant)),
    programme, publie: Boolean(publication), publicationFuture, expire, retire, statut, brouillonDistinct,
    emplacements: doc.emplacements ?? null,
    nomOriginal: nomOriginal(contenu), nomOriginalPublie: nomOriginal(publication),
    nomOriginalProgramme: programme ? nomOriginal(doc.next) : null,
    debutPublication: publication?.startAt ?? null, brouillonDiffereDuProgramme,
    versionPrecedente: precedente ? { id: precedente.id, title: precedente.contenu.title,
      date: precedente.contenu.startAt,
      nomOriginal: nomOriginal(precedente.contenu) } : null,
    publicationExpiree: versionExpiree ? { vue: vueExpiree, title: versionExpiree.title,
      startAt: versionExpiree.startAt, endAt: versionExpiree.endAt } : null,
    dateDebutProgramme: programme ? doc.next.startAt : null, dateFinProgramme: programme ? doc.next.endAt : null,
    titreProgramme: programme ? doc.next.title : null,
    dateFin: publication?.endAt ?? fin ?? null,
    trashedAt: doc.trash?.trashedAt ?? null, suppressionConfirmee: doc.trash?.purgeAnticipee === true,
    recuperable: corbeilleRestaurable(doc, maintenant),
    recuperableJusqua: echeanceCorbeille === null ? null : new Date(echeanceCorbeille).toISOString(),
    joursRecuperationRestants: delaiCorbeille === null ? null : Math.max(0, Math.ceil(delaiCorbeille / JOUR_MS)),
    moinsDUnJour: delaiCorbeille > 0 && delaiCorbeille < JOUR_MS,
    ...(verificationDueAt ? { verificationDueAt, verificationARevoir: Date.parse(verificationDueAt) <= Date.parse(maintenant) } : {}),
    manualRank: doc.manualRank, categoryRevision: revisions[doc.category] ?? 0,
    ...(publication && { premierePublicationAt: premierePublication(doc, publication) }),
    ...(doc.rangsRubriques && { rangsRubriques: doc.rangsRubriques }),
    ...(doc.verifiedAt ? { verifiedAt: doc.verifiedAt } : {}),
    ...(doc.trash?.purgeAnticipee ? { purgeAnticipee: true } : {}) }
}

export function monterDocuments({ origine, chargerAuth, cleSession, ouvrirStockage, validerFichier, secretCron, ouvrirPurge,
  lireEvenementsComptes, depotsDirects, deposerPdfLocal, compositionLocale: compositionExistante, ouvrirComposition, optimiserPortrait, revisionDeployee, ouvrirPoolMaintenance, identiteMaintenance, portsMaintenance, actualiserAlertesEnLecture = false, lectureSeule = false, exigerVisuel = false, horloge = () => new Date().toISOString() }) {
  async function lireContexte(headers) {
    const contexte = await lireContexteDocumentaire(await chargerAuth(), headers, cleSession)
    if (!contexte) return null
    return { ...contexte, autoriserDestination: id => contexte.autoriserEspace(id === 'documents-administratifs' ? 'administratif' : 'loisirs') }
  }
  const benevoles = creerRoutesBenevoles({ origine, lireContexte, ouvrirStockage, horloge, optimiserPortrait, lireObjet, json, erreur, prive })
  const equipe = creerRoutesEquipe({ origine, lireContexte, ouvrirStockage, horloge, optimiserPortrait, lireObjet, json, erreur, prive })
  const maintenance = creerRoutesMaintenance({ origine, lireContexte, ouvrirStockage, horloge, json, erreur, lireObjet,
    ouvrirPool: ouvrirPoolMaintenance, revisionDeployee, identite: identiteMaintenance, ports: portsMaintenance, lectureSeule })
  const actions = creerPointEntreeActionsDocuments({ origine, lireContexte, ouvrirStockage, horloge, exigerVisuel })
  const fichiers = creerPointEntreeDocuments({ origine, ouvrirStockage, horloge })
  const cron = creerCronDocumentaire({
    origine, secret: secretCron, horloge,
    chargerPorts() {
      if (lectureSeule) throw new Error('ECRITURES_SUSPENDUES')
      return {
        blob: async () => entretenirDocumentsBlob(await ouvrirStockage(), { limite: 10, horloge }),
        postgres: async ({ maintenant }) => purgerJournalSecurite(await ouvrirPurge(), { maintenant })
      }
    }
  })

  async function journal(request, url) {
    if (request.method !== 'GET' || url.search || request.headers.get('sec-fetch-site') === 'cross-site') return erreur(404, 'INTROUVABLE')
    const contexte = await lireContexte(request.headers)
    const direction = await contexte?.autoriserDirection()
    if (!direction && !contexte?.permissionsPersonnalisees) return erreur(403, 'ACCES_REFUSE')
    const maintenant = horloge()
    const limite = 100
    const [documents, comptes] = await Promise.allSettled([
      (async () => {
        const { catalogue } = await lireCatalogueOrigine(await ouvrirStockage())
        return catalogue.documentEvents.map(({ id, at, action, actor, documentId, category }) =>
          ({ id, at, action, acteur: actor, cible: documentId, categorie: category, source: 'documents' }))
      })(),
      (async () => {
        if (!direction) return []
        const lignes = await lireEvenementsComptes({ maintenant, limite })
        return lignes.filter(({ action }) => actionsComptes.has(action))
          .map(({ id, at, action, acteur, cible }) => ({ id, at, action, acteur: uuidValide(acteur) ? acteur : null,
            cible: uuidValide(cible) ? cible : null, source: 'comptes' }))
      })()
    ])
    if (documents.status === 'rejected' && comptes.status === 'rejected') return erreur(503, 'SERVICE_INDISPONIBLE')
    const categories = new Set((documents.value ?? []).map(event => event.categorie))
    const droits = new Set((await Promise.all([...categories].map(async categorie =>
      await (['equipe', 'benevoles'].includes(categorie) ? contexte.autoriserEspace(categorie) : contexte.autoriser({ categorie })) ? categorie : null))).filter(Boolean))
    const journal = [...(documents.value ?? []).filter(event => droits.has(event.categorie)), ...(comptes.value ?? [])]
      .filter(event => uuidValide(event.id) && instantValide(event.at) &&
        Date.parse(event.at) <= Date.parse(maintenant) && Date.parse(echeanceJournal(event.at)) > Date.parse(maintenant))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id) || a.source.localeCompare(b.source))
      .slice(0, limite)
    if (!await contexte.sessionValide()) return erreur(403, 'ACCES_REFUSE')
    return json(200, { journal, documents: documents.status === 'fulfilled', comptes: comptes.status === 'fulfilled' })
  }

  async function administrerRubriques(request, url) {
    if (request.headers.get('sec-fetch-site') === 'cross-site') return erreur(403, 'ORIGINE_REFUSEE')
    if (!['GET', 'POST'].includes(request.method)) return erreur(405, 'METHODE_REFUSEE')
    if (request.method === 'POST' && request.headers.get('origin') !== origine) return erreur(403, 'ORIGINE_REFUSEE')
    const contexte = await lireContexte(request.headers)
    if (!contexte) return erreur(403, 'ACCES_REFUSE')
    const loisirs = () => contexte.autoriserEspace('loisirs')
    const administratif = () => contexte.autoriserEspace('administratif')
    const autoriserLecture = async () => await loisirs() || await administratif()
    const autoriserDocument = categorie => contexte.autoriser({ categorie })
    const { autoriserDestination } = contexte
    if (!await autoriserLecture()) return erreur(403, 'ACCES_REFUSE')
    if (request.method === 'GET') {
      const date = url.searchParams.get('date')
      if (!url.search) return json(200, await lireRubriques(await ouvrirStockage(), autoriserLecture, { autoriserDocument, loisirs: await loisirs() }))
      if (url.searchParams.size !== 1 || !instantValide(date)) return erreur(400, 'INTENTION_INVALIDE')
      const { catalogue } = await lireCatalogueOrigine(await ouvrirStockage())
      const projections = []
      for (const bloc of BLOCS_PUBLICS) {
        if (!await autoriserDestination(bloc)) continue
        const projection = projeterEmplacement(catalogue, bloc, date, { prive: true })
        const filtrer = async publications => (await Promise.all(publications.map(async element =>
          await autoriserDocument(element.category) ? element : null))).filter(Boolean)
        const publications = await filtrer(projection.publications)
        const rubriques = (await Promise.all(projection.rubriques.map(async rubrique => ({ ...rubrique,
          publications: await filtrer(rubrique.publications) })))).filter(rubrique => rubrique.publications.length)
        if (await autoriserDestination(bloc)) projections.push([bloc, { publications, rubriques }])
      }
      return json(200, Object.fromEntries(projections))
    }
    const operationId = request.headers.get('idempotency-key')
    if (url.search || !uuidValide(operationId)) return erreur(400, 'INTENTION_INVALIDE')
    const commande = await lireObjet(request, ['action', 'id', 'revision', 'rubrique', 'emplacements', 'voisin', 'espaces', 'suppressions', 'associations'])
    if (!commande) return erreur(400, 'INTENTION_INVALIDE')
    const autoriser = commande.action === 'associer_emplacements' ? autoriserLecture : loisirs
    if (!await autoriser()) return erreur(403, 'ACCES_REFUSE')
    return json(200, await modifierRubriques(await ouvrirStockage(), {
      commande, acteur: contexte.acteur, operationId, maintenant: horloge(), autoriser, autoriserDocument, autoriserDestination
    }))
  }

  async function traiterRetourDepot(request, url) {
    if (depotsDirects?.notifications !== true || request.method !== 'POST' || url.search) return erreur(404, 'INTROUVABLE')
    const body = await lireObjet(request, ['type', 'payload'])
    if (body?.type !== 'blob.upload-completed') return erreur(403, 'RETOUR_DEPOT_REFUSE')
    await releverRetourDepotDirect(await ouvrirStockage(), { request, body }, undefined, horloge())
    return json(200, { statut: 'RECU' })
  }

  async function traiterDepotDirect(request, url, documentId, finalisation) {
    if (!depotsDirects || url.search || !uuidValide(documentId)) return erreur(404, 'INTROUVABLE')
    if (request.method !== 'POST') return erreur(405, 'METHODE_REFUSEE')
    if (request.headers.get('sec-fetch-site') === 'cross-site' || request.headers.get('origin') !== origine) {
      return erreur(403, 'ORIGINE_REFUSEE')
    }
    const contexte = await lireContexte(request.headers)
    if (!contexte) return erreur(403, 'ACCES_REFUSE')
    const operationId = request.headers.get('idempotency-key')
    if (!uuidValide(operationId)) return erreur(400, 'INTENTION_INVALIDE')
    const champs = await lireObjet(request, finalisation
      ? ['categorie', 'version', 'sources', 'pages', 'annexes', 'originauxPublics']
      : ['fileId', 'version', 'direct'])
    if (!champs || !versionValide(champs.version)) return erreur(400, 'INTENTION_INVALIDE')
    if (!finalisation && depotsDirects.accepterReservation && !depotsDirects.accepterReservation(champs.direct)) {
      return erreur(400, 'RESERVATION_INVALIDE')
    }
    const stockage = await ouvrirStockage()
    if (finalisation) {
      return json(200, await finaliserDossierDirect(stockage, { ...champs, documentId }, {
        ...depotsDirects, ...contexte, horloge, operationId
      }))
    }
    const expiresAt = new Date(Date.parse(horloge()) + DUREE_DEPOT_DIRECT_MS).toISOString()
    return json(200, await reserverDepotDirect(stockage, {
      ...champs, ...contexte, horloge, documentId, operationId, expiresAt, plafonds: depotsDirects.plafonds
    }, contraintes => stockage.emettreAutorisationDepotDirect(contraintes,
      depotsDirects.notifications === true ? origine + retourDepotDirect : undefined)))
  }

  async function administrer(request, url, document, ordre) {
    const [chemin, id, action] = document ?? []
    const teteOriginal = request.method === 'HEAD' && action === 'previsualisation' && url.searchParams.has('original')
    const lecture = request.method === 'GET' || teteOriginal
    if (request.headers.get('sec-fetch-site') === 'cross-site' || !lecture && request.headers.get('origin') !== origine) {
      return erreur(403, 'ORIGINE_REFUSEE')
    }
    if (url.search && action !== 'previsualisation') return erreur(404, 'INTROUVABLE')
    const methodeAttendue = ordre ? 'PUT' : action === 'fichier' ? 'POST' : action ? 'GET' : chemin ? 'PATCH' : 'POST'
    if (!lecture && request.method !== methodeAttendue || lecture && (ordre || action === 'fichier')) {
      return erreur(405, 'METHODE_REFUSEE')
    }
    const contexte = await lireContexte(request.headers)
    if (!contexte) return erreur(403, 'ACCES_REFUSE')
    if ((action === 'versions' || action === 'previsualisation' && url.searchParams.get('vue') === 'archive') &&
        !await contexte.autoriserMaintenance()) return erreur(403, 'ACCES_REFUSE')
    const stockage = await ouvrirStockage()
    if (lecture) {
      if (action === 'versions') return json(200, await listerVersionsDocument(stockage, {
        ...contexte, documentId: id, maintenant: horloge()
      }))
      if (action === 'previsualisation') {
        const binaire = url.searchParams.get('fichier') === '1'
        const original = url.searchParams.get('original')
        const piece = url.searchParams.get('piece')
        const archive = url.searchParams.get('archive')
        if (url.searchParams.size !== 2 + Number(binaire || original !== null || piece !== null) + Number(archive !== null) ||
            (url.searchParams.get('vue') === 'archive' ? !/^[a-f0-9]{64}$/.test(archive ?? '') : archive !== null) ||
            piece !== null && (binaire || original !== null || !uuidValide(piece)) ||
            original !== null && (binaire || !uuidValide(original)) ||
            !url.searchParams.has('version') || !url.searchParams.has('vue')) return erreur(400, 'INTENTION_INVALIDE')
        const version = Number(url.searchParams.get('version'))
        const vue = url.searchParams.get('vue')
        if (!versionValide(version)) return erreur(400, 'INTENTION_INVALIDE')
        const options = { documentId: id, version, vue, archive, maintenant: horloge(), ...contexte }
        if (original !== null && (teteOriginal || request.headers.has('range'))) {
          return lireOriginalParPlage(stockage, { ...options, fichierId: original }, request)
        }
        if (!binaire && original === null && piece === null) return json(200, await previsualiserDocument(stockage, options))
        const resultat = await lireFluxPrevisualisation(stockage, { ...options, fichierId: original ?? undefined, pieceId: piece ?? undefined })
        const headers = { ...prive, 'Content-Type': resultat.mediaType, 'Content-Length': String(resultat.taille) }
        if (original !== null || ['application/pdf', TYPE_DOCX].includes(resultat.mediaType)) headers['Content-Disposition'] = 'attachment'
        return new Response(resultat.stream, { headers })
      }
      const { catalogue } = await lireCatalogueOrigine(stockage)
      const docs = []
      const instant = horloge()
      const droits = new Map()
      for (const [cle, doc] of Object.entries(catalogue.documents)) {
        if (id && id !== cle) continue
        if (!droits.has(doc.category)) droits.set(doc.category, await contexte.autoriser({ categorie: doc.category }))
        if (!droits.get(doc.category)) continue
        if (id || doc.current || doc.next || doc.draft || doc.trash) {
          docs.push(projection(cle, doc, catalogue.categoryRevisions, instant, catalogue.files, catalogue.schemaVersion === 3))
        }
        if (!id && !doc.trash) {
          for (const archive of doc.anciennesVersions ?? []) {
            if (!archive.corbeille) continue
            const element = { ...doc, current: null, next: null, draft: archive.contenu,
              trash: { trashedAt: archive.corbeilleLe ?? archive.remplaceeLe } }
            docs.push({ ...projection(cle, element, catalogue.categoryRevisions, instant, catalogue.files, true),
              versionCorbeille: archive.id })
          }
        }
      }
      return id ? docs[0] ? json(200, docs[0]) : erreur(404, 'INTROUVABLE') : json(200, docs)
    }

    const operationId = request.headers.get('idempotency-key')
    if (!uuidValide(operationId)) return erreur(400, 'INTENTION_INVALIDE')
    const maintenant = horloge()
    if (action === 'fichier') {
      const fileId = request.headers.get('x-document-file-id')
      const version = Number(request.headers.get('x-document-version'))
      const reprise = request.headers.get('x-document-reprise')
      if (!uuidValide(fileId) || !versionValide(version) || ![null, 'lecture'].includes(reprise)) return erreur(400, 'INTENTION_INVALIDE')
      const enTeteNom = request.headers.get('x-document-nom-original')
      let nomOriginal
      if (enTeteNom !== null) {
        try { nomOriginal = decodeURIComponent(enTeteNom) } catch { return erreur(400, 'INTENTION_INVALIDE') }
        if (!nomFichierValide(nomOriginal)) return erreur(400, 'INTENTION_INVALIDE')
      }
      const octets = await lireOctets(request, OCTETS_MAX)
      if (!octets) return erreur(400, 'TAILLE_FICHIER_INVALIDE')
      const composition = await deposerPdfLocal?.(stockage, {
        documentId:id, fileId, version, operationId, octets, nomOriginal, horloge, ...contexte,
        expire:new Date(Date.parse(maintenant) + 10 * 60000).toISOString(),
        reconcilierSeulement:reprise === 'lecture'
      })
      if (composition) return json(200, composition)
      return json(200, await deposerDocumentValide(stockage, {
        documentId: id, fileId, version, operationId, octets, valider: validerFichier, nomOriginal, horloge,
        expiresAt: new Date(Date.parse(maintenant) + 10 * 60000).toISOString(),
        reconcilierSeulement: reprise === 'lecture', ...contexte
      }))
    }
    if (ordre) {
      const champs = await lireObjet(request, ['documentIds', 'categoryRevision', 'espace'])
      if (!champs) return erreur(400, 'INTENTION_INVALIDE')
      return json(200, await reordonnerCategorie(stockage, { ...champs, ...contexte, categorie: ordre[1], operationId, maintenant }))
    }
    const champs = await lireObjet(request, id ? ['title', 'altText', 'version'] : ['documentId', 'title', 'altText', 'category', 'slot', 'rubrique'])
    if (!champs) return erreur(400, 'INTENTION_INVALIDE')
    if (!id && champs.category === inscriptionsLoisirs) return erreur(400, 'CATEGORIE_INCONNUE')
    const commande = { ...champs, action: id ? 'modifier' : 'creer', documentId: id ?? champs.documentId }
    return json(id ? 200 : 201, await executerIntention(stockage, { ...contexte, commande, operationId, maintenant, exigerVisuel }))
  }

  return async request => {
    const url = new URL(request.url)
    if (url.origin !== origine) return erreur(404, 'INTROUVABLE')
    try {
      if (lectureSeule && (url.pathname === retourDepotDirect ||
          url.pathname.startsWith('/api/admin/') && !['GET', 'HEAD'].includes(request.method))) {
        return erreur(503, 'ECRITURES_SUSPENDUES')
      }
      if (['/api/documents/benevoles', '/api/admin/benevoles'].some(racine =>
        url.pathname === racine || url.pathname.startsWith(racine + '/'))) return await benevoles(request, url)
      if (['/api/documents/equipe', '/api/admin/equipe'].some(racine =>
        url.pathname === racine || url.pathname.startsWith(racine + '/'))) return await equipe(request, url)
      if (url.pathname === retourDepotDirect) return await traiterRetourDepot(request, url)
      const depotDirect = trouver(url, /^\/api\/admin\/documents\/([^/]+)\/(depot-direct|finaliser-depot-direct)$/)
      if (depotDirect) return await traiterDepotDirect(request, url, depotDirect[1], depotDirect[2] === 'finaliser-depot-direct')
      const composition = /^\/api\/admin\/documents\/([^/]+)\/composer-local(?:\/([^/]+)\/(\d+))?$/.exec(url.pathname)
      if (composition) {
        if ((!compositionExistante && !ouvrirComposition) || !uuidValide(composition[1]) || request.headers.get('sec-fetch-site') === 'cross-site') return erreur(404,'INTROUVABLE')
        if (request.method !== 'GET' && request.headers.get('origin') !== origine) return erreur(403,'ORIGINE_REFUSEE')
        const contexte = await lireContexte(request.headers)
        if (!contexte) return erreur(403,'ACCES_REFUSE')
        const version = Number(request.method === 'GET' ? url.searchParams.get('version') : request.headers.get('x-document-version'))
        if (!versionValide(version)) return erreur(400,'INTENTION_INVALIDE')
        const compositionLocale = compositionExistante ?? await ouvrirComposition()
        const stockage = await ouvrirStockage()
        const options = { ...contexte, documentId:composition[1], version, horloge,
          expire:new Date(Date.parse(horloge())+10*60_000).toISOString() }
        if (request.method === 'GET' && uuidValide(composition[2]) && url.searchParams.size === 1) {
          const image = await compositionLocale.lire(stockage,options,composition[2],Number(composition[3]))
          return new Response(image,{ headers:{ ...prive,'Content-Type':'image/webp' } })
        }
        if (!composition[2] && request.method === 'GET' && url.searchParams.size === 1 && compositionLocale.reprendre) {
          return json(200, await compositionLocale.reprendre(stockage, options))
        }
        if (!composition[2] && request.method === 'DELETE' && !url.search && compositionLocale.recommencer) {
          return json(200, await compositionLocale.recommencer(stockage, options))
        }
        if (!composition[2] && request.method === 'PUT' && !url.search && compositionLocale.ordonner) {
          const etat = await lireObjet(request, ['revision', 'fichiers', 'pages', 'annexes'])
          if (!Number.isSafeInteger(etat?.revision)) return erreur(400, 'INTENTION_INVALIDE')
          return json(200, await compositionLocale.ordonner(stockage, options, etat))
        }
        if (request.method !== 'POST' || composition[2] || url.search) return erreur(405,'METHODE_REFUSEE')
        const usage = request.headers.get('x-usage-fichier')
        const id = request.headers.get('x-document-file-id')
        if (usage !== null) {
          if (!['visuel','annexe'].includes(usage) || !uuidValide(id)) return erreur(400,'INTENTION_INVALIDE')
          const direct = request.headers.get('x-document-depot-direct')
          if (direct !== null && (depotsDirects?.composition !== true || direct !== '1')) return erreur(404, 'INTROUVABLE')
          const pieceDirecte = direct && await lireObjet(request, ['fileId'], 1024)
          if (direct && !uuidValide(pieceDirecte?.fileId)) return erreur(400, 'INTENTION_INVALIDE')
          const octets = direct
            ? await lireOriginalCompositionDirect(stockage, { ...options, fichierId: pieceDirecte.fileId, maintenant: horloge() })
            : await lireOctets(request,OCTETS_MAX)
          if (!octets) return erreur(400,'TAILLE_FICHIER_INVALIDE')
          const nomEncode = request.headers.get('x-nom-fichier') ?? ''
          const remplacer = request.headers.get('x-remplacer-fichier')
          if (nomEncode.length > 1024 || remplacer !== null && !uuidValide(remplacer)) return erreur(400, 'INTENTION_INVALIDE')
          let nom
          try { nom = decodeURIComponent(nomEncode) } catch { return erreur(400, 'INTENTION_INVALIDE') }
          return json(200, await compositionLocale.preparer(stockage,options,{ id,octets,usage,nom,remplacer }))
        }
        const operationId = request.headers.get('idempotency-key')
        const corps = await lireObjet(request, compositionLocale.reprendre ? ['revision'] : ['fichiers','pages','annexes'])
        if (!uuidValide(operationId) || !corps) return erreur(400,'INTENTION_INVALIDE')
        return json(200, await compositionLocale.terminer(stockage,{ ...options,operationId },corps))
      }
      if ((compositionExistante || ouvrirComposition) && ['/api/admin/apercu-visuel','/api/admin/apercu-alias'].includes(url.pathname)) {
        const date = url.searchParams.get('date')
        if (request.method !== 'GET' || !instantValide(date) || request.headers.get('sec-fetch-site') === 'cross-site') return erreur(404,'INTROUVABLE')
        const contexte = await lireContexte(request.headers)
        if (!contexte) return erreur(403,'ACCES_REFUSE')
        if (url.pathname.endsWith('/apercu-alias')) {
          const nom = url.searchParams.get('fichier')
          if (url.searchParams.size !== 2 || !Object.values(EMPLACEMENTS).includes(nom)) return erreur(404,'INTROUVABLE')
          const autorise = () => contexte.autoriser({ categorie:'administratif' })
          if (!await autorise()) return erreur(404,'INTROUVABLE')
          const reponse = await creerPointEntreeDocuments({ origine, ouvrirStockage, horloge:()=>date })(
            new Request(origine+'/docs/'+nom)
          )
          if (!await autorise()) {
            await reponse.body?.cancel()
            return erreur(404,'INTROUVABLE')
          }
          return reponse
        }
        const categorie = url.searchParams.get('visuel')
        const documentId = url.searchParams.get('brouillon')
        if (!categoriesVisuelles.includes(categorie) || url.searchParams.size !== (documentId ? 3 : 2) ||
            documentId && !uuidValide(documentId) || !await contexte.autoriser({ categorie })) return erreur(404,'INTROUVABLE')
        const stockage = await ouvrirStockage()
        const { catalogue } = await lireCatalogueOrigine(stockage)
        const projection = projeterVisuel(catalogue,categorie,date,{ prive:true })
        const doc = documentId && catalogue.documents[documentId]
        if (doc?.category !== categorie || !doc.draft?.fileId || doc.trash) return json(200,projection)
        const apercu = await previsualiserDocument(stockage,{ documentId,version:doc.version,vue:'draft',...contexte })
        if (!apercu.mediaType?.startsWith('image/')) return json(200,projection)
        const base = '/api/admin/documents/'+documentId+'/previsualisation?version='+doc.version+'&vue=draft&fichier=1'
        return json(200,{ etat:'publie',images:apercu.dossier?.pages.map(page=>page.href) ?? [base],annexes:apercu.dossier?.annexes ?? [] })
      }
      if (url.pathname === '/api/admin/notifications') {
        if (url.search || request.headers.get('sec-fetch-site') === 'cross-site') return erreur(404,'INTROUVABLE')
        if (!['GET','POST'].includes(request.method)) return erreur(405,'METHODE_REFUSEE')
        if (request.method === 'POST' && request.headers.get('origin') !== origine) return erreur(403,'ORIGINE_REFUSEE')
        const contexte = await lireContexte(request.headers)
        if (!contexte) return erreur(403,'ACCES_REFUSE')
        const stockage = await ouvrirStockage()
        if (request.method === 'GET') {
          if (actualiserAlertesEnLecture && !lectureSeule) await collecterAlertesDocumentaires(stockage, horloge())
          return json(200, await lireAlertesDocumentaires(stockage, contexte, horloge()))
        }
        const objet = await lireObjet(request, ['ids'])
        if (!Array.isArray(objet?.ids) || !objet.ids.length || objet.ids.length > MAX_ALERTES ||
            !objet.ids.every(cleAlerteValide)) return erreur(400,'INTENTION_INVALIDE')
        return json(200, await marquerAlertesLues(stockage,contexte,objet.ids,horloge()))
      }
      if (url.pathname === '/api/admin/journal') return await journal(request, url)
      if (url.pathname === '/api/admin/rubriques') return await administrerRubriques(request, url)
      if (url.pathname === racineMaintenance || url.pathname.startsWith(racineMaintenance + '/')) {
        return await maintenance(request, url)
      }
      if (url.pathname === api + '/stockage') {
        if (request.method !== 'GET' || url.search || request.headers.get('sec-fetch-site') === 'cross-site') return erreur(404, 'INTROUVABLE')
        const contexte = await lireContexte(request.headers)
        if (!contexte) return erreur(403, 'ACCES_REFUSE')
        const globale = await contexte.autoriserMaintenance() === true
        const [mesure, budget] = await Promise.all([
          lireIndicateursStockage(await ouvrirStockage(), { ...contexte, maintenant: horloge(), rapportMaintenance: globale }),
          Promise.resolve().then(() => ouvrirPoolMaintenance?.()).then(pool => pool ? lireBudgetMaintenance(pool) : null).catch(() => null)
        ])
        return json(200, { ...mesure, budget, globale })
      }
      if (url.pathname === api + '/actions') return await actions(request)
      if (url.pathname === '/api/maintenance/quotidienne') return await cron(request)
      if (url.pathname === '/api/documents') {
        const categorie = url.searchParams.get('categorie')
        const emplacement = url.searchParams.get('emplacement')
        const visuel = url.searchParams.get('visuel')
        const configurationLoisirs = url.searchParams.get('espaces') === 'loisirs'
        if (request.method !== 'GET' || url.searchParams.size !== 1 ||
            !configurationLoisirs && !Object.hasOwn(CATEGORIES, categorie) && !BLOCS_PUBLICS.includes(emplacement) && !categoriesVisuelles.includes(visuel)) return erreur(404, 'INTROUVABLE')
        const { catalogue } = await lireCatalogueOrigine(await ouvrirStockage())
        if (configurationLoisirs) {
          const maintenant = horloge()
          const inscriptions = lireInscriptionsLoisirs(catalogue)
          const ordre = catalogue.espacesLoisirs ? listerEspacesLoisirs(catalogue.rubriques, catalogue.espacesLoisirs, inscriptions)
            .filter(espace => espace.actif && (espace.id !== inscriptionsLoisirs ||
              categorieLoisirsVisible(catalogue, inscriptionsLoisirs, maintenant))).map(espace => espace.id) : null
          return json(200, { ordre, ...projeterEmplacement(catalogue, 'loisirs', maintenant),
            ...(ordre?.includes(inscriptionsLoisirs) && inscriptions.titre !== CATEGORIES[inscriptionsLoisirs] &&
              { titreInscriptions: inscriptions.titre }) })
        }
        if (visuel) return json(200, projeterVisuel(catalogue, visuel, horloge()))
        if (emplacement) return json(200, projeterEmplacement(catalogue, emplacement, horloge()))
        const options = listerPublications(catalogue, categorie, horloge()).map(doc => ({
          ...doc, href: '/api/documents/' + doc.id,
          alias: EMPLACEMENTS[catalogue.documents[doc.id].slot] ? '/docs/' + EMPLACEMENTS[catalogue.documents[doc.id].slot] : null
        }))
        return json(200, options)
      }
      if (url.pathname.startsWith('/docs/') || url.pathname.startsWith('/api/documents/')) return await fichiers(request)
      const document = trouver(url, /^\/api\/admin\/documents\/([a-f0-9-]+)(?:\/(fichier|previsualisation|versions))?$/)
      const ordre = trouver(url, /^\/api\/admin\/categories\/([a-z.]+)\/ordre$/)
      if (document && !uuidValide(document[1]) || ordre && !Object.hasOwn(CATEGORIES, ordre[1])) return erreur(404, 'INTROUVABLE')
      if (url.pathname === api || document || ordre) return await administrer(request, url, document, ordre)
      return erreur(404, 'INTROUVABLE')
    } catch (echec) {
      if (echec?.code === 'CORPS_TROP_VOLUMINEUX') return erreur(413, echec.code)
      const statut = erreursMetier.get(echec?.code)
      return statut ? erreur(statut, echec.code) : erreur(503, 'SERVICE_INDISPONIBLE')
    }
  }
}
