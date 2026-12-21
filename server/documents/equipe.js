import { Buffer } from 'node:buffer'
import { isDeepStrictEqual } from 'node:util'
import { createHash } from 'node:crypto'
import { ErreurDocumentaire } from './catalogue.js'
import { CATEGORIE_EQUIPE, cheminFichier, JOUR_MS, OCTETS_MAX, uuidValide } from './referentiel.js'
import { corbeilleRestaurable } from './regles.js'
import { lireCatalogueOrigine, modifierCatalogue } from './stockage.js'
import { contenuBrouillon, versionsRecuperables } from './versions.js'
import { identifierTypeFichier } from './validation-contenu.js'

const cat = CATEGORIE_EQUIPE
const actions = ['creer', 'modifier', 'reordonner', 'supprimer', 'restaurer', 'purger', 'recuperer_version', 'publier', 'abandonner_brouillon', 'conserver_masque']
const types = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_PORTRAIT = 1_500_000
const hash = contenu => createHash('sha256').update(contenu).digest('hex')
const texte = (valeur, max) => typeof valeur === 'string' && valeur.trim() === valeur && valeur.length > 0 && valeur.length <= max
const rang = (catalogue, id) => catalogue.documents[id].manualRank
const versionEquipe = catalogue => catalogue.categoryRevisions[cat] ?? 0

function exiger(condition, code = 'INTENTION_INVALIDE') {
  if (!condition) throw new ErreurDocumentaire(code)
}

function cleStable(operation, suffixe) {
  const h = hash(operation + '/' + suffixe)
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20, 32)].join('-')
}

function membres(catalogue) {
  return Object.keys(catalogue.documents).filter(id => catalogue.documents[id].category === cat && catalogue.documents[id].draft)
    .sort((a, b) => rang(catalogue, a) - rang(catalogue, b) || a.localeCompare(b))
}

const attentePublication = document => Object.hasOwn(document.equipe, 'publiee')
const entreePublique = document => document.trash ? null : attentePublication(document) ? (document.equipe.publiee?.visible === false ? null : document.current) : document.equipe.visible ? document.draft : null

export function lireEquipe(catalogue, prive, instant) {
  exiger(catalogue.equipeInitialisee, 'EQUIPE_NON_INITIALISEE')
  const racine = prive ? '/api/admin/equipe/' : '/api/documents/equipe/'
  return {
    ...(prive && { revision: versionEquipe(catalogue) }),
    membres: membres(catalogue).flatMap(id => {
      const doc = catalogue.documents[id]
      const publicCourant = entreePublique(doc)
      const fiche = prive ? doc.draft : publicCourant
      if (!fiche || doc.trash?.purgeAnticipee) return []
      const publication = prive && attentePublication(doc) && publicCourant ? {
        prenom: publicCourant.title, fonction: doc.equipe.publiee.fonction, citation: doc.equipe.publiee.citation,
        photo: '/api/documents/equipe/' + id + '/photo/' + publicCourant.fileId
      } : null
      const versionPrecedente = prive ? versionsRecuperables(doc, instant).at(-1) : null
      const { fonction, citation, visible } = !prive && attentePublication(doc) ? doc.equipe.publiee : doc.equipe
      return [{ id, prenom: fiche.title, fonction, citation, photo: racine + id + '/photo/' + fiche.fileId,
        ...(prive && { visible, brouillon: attentePublication(doc), ...(publication && { publication }), abandonPossible: Boolean(ficheAvantBrouillon(catalogue, doc, id, instant)), publie: Boolean(publicCourant), version: doc.version, versionPrecedente: versionPrecedente?.remplaceeLe ?? null,
          raccourciRecuperation: proposerRecuperation(catalogue, id, doc, versionPrecedente), corbeilleLe: doc.trash?.trashedAt ?? null, recuperable: corbeilleRestaurable(doc, instant) }) }]
    })
  }
}

export function fichierPortrait(catalogue, { id, fichier, prive, instant }) {
  const doc = catalogue.documents[id]
  if (!catalogue.equipeInitialisee || doc?.category !== cat || (prive ? doc.draft?.fileId : entreePublique(doc)?.fileId) !== fichier ||
      (doc.trash && !corbeilleRestaurable(doc, instant))) return null
  return catalogue.files[fichier]
}

