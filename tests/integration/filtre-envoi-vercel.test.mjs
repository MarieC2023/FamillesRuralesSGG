import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { test } from 'node:test'
import ignore from 'ignore'

const filtre = ignore().add(readFileSync(new URL('../../.vercelignore', import.meta.url), 'utf8'))
const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'))

test('les racines envoyées restent traversables avec et sans barre oblique finale', () => {
  for (const dossier of ['api', 'config', 'db', 'public', 'qualification-input', 'scripts', 'server', 'shared', 'src']) {
    assert.equal(filtre.ignores(dossier), false, dossier)
    assert.equal(filtre.ignores(dossier + '/'), false, dossier + '/')
  }
  const route = 'api/[...route].js'
  for (const chemin of [route, 'vercel.json', 'package.json', 'package-lock.json',
    'qualification-input/paquet-webp160-qpdf-12.4.4-notices-local.tar.gz',
    'qualification-input/codecs-linux-x64.tar.gz', 'scripts/documents/inspecter-docx-local.py']) {
    assert.equal(filtre.ignores(chemin), false, chemin)
  }
  assert.ok(Object.keys(config.functions).some(motif => posix.matchesGlob(route, motif)))
})

test('le filtre maintient hors envoi les chemins privés et les dépendances installées', () => {
  for (const chemin of ['.git', '.vercel/project.json', '.env.local', 'backup/archive.tar.gz',
    'sauvegarde.sql', 'travail.tmp', 'src/.env', 'server/cle.pem', 'api/session.local',
    'scripts/.npmrc', 'server/node_modules/paquet/index.js', 'src/cle.key']) {
    assert.equal(filtre.ignores(chemin), true, chemin)
  }
})
