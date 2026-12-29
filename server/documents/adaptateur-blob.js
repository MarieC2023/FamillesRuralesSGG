import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { env } from 'node:process'
import { BlobPreconditionFailedError, del, get, head, list, put } from '@vercel/blob'
import { generateClientTokenFromReadWriteToken, handleUpload } from '@vercel/blob/client'
import { catalogueVide, ErreurDocumentaire, validerCatalogue } from './catalogue.js'
import { protegerOuvertureBlob } from './cible-blob.js'
import { STORES_BLOB_APPROUVES } from './stores-blob-approuves.js'
import { DUREE_DEPOT_DIRECT_MS, identifiantsChemin, OCTETS_MAX, OCTETS_MAX_DIRECT, typeDepotDirectValide, TYPES_FICHIER, uuidValide } from './referentiel.js'

const CATALOGUE = 'catalogue/v1.json'
const PREFIXE_FICHIERS = 'fichiers/'
const MAX_CATALOGUE = 4_000_000
const PREFIXE_QUALIFICATION = 'qualification/blob-secours-20261227/'
const sdkBlob = { get, put, head, list, del, generateClientTokenFromReadWriteToken, handleUpload }

function exiger(condition, code) {
  if (!condition) throw new ErreurDocumentaire(code)
}

function verifierFichier(pathname) {
  exiger(identifiantsChemin(pathname), 'CHEMIN_FICHIER_INVALIDE')
}

function verifierETag(etag) {
  exiger(typeof etag === 'string' && /^"[!#-~]+"$/.test(etag), 'ETAG_BLOB_INVALIDE')
}

function verifierMutationSansRejeu(environnementSdk) {
  // SDK 2.4.0 relance sinon les mutations au niveau transport, avant leur réconciliation métier.
  exiger(environnementSdk.VERCEL_BLOB_RETRIES === '0', 'POLITIQUE_REJEU_BLOB_INVALIDE')
}

async function lireOctets(stream, limite) {
  const lecteur = stream.getReader()
  const morceaux = []
  let taille = 0
  try {
    for (;;) {
      const { value, done } = await lecteur.read()
      if (done) return Buffer.concat(morceaux, taille)
      taille += value.byteLength
      exiger(taille <= limite, 'OBJET_BLOB_TROP_VOLUMINEUX')
      morceaux.push(value)
    }
  } catch (erreur) {
    await lecteur.cancel().catch(() => {})
    throw erreur
  } finally {
    lecteur.releaseLock()
  }
}

