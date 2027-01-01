import { createHash } from 'node:crypto'
import { referencesFichiers } from './catalogue.js'
import { lireCatalogueOrigine } from './stockage.js'

const refuser = code => { throw Object.assign(new Error(code), { code }) }

// Le port de destination est indépendant du store source et conserve une copie privée.
// L'appelant fournit une destination jetable en recette locale. Aucun port distant n'est monté par défaut.
export async function verifierCopieFichiersMaintenance({ stockage, lireCopie, catalogueCopie, exigerLimites = {} }) {
  const { etag, catalogue } = await lireCatalogueOrigine(stockage)
  const { maxFichiers = 500, maxOctets = 100_000_000 } = exigerLimites
  if (typeof lireCopie !== 'function' || catalogueCopie === undefined) refuser('COPIE_INDEPENDANTE_NON_CONFIGUREE')
  const canonique = valeur => {
    if (Array.isArray(valeur)) return valeur.map(canonique)
    if (valeur && typeof valeur === 'object') return Object.fromEntries(Object.keys(valeur).sort().map(k => [k, canonique(valeur[k])]))
    return valeur
  }
  if (JSON.stringify(canonique(catalogue)) !== JSON.stringify(canonique(catalogueCopie))) refuser('COPIE_CATALOGUE_DIVERGENTE')
  const ids = [...referencesFichiers(catalogue)].sort()
  const octets = ids.reduce((somme, id) => somme + catalogue.files[id].sizeBytes, 0)
  if (ids.length > maxFichiers || octets > maxOctets) refuser('COPIE_BUDGET_DEPASSE')
  for (const id of ids) {
    const meta = catalogue.files[id]
    const stream = await lireCopie(meta.pathname, meta)
    if (!stream) refuser('COPIE_FICHIER_ABSENT')
    const hash = createHash('sha256')
    let taille = 0
    const lecteur = stream.getReader()
    try {
      for (;;) {
        const { done, value } = await lecteur.read()
        if (done) break
        taille += value.byteLength
        if (taille > meta.sizeBytes) {
          await lecteur.cancel().catch(() => {})
          refuser('COPIE_FICHIER_DIVERGENT')
        }
        hash.update(value)
      }
    } finally { lecteur.releaseLock() }
    if (taille !== meta.sizeBytes || hash.digest('hex') !== meta.sha256) refuser('COPIE_FICHIER_DIVERGENT')
  }
  if ((await lireCatalogueOrigine(stockage)).etag !== etag) refuser('COPIE_SOURCE_MODIFIEE')
  return { preuve: 'copie_independante_verifiee', revision: catalogue.revision, objets: ids.length, octets }
}
