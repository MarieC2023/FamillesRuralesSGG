import { spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../..', import.meta.url))
const dist = mkdtempSync(join(tmpdir(), 'fr-suite-build-'))
const env = { ...process.env, FR_CANDIDAT_DIST: dist }
const commandes = [
  ['node_modules/vite/bin/vite.js', 'build', '--configLoader', 'runner', '--outDir', dist],
  ['scripts/recette/verifier-build.mjs', dist],
  ['--test', '--test-concurrency=2', 'tests/**/*.test.mjs'],
]
for (const args of commandes) {
  const enfant = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' })
  if (enfant.error) throw enfant.error
  if (enfant.status !== 0) {
    process.exitCode = enfant.status ?? 1
    break
  }
}
