import assert from 'node:assert/strict'
import { fork, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'

const fictif = 'acces-entierement-fictif-qualification'
const uri = (role,hote) => 'postgresql://' + role + ':' + fictif + '@' + hote +
  '/neondb?sslmode=verify-full&channel_binding=require'

test('le processus de nettoyage exige le rôle migration direct, y compris via IPC', { timeout:15_000 }, async t => {
  const script = fileURLToPath(new URL('../../scripts/recette/qualifier-auth-neon-b.mjs',import.meta.url))
  const enfant = fork(script,['--nettoyage-ipc'],{ stdio:['ignore','pipe','pipe','ipc'],execArgv:[] })
  t.after(() => { if (enfant.connected) enfant.disconnect() })
  const message = once(enfant,'message')
  enfant.send({ action:'ouvrir',valeur:uri('fr_recette_service',cibleNeonB.pooler) })
  const [reponse] = await message
  assert.deepEqual(reponse,{ ok:false,statut:'ECHEC_PROPRIETAIRE' })
  assert(!JSON.stringify(reponse).includes(fictif))
})

test('CMD vérifie les empreintes, demande les trois accès dans l’ordre et refuse une cible de nettoyage pooler', {
  timeout:30_000, skip:process.platform !== 'win32'
}, () => {
  const script = fileURLToPath(new URL('../../scripts/recette/lancer-auth-neon-b.ps1',import.meta.url))
  const ps = [
    '$global:compteurAuthNeonB = 0',
    'function Read-Host {',
    'param([string]$Prompt,[switch]$AsSecureString)',
    '$libelles = @("fr_recette_service direct","fr_recette_service pooler","fr_recette_migration direct")',
    '$libelle = $libelles[$global:compteurAuthNeonB]; $global:compteurAuthNeonB++',
    "if (-not $AsSecureString -or $Prompt -notlike '*clic droit*' -or $Prompt -notlike ('*'+$libelle+'*')) { throw 'INVITE_INATTENDUE' }",
    "$uri = @('" + uri('fr_recette_service',cibleNeonB.direct) + "','" + uri('fr_recette_service',cibleNeonB.pooler) +
      "','" + uri('fr_recette_migration',cibleNeonB.pooler) + "')[$global:compteurAuthNeonB - 1]",
    'ConvertTo-SecureString $uri -AsPlainText -Force',
    '}',
    "& '" + script + "' -ParcoursApprouve"
  ].join('\n')
  const resultat = spawnSync('cmd.exe',['/d','/c','powershell.exe','-NoProfile','-EncodedCommand',
    Buffer.from(ps,'utf16le').toString('base64')],{ cwd:process.env.WINDIR,encoding:'utf8',timeout:20_000 })
  assert.equal(resultat.status,1)
  assert(resultat.stdout.includes('INVENTAIRE OK_HORS_RESEAU'))
  assert(resultat.stdout.includes('PREFLIGHT_URI URI_REFUSEE'))
  assert(!resultat.stdout.includes('LECTURE_SEULE_OK'))
  assert(!(resultat.stdout+resultat.stderr).includes(fictif))
})
