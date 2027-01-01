import { exigerInstant } from '../documents/dates.js'
import { identifiantsChemin } from '../documents/referentiel.js'

// Preuves préparées à l'origine pendant le gel. Aucun transfert, rattachement
// ou retrait d'objet n'est effectué par ce contrôle.
export function verifierRepriseDepots({ catalogue, stable, fournisseur, objets }) {
  const refus = () => { throw new Error('REPRISE_DEPOTS_NON_ATTESTEE') }
  if (!stable?.avant?.etag || stable.avant.etag !== stable.apres?.etag ||
      stable.avant.revision !== catalogue.revision || stable.apres.revision !== catalogue.revision ||
      fournisseur?.fluxTermines !== true || fournisseur?.inventaireComplet !== true ||
      !Array.isArray(objets)) refus()
  const date = exigerInstant(fournisseur.observeLe)
  const depots = new Map(Object.values(catalogue.pendingUploads).filter(depot => depot.direct)
    .map(depot => [depot.pathname, depot]))
  if ([...depots.values()].some(depot => exigerInstant(depot.expiresAt) > date)) refus()
  const references = new Map(Object.values(catalogue.files).map(fichier => [fichier.pathname, fichier.etag]))
  const vus = new Set()
  let quarantaine = 0
  for (const { pathname, etag } of objets) {
    if (!identifiantsChemin(pathname) || vus.has(pathname) ||
        typeof etag !== 'string' || !/^"[!#-~]+"$/.test(etag)) refus()
    vus.add(pathname)
    if (references.has(pathname)) {
      if (references.get(pathname) !== etag) refus()
    } else {
      if (!depots.has(pathname)) refus()
      quarantaine++
    }
  }
  return { reservations: depots.size, quarantaine, revision: catalogue.revision }
}