function normaliser(commande, initialisation) {
  const { action, version, revision, ordre, prenom, fonction, citation, visible, portrait } = commande ?? {}
  exiger(actions.includes(action))
  if (action === 'reordonner') {
    exiger(Number.isSafeInteger(revision) && revision >= 0 && Array.isArray(ordre) &&
      ordre.every(uuidValide) && new Set(ordre).size === ordre.length)
    return { action, revision, ordre }
  }
  const id = action === 'creer' ? null : commande.id
  exiger(action === 'creer' || uuidValide(id) && Number.isSafeInteger(version) && version > 0)
  if (action !== 'creer' && action !== 'modifier') return { action, id, version }
  exiger(texte(prenom, 80) && texte(fonction, 180) && typeof visible === 'boolean' &&
    (citation === '' || citation === null || texte(citation, 300)) && (action !== 'creer' || portrait))
  let source
  if (portrait) {
    const plafond = initialisation ? OCTETS_MAX : MAX_PORTRAIT
    exiger(Object.keys(portrait).length === 2 && types.includes(portrait.mediaType) && typeof portrait.base64 === 'string' &&
      portrait.base64.length <= 4 * Math.ceil(plafond / 3))
    const octets = Buffer.from(portrait.base64, 'base64')
    exiger(octets.length > 0 && octets.length <= plafond && octets.toString('base64') === portrait.base64, 'TAILLE_FICHIER_INVALIDE')
    exiger(identifierTypeFichier(octets) === portrait.mediaType, 'TYPE_FICHIER_INVALIDE')
    source = { mediaType: portrait.mediaType, octets }
  }
  return { action, id, ...(version !== undefined && { version }), prenom, fonction, citation: citation || null, visible, source }
}

function verifierOperation(catalogue, operationId, acteur, digest, maintenant) {
  const trace = catalogue.recentOperations.find(operation => operation.id === operationId)
  if (!trace) return null
  exiger(trace.actor === acteur && trace.digest === digest, 'CLE_OPERATION_DEJA_UTILISEE')
  exiger(Date.parse(trace.expiresAt) > Date.parse(maintenant), 'INTENTION_EXPIREE')
  return trace.result.category === cat ? { revision: trace.result.categoryRevision } :
    { id: trace.result.documentId, version: trace.result.version }
}

function nouveau(commande, acteur, instant, position) {
  return {
    category: cat, slot: null, version: 1, manualRank: position,
    draft: null, current: null, next: null, withdrawnAt: null, trash: null,
    createdBy: acteur, updatedBy: acteur, createdAt: instant, updatedAt: instant,
    equipe: { fonction: commande.fonction, citation: commande.citation, visible: false }
  }
}

function proposerRecuperation(catalogue, id, document, version) {
  if (!version || attentePublication(document)) return false
  const abandon = catalogue.documentEvents.findLastIndex(event => event.documentId === id &&
    event.action === 'equipe_abandonner_brouillon')
  if (abandon === -1) return true
  return catalogue.documentEvents.slice(abandon + 1).some(event => event.documentId === id && hash(event.id) === version.id)
}

function ficheAvantBrouillon(catalogue, document, id, instant) {
  if (!attentePublication(document)) return null
  if (document.current) return { contenu: document.current, ficheEquipe: { visible: true, ...document.equipe.publiee } }
  const historique = catalogue.documentEvents.filter(event => event.documentId === id)
  const limite = historique.findLastIndex(event => ['equipe_publier', 'equipe_restaurer', 'equipe_abandonner_brouillon', 'equipe_conserver_masque'].includes(event.action))
  const reprise = historique.slice(limite + 1).find(event => event.action === 'equipe_recuperer_version')
  return reprise ? versionsRecuperables(document, instant).find(archive =>
    archive.id === hash(reprise.id) && archive.ficheEquipe?.visible === false) : null
}

function archiverFiche(document, avant, maintenant, operationId) {
  const contenu = { ...avant.draft, startAt: avant.updatedAt, endAt: null }
  document.anciennesVersions = [...(document.anciennesVersions ?? []), {
    id: hash(operationId), contenu, ficheEquipe: { fonction: avant.equipe.fonction, citation: avant.equipe.citation, visible: avant.equipe.visible }, remplaceeLe: maintenant
  }]
}

function verifierMembre(doc, commande) {
  exiger(doc?.category === cat && doc.draft, 'DOCUMENT_INDISPONIBLE')
  exiger(doc.version === commande.version, 'CONFLIT_VERSION')
}

