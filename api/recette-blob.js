import { createHash, randomUUID } from 'node:crypto'
import { env } from 'node:process'
import { BlobPreconditionFailedError, del, get, put } from '@vercel/blob'
import { ErreurSonde, sondeRecette, verifier } from '../server/recette/sonde.js'

export const creerSondeBlob = empreinteCible => sondeRecette(async () => {
  // Le SDK permet de rediriger son API via ces variables. La sonde utilise le point d'accès officiel.
  verifier(!env.VERCEL_BLOB_API_URL && !env.NEXT_PUBLIC_VERCEL_BLOB_API_URL &&
    !env.VERCEL_BLOB_PROXY_THROUGH_ALTERNATIVE_API &&
    !env.NEXT_PUBLIC_VERCEL_BLOB_PROXY_THROUGH_ALTERNATIVE_API, 'API_BLOB_ALTERNATIVE_REFUSEE')
  const token = env.BLOB_RECETTE_READ_WRITE_TOKEN?.trim()
  const store = env.BLOB_RECETTE_STORE_ID?.trim().replace(/^store_/, '')
  verifier(token && store && /^[a-z0-9]+$/i.test(store), 'CONFIGURATION_BLOB_ABSENTE')
  // Référence indépendante du couple configuré dans la Function.
  verifier(createHash('sha256').update(store).digest('hex') === empreinteCible, 'CIBLE_BLOB_NON_APPROUVEE')
  // Le SDK 2.4.0 extrait le quatrième segment sans changer sa casse.
  const storeDuJeton = /^vercel_blob_rw_([A-Za-z0-9]+)_[A-Za-z0-9_-]+$/.exec(token)?.[1]
  verifier(storeDuJeton, 'FORMAT_JETON_BLOB_INATTENDU')
  verifier(storeDuJeton === store, 'STORE_BLOB_INATTENDU')

  const pathname = `sondes-lot-03/${randomUUID()}.txt`
  const url = `https://${store.toLowerCase()}.private.blob.vercel-storage.com/${pathname}`
  const options = { access: 'private', token }
  const optionsEcriture = { ...options, addRandomSuffix: false, contentType: 'text/plain' }
  const lire = () => get(pathname, {
    ...options, useCache: false, abortSignal: AbortSignal.timeout(4000)
  })

  async function lireVersion(contenu) {
    const objet = await lire()
    verifier(objet?.statusCode === 200 && objet.stream, 'LECTURE_BLOB_ECHOUEE')
    const texte = await new Response(objet.stream).text()
    verifier(texte === contenu && objet.blob.etag, 'CONTENU_OU_ETAG_BLOB_INATTENDU')
    return { texte, etag: objet.blob.etag }
  }

  async function nettoyer() {
    try {
      await del(url, { token, abortSignal: AbortSignal.timeout(4000) })
      const restant = await lire()
      await restant?.stream?.cancel()
      verifier(restant === null, 'NETTOYAGE_BLOB_ECHOUE')
    } catch {
      throw new ErreurSonde(`NETTOYAGE_BLOB_A_VERIFIER ${pathname}`)
    }
  }

  try {
    const initial = await put(pathname, 'Sonde lot 03, version 1', {
      ...optionsEcriture, abortSignal: AbortSignal.timeout(4000)
    })
    verifier(new URL(initial.url).href === url, 'URL_BLOB_INATTENDUE')
    const { etag } = await lireVersion('Sonde lot 03, version 1')

    const refusAnonyme = await fetch(url, {
      method: 'GET', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(4000)
    })
    await refusAnonyme.body?.cancel()
    verifier([401, 403, 404].includes(refusAnonyme.status), 'REFUS_ANONYME_BLOB_NON_VERIFIE')

    const candidats = ['Sonde lot 03, version 2A', 'Sonde lot 03, version 2B']
    const misesAJour = await Promise.allSettled(candidats.map(contenu => put(pathname, contenu, {
      ...optionsEcriture, allowOverwrite: true, ifMatch: etag,
      abortSignal: AbortSignal.timeout(4000)
    })))
    const gagnant = misesAJour.findIndex(resultat => resultat.status === 'fulfilled')
    const refus = misesAJour.find(resultat => resultat.status === 'rejected')
    verifier(gagnant >= 0 && refus?.reason instanceof BlobPreconditionFailedError,
      'CONCURRENCE_ETAG_NON_VERIFIEE')
    const document = await lireVersion(candidats[gagnant])
    verifier(document.etag !== etag, 'ETAG_BLOB_NON_ACTUALISE')

    return {
      refusAnonyme: refusAnonyme.status, conflitETag: 412, objetSupprime: true,
      document: { titre: 'Document synthétique du lot 03', texte: document.texte }
    }
  } finally {
    await nettoyer()
  }
})

// SHA-256 du Store ID nu relevé indépendamment sur la fiche du store de recette.
export default creerSondeBlob('f53ec7d01a90d32b8b0881128cdef387c637cc6b5a6682420fdaabca5b96ddc0')
