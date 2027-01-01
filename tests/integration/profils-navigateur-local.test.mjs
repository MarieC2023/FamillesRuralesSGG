import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { lstat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { profilNavigateur } from './profils-navigateur-local.mjs'

test('le nettoyage automatique est limité aux deux profils réellement créés par la campagne', async t => {
  const operations = []
  const contexte = { after: operation => operations.push(operation) }
  const a = await profilNavigateur(contexte)
  const b = await profilNavigateur(contexte)
  assert.equal(dirname(a.dossier), dirname(b.dossier))
  assert.notEqual(a.dossier, b.dossier)
  await writeFile(join(b.dossier, 'fixture.txt'), 'synthétique')
  const enfant = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { windowsHide: true })
  a.suivreProcessus(enfant)
  await operations[0]()
  assert(enfant.signalCode || enfant.exitCode !== null)
  await assert.rejects(lstat(a.dossier), { code: 'ENOENT' })
  assert((await lstat(b.dossier)).isDirectory())
  await operations[1]()
  await assert.rejects(lstat(b.dossier), { code: 'ENOENT' })
  assert((await lstat(dirname(a.dossier))).isDirectory())
  t.diagnostic('Aucun profil historique n’est parcouru par le gestionnaire.')
})