function tracer(catalogue, { action, actionJournal, id, document, acteur, operationId, digest, maintenant }) {
  const revision = catalogue.categoryRevisions[cat] = versionEquipe(catalogue) + 1
  const resultat = id === null ? { category: cat, categoryRevision: revision } : { documentId: id, version: document.version }
  catalogue.recentOperations.push({ id: operationId, actor: acteur, action: id === null ? 'reordonner' : 'equipe_' + action,
    digest, result: resultat, expiresAt: new Date(Date.parse(maintenant) + JOUR_MS).toISOString() })
  catalogue.documentEvents.push({ id: operationId, actor: acteur,
    action: id === null ? 'reordonner' : 'equipe_' + actionJournal, documentId: id, category: cat, at: maintenant })
  return id === null ? { revision } : { id, version: document.version }
}

export async function produirePortrait(source, optimiser) {
  exiger(typeof optimiser === 'function', 'PORTRAIT_NON_CONFIGURE')
  const webp = Buffer.from(await optimiser(source.octets, source.mediaType))
  exiger(webp.length <= MAX_PORTRAIT && identifierTypeFichier(webp) === 'image/webp', 'STRUCTURE_FICHIER_INVALIDE')
  return [source, { mediaType: 'image/webp', octets: webp }]
}

export async function deposerPortrait(stockage, pieces, instant, autoriser) {
  for (const piece of pieces) {
    exiger(await autoriser(), 'ACCES_EQUIPE_REFUSE')
    const { octets, mediaType } = piece
    const attendu = { mediaType, sizeBytes: octets.length, sha256: hash(octets) }
    const avant = await stockage.verifierDepot(piece.pathname, attendu)
    if (!avant) {
      try { await stockage.deposerFichier(piece.pathname, octets, mediaType) } catch (erreur) {
        if (!['ECRITURE_INCERTAINE', 'OBJET_EXISTANT'].includes(erreur.code)) throw erreur
      }
    }
    const meta = avant ?? await stockage.verifierDepot(piece.pathname, attendu)
    exiger(meta, 'DEPOT_A_RECONCILIER')
    piece.meta = { ...meta, documentId: piece.documentId, pathname: piece.pathname, createdAt: meta.createdAt ?? instant }
  }
}

