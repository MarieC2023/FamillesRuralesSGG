import { ajouterReferencesContenu, ErreurDocumentaire, referencesFichiers } from './catalogue.js'
import { exigerInstant } from './dates.js'
import { identifiantsChemin, JOUR_MS } from './referentiel.js'
import { exigerEcritureCatalogue, lireCatalogueOrigine, modifierCatalogue } from './stockage.js'
import { memoriserVisuel } from './visuels-publics.js'
import { normaliserPublication } from './regles.js'
import { premierePublication, versionsRecuperables } from './versions.js'

function candidatValide(objet) {
  const cible = identifiantsChemin(objet?.pathname)
  if (!cible || typeof objet.etag !== 'string' || !objet.etag.trim()) {
    throw new ErreurDocumentaire('OBJET_A_NETTOYER_INVALIDE')
  }
  return cible
}

function marquerDansCatalogue(catalogue, objet, maintenant, references = referencesFichiers(catalogue)) {
  const { fichierId } = candidatValide(objet)
  const instant = exigerInstant(maintenant)
  const dateObjet = exigerInstant(objet.createdAt)
  const anterieur = catalogue.garbage.find(element => element.pathname === objet.pathname)
  if (anterieur) {
    if (anterieur.etag !== objet.etag) throw new ErreurDocumentaire('OBJET_MODIFIE')
    return { changement: false, resultat: anterieur }
  }
  const fichier = catalogue.files[fichierId]
  const depot = catalogue.pendingUploads[fichierId]
  if (references.has(fichierId) || dateObjet > instant ||
    (depot && instant < exigerInstant(depot.expiresAt))) {
    return { changement: false, resultat: null }
  }
  if ((fichier && (fichier.pathname !== objet.pathname || fichier.etag !== objet.etag)) ||
    (depot && depot.pathname !== objet.pathname)) throw new ErreurDocumentaire('OBJET_MODIFIE')

  const seuil = fichier ? dateObjet : dateObjet + JOUR_MS
  if (instant < seuil) return { changement: false, resultat: null }
  const marqueur = {
    pathname: objet.pathname, etag: objet.etag, eligibleAt: new Date(seuil).toISOString(),
    markedAt: maintenant, reason: fichier ? 'version_sans_reference' : depot ? 'depot_abandonne' : 'orphelin'
  }
  if (depot) delete catalogue.pendingUploads[fichierId]
  catalogue.garbage.push(marqueur)
  return { changement: true, resultat: marqueur }
}

export async function preparerVersionsExpirees(stockage, { maintenant, limite }) {
  const borne = exigerInstant(maintenant)
  if (!Number.isSafeInteger(limite) || limite < 1 || limite > 10) throw new ErreurDocumentaire('LIMITE_PURGE_INVALIDE')
  return modifierCatalogue(stockage, {
    maintenant,
    preparer(catalogue) {
      if (catalogue.schemaVersion < 3) return { changement: false, resultat: { archives: 0, suite: false } }
      const cibles = Object.entries(catalogue.documents).filter(([, document]) =>
        (!document.trash && document.next && exigerInstant(document.next.startAt) <= borne) ||
        versionsRecuperables(document, maintenant).length < (document.anciennesVersions?.length ?? 0))
        .sort(([a], [b]) => a.localeCompare(b))
      const pieces = new Set()
      let archives = 0
      for (const [id, source] of cibles.slice(0, limite)) {
        memoriserVisuel(catalogue, id, source, maintenant)
        const document = source.trash ? { ...source } : normaliserPublication(source, maintenant, true)
        if (document.current) document.premierePublicationAt ??= premierePublication(document, document.current)
        const valides = versionsRecuperables(document, maintenant)
        for (const archive of document.anciennesVersions ?? []) {
          if (!valides.includes(archive)) {
            ajouterReferencesContenu(archive.contenu, pieces)
            archives++
          }
        }
        if (valides.length) catalogue.documents[id] = { ...document, anciennesVersions: valides }
        else {
          const { anciennesVersions: _historique, ...courant } = document
          catalogue.documents[id] = courant
        }
      }
      const references = referencesFichiers(catalogue)
      for (const id of pieces) marquerDansCatalogue(catalogue, catalogue.files[id], maintenant, references)
      return { changement: cibles.length > 0, resultat: { archives, suite: cibles.length > limite } }
    }
  })
}

