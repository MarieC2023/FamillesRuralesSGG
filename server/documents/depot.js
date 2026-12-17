import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { ErreurDocumentaire } from './catalogue.js'
import { executerIntention, reserverDepot } from './operations.js'
import { OCTETS_MAX, TYPES_FICHIER } from './referentiel.js'

function exigerOctets(octets) {
  if (!(octets instanceof Uint8Array) || octets.length === 0 || octets.length > OCTETS_MAX) {
    throw new ErreurDocumentaire('TAILLE_FICHIER_INVALIDE')
  }
}

// Le validateur choisi côté serveur renvoie seulement des octets acceptés et un type constaté.
export async function deposerDocumentValide(stockage, options) {
  const { octets, valider, horloge, nomOriginal, reconcilierSeulement = false, ...reservation } = options
  exigerOctets(octets)
  const demande = { ...reservation, reconcilierSeulement }
  await reserverDepot(stockage, { ...demande, maintenant: horloge(), controleReprise: {} })
  const resultat = await valider(octets)
  exigerOctets(resultat?.octets)
  if (!TYPES_FICHIER.includes(resultat.mediaType)) throw new ErreurDocumentaire('TYPE_FICHIER_INVALIDE')
  const octetsValides = Buffer.from(resultat.octets)
  const attendu = {
    mediaType: resultat.mediaType, sizeBytes: octetsValides.length,
    sha256: createHash('sha256').update(octetsValides).digest('hex')
  }

  // Les droits ou la version peuvent avoir changé pendant la validation des octets.
  const depot = await reserverDepot(stockage, { ...demande, maintenant: horloge(), controleReprise: attendu })
  if (depot.rattachement) return depot.rattachement
  if (!reconcilierSeulement) {
    try {
      await stockage.deposerFichier(depot.pathname, octetsValides, attendu.mediaType)
    } catch (erreur) {
      if (erreur?.code !== 'ECRITURE_INCERTAINE') throw erreur
    }
  }

  const meta = await stockage.verifierDepot(depot.pathname, attendu)
  if (!meta) throw new ErreurDocumentaire('DEPOT_A_RECONCILIER')
  const { documentId, fileId, version, acteur, operationId, scopeKey, autoriser } = reservation
  return executerIntention(stockage, {
    commande: { action: 'rattacher', documentId, fileId, version, meta: { ...meta, ...(nomOriginal && { nomOriginal }) } },
    acteur, operationId, scopeKey, maintenant: horloge(), autoriser
  })
}
