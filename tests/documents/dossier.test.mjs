import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preparerDossier } from '../../server/documents/dossier.js'
import { id } from './fixtures.mjs'

const pdf = 'application/pdf'
const docx = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const demande = {
  categorie: 'loisirs.vacances',
  fichiersVerifies: [
    { id: id(1), nom: 'Programme.PDF', mediaType: pdf, taille: 15_236_341, sha256: 'a'.repeat(64), nombrePages: 4 },
    { id: id(2), nom: 'Coupon.DOCX', mediaType: docx, taille: 45_209, sha256: 'b'.repeat(64), nombrePages: null }
  ],
  pages: [{ fichier: id(1), numero: 3 }, { fichier: id(1), numero: 1 }],
  annexes: [id(1), id(2)]
}
const options = {
  autoriser: async ({ categorie }) => categorie === 'loisirs.vacances',
  usages: { affichage: true, annexes: true, docx: true },
  plafonds: { fichiers: 20, pagesPdf: 30, octetsDossier: 60_000_000, octetsParType: { [pdf]: 30_000_000, [docx]: 20_000_000 } }
}

test('la préparation conserve un seul original pour pages ordonnées et téléchargement', async () => {
  const dossier = await preparerDossier(demande, options)
  assert.deepEqual(dossier.pages, demande.pages)
  assert.deepEqual(dossier.annexes, demande.annexes)
  assert.equal(dossier.originaux.length, 2)
  assert.equal(dossier.octetsOriginaux, 15_281_550)
  assert.equal((await preparerDossier({ ...demande, pages: [] }, options)).originaux[0].nombrePages, 4)
})

test('le serveur refuse les catégories hors droits, le DOCX en page et les références incohérentes', async () => {
  await assert.rejects(preparerDossier({ ...demande, categorie: 'restauration.menus' }, options),
    { code: 'DOCUMENT_INDISPONIBLE' })
  for (const pages of [
    [{ fichier: id(2), numero: 1 }], [{ fichier: id(1), numero: 5 }],
    [{ fichier: id(3), numero: 1 }], [demande.pages[0], demande.pages[0]]
  ]) await assert.rejects(preparerDossier({ ...demande, pages }, options), { code: 'PAGE_DOSSIER_INVALIDE' })
  await assert.rejects(preparerDossier(demande, { ...options, usages: { ...options.usages, docx: false } }),
    { code: 'ANNEXE_DOSSIER_INVALIDE' })
})

test('les plafonds portent sur le type réellement vérifié et les originaux plus les dérivés', async () => {
  const faux = { ...demande.fichiersVerifies[0], nom: 'Programme.DOCX' }
  await assert.rejects(preparerDossier({ ...demande, fichiersVerifies: [faux] }, options), { code: 'TYPE_FICHIER_INVALIDE' })
  await assert.rejects(preparerDossier(demande, { ...options, octetsDerives: 45_000_000 }), { code: 'TAILLE_DOSSIER_INVALIDE' })
})