export async function preparerCorbeillesExpirees(stockage, { maintenant, limite, respecterDelai = false }) {
  const borne = exigerInstant(maintenant)
  if (!Number.isSafeInteger(limite) || limite < 1 || limite > 10) throw new ErreurDocumentaire('LIMITE_PURGE_INVALIDE')
  return modifierCatalogue(stockage, {
    maintenant,
    preparer(catalogue) {
      const fichiers = new Map()
      for (const fichier of Object.values(catalogue.files)) {
        const connus = fichiers.get(fichier.documentId) ?? []
        connus.push(fichier)
        fichiers.set(fichier.documentId, connus)
      }
      const depots = new Set(Object.values(catalogue.pendingUploads).map(depot => depot.documentId))
      const marques = new Set(catalogue.garbage.map(marqueur => marqueur.pathname))
      const eligibles = Object.entries(catalogue.documents).filter(([id, document]) => {
        if (!document.trash || ((respecterDelai || !document.trash.purgeAnticipee) &&
          exigerInstant(document.trash.trashedAt) + 7 * JOUR_MS > borne)) return false
        const connus = fichiers.get(id) ?? []
        return document.current || document.draft || document.next ||
          (!connus.length && !depots.has(id)) || connus.some(fichier => !marques.has(fichier.pathname))
      }).sort(([idA, a], [idB, b]) =>
        exigerInstant(a.trash.trashedAt) - exigerInstant(b.trash.trashedAt) || idA.localeCompare(idB))
      let dossiers = 0
      let objets = 0
      let changement = false
      for (const [id, document] of eligibles.slice(0, limite)) {
        memoriserVisuel(catalogue, id, document, maintenant)
        const connus = fichiers.get(id) ?? []
        if (document.current || document.draft || document.next) {
          document.current = document.draft = document.next = null
          changement = true
        }
        if (!connus.length && !depots.has(id)) {
          delete catalogue.documents[id]
          dossiers++
          changement = true
          continue
        }
        const references = referencesFichiers(catalogue)
        for (const fichier of connus) {
          if (objets === limite) break
          if (marquerDansCatalogue(catalogue, fichier, maintenant, references).changement) {
            objets++
            changement = true
          }
        }
      }
      return { changement, resultat: { dossiers, objets, suite: eligibles.length > limite || objets === limite } }
    }
  })
}

export async function marquerObjetInutilise(stockage, objet, maintenant) {
  return modifierCatalogue(stockage, {
    maintenant,
    preparer: catalogue => marquerDansCatalogue(catalogue, objet, maintenant),
    reconcilier(catalogue) {
      const marqueur = catalogue.garbage.find(element => element.pathname === objet.pathname)
      return marqueur?.etag === objet.etag ? marqueur : null
    }
  })
}

export async function marquerPageOrphelins(stockage, { limite, maintenant }) {
  exigerInstant(maintenant)
  if (!Number.isSafeInteger(limite) || limite < 1) throw new ErreurDocumentaire('LIMITE_SCAN_INVALIDE')
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const curseurInitial = catalogue.maintenance.scanCursor
  const prefixe = 'fichiers/'
  let curseur = curseurInitial
  let page
  try {
    page = await stockage.listerFichiers({ prefixe, curseur, limite })
  } catch (erreur) {
    if (erreur?.code !== 'CURSEUR_INVALIDE' || curseur === null) throw erreur
    curseur = null
    page = await stockage.listerFichiers({ prefixe, curseur, limite })
  }
  if (!Array.isArray(page?.objets) || page.objets.length > limite ||
    (page.suivant !== null && (typeof page.suivant !== 'string' || !page.suivant.trim() || page.suivant === curseur))) {
    throw new ErreurDocumentaire('PAGE_STOCKAGE_INVALIDE')
  }

  return modifierCatalogue(stockage, {
    maintenant,
    preparer(courant) {
      if (courant.maintenance.scanCursor !== curseurInitial) throw new ErreurDocumentaire('CONFLIT_CURSEUR')
      let comptes = 0
      let ignores = 0
      const references = referencesFichiers(courant)
      for (const objet of page.objets) {
        if (!identifiantsChemin(objet?.pathname)) {
          ignores++
          continue
        }
        try {
          if (marquerDansCatalogue(courant, objet, maintenant, references).changement) comptes++
        } catch (erreur) {
          if (erreur?.code !== 'OBJET_MODIFIE') throw erreur
          ignores++
        }
      }
      courant.maintenance.scanCursor = page.suivant
      return { changement: comptes > 0 || curseurInitial !== page.suivant,
        resultat: { examines: page.objets.length, marques: comptes, ignores, suite: page.suivant !== null } }
    }
  })
}

export async function supprimerObjetMarque(stockage, marqueur, maintenant) {
  const { fichierId } = candidatValide(marqueur)
  const trouver = catalogue => catalogue.garbage.find(element => element.pathname === marqueur.pathname)
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const courant = trouver(catalogue)
  if (!courant) return { etat: 'non_marque' }
  if (courant.etag !== marqueur.etag) throw new ErreurDocumentaire('OBJET_MODIFIE')
  if (exigerInstant(maintenant) < exigerInstant(courant.eligibleAt)) return { etat: 'non_eligible' }

  // Le catalogue interdit le rattachement d’un chemin marqué. Le fournisseur doit faire respecter son ETag.
  exigerEcritureCatalogue(stockage, catalogue.schemaVersion)
  const suppression = await stockage.supprimerFichier(courant.pathname, { ifMatch: courant.etag })
  if (!['supprime', 'deja_absent'].includes(suppression?.etat)) {
    throw new ErreurDocumentaire('SUPPRESSION_A_RECONCILIER')
  }
  const resultat = { etat: suppression.etat }
  return modifierCatalogue(stockage, {
    maintenant,
    async preparer(copie) {
      const aEffacer = trouver(copie)
      if (!aEffacer) return { changement: false, resultat }
      if (aEffacer.etag !== courant.etag) throw new ErreurDocumentaire('OBJET_MODIFIE')
      if (copie.files[fichierId]?.pathname === courant.pathname) delete copie.files[fichierId]
      copie.garbage = copie.garbage.filter(element => element.pathname !== courant.pathname)
      return { changement: true, resultat }
    },
    reconcilier: copie => trouver(copie) ? null : resultat
  })
}
