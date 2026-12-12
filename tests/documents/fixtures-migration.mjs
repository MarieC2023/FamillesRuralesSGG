import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { catalogueVide } from '../../server/documents/catalogue.js'
import { cheminFichier } from '../../server/documents/referentiel.js'
import { acteur, id, maintenant, veille } from './fixtures.mjs'

export const publieLe = '2026-12-10T12:00:00Z'
export const expireLe = '2026-12-11T12:00:00Z'

export const contratsMigration = [
  ['restauration.menus', null, 'Menu synthétique', true],
  ['restauration.allergenes', null, 'Allergènes synthétiques', true],
  ['restauration.fermetures', null, 'Fermeture synthétique', true],
  ['restauration.vacances', null, 'Vacances de restauration synthétiques', false],
  ['loisirs.mercredis', null, 'Planning des mercredis A', true],
  ['loisirs.mercredis', null, 'Planning des mercredis B', true],
  ['loisirs.ouvertures', null, 'Dates de loisirs synthétiques', true],
  ['loisirs.vacances', null, 'Planning vacances synthétique', true],
  ['loisirs.camps', null, 'Séjour synthétique', false],
  ...['bulletin-cantine', 'coupon-inscription', 'dossier-inscription', 'droit-image', 'fiche-sanitaire',
    'formulaire-adhesion', 'regles-vie', 'reglement-restauration', 'reglement-centre']
    .map(emplacement => ['administratif', emplacement, 'Modèle vierge synthétique ' + emplacement, true])
]

// PDF minimal constitué de zéro donnée personnelle avec une table de références calculée.
export function pdfVierge(revision = 1) {
  const objets = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << >> >>'
  ]
  let source = '%PDF-1.4\n% fixture ' + revision + '\n'
  const positions = objets.map((objet, index) => {
    const position = source.length
    source += (index + 1) + ' 0 obj\n' + objet + '\nendobj\n'
    return position
  })
  const xref = source.length
  source += 'xref\n0 4\n0000000000 65535 f \n'
  source += positions.map(position => String(position).padStart(10, '0') + ' 00000 n \n').join('')
  source += 'trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n' + xref + '\n%%EOF\n'
  return Buffer.from(source, 'ascii')
}

const miniature = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPQqNgCAAIgAVWpMoadAAAAAElFTkSuQmCC', 'base64')

export function preparerMigrationSynthetique() {
  const catalogue = catalogueVide(maintenant)
  const octets = new Map()
  for (const [index, [category, slot, title, publique]] of contratsMigration.entries()) {
    const documentId = id(index + 1)
    const fileId = id(index + 201)
    const donnees = slot ? pdfVierge() : Buffer.from(miniature)
    const startAt = category === 'restauration.fermetures' ? publieLe : veille
    const endAt = category === 'restauration.fermetures' ? expireLe : null
    const contenu = { title, altText: slot ? null : 'Dates et activité de démonstration', fileId }
    const pathname = cheminFichier(documentId, fileId)
    catalogue.documents[documentId] = {
      category, slot, version: 1, manualRank: category === 'loisirs.mercredis' ? 5 - index : null,
      draft: publique ? null : contenu, current: publique && startAt === veille ? { ...contenu, startAt, endAt } : null,
      next: publique && startAt !== veille ? { ...contenu, startAt, endAt } : null,
      withdrawnAt: null, trash: null, createdBy: acteur, updatedBy: acteur, createdAt: veille, updatedAt: veille
    }
    catalogue.files[fileId] = {
      documentId, pathname, mediaType: slot ? 'application/pdf' : 'image/png', sizeBytes: donnees.length,
      sha256: createHash('sha256').update(donnees).digest('hex'), etag: '"fixture-' + index + '"',
      createdAt: veille
    }
    octets.set(pathname, donnees)
  }
  return { catalogue, octets }
}
