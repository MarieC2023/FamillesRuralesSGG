import { Buffer } from 'node:buffer'
import { writeFile } from 'node:fs/promises'
import { protegerOuvertureBlob } from '../../server/documents/cible-blob.js'
import { STORES_BLOB_APPROUVES } from '../../server/documents/stores-blob-approuves.js'

export const prefixeArchivesPreview = 'technique/preview-archives/v1/'

export function ouvrirLectureArchivesPreview(env, requete = fetch, cibleLivraison) {
  if (env.VERCEL_BLOB_RETRIES !== '0') throw new Error('REJEU_ARCHIVE_PREVIEW_REFUSE')
  const environnement = cibleLivraison?.environnement ?? 'recette'
  const stores = cibleLivraison ? { [environnement]: cibleLivraison.storeId } : STORES_BLOB_APPROUVES
  const ouvrir = protegerOuvertureBlob(stores, cible => cible, env)
  const { storeId, token } = ouvrir({
    environnement, storeId: env.FR_BLOB_STORE_ID,
    token: env[cibleLivraison?.variableJeton ?? 'BLOB_RECETTE_READ_WRITE_TOKEN']
  })

  return async ([, nom, octets, empreinte], fichier) => {
    const url = 'https://' + storeId.toLowerCase() + '.private.blob.vercel-storage.com/' +
      prefixeArchivesPreview + empreinte + '/' + nom
    let reponse
    try {
      reponse = await requete(url, {
        method: 'GET', redirect: 'error', signal: AbortSignal.timeout(25_000),
        headers: { authorization: 'Bearer ' + token, 'accept-encoding': 'identity' }
      })
    } catch {
      throw new Error('LECTURE_ARCHIVE_PREVIEW_INDISPONIBLE')
    }

    if (reponse.status !== 200 || reponse.url !== url || !reponse.body ||
        reponse.headers.get('content-length') !== String(octets) ||
        ![null, 'identity'].includes(reponse.headers.get('content-encoding'))) {
      await reponse.body?.cancel().catch(() => {})
      throw new Error('REPONSE_ARCHIVE_PREVIEW_REFUSEE')
    }

    const donnees = Buffer.alloc(octets)
    let position = 0
    try {
      for await (const bloc of reponse.body) {
        if (bloc.length > octets - position) throw new Error('TAILLE_ARCHIVE_PREVIEW_REFUSEE')
        donnees.set(bloc, position)
        position += bloc.length
      }
    } catch (erreur) {
      if (erreur.message === 'TAILLE_ARCHIVE_PREVIEW_REFUSEE') throw erreur
      throw new Error('LECTURE_ARCHIVE_PREVIEW_INCOMPLETE')
    }
    if (position !== octets) throw new Error('TAILLE_ARCHIVE_PREVIEW_REFUSEE')
    await writeFile(fichier, donnees, { flag: 'wx', mode: 0o600 })
  }
}
