import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { executerFenetreNeonB } from '../../scripts/recette/migrer-neon-b.mjs'
import { cibleNeonB } from '../../scripts/recette/qualifier-neon-b.mjs'

const roles = ['fr_recette_migration','fr_recette_service']
const uri = (role, hote = cibleNeonB.direct) => 'postgresql://' + role + ':fixture-test-expurge@' + hote +
  '/neondb?sslmode=verify-full&channel_binding=require'

function banc({ mode = 'INITIALISER', rotations, autorite = uri('neondb_owner'), perte = false,
  login = true } = {}) {
  const traces = []
  const envoyes = []
  let connexions = 0
  let etat = login
  let commits = 0
  const lancer = () => executerFenetreNeonB({
    mode, rotations, uri:{ autorite, migration:uri(roles[0]), service:uri(roles[1]) },
    preparer:async () => new Map(),
    journal:(...champs) => traces.push(champs.join(' ')),
    chargerPilote:async () => options => {
      connexions++
      assert.equal(options.host,cibleNeonB.direct)
      assert.equal(options.ssl.rejectUnauthorized,true)
      assert.equal(options.ssl.servername,cibleNeonB.direct)
      assert.equal(options.require_auth,'scram-sha-256')
      assert.equal(options.channel_binding,'require')
      return {
        async end() {},
        async reserve() {
          return { unsafe:sql => ({ async simple() {
            if (sql.includes('ORDER BY rolname')) return roles.map(rolname => ({ rolname, rolcanlogin:etat }))
            if (sql.includes('pg_try_advisory_lock')) return [{ acquis:true }]
            if (sql.includes('AS conforme')) return [{ conforme:true }]
            if (sql.startsWith('ALTER ROLE') && sql.endsWith(' NOLOGIN')) etat = false
            if (sql.includes(' PASSWORD ')) {
              assert.equal(etat,false)
              assert.equal(commits,1)
              const valeur = sql.split("'")[1]
              envoyes.push(valeur)
            }
            if (sql === 'COMMIT') {
              commits++
              if (perte && commits === 2) throw Error(envoyes[0])
            }
            return { command:sql }
          } }) }
        }
      }
    }
  })
  return { lancer, traces, envoyes, connexions:() => connexions }
}

test('le NOLOGIN est confirmé avant deux valeurs jetables distinctes et reste en vigueur', async () => {
  const b = banc()
  assert.equal(await b.lancer(),true)
  assert.equal(b.connexions(),1)
  assert.equal(new Set(b.envoyes).size,2)
  assert(b.envoyes.every(valeur => /^[a-zA-Z0-9_-]{43}aA9!$/.test(valeur)))
  assert(b.traces.includes('NOLOGIN PERSISTE'))
  assert(b.envoyes.every(valeur => !b.traces.join(' ').includes(valeur)))
})

test('la perte du retour de COMMIT ne révèle pas la valeur et conserve le dernier état confirmé', async () => {
  const b = banc({ perte:true })
  assert.equal(await b.lancer(),false)
  assert.equal(b.connexions(),1)
  assert.equal(b.envoyes.length,2)
  assert(b.traces.includes('DERNIER_COMMIT NOLOGIN'))
  assert(b.traces.includes('ETAT COMMIT_INCERTAIN_A_RECONCILIER'))
  assert(b.envoyes.every(valeur => !b.traces.join(' ').includes(valeur)))
})

test('l’URI pooler et une migration sans confirmation des rotations sont refusées avant connexion', async () => {
  const mauvaisHote = banc({ autorite:uri('neondb_owner',cibleNeonB.pooler) })
  const sansAttestation = banc({ mode:'MIGRER', rotations:false })
  for (const b of [mauvaisHote,sansAttestation]) {
    assert.equal(await b.lancer(),false)
    assert.equal(b.connexions(),0)
    assert.equal(b.envoyes.length,0)
    assert(!b.traces.join(' ').includes('fixture-test-expurge'))
  }
})

test('CMD contrôle les empreintes avant une invite masquée et bloque un collage parasite', {
  timeout:40_000, skip:process.platform !== 'win32'
}, () => {
  const chemin = fileURLToPath(new URL('../../scripts/recette/lancer-migrations-neon-b.ps1',import.meta.url))
  const ps = [
    '$script:compteur = 0',
    'function Read-Host {',
    'param([string]$Prompt,[switch]$AsSecureString)',
    '$script:compteur++',
    "if ($script:compteur -ne 1 -or -not $AsSecureString -or $Prompt -notlike '*clic droit*') { throw 'INVITE_INATTENDUE' }",
    "ConvertTo-SecureString ('" + uri('neondb_owner') + "' + [char]22) -AsPlainText -Force",
    '}',
    "& '" + chemin + "' -Etape Initialiser"
  ].join('\n')
  const resultat = spawnSync('cmd.exe',['/d','/c','powershell.exe','-NoProfile','-EncodedCommand',
    Buffer.from(ps,'utf16le').toString('base64')],{cwd:process.env.WINDIR,encoding:'utf8',timeout:20_000})
  assert.equal(resultat.status,1)
  assert(resultat.stdout.includes('EMPREINTES OK_HORS_RESEAU'))
  assert(resultat.stdout.includes('PREFLIGHT_URI URI_AUTORITE_REFUSEE'))
  assert(!resultat.stdout.includes('TLS_PLUS'))
  assert(!(resultat.stdout + resultat.stderr).includes('fixture-test-expurge'))
})