export async function modifierEquipe(stockage, { commande: brute, operationId, acteur, scopeKey, horloge,
  autoriser, optimiser, initialisation = false }) {
  exiger(uuidValide(operationId) && uuidValide(acteur) && /^[a-f0-9]{64}$/.test(scopeKey))
  exiger(await autoriser(), 'ACCES_EQUIPE_REFUSE')
  const commande = normaliser(brute, initialisation)
  const { action, source } = commande
  const id = action === 'creer' ? cleStable(operationId, 'membre-equipe') : commande.id ?? null
  const digest = hash(JSON.stringify(commande, (champ, valeur) => champ === 'source' && valeur ?
    { mediaType: valeur.mediaType, sha256: hash(valeur.octets) } : valeur))
  const avant = (await lireCatalogueOrigine(stockage)).catalogue
  if (initialisation && avant.equipeInitialisee) return null
  exiger(initialisation || avant.equipeInitialisee, 'EQUIPE_NON_INITIALISEE')
  const repetition = verifierOperation(avant, operationId, acteur, digest, horloge())
  if (repetition) return repetition
  exiger(stockage.modeCatalogue === 'v3', 'CATALOGUE_LECTURE_SEULE')
  if (source && action === 'modifier') verifierMembre(avant.documents[id], commande)
  const pieces = source ? (await produirePortrait(source, optimiser)).map((piece, index) => {
    const fileId = cleStable(operationId, 'portrait-' + index)
    return { ...piece, fileId, documentId: id, pathname: cheminFichier(id, fileId), reservation: cleStable(operationId, 'depot-' + index) }
  }) : []
  const confirmer = catalogue => verifierOperation(catalogue, operationId, acteur, digest, horloge())
  const reautoriser = async () => exiger(await autoriser(), 'ACCES_EQUIPE_REFUSE')

  if (pieces.length) {
    const instant = horloge()
    const reservation = await modifierCatalogue(stockage, {
      maintenant: instant, avantEcriture: reautoriser,
      preparer(catalogue) {
        if (initialisation && catalogue.equipeInitialisee) return { changement: false, resultat: { annule: true } }
        const deja = confirmer(catalogue)
        if (deja) return { changement: false, resultat: { deja } }
        catalogue.schemaVersion = 3
        let doc = catalogue.documents[id]
        if (action === 'creer' && !doc) {
          const position = Math.max(-1, ...membres(catalogue).map(cle => rang(catalogue, cle))) + 1
          // Une création interrompue n’est jamais visible et suit le nettoyage de la corbeille.
          const entree = nouveau(commande, acteur, instant, position)
          entree.trash = { trashedAt: instant }
          doc = catalogue.documents[id] = entree
        }
        if (action === 'modifier') {
          verifierMembre(doc, commande)
          exiger(!doc.trash, 'DOCUMENT_INDISPONIBLE')
        } else exiger(doc?.category === cat && !doc.draft && doc.createdBy === acteur, 'CONFLIT_VERSION')
        let changement = action === 'creer' && doc.createdAt === instant
        const expire = new Date(Date.parse(instant) + 10 * 60000).toISOString()
        for (const piece of pieces) {
          exiger(!catalogue.garbage.some(m => m.pathname === piece.pathname), 'RESERVATION_INVALIDE')
          const depot = catalogue.pendingUploads[piece.fileId]
          if (depot) {
            exiger(depot.actor === acteur && depot.scopeKey === scopeKey && depot.operationId === piece.reservation &&
              depot.expectedVersion === doc.version && depot.expiresAt > instant, 'RESERVATION_INVALIDE')
          } else {
            catalogue.pendingUploads[piece.fileId] = { documentId: id, pathname: piece.pathname, operationId: piece.reservation,
              actor: acteur, scopeKey, expectedVersion: doc.version, createdAt: instant, expiresAt: expire }
            changement = true
          }
        }
        return { changement, resultat: {} }
      },
      reconcilier: catalogue => {
        const deja = confirmer(catalogue)
        if (deja) return { deja }
        return pieces.every(piece => catalogue.pendingUploads[piece.fileId]?.scopeKey === scopeKey) ? {} : null
      }
    })
    if (reservation.annule || reservation.deja) return reservation.deja ?? null
    await deposerPortrait(stockage, pieces, horloge(), autoriser)
  }

  const maintenant = horloge()
  return modifierCatalogue(stockage, {
    maintenant, avantEcriture: reautoriser, reconcilier: confirmer,
    preparer(catalogue) {
      if (initialisation && catalogue.equipeInitialisee) return { changement: false, resultat: null }
      const deja = confirmer(catalogue)
      if (deja) return { changement: false, resultat: deja }
      const document = catalogue.documents[id]
      let actionJournal = action
      if (action === 'reordonner') {
        const actifs = membres(catalogue).filter(cle => !catalogue.documents[cle].trash)
        exiger(versionEquipe(catalogue) === commande.revision, 'CONFLIT_ORDRE')
        exiger(actifs.length === commande.ordre.length && actifs.every(cle => commande.ordre.includes(cle)), 'ORDRE_INVALIDE')
        commande.ordre.forEach((cle, position) => { catalogue.documents[cle].manualRank = position })
      } else {
        if (action === 'creer') exiger(document?.category === cat && !document.draft, 'CONFLIT_VERSION')
        else verifierMembre(document, commande)
        if (action === 'creer' || action === 'modifier') {
          const avant = action === 'modifier' ? structuredClone(document) : null
          exiger(action === 'creer' || !document.trash, 'DOCUMENT_INDISPONIBLE')
          if (action === 'modifier') {
            const visibilite = document.equipe.visible !== commande.visible
            if (pieces.length) actionJournal = visibilite ? 'modifier_photo_visibilite' : 'modifier_photo'
            else if (visibilite) actionJournal = 'modifier_visibilite'
          }
          if (pieces.length) {
            const [original, webp] = pieces
            for (const piece of pieces) {
              const depot = catalogue.pendingUploads[piece.fileId]
              exiger(depot?.scopeKey === scopeKey && depot.operationId === piece.reservation &&
                depot.expectedVersion === document.version && depot.expiresAt > maintenant, 'RESERVATION_INVALIDE')
              delete catalogue.pendingUploads[piece.fileId]
              catalogue.files[piece.fileId] = piece.meta
            }
            document.draft = { fileId: webp.fileId, dossier: { originaux: [{ id: original.fileId, nombrePages: null }],
              pages: [{ fichier: original.fileId, numero: 1, apercu: webp.fileId }], annexes: [] } }
          }
          document.draft.title = commande.prenom
          document.draft.altText = 'Portrait de ' + commande.prenom
          document.equipe = { ...document.equipe, fonction: commande.fonction, citation: commande.citation, visible: commande.visible }
          if (action === 'creer') document.manualRank = Math.max(-1, ...membres(catalogue).filter(cle => cle !== id).map(cle => rang(catalogue, cle))) + 1
          document.trash = null
          if (avant && (!isDeepStrictEqual(avant.draft, document.draft) || !isDeepStrictEqual(avant.equipe, document.equipe))) {
            archiverFiche(document, avant, maintenant, operationId)
          }
        }
        if (action === 'recuperer_version') {
          const archive = versionsRecuperables(document, maintenant).at(-1)
          exiger(!document.trash && archive?.ficheEquipe, 'DOCUMENT_INDISPONIBLE')
          const avant = document.equipe
          if (!attentePublication(document)) document.current = { ...structuredClone(document.draft), startAt: maintenant, endAt: null }
          const publiee = attentePublication(document) ? avant.publiee : { fonction: avant.fonction, citation: avant.citation, ...(avant.visible ? {} : { visible: false }) }
          archiverFiche(document, document, maintenant, operationId)
          document.draft = structuredClone(contenuBrouillon(archive.contenu))
          document.equipe = { ...archive.ficheEquipe, publiee }
        }
        if (action === 'publier') {
          exiger(!document.trash && attentePublication(document), 'DOCUMENT_INDISPONIBLE')
          if (document.current) archiverFiche(document, {
            draft: contenuBrouillon(document.current), equipe: { visible: true, ...document.equipe.publiee },
            updatedAt: document.current.startAt
          }, maintenant, operationId)
          document.current = null
          delete document.equipe.publiee
          document.equipe.visible = true
        }
        if (action === 'abandonner_brouillon') {
          const base = ficheAvantBrouillon(catalogue, document, id, maintenant)
          exiger(!document.trash && base?.ficheEquipe, 'DOCUMENT_INDISPONIBLE')
          document.draft = structuredClone(contenuBrouillon(base.contenu))
          document.equipe = { ...base.ficheEquipe }
          document.current = null
        }
        if (action === 'conserver_masque') {
          exiger(!document.trash && attentePublication(document) && !document.current &&
            document.equipe.publiee === null && !ficheAvantBrouillon(catalogue, document, id, maintenant), 'DOCUMENT_INDISPONIBLE')
          document.equipe.visible = false
          delete document.equipe.publiee
        }
        if (action === 'supprimer') {
          exiger(!document.trash, 'DOCUMENT_INDISPONIBLE')
          document.trash = { trashedAt: maintenant }
        }
        if (action === 'restaurer' || action === 'purger') {
          exiger(corbeilleRestaurable(document, maintenant), 'DOCUMENT_INDISPONIBLE')
          if (action === 'purger') delete document.anciennesVersions
          document.trash = action === 'purger' ? { ...document.trash, purgeAnticipee: true } : null
          document.equipe.visible = false
          document.current = null
          delete document.equipe.publiee
        }
        if (action !== 'creer') document.version++
        document.updatedAt = maintenant
        document.updatedBy = acteur
      }
      return { changement: true, resultat: tracer(catalogue, { action, actionJournal, id, document, acteur, operationId, digest, maintenant }) }
    }
  })
}

