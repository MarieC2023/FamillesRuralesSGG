import assert from 'node:assert/strict'
import { catalogueVide, ErreurDocumentaire } from '../../server/documents/catalogue.js'
import { cheminFichier } from '../../server/documents/referentiel.js'

export const maintenant = '2026-12-09T12:00:00Z'
export const veille = '2026-12-08T12:00:00Z'
export const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
export const acteur = id(999)
export const meta = { mediaType: 'application/pdf', sizeBytes: 120, sha256: 'a'.repeat(64), etag: '"fixture-1"', createdAt: veille }

export function documentaire({ nombre = 1 } = {}) {
  const catalogue = catalogueVide(maintenant)
  for (let i = 1; i <= nombre; i++) {
    const documentId = id(i)
    const fileId = id(100 + i)
    catalogue.documents[documentId] = {
      category: 'restauration.menus', slot: null, version: 1, manualRank: null, draft: null, next: null,
      current: { title: 'Menu fictif ' + i, altText: null, fileId, startAt: veille, endAt: null },
      withdrawnAt: null, trash: null, createdBy: acteur, updatedBy: acteur, createdAt: veille, updatedAt: veille
    }
    catalogue.files[fileId] = { ...meta, documentId, pathname: cheminFichier(documentId, fileId) }
  }
  return catalogue
}

export function portMemoire(initial = catalogueVide(maintenant), objets = []) {
  let catalogue = structuredClone(initial)
  let version = 0
  let panne
  const fichiers = new Map(objets.map(objet => [objet.pathname, objet]))
  const traces = []
  return {
    traces,
    lireEtat: () => structuredClone(catalogue),
    injecter: type => { panne = type },
    async lireCatalogue({ origine }) {
      assert.equal(origine, true)
      traces.push('lecture-origine')
      return { catalogue: structuredClone(catalogue), etag: String(version) }
    },
    async ecrireCatalogue(copie, { ifMatch }) {
      traces.push('ecriture-conditionnelle')
      if (ifMatch !== String(version)) throw new ErreurDocumentaire('ETAG_CONFLIT')
      if (panne === 'avant') {
        panne = null
        throw new ErreurDocumentaire('ECRITURE_INCERTAINE')
      }
      catalogue = structuredClone(copie)
      version++
      if (panne === 'apres') {
        panne = null
        throw new ErreurDocumentaire('ECRITURE_INCERTAINE')
      }
    },
    async listerFichiers({ prefixe, curseur, limite }) {
      assert.equal(prefixe, 'fichiers/')
      traces.push('liste-page')
      if (curseur === 'expire') throw new ErreurDocumentaire('CURSEUR_INVALIDE')
      const restants = [...fichiers.keys()].filter(chemin => chemin.startsWith(prefixe) &&
        (curseur === null || chemin > curseur)).sort()
      const portion = restants.slice(0, limite)
      return { objets: portion.map(chemin => structuredClone(fichiers.get(chemin))),
        suivant: restants.length > limite ? portion.at(-1) : null }
    },
    async supprimerFichier(pathname, { ifMatch }) {
      traces.push('suppression-conditionnelle')
      const objet = fichiers.get(pathname)
      if (!objet) return { etat: 'deja_absent' }
      if (objet.etag !== ifMatch) throw new ErreurDocumentaire('OBJET_MODIFIE')
      fichiers.delete(pathname)
      return { etat: 'supprime' }
    }
  }
}
