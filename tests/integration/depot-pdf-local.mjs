import { createHash } from 'node:crypto'
import { ErreurDocumentaire } from '../../server/documents/catalogue.js'
import { composerDossierValide } from '../../server/documents/composer-dossier.js'
import { reserverDepot } from '../../server/documents/operations.js'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { lireCatalogueOrigine } from '../../server/documents/stockage.js'
import { categoriesVisuelles } from '../../server/documents/visuels-publics.js'

const PDF = 'application/pdf'
const WEBP = 'image/webp'
const plafonds = { fichiers:1, fichiersDirects:5, pagesPdf:4, octetsDossier:20_000_000,
  octetsParType:{ [PDF]:4_000_000, [WEBP]:4_000_000 } }
const empreinte = octets => createHash('sha256').update(octets).digest('hex')

function identifiantPage(operation, numero) {
  const h = empreinte(operation + '/page/' + numero)
  return [h.slice(0,8),h.slice(8,12),'4'+h.slice(13,16),'8'+h.slice(17,20),h.slice(20,32)].join('-')
}

export function creerDepotPdfLocal(qualifier) {
  return async (stockage, { documentId, fileId, version, operationId, octets, horloge,
    reconcilierSeulement, expire, ...contexte }) => {
    if (!octets.subarray(0,5).equals(Buffer.from('%PDF-'))) return null
    const { catalogue } = await lireCatalogueOrigine(stockage)
    const document = catalogue.documents[documentId]
    const categorie = document?.category
    if (!categoriesVisuelles.includes(categorie) || document.slot) return null
    if (!await contexte.autoriser({ categorie, action:'composer_dossier', documentId })) {
      throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
    }
    const recu = catalogue.recentOperations.find(operation => operation.id === operationId)
    if (!recu && document.version !== version) throw new ErreurDocumentaire('CONFLIT_VERSION')
    if (!recu && (document.trash || !document.draft)) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')

    // Le seul paquet accepté provient du fichier original validé et du moteur de rendu local.
    const qualification = await qualifier(octets)
    const pages = qualification.derives.map(({ numero, octets }) =>
      ({ numero, id:identifiantPage(operationId,numero), octets, type:WEBP }))
    const objets = [{ id:fileId, octets, type:PDF }, ...pages]
    if (new Set(objets.map(objet => objet.id)).size !== objets.length ||
        objets.reduce((total,objet) => total + objet.octets.length,0) > plafonds.octetsDossier) {
      throw new ErreurDocumentaire('TAILLE_DOSSIER_INVALIDE')
    }
    const depotsVerifies = []
    for (const objet of objets) {
      const chemin = cheminFichier(documentId, objet.id)
      const attendu = { mediaType:objet.type, sizeBytes:objet.octets.length, sha256:empreinte(objet.octets) }
      if (!recu) {
        const maintenant = horloge()
        await reserverDepot(stockage, { ...contexte, documentId, fileId:objet.id, version, operationId:objet.id,
          maintenant, expiresAt:expire, direct:attendu, limitesDirectes:{ fichiers:5, octets:plafonds.octetsDossier } })
      }
      let meta = await stockage.verifierDepot(chemin, attendu)
      if (!meta && !recu && !reconcilierSeulement) {
        try {
          await stockage.deposerFichier(chemin, objet.octets, objet.type)
        } catch (echec) {
          if (!['ECRITURE_INCERTAINE','OBJET_EXISTANT'].includes(echec.code)) throw echec
        }
        meta = await stockage.verifierDepot(chemin, attendu)
      }
      if (!meta) throw new ErreurDocumentaire('DEPOT_A_RECONCILIER')
      depotsVerifies.push({ id:objet.id, meta:{ ...meta, documentId, pathname:chemin } })
    }
    return composerDossierValide(stockage, {
      documentId, categorie, version, annexes:[], originauxPublics:[],
      fichiersVerifies:[{ id:fileId, nom:'document.pdf', sha256:qualification.sha256,
        taille:octets.length, mediaType:PDF, nombrePages:qualification.nombrePages }],
      pages:pages.map(({ numero, id }) => ({ fichier:fileId, numero, apercu:id })),
      apercusVerifies:pages.map(({ numero, id, octets }) => ({ fichier:fileId, numero, apercu:id,
        sha256Original:qualification.sha256, sha256Apercu:empreinte(octets) })),
      depotsVerifies
    }, { ...contexte, operationId, maintenant:horloge(), plafonds, usages:{ affichage:true } })
  }
}
