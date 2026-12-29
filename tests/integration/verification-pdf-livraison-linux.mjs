import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { creerWorkerDocumentsLivraison } from '../../server/vercel/worker-documents-livraison.js'
import { docxSynthetique } from '../../server/vercel/codecs-qualification.js'
import { TYPE_DOCX } from '../../server/documents/referentiel.js'
import { racinePaquetPdfPreview } from '../../server/vercel/paquet-qualification-pdf.js'

let reservations = 0
let fins = 0
const lancer = creerWorkerDocumentsLivraison(async (court, executer) => {
  assert.equal(court, reservations === 0)
  reservations++
  return executer(() => { fins++ })
})
const court = await lancer(undefined, 'court')
assert.equal(court.nombrePages, 1)
assert.equal(court.derives.length, 1)
assert(Number.isFinite(court.mesures.totalMs))
const image = await lancer(court.derives[0].octets, 'portrait')
assert.equal(image.type, 'image/webp')
assert.equal(image.derives.length, 1)
const pdf = await readFile(join(racinePaquetPdfPreview, 'paquet', 'fixtures', 'pages-distinctes.pdf'))
const resultat = await lancer(pdf, 'visuel')
assert.equal(resultat.nombrePages, 4)
assert.equal(resultat.derives.length, 4)
assert(pdf.length > 4_500_000)
const annexe = await lancer(docxSynthetique, 'annexe')
assert.equal(annexe.type, TYPE_DOCX)
assert.equal(annexe.derives.length, 0)
await assert.rejects(() => lancer(Buffer.from('%PDF-1.6\nINVALIDE\n%%EOF\n'), 'pdf'), /STRUCTURE_FICHIER_INVALIDE/)
assert.equal(reservations, 5)
assert.equal(fins, 5)
assert(!(await readdir(tmpdir())).some(nom => nom.startsWith('peri-traitement-')))
console.log(JSON.stringify({ reservations, fins, pagesCourtes: court.nombrePages, pagesDossier: resultat.nombrePages,
  octetsDossier: pdf.length, courtMs: court.mesures.totalMs, dossierMs: resultat.mesures?.totalMs,
  picCgroupOctets: court.mesures.picCgroupOctets, annexeDocx: true, nettoyage: true }))
