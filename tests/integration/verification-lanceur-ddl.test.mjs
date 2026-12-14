import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'

test('CMD transmet les deux saisies masquées mais refuse un accès pooler avant tout contact', {
  timeout: 15_000, skip: process.platform !== 'win32'
}, () => {
  const script = fileURLToPath(new URL('../../scripts/recette/lancer-ddl-neon-b.ps1', import.meta.url))
  const autorite = 'postgresql://neondb_owner:synthetique@' + cibleNeonB.direct + '/neondb?sslmode=verify-full&channel_binding=require'
  const migration = 'postgresql://fr_recette_migration:synthetique@' + cibleNeonB.pooler + '/neondb?sslmode=verify-full&channel_binding=require'
  const ps = [
    '$global:indiceDdl = 0',
    'function Read-Host {',
    'param([string]$Prompt,[switch]$AsSecureString)',
    "$role = @('neondb_owner direct','fr_recette_migration direct')[$global:indiceDdl]",
    "if (-not $AsSecureString -or $Prompt -notlike '*clic droit*' -or $Prompt -notlike ('*'+$role+'*')) { throw 'INVITE_INATTENDUE' }",
    "$uri = @('" + autorite + "','" + migration + "')[$global:indiceDdl++]",
    'ConvertTo-SecureString $uri -AsPlainText -Force',
    '}',
    "& '" + script + "' -AdminPlusApprouve -JournalApprouve"
  ].join('\n')
  const resultat = spawnSync('cmd.exe', ['/d', '/c', 'powershell.exe', '-NoProfile', '-EncodedCommand',
    Buffer.from(ps, 'utf16le').toString('base64')], { cwd: process.env.WINDIR, encoding: 'utf8', timeout: 12_000 })
  const sorties = resultat.stdout + resultat.stderr
  assert.equal(resultat.status, 1)
  assert(sorties.includes('INVENTAIRE EMPREINTES_OK_HORS_RESEAU'))
  assert(sorties.includes('PREFLIGHT_URI ARRET_EXPURGE dernier_commit=AUCUN'))
  assert(!sorties.includes('CONNEXION_TLS_PLUS'))
  assert(!sorties.includes('synthetique'))
})
