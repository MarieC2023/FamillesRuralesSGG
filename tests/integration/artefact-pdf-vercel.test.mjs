import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { verifierArtefactPdfVercel } from '../../scripts/documents/verifier-artefact-pdf-vercel.mjs'

test('le paquet PDF refuse un fichier modifié, un fichier imprévu et un poids excessif', async t => {
  const dossier = await mkdtemp(join(tmpdir(), 'fixture-pdf-manifeste-'))
  t.after(() => rm(dossier, { recursive: true, force: true }))
  const fichiers = ['bin/qpdf', 'bin/pdfinfo', 'bin/pdftocairo', 'bin/cwebp',
    'fixtures/annexe-synthetique.pdf', 'fixtures/pages-distinctes.pdf', 'fixtures/programme-synthetique-152.pdf',
    'notices/fixture.txt']
  const manifeste = []
  for (const chemin of fichiers) {
    await mkdir(dirname(join(dossier, chemin)), { recursive: true })
    await writeFile(join(dossier, chemin), chemin)
    manifeste.push({ chemin, octets: chemin.length, sha256: createHash('sha256').update(chemin).digest('hex') })
  }
  assert.equal((await verifierArtefactPdfVercel(dossier, manifeste, 1024)).fichiers, fichiers.length)
  await assert.rejects(verifierArtefactPdfVercel(dossier, manifeste, 1), /BUDGET_ARTEFACT/)
  await writeFile(join(dossier, 'bin/qpdf'), 'bin/QPDF')
  await assert.rejects(verifierArtefactPdfVercel(dossier, manifeste, 1024), /EMPREINTE_REFUSEE/)
  await writeFile(join(dossier, 'imprevu'), '')
  await assert.rejects(verifierArtefactPdfVercel(dossier, manifeste, 1024), /INVENTAIRE_REFUSE/)
})
