import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { amorcerNeonB } from '../../scripts/recette/amorcer-neon-b.mjs'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'

const secretFictif = 'fixture-amorcage-expurge'
const uriFictive = 'postgresql://neondb_owner:' + secretFictif + '@' + cibleNeonB.direct +
  '/neondb?sslmode=verify-full&channel_binding=require'
const lireSql = () => readFile(new URL('../../db/propositions/neon-b-amorcage.sql', import.meta.url), 'utf8')
const matrice = {
  roles_limites:true, transfert_limite:true, schema_limite:true, public_limite:true, service_limite:true
}

function banc({ obstruction, uri = uriFictive, fichier = lireSql } = {}) {
  const traces = []
  const commandes = []
  let connexions = 0
  let matrices = 0
  const lancer = () => amorcerNeonB({
    uri, lireSql:fichier, journal:(...champs) => traces.push(champs.join(' ')),
    chargerPilote:async () => options => {
      assert.equal(options.host,cibleNeonB.direct)
      assert.equal(options.ssl.servername,cibleNeonB.direct)
      assert.equal(options.ssl.rejectUnauthorized,true)
      assert.equal(options.channel_binding,'require')
      assert.equal(options.require_auth,'scram-sha-256')
      assert.equal(options.max,1)
      assert.equal(options.onnotice,false)
      return {
        async reserve() {
          connexions++
          if (obstruction === 'plus') throw Object.assign(new Error(secretFictif),{ code:'CHANNEL_BINDING_REQUIRED' })
          return {
            release() {},
            unsafe(sql) {
              return { async simple() {
                commandes.push(sql)
                if (sql.includes('pg_try_advisory_xact_lock')) return [{ acquis:obstruction !== 'verrou' }]
                if (sql.includes('AS cible')) return [{ cible:true, autorite:obstruction !== 'autorite', vide:obstruction !== 'residu' }]
                if (sql.includes('AS roles_limites')) {
                  matrices++
                  return [{ ...matrice, service_limite:obstruction !== 'matrice' &&
                    (obstruction !== 'matrice-apres' || matrices === 1) }]
                }
                if (sql === 'COMMIT' && obstruction === 'commit') throw Error(secretFictif)
                return { command:sql }
              } }
            }
          }
        },
        async end() {}
      }
    }
  })
  return { lancer, traces, commandes, nombreConnexions:() => connexions }
}

test('le seul SQL autorisé est contrôlé et la matrice précède la validation', async () => {
  const b = banc()
  assert.equal(await b.lancer(),true)
  assert.equal(b.nombreConnexions(),1)
  assert.equal(b.commandes.filter(sql => sql.includes('CREATE ROLE')).length,1)
  assert.equal(b.commandes.filter(sql => sql === 'COMMIT').length,1)
  assert(b.commandes.findIndex(sql => sql.includes('AS roles_limites')) < b.commandes.indexOf('COMMIT'))
  assert(b.traces.includes('MATRICE_APRES_COMMIT OK'))
})

test('les refus avant SQL ne touchent pas aux rôles et gardent les diagnostics expurgés', async () => {
  const cas = [
    [{ uri:uriFictive.replace(cibleNeonB.direct,cibleNeonB.pooler) },'PREFLIGHT_URI CIBLE_NEON_B_REFUSEE',0],
    [{ fichier:async () => (await lireSql()) + ' ' },'EMPREINTES EMPREINTE_SQL_INATTENDUE',0],
    [{ obstruction:'plus' },'CONNEXION_TLS_PLUS SCRAM_PLUS_REFUSE',1],
    [{ obstruction:'autorite' },'CIBLE_VACUITE_DROITS AUTORITE_INITIALE_REFUSEE',1],
    [{ obstruction:'residu' },'CIBLE_VACUITE_DROITS CIBLE_NON_VIDE',1],
    [{ obstruction:'verrou' },'CIBLE_VACUITE_DROITS AUTRE_AMORCAGE_EN_COURS',1]
  ]
  for (const [options,preuve,connexions] of cas) {
    const b = banc(options)
    assert.equal(await b.lancer(),false)
    assert.equal(b.nombreConnexions(),connexions)
    assert(b.traces.includes(preuve))
    assert(!b.traces.join().includes(secretFictif))
    assert(!b.commandes.some(sql => sql.includes('CREATE ROLE') || sql === 'COMMIT'))
  }
})

test('un écart de matrice annule, un COMMIT incertain interdit tout rejeu ou suppression', async () => {
  const controle = banc({ obstruction:'matrice' })
  assert.equal(await controle.lancer(),false)
  assert(controle.traces.includes('ETAT TRANSACTION_ANNULEE'))
  assert(!controle.commandes.includes('COMMIT'))
  const perdu = banc({ obstruction:'commit' })
  assert.equal(await perdu.lancer(),false)
  assert(perdu.traces.includes('ETAT COMMIT_INCERTAIN_A_RECONCILIER'))
  assert.equal(perdu.nombreConnexions(),1)
  assert.equal(perdu.commandes.filter(sql => sql === 'COMMIT').length,1)
  assert(!perdu.commandes.some(sql => /DROP ROLE|^ROLLBACK$/.test(sql)))
  assert(!perdu.traces.join().includes(secretFictif))
  const incomplet = banc({ obstruction:'matrice-apres' })
  assert.equal(await incomplet.lancer(),false)
  assert(incomplet.traces.includes('ETAT COMMIT_CONFIRME_VERIFICATION_INCOMPLETE'))
  assert(!incomplet.commandes.includes('ROLLBACK'))
})

test('CMD lance le prévol et transmet une seule saisie masquée invalide, sans connexion', {
  timeout:40_000, skip:process.platform !== 'win32'
}, () => {
  const script = fileURLToPath(new URL('../../scripts/recette/lancer-neon-b.ps1',import.meta.url))
  const ps = [
    '$script:compteur = 0',
    'function Read-Host {',
    'param([string]$Prompt,[switch]$AsSecureString)',
    '$script:compteur++',
    "if ($script:compteur -ne 1 -or -not $AsSecureString -or $Prompt -notlike '*clic droit*') { throw 'INVITE_INATTENDUE' }",
    "ConvertTo-SecureString ('" + uriFictive + "' + [char]22) -AsPlainText -Force",
    '}',
    "& '" + script + "' -AmorcageConnecte"
  ].join('\n')
  const sortie = spawnSync('cmd.exe',['/d','/c','powershell.exe','-NoProfile','-EncodedCommand',
    Buffer.from(ps,'utf16le').toString('base64')],{ cwd:process.env.WINDIR, encoding:'utf8', timeout:20_000 })
  assert.equal(sortie.status,1)
  assert(sortie.stdout.includes('EMPREINTES OK_HORS_RESEAU'))
  assert(sortie.stdout.includes('PREFLIGHT_URI URI_CARACTERE_INTERDIT'))
  assert(sortie.stdout.includes('ETAT AUCUN_SQL_AMORCAGE'))
  assert(!sortie.stdout.includes('CONNEXION_TLS_PLUS'))
  assert(!sortie.stdout.includes(secretFictif) && !sortie.stderr.includes(secretFictif))
})
