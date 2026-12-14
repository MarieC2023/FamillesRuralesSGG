import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifierArtefactPdfVercel } from './verifier-artefact-pdf-vercel.mjs'

const [dossier, echantillon] = process.argv.slice(2)
const fixture = { distinct: 'pages-distinctes.pdf', volume: 'programme-synthetique-152.pdf' }[echantillon]
assert(process.platform === 'linux' && dossier && fixture)
const racine = resolve(dossier, 'paquet')
const provenance = JSON.parse(await readFile(join(dossier, 'provenance.json'), 'utf8'))
const manifeste = JSON.parse(await readFile(join(dossier, 'manifeste.json'), 'utf8'))
assert.equal(provenance.publication_autorisee, false)
const paquet = await verifierArtefactPdfVercel(racine, manifeste, 250 * 1024 * 1024)
const environnement = { PATH: join(racine, 'bin'), LD_LIBRARY_PATH: join(racine, 'lib'),
  FONTCONFIG_PATH: join(racine, 'etc', 'fonts'), LC_ALL: 'C' }
const script = fileURLToPath(new URL('../documents/qualifier-pdf-linux.mjs', import.meta.url))
const resultat = spawnSync(process.execPath, [script, join(racine, 'fixtures', fixture), '--fixture-preview'],
  { env: environnement, encoding: 'utf8', timeout: 55_000, maxBuffer: 16_384 })
if (resultat.status !== 0) {
  const code = resultat.stderr?.trim()
  console.error(/^[A-Z_]{1,60}$/.test(code ?? '') ? code : 'PAQUET_MESURE_ECHOUEE')
  process.exitCode = 1
} else {
  const mesures = JSON.parse(resultat.stdout)
  assert.equal(mesures.sorties.length, 4)
  if (echantillon === 'distinct') assert.equal(new Set(mesures.sorties.map(page => page.sha256)).size, 4)
  assert(mesures.picCgroupOctets > 0 && mesures.picCgroupOctets <= 512 * 1024 * 1024)
  console.log(JSON.stringify({ structureSeulement: provenance.structure_seulement, paquet, mesures }))
}
