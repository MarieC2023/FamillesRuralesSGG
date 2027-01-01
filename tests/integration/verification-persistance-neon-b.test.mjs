import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'

const secret = 'fixture-cmd-persistance-expurgee'
const uri = (role,hote) => 'postgresql://' + role + ':' + secret + '@' + hote +
  '/neondb?sslmode=verify-full&channel_binding=require'

test('CMD exige la confirmation des rotations et refuse chaque mauvaise cible avant toute connexion', {
  timeout:30_000, skip:process.platform !== 'win32'
}, async t => {
  const script = fileURLToPath(new URL('../../scripts/recette/lancer-persistance-neon-b.ps1',import.meta.url))
  const cas = [
    { mode:'Initialiser', argument:'', libelles:['neondb_owner direct'],
      uris:[uri('neondb_owner',cibleNeonB.pooler)], attendu:'URI_AUTORITE_REFUSEE' },
    { mode:'Parcours', argument:'-RotationsConfirmees',
      libelles:['neondb_owner direct','fr_recette_preparation pooler','fr_recette_alertes pooler'],
      uris:[uri('neondb_owner',cibleNeonB.direct),uri('fr_recette_preparation',cibleNeonB.pooler),
        uri('fr_recette_alertes',cibleNeonB.direct)], attendu:'URI_ALERTES_REFUSEE' },
    { mode:'Parcours', argument:'', libelles:[], uris:[], attendu:'ATTESTATION_ROTATIONS_REQUISE' }
  ]
  for (const [index,scenario] of cas.entries()) {
    await t.test(scenario.attendu,() => {
      const liste = items => '@(' + items.map(item => "'" + item + "'").join(',') + ')'
      const ps = [
        '$global:compteurPersistanceNeonB = 0',
        'function Read-Host {',
        'param([string]$Prompt,[switch]$AsSecureString)',
        '$libelle = ' + liste(scenario.libelles) + '[$global:compteurPersistanceNeonB]',
        "if (-not $libelle -or -not $AsSecureString -or $Prompt -notlike '*clic droit*' -or $Prompt -notlike ('*'+$libelle+'*')) { throw 'INVITE_INATTENDUE' }",
        '$valeur = ' + liste(scenario.uris) + '[$global:compteurPersistanceNeonB++]',
        'ConvertTo-SecureString $valeur -AsPlainText -Force',
        '}',
        "& '" + script + "' -Etape " + scenario.mode + ' ' + scenario.argument
      ].join('\n')
      const resultat = spawnSync('cmd.exe',['/d','/c','powershell.exe','-NoProfile','-EncodedCommand',
        Buffer.from(ps,'utf16le').toString('base64')],{cwd:process.env.WINDIR,encoding:'utf8',timeout:12_000})
      assert.equal(resultat.status,1)
      const sorties = resultat.stdout + resultat.stderr
      if (index !== 2) assert(sorties.includes('EMPREINTES OK_HORS_RESEAU'))
      assert(sorties.includes(scenario.attendu))
      assert(!sorties.includes('AUTORITE_TLS_PLUS'))
      assert(!sorties.includes(secret))
    })
  }
})
