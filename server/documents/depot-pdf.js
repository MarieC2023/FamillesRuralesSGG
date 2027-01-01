import { createHash } from 'node:crypto'
import { setTimeout as attendre } from 'node:timers/promises'
import { exigerInstant } from './dates.js'
import { titreComposition } from '../../shared/titre-import.js'
import { ErreurDocumentaire } from './catalogue.js'
import { composerDossierValide } from './composer-dossier.js'
import { reserverDepot } from './operations.js'
import { cheminFichier, OCTETS_MAX, OCTETS_MAX_PDF_COMPOSITION, TYPE_DOCX } from './referentiel.js'
import { lireCatalogueOrigine } from './stockage.js'
import { identifierTypeFichier } from './validation-contenu.js'
import { exigeVisuelDocumentaire } from '../../shared/visuels-documentaires.js'

const PDF = 'application/pdf'
const WEBP = 'image/webp'
const plafonds = { fichiers:6, fichiersDirects:20, pagesPdf:4, octetsDossier:24_000_000,
  octetsParType:Object.fromEntries([PDF, WEBP, 'image/png','image/jpeg',TYPE_DOCX].map(type => [type, type === PDF ? OCTETS_MAX_PDF_COMPOSITION : OCTETS_MAX])) }
export const empreinteRendu = octets => createHash('sha256').update(octets).digest('hex')

function identifiantPage(operation, fichier, numero) {
  const h = empreinteRendu(operation + '/' + fichier + '/' + numero)
  return [h.slice(0,8),h.slice(8,12),'4'+h.slice(13,16),'8'+h.slice(17,20),h.slice(20,32)].join('-')
}

export async function verifierBrouillonLocal(stockage, { documentId, version, operationId, autoriser }) {
  const { catalogue } = await lireCatalogueOrigine(stockage)
  const document = catalogue.documents[documentId]
  const categorie = document?.category
  if (!exigeVisuelDocumentaire(categorie) || document.slot) return null
  if (!await autoriser({ categorie, action:'composer_dossier', documentId })) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
  const recu = catalogue.recentOperations.find(operation => operation.id === operationId)
  if (recu && recu.result.documentId !== documentId) throw new ErreurDocumentaire('CLE_OPERATION_DEJA_UTILISEE')
  if (!recu && document.version !== version) throw new ErreurDocumentaire('CONFLIT_VERSION')
  if (!recu && (document.trash || !document.draft)) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
  return { categorie, recu }
}

