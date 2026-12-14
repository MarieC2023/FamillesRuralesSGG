import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { construireRuntimeQualificationNeonB } from '../../scripts/auth/runtime-qualification-neon-b.js'
import { ORIGINE_RECETTE } from '../../server/auth/configuration.js'
import { cibleNeonB, lireOptionsNeonB, prevolNeonB, verifierFichiersNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'

const secretFictif = 'fixture%26locale'
function uri(transport, role = 'fr_recette_service', hote = cibleNeonB[transport]) {
  return `postgresql://${role}:${secretFictif}@${hote}/neondb?sslmode=verify-full&channel_binding=require`
}

test('la cible et le rôle de chaque étape sont isolés avec le mode TLS strict', () => {
  const cases = [
    ['autorite','direct','neondb_owner'],
    ['migration','direct','fr_recette_migration'],
    ['service','direct','fr_recette_service'],
    ['service','pooler','fr_recette_service'],
    ['preparation','pooler','fr_recette_preparation'],
    ['alertes','pooler','fr_recette_alertes']
  ]
  for (const [etape,transport,role] of cases) {
    const options = lireOptionsNeonB(etape,transport,uri(transport,role))
    assert.equal(options.username,role)
    assert.equal(options.host,cibleNeonB[transport])
    assert.equal(options.password,'fixture&locale')
    assert.equal(options.ssl.servername,cibleNeonB[transport])
    assert.equal(options.ssl.rejectUnauthorized,true)
    assert.equal(typeof options.ssl.checkServerIdentity,'function')
    assert.equal(options.ssl.minVersion,'TLSv1.2')
    assert.equal(options.channel_binding,'require')
    assert.equal(options.require_auth,'scram-sha-256')
    assert.equal(options.prepare,false)
  }
  assert.throws(() => lireOptionsNeonB('autorite','pooler',uri('pooler','neondb_owner')), { message:'TRANSPORT_INTERDIT' })
  assert.throws(() => lireOptionsNeonB('migration','direct',uri('direct','neondb_owner')), { message:'ROLE_OU_ACCES_INATTENDU' })
  assert.throws(() => lireOptionsNeonB('service','pooler',uri('pooler','fr_recette_alertes')), { message:'ROLE_OU_ACCES_INATTENDU' })
  for (const hote of ['ep-dark-cell-bhdd8mor.c-10.eu-central-1.aws.neon.tech','127.0.0.1',
    'ep-withered-pond-bg8a88d0.c-9.eu-central-1.aws.neon.tech.tiers.invalid',cibleNeonB.pooler]) {
    assert.throws(() => lireOptionsNeonB('service','direct',uri('direct','fr_recette_service',hote)),
      { message:'CIBLE_NEON_B_REFUSEE' })
  }
  for (const valeur of [uri('direct').replace('verify-full','require'), uri('direct') + '&sslmode=verify-full',
    uri('direct').replace('channel_binding=require','channel_binding=prefer')]) {
    assert.throws(() => lireOptionsNeonB('service','direct',valeur), { message:'PARAMETRES_TLS_OU_PLUS_INATTENDUS' })
  }
  assert.throws(() => lireOptionsNeonB('service','direct',uri('direct') + '\u0016'),
    /URI_CARACTERE_INTERDIT position=\d+ unicode=U\+0016/)
})

test('l’inventaire vérifie 001 à 007 et refuse une empreinte modifiée', async () => {
  const fichiers = await verifierFichiersNeonB()
  assert.equal(fichiers.filter(chemin => chemin.startsWith('db/migrations/')).length,7)
  assert(!fichiers.some(chemin => /admin-plus|journal-comptes/.test(chemin)))
  await assert.rejects(verifierFichiersNeonB({
    async lire(chemin) {
      const sql = await readFile(new URL('../../' + chemin,import.meta.url), 'utf8')
      return chemin.includes('005_') ? sql + '-- modification fictive' : sql
    }
  }), { message:'EMPREINTE_SQL_INATTENDUE db/migrations/005_codes_activation.sql' })
})

test('le prévol refuse une URI hors cible ou un défaut d’empreinte avant toute saisie et journalise des statuts expurgés', async () => {
  const traces = []
  const journal = (...ligne) => traces.push(ligne.join(' '))
  const ok = await prevolNeonB({ etape:'service', journal, lireUri:transport => uri(transport) })
  assert.equal(ok,true)
  assert(traces.includes('LOCAL PREFLIGHT TERMINE_SANS_CONNEXION'))
  const echec = await prevolNeonB({ etape:'service', journal, lireUri:() => uri('direct') })
  assert.equal(echec,false)
  assert(traces.includes('POOLER REFUS CIBLE_NEON_B_REFUSEE'))
  const fichiers = await prevolNeonB({ etape:'service', journal,
    verifier:async () => { throw new Error('DONT_SHOW_SECRET') },
    lireUri:() => { assert.fail('Une URI ne doit pas être lue si le lot n’a pas été vérifié') }
  })
  assert.equal(fichiers,false)
  assert(traces.includes('INVENTAIRE REFUS ERREUR_LOCALE'))
  assert(!traces.join('\n').includes(secretFictif) && !traces.join('\n').includes('DONT_SHOW_SECRET'))
})

test('le runtime Better Auth B refuse toute paire dont un transport est étranger avant de construire le pilote', () => {
  const externe = domaine => uri(domaine, 'fr_recette_service', 'ep-etranger-a-b.c-9.eu-central-1.aws.neon.tech')
  const config = { origine:ORIGINE_RECETTE, authSecret:'fixture-synthetique-plus-de-trente-deux-octets' }
  const deps = { postgres:() => assert.fail('le pilote ne doit pas être construit') }
  assert.throws(() => construireRuntimeQualificationNeonB({
    directe:uri('direct'),pooler:externe('pooler'),transport:'direct',config
  },deps), { message:'CIBLE_NEON_B_REFUSEE' })
  assert.throws(() => construireRuntimeQualificationNeonB({
    directe:externe('direct'),pooler:externe('pooler'),transport:'pooler',config
  },deps), { message:'CIBLE_NEON_B_REFUSEE' })
})

test('CMD transmet les URI fictives masquées et refuse un Ctrl+V parasite et un mode connecté', {
  timeout:40_000, skip:process.platform !== 'win32'
}, async t => {
  const script = fileURLToPath(new URL('../../scripts/recette/lancer-neon-b.ps1',import.meta.url))
  for (const cas of ['nominal','controle','connexion']) {
    await t.test(cas, () => {
      const code = `
$script:compteur = 0
function Read-Host { param([string]$Prompt,[switch]$AsSecureString)
    if (-not $AsSecureString -or $Prompt -notlike '*clic droit*') { throw 'INVITE_INATTENDUE' }
    $script:compteur++
    if ($script:compteur -eq 1) {
        $scenario = '${cas}'
        $valeur = '${uri('direct')}'
        if ($scenario -eq 'controle') { $valeur += [char]22 }
        ConvertTo-SecureString $valeur -AsPlainText -Force
    } elseif ($script:compteur -eq 2) {
        ConvertTo-SecureString '${uri('pooler')}' -AsPlainText -Force
    } else { throw 'TROP_DE_SAISIES' }
}
& '${script}' -Etape service ${cas === 'connexion' ? '-QualificationConnectee' : ''}
`
      const sortie = spawnSync('cmd.exe',['/d','/c','powershell.exe','-NoProfile','-EncodedCommand',
        Buffer.from(code,'utf16le').toString('base64')],{ cwd:process.env.WINDIR, encoding:'utf8', timeout:15_000 })
      assert.equal(sortie.status,cas === 'nominal' ? 0 : 1)
      assert(!sortie.stdout.includes(secretFictif) && !sortie.stderr.includes(secretFictif))
      if (cas === 'nominal') assert(sortie.stdout.includes('LOCAL PREFLIGHT TERMINE_SANS_CONNEXION'))
      if (cas === 'controle') assert(sortie.stdout.includes('unicode=U+0016'))
      if (cas === 'connexion') assert(!sortie.stdout.includes('PREFLIGHT'))
    })
  }
})
