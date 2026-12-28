import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { ouvrirQualificationPdfLinuxPourFixtures } from '../../server/vercel/qualification-pdf-linux.js'
import { analyserPdfLinux } from '../../scripts/documents/qualifier-pdf-linux.mjs'

const fichiers = () => readdir(tmpdir()).then(noms => noms.filter(nom => nom.startsWith('fr-mesure-pdf-')).sort())
const empreinte = async chemin => createHash('sha256').update(await readFile(chemin)).digest('hex')
const avant = await fichiers()
const corpus = [
  ['/corpus/recette-allergenes-deux-pages.pdf', 2],
  ['/source/public/docs/DossierInscription.pdf', 2],
  ['/source/public/docs/BulletinInscriptionCantine.pdf', 1],
  ['/corpus/recette-deux-pages.pdf', 0]
]
for (const [chemin, pages] of corpus) {
  const sha = await empreinte(chemin)
  try {
    const traiter = () => analyserPdfLinux(chemin, { profilComposition: true, retournerDerives: true, bornerProcessus: true })
    if (!pages) {
      await assert.rejects(traiter, /BUDGET_OBJETS/)
    } else {
      const resultat = await traiter()
      assert.equal(resultat.nombrePages, pages)
      assert.equal(resultat.derives.length, pages)
      assert(resultat.derives.every(image => image.octets.subarray(8, 12).toString('ascii') === 'WEBP'))
    }
    console.log(JSON.stringify({ document: chemin.split('/').at(-1), pages, originalInchange: true }))
  } finally { assert.equal(await empreinte(chemin), sha) }
}
assert.deepEqual(await fichiers(), avant)

const dossier = '/tmp/runtime/pdf/paquet'
const cheminManifeste = '/tmp/runtime/pdf/manifeste.json'
const config = { dossier, cheminManifeste, bornerProcessus: true }
await assert.rejects(ouvrirQualificationPdfLinuxPourFixtures({ ...config, sha256Manifeste: 'a'.repeat(64) }),
  /MANIFESTE_PDF_DIVERGENT/)
const moteur = await ouvrirQualificationPdfLinuxPourFixtures({
  ...config, sha256Manifeste: await empreinte(cheminManifeste)
})
const annexe = await readFile(dossier + '/fixtures/annexe-synthetique.pdf')
const rendu = await moteur(await readFile(dossier + '/fixtures/pages-distinctes.pdf'), 'pdf')
assert.deepEqual(rendu.derives.map(({ numero }) => numero), [1, 2, 3, 4])
assert.equal(new Set(rendu.derives.map(({ octets }) => createHash('sha256').update(octets).digest('hex'))).size, 4)
assert.equal((await moteur.validerFichier(annexe)).nombrePages, 1)
const alteree = Buffer.from(annexe)
alteree[20] ^= 1
await assert.rejects(moteur(alteree), /FIXTURE_PREVIEW_REFUSEE/)
assert.deepEqual(await fichiers(), avant)
console.log('COMPOSITION_OK 4 apercus distincts, annexe valide, refus hors fixture')