export async function rattacherRendusLocaux(stockage, { documentId, version, operationId, horloge,
  reconcilierSeulement, expire, ...contexte }, { sources, selection, annexes, nommer = false, conserverNoms = true }) {
  const { categorie,recu } = await verifierBrouillonLocal(stockage,{ documentId,version,operationId,...contexte }) ?? {}
  if (!categorie) throw new ErreurDocumentaire('DOCUMENT_INDISPONIBLE')
  const uniques = new Map()
  const identites = new Map()
  for (const source of sources) {
    const cle = source.type + '/' + source.sha256
    if (!uniques.has(cle)) uniques.set(cle,source)
    identites.set(source.id, uniques.get(cle))
  }
  const objets = new Map([...uniques.values()].map(({ id, octets, type }) => [id, { id, octets, type }]))
  const sourcesParId = new Map(sources.map(source=>[source.id,source]))
  const pages = selection.map(({ fichier, numero }) => {
    const origine = identites.get(fichier)
    const page = sourcesParId.get(fichier)?.derives.find(derive=>derive.numero===numero)
    if (!origine || !page) throw new ErreurDocumentaire('COMPOSITION_DOSSIER_INVALIDE')
    const apercu = identifiantPage(operationId,origine.id,numero)
    objets.set(apercu,{ id:apercu, octets:page.octets,type:WEBP })
    return { fichier:origine.id, numero, apercu, sha256Original:origine.sha256, sha256Apercu:empreinteRendu(page.octets) }
  })
  const annexesUniques = [...new Set(annexes.map(id=>identites.get(id)?.id))]
  if (annexesUniques.includes(undefined) || new Set(pages.map(page=>page.fichier+'/'+page.numero)).size !== pages.length) {
    throw new ErreurDocumentaire('COMPOSITION_DOSSIER_INVALIDE')
  }
  if (uniques.size > plafonds.fichiers || objets.size > plafonds.fichiersDirects ||
      [...objets.values()].reduce((total,objet) => total + objet.octets.length,0) > plafonds.octetsDossier) {
    throw new ErreurDocumentaire('TAILLE_DOSSIER_INVALIDE')
  }
  const depotsVerifies = []
  for (const objet of objets.values()) {
    const chemin = cheminFichier(documentId, objet.id)
    const attendu = { mediaType:objet.type, sizeBytes:objet.octets.length, sha256:empreinteRendu(objet.octets) }
    if (!recu) {
      await reserverDepot(stockage, { ...contexte, documentId, fileId:objet.id, version, operationId:objet.id,
        maintenant:horloge(), expiresAt:expire, direct:attendu,
        limitesDirectes:{ fichiers:plafonds.fichiersDirects, octets:plafonds.octetsDossier } })
    }
    let meta = await stockage.verifierDepot(chemin, attendu)
    if (!meta && !recu && !reconcilierSeulement) {
      try { await stockage.deposerFichier(chemin, objet.octets, objet.type) }
      catch (echec) {
        if (!['ECRITURE_INCERTAINE','OBJET_EXISTANT'].includes(echec.code)) throw echec
      }
      meta = await stockage.verifierDepot(chemin, attendu)
    }
    if (!meta) throw new ErreurDocumentaire('DEPOT_A_RECONCILIER')
    depotsVerifies.push({ id:objet.id, meta:{ ...meta, documentId, pathname:chemin } })
  }
  // Les objets vérifiés sont horodatés par Blob, indépendamment de la Function.
  // Attendre un faible décalage évite de relâcher les bornes du rattachement.
  const instant = exigerInstant(horloge())
  const dernierObjet = Math.max(instant, ...depotsVerifies.map(({ meta }) => exigerInstant(meta.createdAt)))
  const attente = dernierObjet - instant
  if (attente > 0 && attente <= 3000 && dernierObjet < exigerInstant(expire)) await attendre(attente)
  return composerDossierValide(stockage, {
    documentId, categorie, version, annexes:annexesUniques, originauxPublics:[], conserverNoms,
    ...(nommer && { title: titreComposition(sources, selection) || undefined }),
    fichiersVerifies:[...uniques.values()].map(({ id,nom,sha256,octets,type,nombrePages }) =>
      ({ id,nom,sha256,taille:octets.length,mediaType:type,nombrePages })),
    pages:pages.map(({ fichier,numero,apercu })=>({ fichier,numero,apercu })),
    apercusVerifies:pages, depotsVerifies
  }, { ...contexte, operationId, maintenant:horloge(), plafonds, usages:{ affichage:true,annexes:true,docx:true } })
}

export function creerDepotPdfLocal(qualifier) {
  return async (stockage, { octets, fileId, nomOriginal, ...options }) => {
    const type = identifierTypeFichier(octets)
    const extension = { [PDF]: 'pdf', [WEBP]: 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }[type]
    if (!extension || !await verifierBrouillonLocal(stockage,options)) return null
    const qualification = await qualifier(octets, type === PDF ? 'pdf' : 'visuel')
    const sources = [{ ...qualification,id:fileId,nom:nomOriginal ?? 'document.' + extension,octets }]
    const selection = qualification.derives.map(({ numero })=>({ fichier:fileId,numero }))
    return rattacherRendusLocaux(stockage,options,{ sources,selection,annexes:[], conserverNoms: Boolean(nomOriginal) })
  }
}
