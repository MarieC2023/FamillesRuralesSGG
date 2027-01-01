import { createHash } from 'node:crypto'
import { ErreurDocumentaire } from '../documents/catalogue.js'

const pdf = 'application/pdf'
const webp = 'image/webp'
const fichiers = [
  { taille: 358, type: pdf, nombrePages: 1, sha256: 'f7a728fb0d39b4bccbc4c4c92dffea66a489ca40ecb81182c9af748c4c211623' },
  { taille: 5001362, type: pdf, nombrePages: 4, sha256: '643427d9d0fac0d42d1055d01bf31535e25b99c1a425b821f998219a3be11680' },
  { taille: 58, type: webp, numero: 1, sha256: '9a98df19583d2ca68a0dbfc36a4a227f800cbc8763694de744114c8d7bc6cdbb' },
  { taille: 58, type: webp, numero: 2, sha256: '8550a80ddf7cb7cabed8036ef7f765fef604d841020afbfde51c2c887e49a488' },
  { taille: 60, type: webp, numero: 3, sha256: '21476d833ddbc51e09c779242cefc3af50af7082f51be3afc885462ab13ccc90' },
  { taille: 60, type: webp, numero: 4, sha256: 'dde7392cb93cc15cbb521099df57b1a01f248cf98a51a9c330902993cbd75cd7' }
]
const empreintes = new Map(fichiers.map(fichier => [fichier.sha256, fichier]))

function accepterReservation(direct) {
  const fichier = empreintes.get(direct?.sha256)
  return fichier && fichier.taille === direct.sizeBytes && fichier.type === direct.mediaType
}

function validerContenu(octets, { mediaType }) {
  const sha256 = createHash('sha256').update(octets).digest('hex')
  if (!accepterReservation({ sha256, mediaType, sizeBytes: octets.length })) {
    throw new ErreurDocumentaire('FICHIER_QUALIFICATION_REFUSE')
  }
  const { nombrePages } = empreintes.get(sha256)
  return { mediaType, nombrePages, preuve: sha256 }
}

export const portsBlobQualification = Object.freeze({
  depotsDirects: Object.freeze({
    // La Preview reste protégée. La réception éventuelle se vérifie par
    // relecture de l'objet à l'origine, sans callback externe.
    notifications: false,
    plafonds: Object.freeze({
      fichiers: 2,
      fichiersDirects: 6,
      octetsDossier: fichiers.reduce((total, { taille }) => total + taille, 0),
      octetsParType: Object.freeze({ [pdf]: fichiers[1].taille, [webp]: 60 })
    }),
    accepterReservation,
    validerContenu,
    verifierCorrespondance({ numero, original, derive }) {
      return original === fichiers[1].sha256 && empreintes.get(derive)?.numero === numero
    }
  })
})