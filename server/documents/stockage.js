import { ErreurDocumentaire, validerCatalogue } from './catalogue.js'
import { exigerInstant } from './dates.js'

export async function lireCatalogueOrigine(stockage) {
  const reponse = await stockage.lireCatalogue({ origine: true })
  if (!reponse || typeof reponse.etag !== 'string' || !reponse.etag.trim()) {
    throw new ErreurDocumentaire('CATALOGUE_INDISPONIBLE')
  }
  return { etag: reponse.etag, catalogue: validerCatalogue(reponse.catalogue) }
}

// Le port ne choisit pas le store ni les accès. Le futur adaptateur devra faire respecter ifMatch au fournisseur.
export async function modifierCatalogue(stockage, { maintenant, preparer, reconcilier, avantEcriture }) {
  for (let tentative = 0; tentative < 2; tentative++) {
    const { etag, catalogue } = await lireCatalogueOrigine(stockage)
    const copie = structuredClone(catalogue)
    const { resultat, changement } = await preparer(copie)
    if (!changement) return resultat
    copie.revision++
    if (exigerInstant(maintenant) > exigerInstant(copie.updatedAt)) copie.updatedAt = maintenant
    validerCatalogue(copie)
    await avantEcriture?.()
    try {
      await stockage.ecrireCatalogue(copie, { ifMatch: etag })
      return resultat
    } catch (erreur) {
      if (erreur?.code === 'ECRITURE_INCERTAINE') {
        const dernier = await lireCatalogueOrigine(stockage)
        const confirme = reconcilier && await reconcilier(dernier.catalogue)
        if (confirme) return confirme
        throw new ErreurDocumentaire('ECRITURE_A_RECONCILIER')
      }
      if (erreur?.code !== 'ETAG_CONFLIT') throw erreur
    }
  }
  throw new ErreurDocumentaire('CONFLIT_CATALOGUE')
}
