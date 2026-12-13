import { convertirPages } from '../../../shared/conversion-documentaire.js'

const PDF = 'application/pdf'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const typesVisuels = new Set([PDF, 'image/jpeg', 'image/png', 'image/webp'])

async function decrire(fichier) {
  const sha256 = await crypto.subtle.digest('SHA-256', await fichier.arrayBuffer())
  return { mediaType: fichier.type, sizeBytes: fichier.size,
    sha256: Array.from(new Uint8Array(sha256), octet => octet.toString(16).padStart(2, '0')).join('') }
}

// Une composition préparée reste liée au brouillon et à sa révision. La publication est une action distincte.
export async function preparerDepotDossier({ document, pages, annexes, profil }, {
  source, ouvrir, transferer, signal, plafonds, limitesConversion
}) {
  if (!document.id || !Number.isSafeInteger(document.version) || document.slot ||
      !pages.length || pages.length > plafonds.fichiersDirects ||
      !pages.every(({ fichier, numero }) => typesVisuels.has(fichier.type) && Number.isSafeInteger(numero) &&
        numero >= 1 && numero <= (fichier.type === PDF ? plafonds.pagesPdf : 1)) ||
      !annexes.every(fichier => [PDF, DOCX].includes(fichier.type))) throw Error('SELECTION_INVALIDE')

  const fichiers = new Set([...pages.map(({ fichier }) => fichier), ...annexes])
  if (fichiers.size > plafonds.fichiers || ![...fichiers].every(fichier => fichier.size > 0 &&
      fichier.size <= plafonds.octetsParType[fichier.type])) throw Error('TAILLE_DOSSIER_INVALIDE')

  const originaux = new Map()
  const parContenu = new Map()
  const objets = new Map()
  let total = 0

  function ajouterObjet(fichier, meta) {
    total += meta.sizeBytes
    if (total > plafonds.octetsDossier || objets.size >= plafonds.fichiersDirects) throw Error('TAILLE_DOSSIER_INVALIDE')
    const operation = source.creerOperation(document)
    objets.set(operation.fileId, { fichier, meta, operation })
    return operation.fileId
  }

  for (const fichier of fichiers) {
    signal.throwIfAborted()
    const meta = await decrire(fichier)
    const cle = meta.mediaType + '/' + meta.sha256
    if (!parContenu.has(cle)) parContenu.set(cle, { id: ajouterObjet(fichier, meta), fichier })
    originaux.set(fichier, parContenu.get(cle))
  }

  const selection = pages.map(({ fichier, numero }) => ({ fichier: originaux.get(fichier).fichier, numero }))
  if (new Set(selection.map(({ fichier, numero }) => originaux.get(fichier).id + '/' + numero)).size !== pages.length) {
    throw Error('PAGE_DOSSIER_INVALIDE')
  }
  const pagesPreparees = await convertirPages(selection, profil, { ouvrir, signal, limites: limitesConversion })
  const references = []
  for (const { fichier, numero, blob } of pagesPreparees) {
    signal.throwIfAborted()
    if (blob.size > plafonds.octetsParType[blob.type]) throw Error('TAILLE_DOSSIER_INVALIDE')
    const meta = await decrire(blob)
    const original = originaux.get(fichier).id
    const identique = objets.get(original).meta.mediaType === meta.mediaType && objets.get(original).meta.sha256 === meta.sha256
    references.push({ fichier: original, numero, apercu: identique ? original : ajouterObjet(blob, meta) })
  }
  const commande = {
    sources: [...parContenu.values()].map(({ id, fichier }) => ({ id, nom: fichier.name })),
    pages: references,
    annexes: [...new Set(annexes.map(fichier => originaux.get(fichier).id))],
    originauxPublics: []
  }
  const operationFinale = source.creerOperation(document)
  const cible = { id: document.id, category: document.category, version: document.version }
  let etat = 'prepare'

  async function envoyer(signalDepot) {
    signalDepot.throwIfAborted()
    if (etat === 'en_cours' || etat === 'interrompu' || etat === 'termine') throw Error('DEPOT_NON_REJOUABLE')
    if (etat === 'prepare') {
      etat = 'en_cours'
      try {
        for (const { fichier, meta, operation } of objets.values()) {
          signalDepot.throwIfAborted()
          const reservation = await source.reserverDepotDirect(cible, meta, operation)
          signalDepot.throwIfAborted()
          await transferer(reservation, fichier, signalDepot)
        }
      } catch (echec) {
        etat = 'interrompu'
        throw echec
      }
    }
    etat = 'en_cours'
    try {
      signalDepot.throwIfAborted()
      const resultat = await source.finaliserDepotDirect(cible, commande, operationFinale)
      etat = 'termine'
      return resultat
    } catch (echec) {
      etat = 'a_reconcilier'
      throw echec
    }
  }

  return { pages: pagesPreparees.map(({ blob }) => blob), envoyer }
}