function construireStockage({ token, access, storeId }, prefixe = '', sdk = sdkBlob, environnementSdk = env, livraison = false) {
  const physique = pathname => prefixe + pathname
  const fichierLogique = pathname => {
    exiger(typeof pathname === 'string' && pathname.startsWith(prefixe), 'CHEMIN_FICHIER_INVALIDE')
    const fichier = pathname.slice(prefixe.length)
    verifierFichier(fichier)
    return fichier
  }
  const verifierEcriture = () => verifierMutationSansRejeu(environnementSdk)
  const options = () => ({ token, abortSignal: AbortSignal.timeout(4000) })
  const hote = storeId.toLowerCase() + '.private.blob.vercel-storage.com'
  const origine = 'https://' + hote
  const urlExacte = (url, pathname) => {
    const autorite = typeof url === 'string' && /^https:\/\/([A-Za-z0-9.-]+)\//.exec(url)
    return Boolean(autorite && autorite[1].toLowerCase() === hote && url.slice(autorite[0].length) === pathname)
  }

  async function lire(chemin, headers) {
    const pathname = physique(chemin)
    let reponse
    try {
      reponse = await sdk.get(pathname, { ...options(), access, useCache: false, ...(headers ? { headers } : {}) })
    } catch {
      throw new ErreurDocumentaire('BLOB_INDISPONIBLE')
    }
    if (!reponse) return null
    if (reponse.statusCode !== 200 || reponse.blob.pathname !== pathname ||
        !urlExacte(reponse.blob.url, pathname)) {
      await reponse.stream?.cancel().catch(() => {})
      throw new ErreurDocumentaire('REPONSE_BLOB_INVALIDE')
    }
    return reponse
  }

  async function ecrire(chemin, octets, contentType, conditions) {
    verifierEcriture()
    const pathname = physique(chemin)
    try {
      const resultat = await sdk.put(pathname, octets, {
        ...options(), access, contentType, addRandomSuffix: false, ...conditions
      })
      exiger(resultat.pathname === pathname && urlExacte(resultat.url, pathname), 'REPONSE_BLOB_INVALIDE')
      verifierETag(resultat.etag)
      return resultat.etag
    } catch (erreur) {
      if (erreur instanceof BlobPreconditionFailedError && conditions.ifMatch) {
        throw new ErreurDocumentaire('ETAG_CONFLIT')
      }
      // Même une réponse perdue après écriture doit être relue avant nouvelle tentative.
      throw new ErreurDocumentaire('ECRITURE_INCERTAINE')
    }
  }

  async function releverDate(chemin, blob) {
    const pathname = physique(chemin)
    let meta
    try {
      meta = await sdk.head(pathname, options())
    } catch {
      throw new ErreurDocumentaire('BLOB_INDISPONIBLE')
    }
    exiger(meta.etag === blob.etag && meta.pathname === pathname && urlExacte(meta.url, pathname) &&
      Number.isFinite(meta.uploadedAt.getTime()), 'OBJET_MODIFIE')
    return meta.uploadedAt.toISOString()
  }

  function serialiserCatalogue(catalogue) {
    const octets = Buffer.from(JSON.stringify(validerCatalogue(catalogue)))
    exiger(octets.length <= MAX_CATALOGUE, 'CATALOGUE_TROP_VOLUMINEUX')
    return octets
  }

  return {
    ...(livraison && {
      initialiserCatalogueLivre(catalogue) {
        exiger(catalogue.schemaVersion === 3, 'VERSION_CATALOGUE_REFUSEE')
        return ecrire(CATALOGUE, serialiserCatalogue(catalogue), 'application/json', { allowOverwrite: false })
      }
    }),
    ...(prefixe && {
      espaceBlobFixture: true,
      cheminTeleversement(pathname) {
        verifierFichier(pathname)
        return physique(pathname)
      },
      initialiserCatalogueFixture(maintenant) {
        // Amorçage vide et ponctuel. Aucun catalogue externe n'est accepté.
        const catalogue = { ...catalogueVide(maintenant), schemaVersion: 3 }
        return ecrire(CATALOGUE, serialiserCatalogue(catalogue), 'application/json', { allowOverwrite: false })
      }
    }),
    async emettreAutorisationDepotDirect({ pathname, operationId, access, allowedContentTypes, maximumSizeInBytes, validUntil,
      addRandomSuffix, allowOverwrite }, callbackUrl) {
      verifierFichier(pathname)
      const duree = validUntil - Date.now()
      exiger(access === 'private' && allowOverwrite === false && addRandomSuffix === false &&
        Array.isArray(allowedContentTypes) && allowedContentTypes.length === 1 &&
        typeDepotDirectValide(allowedContentTypes[0]) &&
        Number.isSafeInteger(maximumSizeInBytes) && maximumSizeInBytes > 0 && maximumSizeInBytes <= OCTETS_MAX_DIRECT &&
        Number.isSafeInteger(validUntil) && duree > 0 && duree <= DUREE_DEPOT_DIRECT_MS, 'RESERVATION_INVALIDE')
      let onUploadCompleted
      if (callbackUrl !== undefined) {
        const retour = URL.parse(callbackUrl)
        exiger(uuidValide(operationId) && retour?.protocol === 'https:' && !retour.username && !retour.password && !retour.search && !retour.hash &&
          retour.pathname === '/api/documents/retour-depot-direct', 'RETOUR_DEPOT_REFUSE')
        onUploadCompleted = { callbackUrl: retour.href, tokenPayload: operationId }
      }
      return sdk.generateClientTokenFromReadWriteToken({
        token, pathname: physique(pathname), allowedContentTypes, maximumSizeInBytes, validUntil, addRandomSuffix, allowOverwrite,
        ...(onUploadCompleted ? { onUploadCompleted } : {})
      })
    },
    async authentifierRetourDepotDirect({ request, body } = {}) {
      if (body?.type !== 'blob.upload-completed' || request?.method !== 'POST' ||
          !/^[a-f0-9]{64}$/i.test(request.headers.get('x-vercel-signature') ?? '')) return null
      let notification
      try {
        await sdk.handleUpload({
          token, request, body,
          onBeforeGenerateToken: () => { throw new ErreurDocumentaire('RETOUR_DEPOT_REFUSE') },
          onUploadCompleted({ blob, tokenPayload }) {
            const pathname = fichierLogique(blob?.pathname)
            exiger(urlExacte(blob.url, physique(pathname)) && uuidValide(tokenPayload), 'RETOUR_DEPOT_REFUSE')
            notification = { pathname, operationId: tokenPayload }
          }
        })
      } catch {
        return null
      }
      return notification ?? null
    },
    async lireDepotDirect(pathname, { limite }) {
      verifierFichier(pathname)
      exiger(Number.isSafeInteger(limite) && limite > 0 && limite <= OCTETS_MAX_DIRECT, 'RESERVATION_INVALIDE')
      const resultat = await lire(pathname)
      if (!resultat) return null
      const { blob, stream } = resultat
      const octets = await lireOctets(stream, limite)
      verifierETag(blob.etag)
      return { octets, etag: blob.etag, mediaType: blob.contentType, createdAt: await releverDate(pathname, blob) }
    },
    async lireCatalogue() {
      // La représentation non compressée conserve l’ETag fort exigé par If-Match.
      const resultat = await lire(CATALOGUE, { 'Accept-Encoding': 'identity' })
      if (!resultat) return null
      const { blob, stream } = resultat
      try {
        verifierETag(blob.etag)
        const octets = await lireOctets(stream, MAX_CATALOGUE)
        return { etag: blob.etag, catalogue: validerCatalogue(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(octets))) }
      } catch {
        if (!stream.locked) await stream.cancel().catch(() => {})
        throw new ErreurDocumentaire('CATALOGUE_INVALIDE')
      }
    },
    async ecrireCatalogue(catalogue, { ifMatch } = {}) {
      verifierETag(ifMatch)
      return ecrire(CATALOGUE, serialiserCatalogue(catalogue), 'application/json', { allowOverwrite: true, ifMatch })
    },
    // Les octets de ce port ont déjà été validés par le futur appelant autorisé.
    async deposerFichier(pathname, octetsValides, mediaType) {
      verifierFichier(pathname)
      exiger(octetsValides instanceof Uint8Array && octetsValides.length > 0 &&
        octetsValides.length <= OCTETS_MAX && TYPES_FICHIER.includes(mediaType), 'METADONNEES_FICHIER_INVALIDES')
      const octets = Buffer.from(octetsValides)
      const etag = await ecrire(pathname, octets, mediaType, { allowOverwrite: false })
      return { etag, mediaType, sizeBytes: octets.length, sha256: createHash('sha256').update(octets).digest('hex') }
    },
    async verifierDepot(pathname, attendu) {
      verifierFichier(pathname)
      exiger(Number.isSafeInteger(attendu?.sizeBytes) && attendu.sizeBytes > 0 && attendu.sizeBytes <= OCTETS_MAX &&
        TYPES_FICHIER.includes(attendu.mediaType) && typeof attendu.sha256 === 'string' &&
        /^[a-f0-9]{64}$/.test(attendu.sha256), 'METADONNEES_FICHIER_INVALIDES')
      const resultat = await lire(pathname)
      if (!resultat) return null
      const { blob, stream } = resultat
      const octets = await lireOctets(stream, attendu.sizeBytes)
      verifierETag(blob.etag)
      const sha256 = createHash('sha256').update(octets).digest('hex')
      exiger(octets.length === attendu.sizeBytes && blob.contentType === attendu.mediaType &&
        sha256 === attendu.sha256, 'OBJET_MODIFIE')
      return { etag: blob.etag, mediaType: attendu.mediaType, sizeBytes: octets.length, sha256,
        createdAt: await releverDate(pathname, blob) }
    },
    async lireFichier(pathname, attendu) {
      verifierFichier(pathname)
      verifierETag(attendu?.etag)
      const resultat = await lire(pathname)
      if (!resultat) return null
      const { blob, stream } = resultat
      if (blob.etag !== attendu.etag || blob.size !== attendu.sizeBytes || blob.contentType !== attendu.mediaType) {
        await stream.cancel().catch(() => {})
        throw new ErreurDocumentaire('OBJET_MODIFIE')
      }
      return stream
    },
    async lirePlageFichier(pathname, attendu, { debut, fin }) {
      verifierFichier(pathname)
      verifierETag(attendu?.etag)
      const longueur = fin - debut + 1
      exiger(Number.isSafeInteger(debut) && Number.isSafeInteger(fin) && debut >= 0 &&
        longueur > 0 && longueur <= OCTETS_MAX && fin < attendu.sizeBytes, 'PLAGE_INVALIDE')
      const resultat = await lire(pathname, { Range: 'bytes=' + debut + '-' + fin, 'If-Match': attendu.etag })
      if (!resultat) return null
      const { blob, headers, stream } = resultat
      if (blob.etag !== attendu.etag || blob.size !== longueur || blob.contentType !== attendu.mediaType ||
          headers.get('content-range') !== 'bytes ' + debut + '-' + fin + '/' + attendu.sizeBytes) {
        await stream.cancel().catch(() => {})
        throw new ErreurDocumentaire('OBJET_MODIFIE')
      }
      const octets = await lireOctets(stream, longueur)
      exiger(octets.byteLength === longueur, 'OBJET_MODIFIE')
      return octets
    },
    async listerFichiers({ prefixe, curseur, limite } = {}) {
      exiger(prefixe === PREFIXE_FICHIERS && Number.isSafeInteger(limite) && limite > 0 && limite <= 1000 &&
        (curseur === null || typeof curseur === 'string' && curseur.length > 0), 'PAGE_STOCKAGE_INVALIDE')
      try {
        const resultat = await sdk.list({ ...options(), prefix: physique(prefixe), limit: limite, cursor: curseur ?? undefined })
        return {
          objets: resultat.blobs.map(({ pathname, etag, uploadedAt, size }) => ({
            pathname: fichierLogique(pathname), etag, createdAt: uploadedAt.toISOString(), ...(Number.isSafeInteger(size) && { sizeBytes: size })
          })),
          suivant: resultat.hasMore ? resultat.cursor : null
        }
      } catch {
        throw new ErreurDocumentaire('LISTE_BLOB_INDISPONIBLE')
      }
    },
    async supprimerFichier(pathname, { ifMatch } = {}) {
      verifierFichier(pathname)
      verifierETag(ifMatch)
      verifierEcriture()
      try {
        await sdk.del(origine + '/' + physique(pathname), { ...options(), ifMatch })
      } catch (erreur) {
        if (erreur instanceof BlobPreconditionFailedError) throw new ErreurDocumentaire('OBJET_MODIFIE')
        // L’accusé peut avoir été perdu. Seule la relecture ci-dessous tranche l’absence.
      }
      let residu
      try {
        residu = await lire(pathname)
      } catch {
        throw new ErreurDocumentaire('SUPPRESSION_A_RECONCILIER')
      }
      if (residu) {
        await residu.stream.cancel().catch(() => {})
        throw new ErreurDocumentaire('SUPPRESSION_A_RECONCILIER')
      }
      return { etat: 'supprime' }
    }
  }
}

export const ouvrirStockageBlob = protegerOuvertureBlob(STORES_BLOB_APPROUVES, construireStockage)

export function creerOuvertureBlobLivraison(cible, sdk = sdkBlob, environnementSdk = env) {
  const { environnement, storeId, prefixe } = cible
  const attendu = environnement === 'recette' ? 'qualification/livraison-20261229/' : ''
  exiger(cible.livraison === true && ['recette', 'production'].includes(environnement) &&
    /^store_[A-Za-z0-9]+$/.test(storeId ?? '') && prefixe === attendu, 'CIBLE_BLOB_REFUSEE')
  return protegerOuvertureBlob({ [environnement]: storeId }, options => {
    verifierMutationSansRejeu(environnementSdk)
    return construireStockage(options, prefixe, sdk, environnementSdk, true)
  }, environnementSdk)
}

export function creerOuvertureBlobFixture(sdk = sdkBlob, environnementSdk = env) {
  return protegerOuvertureBlob(STORES_BLOB_APPROUVES, options => {
    verifierMutationSansRejeu(environnementSdk)
    return construireStockage(options, PREFIXE_QUALIFICATION, sdk, environnementSdk)
  }, environnementSdk)
}