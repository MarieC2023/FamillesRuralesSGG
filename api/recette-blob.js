import { randomUUID } from 'node:crypto'
import { env } from 'node:process'
import { BlobPreconditionFailedError, del, get, put } from '@vercel/blob'
import { ErreurSonde, sondeRecette, verifier } from '../server/recette/sonde.js'

export default sondeRecette(async () => {
  const token = env.BLOB_RECETTE_READ_WRITE_TOKEN?.trim()
  const store = env.BLOB_RECETTE_STORE_ID?.trim().replace(/^store_/, '')
  verifier(token && store && /^[a-z0-9]+$/i.test(store), 'CONFIGURATION_BLOB_ABSENTE')
  // Le SDK Blob 2.4.0 résout le store du jeton à partir du quatrième segment.
  verifier(token.startsWith('vercel_blob_rw_') && token.split('_')[3] === store,
    'STORE_BLOB_INATTENDU')

  const pathname = `sondes-lot-03/${randomUUID()}.txt`
  const url = `https://${store.toLowerCase()}.private.blob.vercel-storage.com/${pathname}`
  const options = { access: 'private', token }
  const optionsEcriture = { ...options, addRandomSuffix: false, contentType: 'text/plain' }
  const lire = (timeout = 4000) => get(pathname, {
    ...options, useCache: false, abortSignal: AbortSignal.timeout(timeout)
  })

  async function lireVersion(contenu) {
    const objet = await lire()
    verifier(objet?.statusCode === 200 && objet.stream, 'LECTURE_BLOB_ECHOUEE')
    const texte = await new Response(objet.stream).text()
    verifier(texte === contenu && objet.blob.etag, 'CONTENU_OU_ETAG_BLOB_INATTENDU')
    return objet.blob.etag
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
    const etag = await lireVersion('Sonde lot 03, version 1')

    const refusAnonyme = await fetch(url, {
      method: 'GET', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(4000)
    })
    await refusAnonyme.body?.cancel()
    verifier([401, 403, 404].includes(refusAnonyme.status), 'REFUS_ANONYME_BLOB_NON_VERIFIE')

    await put(pathname, 'Sonde lot 03, version 2', {
      ...optionsEcriture, allowOverwrite: true, ifMatch: etag,
      abortSignal: AbortSignal.timeout(4000)
    })
    try {
      await put(pathname, 'Sonde lot 03, version a refuser', {
        ...optionsEcriture, allowOverwrite: true, ifMatch: etag,
        abortSignal: AbortSignal.timeout(4000)
      })
      throw new ErreurSonde('ETAG_PERIME_ACCEPTE')
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError)) throw error
    }
    const nouvelEtag = await lireVersion('Sonde lot 03, version 2')
    verifier(nouvelEtag !== etag, 'ETAG_BLOB_NON_ACTUALISE')

    return { refusAnonyme: refusAnonyme.status, conflitETag: 412, objetSupprime: true }
  } finally {
    await nettoyer()
  }
})
