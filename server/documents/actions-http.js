import { alertePublicationRefusee, collecterAlertesDocumentaires } from './alertes.js'
import { lireCatalogueOrigine } from './stockage.js'
import { ErreurDocumentaire } from './catalogue.js'
import { executerIntention } from './operations.js'
import { uuidValide } from './referentiel.js'

const MAX_CORPS = 4096
const ACTIONS = new Set(['publier', 'retirer', 'retirer_urgence', 'annuler_programmation', 'abandonner_brouillon', 'mettre_corbeille', 'restaurer', 'recuperer_version', 'confirmer_validite', 'supprimer_definitivement'])
const STATUTS = new Map([
  ['DOCUMENT_INDISPONIBLE', 404], ['CONFLIT_VERSION', 409], ['CONFLIT_CATALOGUE', 409],
  ['CLE_OPERATION_DEJA_UTILISEE', 409], ['INTENTION_EXPIREE', 409], ['CORBEILLE_EXPIREE', 409],
  ['PROGRAMMATION_A_CONFIRMER', 409], ['PROGRAMMATION_ABSENTE', 409], ['BROUILLON_A_CONSERVER', 409],
  ['VISUEL_PUBLIC_REQUIS', 422], ['DESTINATION_PUBLIQUE_REQUISE', 422], ['DATES_PUBLICATION_INVALIDES', 400], ['AUCUN_FICHIER_VALIDE', 400], ['ALTERNATIVE_IMAGE_REQUISE', 400],
  ['VERSION_INDISPONIBLE', 404], ['BROUILLON_A_CONFIRMER', 409],
  ['DOCUMENT_PERMANENT_PROTEGE', 422], ['INTENTION_INVALIDE', 400], ['DOCUMENT_ACTIF', 409],
  ['ECRITURE_A_RECONCILIER', 503]
])

const json = (statut, corps) => Response.json(corps, { status: statut, headers: { 'Cache-Control': 'no-store' } })

async function lireCommande(request) {
  const lecteur = request.body?.getReader()
  if (!lecteur) return null
  const decodeur = new TextDecoder('utf-8', { fatal: true })
  let taille = 0
  let texte = ''
  try {
    for (;;) {
      const { done, value } = await lecteur.read()
      if (done) break
      taille += value.byteLength
      if (taille > MAX_CORPS) {
        await lecteur.cancel().catch(() => {})
        throw new ErreurDocumentaire('CORPS_TROP_VOLUMINEUX')
      }
      texte += decodeur.decode(value, { stream: true })
    }
    const commande = JSON.parse(texte + decodeur.decode())
    if (!commande || !ACTIONS.has(commande.action) || !uuidValide(commande.documentId) ||
        !Number.isSafeInteger(commande.version) || commande.version < 1) return null
    const champs = ['action', 'documentId', 'version']
    if (commande.action === 'publier') champs.push('startAt', 'endAt', 'remplacerProgrammation')
    if (commande.action === 'retirer') champs.push('debutPublication')
    if (['supprimer_definitivement', 'retirer_urgence'].includes(commande.action)) champs.push('confirmer')
    if (commande.action === 'recuperer_version') champs.push('versionSource', 'remplacerBrouillon')
    if (['restaurer', 'supprimer_definitivement'].includes(commande.action)) champs.push('versionCorbeille')
    return Object.keys(commande).every(champ => champs.includes(champ)) ? commande : null
  } catch (erreur) {
    if (erreur instanceof ErreurDocumentaire) throw erreur
    return null
  } finally { lecteur.releaseLock() }
}

// Le montage Vercel et la fabrique de stockage sont absents des routes publiques.
export function creerPointEntreeActionsDocuments({ origine, lireContexte, ouvrirStockage, exigerVisuel = false, horloge = () => new Date().toISOString() }) {
  return async request => {
    const url = new URL(request.url)
    if (url.origin !== origine || url.pathname !== '/api/admin/documents/actions' || url.search) return json(404, { erreur: 'INTROUVABLE' })
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } })
    if (request.headers.get('origin') !== origine || request.headers.get('sec-fetch-site') === 'cross-site') {
      return json(403, { erreur: 'ORIGINE_REFUSEE' })
    }
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return json(415, { erreur: 'TYPE_INATTENDU' })
    }
    const operationId = request.headers.get('idempotency-key')
    if (!uuidValide(operationId)) return json(400, { erreur: 'INTENTION_INVALIDE' })
    try {
      const commande = await lireCommande(request)
      if (!commande) return json(400, { erreur: 'INTENTION_INVALIDE' })
      const contexte = await lireContexte(request.headers)
      if (!contexte) return json(403, { erreur: 'ACCES_REFUSE' })
      const stockage = await ouvrirStockage()
      try {
        const resultat = await executerIntention(stockage, {
          ...contexte, commande, operationId, maintenant: horloge(), exigerVisuel
        })
        return json(200, resultat)
      } catch (echec) {
        if (echec instanceof ErreurDocumentaire && echec.code === 'DOCUMENT_INDISPONIBLE' &&
            commande.action === 'supprimer_definitivement' && contexte.confirmationDocumentNecessaire) {
          const { catalogue } = await lireCatalogueOrigine(stockage)
          const document = catalogue.documents[commande.documentId]
          const element = commande.versionCorbeille ? document?.anciennesVersions?.some(
            version => version.corbeille && version.id === commande.versionCorbeille) : document?.trash
          if (element && document.version === commande.version &&
            await contexte.confirmationDocumentNecessaire({ categorie:document.category, slot:document.slot })) {
            return json(403, { erreur:'PREUVE_COMPTE_ANCIENNE' })
          }
        }
        if (echec instanceof ErreurDocumentaire && ['VISUEL_PUBLIC_REQUIS', 'DESTINATION_PUBLIQUE_REQUISE'].includes(echec.code)) {
          // Un refus métier confirmé peut être signalé, sans confondre une réponse réseau perdue avec un échec.
          try {
            const { catalogue } = await lireCatalogueOrigine(stockage)
            const categorie = catalogue.documents[commande.documentId]?.category
            if (categorie && await contexte.autoriser({ categorie, action:'publier', documentId:commande.documentId })) {
              const maintenant = horloge()
              await collecterAlertesDocumentaires(stockage, maintenant, [
                alertePublicationRefusee({ documentId:commande.documentId, categorie, operationId, maintenant })
              ])
            }
          } catch {
            // Le refus initial reste la réponse même si le journal de notifications est momentanément indisponible.
          }
        }
        throw echec
      }
    } catch (erreur) {
      if (erreur instanceof ErreurDocumentaire && erreur.code === 'CORPS_TROP_VOLUMINEUX') return json(413, { erreur: erreur.code })
      const statut = erreur instanceof ErreurDocumentaire && STATUTS.get(erreur.code)
      return statut ? json(statut, { erreur: erreur.code }) : json(503, { erreur: 'SERVICE_INDISPONIBLE' })
    }
  }
}
