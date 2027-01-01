const PREFIXE_LECTURE_ECRITURE = 'vercel_blob_rw_'

// Même fichier pour la sonde du lot 03 et le stockage documentaire du lot 05.
export function lireStoreJetonBlob(jeton) {
  if (typeof jeton !== 'string' || /^\s*$/.test(jeton)) return { erreur: 'JETON_BLOB_ABSENT' }
  if (/["']/.test(jeton)) return { erreur: 'JETON_BLOB_GUILLEMETS' }
  if (/\s/.test(jeton)) return { erreur: 'JETON_BLOB_BLANCS' }
  if (!jeton.startsWith(PREFIXE_LECTURE_ECRITURE)) return { erreur: 'PREFIXE_JETON_BLOB_INATTENDU' }

  const separateur = jeton.indexOf('_', PREFIXE_LECTURE_ECRITURE.length)
  const storeId = jeton.slice(PREFIXE_LECTURE_ECRITURE.length, separateur)
  if (separateur < 0 || !/^[A-Za-z0-9]+$/.test(storeId) || separateur === jeton.length - 1) {
    return { erreur: 'STRUCTURE_JETON_BLOB_INATTENDUE' }
  }

  // RFC 6750 § 2.1 : alphabet Bearer non vide, "=" uniquement en fin.
  const suffixe = jeton.slice(separateur + 1)
  if (!/^[A-Za-z0-9._~+/-]+=*$/.test(suffixe)) return { erreur: 'SUFFIXE_JETON_BLOB_INATTENDU' }
  return { storeId }
}
