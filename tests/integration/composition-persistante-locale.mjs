import { ErreurDocumentaire } from '../../server/documents/catalogue.js'
import { nomValide } from '../../server/documents/dossier.js'
import { creerPreparationsPostgres } from '../../server/documents/preparations-postgres.js'
import { empreinteRendu, rattacherRendusLocaux, verifierBrouillonLocal } from './depot-pdf-local.mjs'

async function verifier(stockage, options) {
  if (!await verifierBrouillonLocal(stockage, options)) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
}

export function creerCompositionPersistanteLocale(qualifier, pool) {
  const preparations = creerPreparationsPostgres(pool)
  let renduEnCours = false

  return {
    async preparer(stockage, options, piece) {
      await verifier(stockage, options)
      if (!nomValide(piece.nom)) throw new ErreurDocumentaire('METADONNEES_FICHIER_INVALIDES')
      if (renduEnCours) throw new ErreurDocumentaire('PLAFOND_DEPOTS_ATTEINT')
      renduEnCours = true
      try {
        const rendu = await qualifier(piece.octets, piece.usage)
        if (rendu.sha256 !== empreinteRendu(piece.octets) ||
            rendu.derives.some(({ numero }, index) => numero !== index + 1)) {
          throw new ErreurDocumentaire('APERCU_NON_VERIFIE')
        }
        await verifier(stockage, options)
        return preparations.enregistrerPiece(options, { ...piece, ...rendu })
      } finally { renduEnCours = false }
    },
    async reprendre(stockage, options) {
      await verifier(stockage, options)
      const etat = await preparations.lire(options)
      await verifier(stockage, options)
      return etat
    },
    async ordonner(stockage, options, etat) {
      await verifier(stockage, options)
      return preparations.ordonner(options, etat)
    },
    async lire(stockage, options, id, numero) {
      await verifier(stockage, options)
      const octets = await preparations.lirePage(options, id, numero)
      await verifier(stockage, options)
      return octets
    },
    async terminer(stockage, options, { revision }) {
      await verifier(stockage, options)
      const commande = await preparations.figer(options, revision)
      const sources = await preparations.sources(options, commande)
      return rattacherRendusLocaux(stockage, options, { sources, selection: commande.pages, annexes: commande.annexes })
    },
    async recommencer(stockage, options) {
      await verifier(stockage, options)
      return preparations.recommencer(options)
    },
    purger: preparations.purger
  }
}
