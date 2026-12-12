import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { test } from 'node:test'
import { TYPE_DOCX } from '../../server/documents/referentiel.js'
import { correspondanceRenduVerifie, creerValidateurDocumentaire } from '../../server/documents/validation-contenu.js'

const pdf = Buffer.from('%PDF-1.4\n%%EOF\n')
const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1])
const webp = Buffer.from('RIFF\x04\x00\x00\x00WEBP')
const empreinte = 'a'.repeat(64)
const limites = { pixels: 100, dimension: 10, pagesPdf: 2, octetsParType: {
  'application/pdf': 32, 'image/jpeg': 32, 'image/png': 32, 'image/webp': 32, [TYPE_DOCX]: 32
} }
const ports = {
  inspecterPdf: async () => ({ conforme: true, pages: 1 }),
  inspecterDocx: async () => false,
  decoderImage: async () => ({ mediaType: 'image/webp', largeur: 10, hauteur: 10, images: 1, empreinte })
}

test('la déclaration seule ne décide jamais de la signature, de la taille ni du contenu', async () => {
  assert.throws(() => creerValidateurDocumentaire({ ...ports, inspecterPdf: undefined }, limites),
    { code: 'VALIDATEUR_NON_CONFIGURE' })
  const valider = creerValidateurDocumentaire(ports, limites)
  await assert.rejects(valider(png, { mediaType: 'application/pdf' }), { code: 'TYPE_FICHIER_INVALIDE' })
  await assert.rejects(valider(png, { mediaType: 'image/png' }), { code: 'STRUCTURE_FICHIER_INVALIDE' })
  await assert.rejects(valider(Buffer.concat([pdf, Buffer.alloc(40)]), { mediaType: 'application/pdf' }),
    { code: 'TAILLE_FICHIER_INVALIDE' })
  await assert.rejects(valider(Buffer.from([80, 75, 3, 4]), { mediaType: TYPE_DOCX }), { code: 'STRUCTURE_FICHIER_INVALIDE' })
})

test('la preuve du rendu associe la bonne page, sa position et ses pixels recalculés', async () => {
  const brouillon = await creerValidateurDocumentaire(ports, limites)(pdf, { mediaType: 'application/pdf' })
  const image = await creerValidateurDocumentaire(ports, limites)(webp, { mediaType: 'image/webp' })
  assert.equal(correspondanceRenduVerifie({ original: brouillon.preuve, numero: 1, derive: image.preuve }), false)
  const valider = creerValidateurDocumentaire({
    ...ports, inspecterPdf: async () => ({ conforme: true, pages: 2, empreintes: [empreinte, 'b'.repeat(64)] })
  }, limites)
  const original = (await valider(pdf, { mediaType: 'application/pdf' })).preuve
  assert(correspondanceRenduVerifie({ original, numero: 1, derive: image.preuve }))
  assert(!correspondanceRenduVerifie({ original, numero: 2, derive: image.preuve }))
  assert(!correspondanceRenduVerifie({ original, numero: 0, derive: image.preuve }))
})

test('les plafonds s’appliquent aux dimensions décodées et au nombre de pages inspectées', async () => {
  const valider = creerValidateurDocumentaire({
    ...ports, inspecterPdf: async () => ({ conforme: true, pages: 3 }),
    decoderImage: async () => ({ ...await ports.decoderImage(), hauteur: 11 })
  }, limites)
  await assert.rejects(valider(pdf, { mediaType: 'application/pdf' }), { code: 'NOMBRE_PAGES_INVALIDE' })
  await assert.rejects(valider(webp, { mediaType: 'image/webp' }), { code: 'DIMENSIONS_FICHIER_INVALIDES' })
})