export async function initialiserEquipe(stockage, { sources, acteur, scopeKey, horloge, autoriser, optimiser }) {
  const initial = (await lireCatalogueOrigine(stockage)).catalogue
  if (initial.equipeInitialisee) return false
  exiger(Array.isArray(sources) && sources.length > 0 && await autoriser(), 'ACCES_EQUIPE_REFUSE')
  for (const [ordre, source] of sources.entries()) {
    const operationId = cleStable('initialisation-equipe-v1', String(ordre))
    const etat = (await lireCatalogueOrigine(stockage)).catalogue
    if (etat.equipeInitialisee) return false
    if (etat.documents[cleStable(operationId, 'membre-equipe')]?.draft) continue
    await modifierEquipe(stockage, { commande: { action: 'creer', ...source, visible: true },
      operationId, acteur, scopeKey, horloge, autoriser, optimiser, initialisation: true })
  }
  return modifierCatalogue(stockage, {
    maintenant: horloge(),
    avantEcriture: async () => exiger(await autoriser(), 'ACCES_EQUIPE_REFUSE'),
    preparer(catalogue) {
      if (catalogue.equipeInitialisee) return { changement: false, resultat: false }
      exiger(sources.every((_, i) => catalogue.documents[cleStable(cleStable('initialisation-equipe-v1', String(i)), 'membre-equipe')]?.draft),
        'DEPOT_A_RECONCILIER')
      catalogue.equipeInitialisee = horloge()
      return { changement: true, resultat: true }
    },
    reconcilier: catalogue => catalogue.equipeInitialisee ? true : null
  })
}
