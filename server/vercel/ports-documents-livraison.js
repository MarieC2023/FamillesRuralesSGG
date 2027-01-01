import { createHash } from 'node:crypto'
import { ErreurDocumentaire } from '../documents/catalogue.js'
import { OCTETS_MAX, OCTETS_MAX_PDF_COMPOSITION, TYPES_FICHIER, TYPE_DOCX } from '../documents/referentiel.js'
import { creerAdmissionPdfLivraison } from './admission-pdf-livraison.js'
import { empreinteManifestePdf } from './paquet-qualification-pdf.js'
import { preparerPortsPdfPreview } from './pdf-preview.js'
import { creerWorkerDocumentsLivraison } from './worker-documents-livraison.js'

const empreinte = octets => createHash('sha256').update(octets).digest('hex')
const plafonds = Object.freeze({
  fichiers: 6, fichiersDirects: 20, pagesPdf: 4, octetsDossier: 24_000_000,
  octetsParType: Object.freeze(Object.fromEntries([...TYPES_FICHIER, TYPE_DOCX].map(type =>
    [type, type === 'application/pdf' ? OCTETS_MAX_PDF_COMPOSITION : OCTETS_MAX])))
})

export function preparerPortsDocumentsLivraison({ env, cible, postgres, ouvrirPoolGel }) {
  let admission
  const lancer = creerWorkerDocumentsLivraison(async (court, executer) => {
    admission ??= creerAdmissionPdfLivraison({ pool: ouvrirPoolGel(), deploiement: env.VERCEL_DEPLOYMENT_ID })
    try {
      return await admission(court, executer)
    } catch (erreur) {
      if (erreur instanceof ErreurDocumentaire) throw erreur
      if (erreur.message === 'ADMISSION_PDF_REFUSEE') throw new ErreurDocumentaire('PLAFOND_DEPOTS_ATTEINT')
      throw new ErreurDocumentaire('VALIDATEUR_NON_QUALIFIE')
    }
  })
  const validerFichier = async (octets, mediaType) => {
    const resultat = await lancer(octets, 'validation')
    if (mediaType && mediaType !== resultat.type) throw new ErreurDocumentaire('TYPE_FICHIER_INVALIDE')
    return {
      octets, mediaType: resultat.type, nombrePages: resultat.nombrePages,
      preuve: { pages: resultat.derives.map(({ octets: image }) => empreinte(image)),
        image: resultat.empreinteImage, fichier: resultat.sha256 }
    }
  }
  const qualifierPdf = Object.assign(lancer, {
    profilRendu: empreinte('pdf-livraison-v1/' + empreinteManifestePdf),
    validerFichier
  })
  const documents = {
    ...preparerPortsPdfPreview({ env, cible, postgres, qualifierPdf }),
    optimiserPortrait: async (octets, mediaType) => {
      const resultat = await lancer(octets, 'portrait')
      if (resultat.type !== mediaType || resultat.derives.length !== 1) throw new ErreurDocumentaire('TYPE_FICHIER_INVALIDE')
      return resultat.derives[0].octets
    },
    depotsDirects: {
      notifications: false, composition: true, plafonds,
      validerContenu: (octets, { mediaType }) => validerFichier(octets, mediaType),
      verifierCorrespondance({ numero, original, derive }) {
        return typeof derive?.fichier === 'string' && original?.pages?.[numero - 1] === derive.fichier ||
          numero === 1 && typeof original?.image === 'string' && original.image === derive?.image
      }
    },
  }
  return { documents, mesurerCourt: () => lancer(undefined, 'court') }
}
