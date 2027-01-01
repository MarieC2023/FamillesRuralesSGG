import { spawnSync } from 'node:child_process'
import { lstatSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { racineTemporaireQualification } from './qualification-temporaire.mjs'

const cwd = fileURLToPath(new URL('../..', import.meta.url))
const racine = racineTemporaireQualification()
const dist = mkdtempSync(join(racine, 'fr-suite-build-'))
const env = { ...process.env, TEMP: racine, TMP: racine, TMPDIR: racine, FR_CANDIDAT_DIST: dist }
const commandes = [
  ['scripts/recette/preparer-environnement-qualification.mjs'],
  ['node_modules/vite/bin/vite.js', 'build', '--configLoader', 'runner', '--outDir', dist],
  ['scripts/recette/verifier-build.mjs', dist],
  ['--test', '--test-concurrency=2', 'tests/**/*.test.mjs'],
]
let nettoye = false
try {
  for (const args of commandes) {
    const enfant = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' })
    if (enfant.error) throw enfant.error
    if (enfant.status !== 0) {
      process.exitCode = enfant.status ?? 1
      break
    }
  }
  if (!process.exitCode) {
    if (dirname(dist) !== racine || !/^fr-suite-build-[a-zA-Z0-9]+$/.test(basename(dist)) ||
        lstatSync(dist).isSymbolicLink() || realpathSync(dist) !== dist) {
      throw new Error('Identité du build temporaire différente, artefact conservé')
    }
    rmSync(dist, { recursive: true })
    nettoye = true
  }
} finally {
  if (!nettoye) console.log('Build de qualification conservé pour diagnostic dans %s', dist)
}
