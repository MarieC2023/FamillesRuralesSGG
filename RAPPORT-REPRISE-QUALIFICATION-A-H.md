# Reprise de la qualification distante A à H — 22 décembre 2026

## Décision et état des lots

La responsable technique considère les éléments sur Hobby suffisants pour poursuivre sous réserve du respect des conditions de Vercel. La confirmation écrite cesse d’être un prérequis. Aucun message au fournisseur. Les critères de protection, d’isolation, de budget et d’exclusion de la production restent applicables.

| Lot | État après reprise |
| --- | --- |
| A | Branche locale `feature/qualification-distante-20261222`, base `0067a9253b7718679d368ba22381f4a0eaa89a7f`, commit `73ca226b693a9749aa1f8de50fd0e8b144f0c699`. Le seul changement est `git.deploymentEnabled` dans `vercel.json` pour désactiver le déploiement Git automatique de cette branche. Arbre propre. La branche est absente d’origin au moment du contrôle. Publication conditionnée aux preuves opérateur et au prévol. Zéro déploiement. |
| B | Connexions strictes directe et poolée, matrice héritée 001 à 007, delta 008 à 011 et admission de gel contrôlés sur l’enfant. Gel fermé et politique d’alertes suspendue. Base d’authentification sans utilisateur. Le calcul est suspendu. Les scénarios applicatifs et la restauration fournisseur restent à qualifier. |
| C et D | En attente de la Preview protégée et du rattachement vérifiable au store privé de recette. Fonction distante, runtime PDF et transferts Blob à qualifier. |
| E | Deux générations connectées compatibles restent nécessaires. Le budget de deux déploiements est intact. Si la création ou le paramétrage exige un déploiement préalable qui consomme le budget, suspendre et soumettre le compromis avant de le lancer. |
| F | Aucun envoi, aucune variable enregistrée. Préparer la clé uniquement pour la génération désignée pour le test. |
| G et H | Preuves locales antérieures conservées. Simulation distante, sauvegarde fournisseur et contrôle de santé Preview restent ouverts. Aucune seconde branche Neon créée. |

## Accès Neon et vérifications

Projet de recette B `odd-king-71032936`, enfant `br-lingering-star-bgdcqejo`, endpoint `ep-floral-fog-bg5mrbs4`, base `neondb`. Accès migration direct `fr_recette_migration` sur `ep-floral-fog-bg5mrbs4.c-9.eu-central-1.aws.neon.tech`. Accès applicatif poolé `fr_recette_service` sur `ep-floral-fog-bg5mrbs4-pooler.c-9.eu-central-1.aws.neon.tech`. Les identifiants sont passés du CLI au pilote en mémoire. Hôte, rôle et base ont été vérifiés avant connexion. Le pilote a exigé la vérification TLS du certificat et du nom d’hôte, TLS 1.2 minimum, SCRAM et `channel_binding=require`. La version de PostgreSQL obtenue est `180007`.

Le premier essai poolé a ouvert la connexion mais sa requête d’inventaire a reçu `42501` sur un schéma réservé. La reprise utilise une requête d’identité et des droits adaptés à chaque rôle. La matrice héritée a rendu `MATRICE_NEON_B_OK`. Le précontrôle a confirmé l’absence du delta et de l’admission ainsi que l’absence d’utilisateurs avant modification. Les scripts SQL ont été chargés depuis Git et exécutés dans leur ordre, sans réappliquer 001 à 007. Seul le script de gel a utilisé le propriétaire sur l’enfant, le rôle de migration ne disposant pas du droit de créer le schéma requis.

| Fichier appliqué | SHA-256 du SQL de migration |
| --- | --- |
| `db/migrations/008_parametres_maintenance.sql` | `5591433a2754034c5aa4141974a90569596f543d62f3ebdf6daec474c979f6b6` |
| `db/migrations/009_espaces_gestion.sql` | `b83f10d849417ea20b3ae7c5a61d439e8f38116c0bdc8e0530094095b7afea1e` |
| `db/migrations/010_permission_benevoles.sql` | `90876a54fd24cad6eb701b8697294856626646d6118f8a87e5d0c286aa4a3dad` |
| `db/migrations/011_politique_alertes.sql` | `68b68f8ecf73e79707fa06855deb7deb8a1d6e8b4b7653e1540dfd839a870df8` |

Le rôle service peut lire la Maintenance. Il ne dispose pas du droit de modifier l’admission. Les lectures des décisions internes et des identifiants de remise ont reçu le refus attendu `42501`. Le contrôle final a confirmé 010, 011, zéro utilisateur et aucun jeu de données ajouté. Le projet de production n’a reçu aucune requête SQL. Le calcul de l’enfant est passé à `idle` à 17 h 53 min 10 s, heure de Paris. Le dernier relevé du projet affichait 739 secondes de calcul déclarées, 2 912 secondes actives et 86 491 octets transférés, sans variation visible. La comptabilisation peut être différée.

## Fenêtre opérateur à regrouper

1. Dans Vercel, relever le véritable ID API `dpl_…` de la Preview historique et confirmer dans **Deployment Protection** le périmètre d’authentification Preview et ses éventuelles exceptions ou mécanismes de contournement. Compléter les identités d’exclusion de la production pour Vercel, Neon et Blob. Pour une ressource réellement absente, fournir les deux références indépendantes prévues par le prévol. Le projet Neon Production existe.
2. Exécuter le prévol sur ces preuves, avant publication. Publier ensuite le commit d’amorçage sans déploiement automatique si la branche doit exister pour être sélectionnée. Confirmer l’absence de déploiement déclenché. Préparer les variables **Preview**, limitées à `feature/qualification-distante-20261222`, et vérifier la concordance du jeton Blob avec le store privé de recette. Depuis l’écran **Connect** de l’enfant Neon, transférer en privé vers Vercel uniquement la connexion poolée du rôle service, avec `sslmode=verify-full` et `channel_binding=require`. La connexion directe de migration reste hors de Vercel. [Configuration Git Vercel](https://vercel.com/docs/project-configuration/git-configuration) · [Variables par branche](https://vercel.com/docs/environment-variables)
3. Garder la première génération sans clé Resend. Dans la fenêtre F, avant l’assemblage de la génération retenue pour F, ouvrir **Settings → Environment Variables** dans le même projet. Sélectionner **Preview** et la seule branche de qualification. Saisir `FR_MAINTENANCE_RESEND_KEY` en variable sensible, `FR_MAINTENANCE_MAIL_EXPEDITEUR=onboarding@resend.dev`, et `FR_MAINTENANCE_MAIL_DESTINATAIRE` avec l’adresse du compte Resend, en privé. Saisir `FR_MAINTENANCE_MAIL_TEST=autorise` dans la fenêtre F après accord. Pour éviter un build additionnel, privilégier la seconde génération si elle reste compatible avec E. Prévoir la révocation de la clé dédiée après preuve, ou un arrêt équivalent qualifié. Retirer les variables du tableau de bord ne neutralise pas une génération déjà construite. Un envoi unique réel demeure soumis à la confirmation finale. [Limite de l’expéditeur de test Resend](https://resend.com/docs/guides/neon-integration)

## Relevé technique

- Contrôle Git et lecture de la documentation locale, des Skills Neon retenus, du parseur `server/vercel/auth-preview.js` et des SQL ciblés. Consultation officielle des deux pages Vercel indiquées ci-dessus. `neon.cmd connection-string --help` a confirmé les options de l’installation locale.
- Création de la branche et du worktree, validation de la clé Vercel, contrôle d’index et commit local. Requête Git de lecture `git ls-remote --exit-code --heads origin refs/heads/feature/qualification-distante-20261222` avec `GIT_TERMINAL_PROMPT=0`. Absence de référence distante.
- Tests stricts, contrôle SQL et migrations. Les commandes et SQL disponibles sont reproduits ci-dessous. Le premier refus de lecture puis le succès de la connexion poolée ont été conservés dans le bilan. Suspension Neon MCP `suspend_postgres_endpoint` pour le projet `odd-king-71032936` et l’endpoint `ep-floral-fog-bg5mrbs4`. Relevé `describe_project` du même projet après suspension.
- Les 291 tests, le navigateur, le lint et le build du rapport précédent ne sont pas rejoués dans cette reprise. Le contrôle Git et le contrôle de configuration du seul fichier livré sur la branche dédiée ont réussi. Aucun build, déploiement, accès Blob ou e-mail. Aucune dépendance modifiée.

<details>
<summary>Création locale de la branche</summary>

```powershell
$ErrorActionPreference='Stop'
if ((git branch --show-current) -cne 'feature/livraison-locale' -or (git rev-parse --short HEAD) -cne '0067a92' -or (git status --porcelain)) { throw 'Etat de livraison inattendu' }
git branch feature/qualification-distante-20261222 0067a9253b7718679d368ba22381f4a0eaa89a7f
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
git show -s --format='%H %s' feature/qualification-distante-20261222
git status --short --branch
```

</details>

<details>
<summary>Worktree et commit d’amorçage</summary>

```powershell
$ErrorActionPreference='Stop'
$frBranche='feature/qualification-distante-20261222'
$frTravail='D:/Marie/FamillesRurales-qualification-distante-20261222'
if (Test-Path -LiteralPath $frTravail) { throw 'Worktree dedie deja present' }
if ((git rev-parse --short $frBranche) -cne '0067a92') { throw 'Base de la branche inattendue' }
git worktree add $frTravail $frBranche
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Set-Location -LiteralPath $frTravail
@'
const fs=require('node:fs'),assert=require('node:assert/strict');
const nom='feature/qualification-distante-20261222';
const fichier='vercel.json';
const cfg=JSON.parse(fs.readFileSync(fichier,'utf8'));
assert(!Object.hasOwn(cfg,'git'));
cfg.git={deploymentEnabled:{[nom]:false}};
fs.writeFileSync(fichier,JSON.stringify(cfg,null,2)+'\n');
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
git add -- vercel.json
if ($LASTEXITCODE -ne 0 -or (git diff --cached --name-only) -cne 'vercel.json') { throw 'Index inattendu' }
git diff --cached --check
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
git commit -m 'chore: prepare preview branch without automatic deployment'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
git log -1 --format='%H %s'
git status --short --branch
```

</details>

<details>
<summary>Sonde initiale Neon</summary>

```powershell
@'

import { spawnSync } from 'node:child_process'
import { checkServerIdentity } from 'node:tls'
import assert from 'node:assert/strict'
import postgres from 'postgres'
import { lireOptionsPostgresPreview } from './server/vercel/auth-preview.js'
const projet='odd-king-71032936', branche='br-lingering-star-bgdcqejo'
const direct='ep-floral-fog-bg5mrbs4.c-9.eu-central-1.aws.neon.tech'
const pooler=direct.replace('.','-pooler.')
let etape='CLI'
function options(role, hote) {
 const args=['/d','/c','neon.cmd','connection-string',branche,'--project-id',projet,'--role-name',role,
  '--database-name','neondb','--ssl','verify-full',...(hote===pooler?['--pooled']:[])]
 const {status,stdout,stderr,error}=spawnSync('cmd.exe',args,{encoding:'utf8',windowsHide:true,timeout:14000,
  env:{...process.env,CI:'1',NO_COLOR:'1'},stdio:['ignore','pipe','pipe']})
 if(status!==0){
  const detail=String(stderr||stdout||'')
  throw Object.assign(new Error('CLI'),{ code:error?.code ?? (/login|auth|api.key|credential|token/i.test(detail)?'AUTH_CLI_REQUISE':'CLI_ECHEC')})
 }
 const lignes=stdout.trim().split(/\r?\n/).filter(s=>/^postgresql:\/\/\S+$/.test(s))
 assert.equal(lignes.length,1)
 const u=new URL(lignes[0])
 assert(u.protocol==='postgresql:'&&u.hostname===hote&&(!u.port||u.port==='5432')&&u.pathname==='/neondb'&&u.username===role&&u.password&&!u.hash)
 assert.equal(u.searchParams.get('sslmode'),'verify-full')
 const binding=u.searchParams.get('channel_binding')
 assert(binding===null||binding==='require')
 const secret=decodeURIComponent(u.password)
 assert(secret&&!/[\x00-\x1f]/.test(secret))
 if(role==='fr_recette_service'){
   u.searchParams.set('channel_binding','require')
   return {...lireOptionsPostgresPreview({neon:{direct,pooler}},hote===pooler?'pooler':'direct',u.href),max:1,idle_timeout:4,connection:{statement_timeout:20000}}
 }
 return {host:hote,database:'neondb',username:role,password:secret,port:5432,
    ssl:{rejectUnauthorized:true,servername:hote,minVersion:'TLSv1.2',checkServerIdentity},
    require_auth:'scram-sha-256',channel_binding:'require',connect_timeout:6,max:1,prepare:false,
    debug:false,idle_timeout:4,connection:{statement_timeout:20000},onnotice:()=>{}}
}
async function tester(role,hote){
 etape='CLI_'+role
 const cfg=options(role,hote)
 etape='SQL_'+role
 const sql=postgres(cfg)
 try {
  const [vu]=await sql`SELECT current_user::text AS role,session_user::text AS session,
   current_database() AS base,current_setting('server_version_num') AS version,
   to_regclass('app_auth.parametres_maintenance') IS NOT NULL AS m008,
   EXISTS (SELECT FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name='espaces_gestion') AS m009,
   to_regclass('app_alertes.politique') IS NOT NULL AS m011,
   to_regclass('app_preview.admission') IS NOT NULL AS gel`
  assert(vu.role===role&&vu.session===role&&vu.base==='neondb'&&Number(vu.version)>=180000)
  console.log(JSON.stringify({etape,transport:hote===pooler?'pooler':'direct',tlsClient:'verify-full',channelBinding:'require',...vu}))
 } finally {await sql.end({timeout:3})}
}
try{await tester('fr_recette_migration',direct);await tester('fr_recette_service',pooler)}
catch(e){const code=String(e.code||e.name||'').replace(/[^A-Z0-9_]/gi,'');console.error(etape+' '+code.slice(0,40));process.exitCode=1}

'@ | node --input-type=module
exit $LASTEXITCODE
```

</details>

<details>
<summary>Migrations et gel</summary>

```powershell
@'

import { spawnSync } from 'node:child_process'
import { checkServerIdentity } from 'node:tls'
import assert from 'node:assert/strict'
import postgres from 'postgres'
import { lireOptionsPostgresPreview } from './server/vercel/auth-preview.js'
const projet='odd-king-71032936', branche='br-lingering-star-bgdcqejo'
const direct='ep-floral-fog-bg5mrbs4.c-9.eu-central-1.aws.neon.tech'
const pooler=direct.replace('.','-pooler.')
let etape='CLI'
function options(role, hote) {
 const args=['/d','/c','neon.cmd','connection-string',branche,'--project-id',projet,'--role-name',role,
  '--database-name','neondb','--ssl','verify-full',...(hote===pooler?['--pooled']:[])]
 const {status,stdout,stderr,error}=spawnSync('cmd.exe',args,{encoding:'utf8',windowsHide:true,timeout:14000,
  env:{...process.env,CI:'1',NO_COLOR:'1'},stdio:['ignore','pipe','pipe']})
 if(status!==0){
  const detail=String(stderr||stdout||'')
  throw Object.assign(new Error('CLI'),{ code:error?.code ?? (/login|auth|api.key|credential|token/i.test(detail)?'AUTH_CLI_REQUISE':'CLI_ECHEC')})
 }
 const lignes=stdout.trim().split(/\r?\n/).filter(s=>/^postgresql:\/\/\S+$/.test(s))
 assert.equal(lignes.length,1)
 const u=new URL(lignes[0])
 assert(u.protocol==='postgresql:'&&u.hostname===hote&&(!u.port||u.port==='5432')&&u.pathname==='/neondb'&&u.username===role&&u.password&&!u.hash)
 assert.equal(u.searchParams.get('sslmode'),'verify-full')
 const binding=u.searchParams.get('channel_binding')
 assert(binding===null||binding==='require')
 const secret=decodeURIComponent(u.password)
 assert(secret&&!/[\x00-\x1f]/.test(secret))
 if(role==='fr_recette_service'){
   u.searchParams.set('channel_binding','require')
   return {...lireOptionsPostgresPreview({neon:{direct,pooler}},hote===pooler?'pooler':'direct',u.href),max:1,idle_timeout:4,connection:{statement_timeout:20000}}
 }
 return {host:hote,database:'neondb',username:role,password:secret,port:5432,
    ssl:{rejectUnauthorized:true,servername:hote,minVersion:'TLSv1.2',checkServerIdentity},
    require_auth:'scram-sha-256',channel_binding:'require',connect_timeout:6,max:1,prepare:false,
    debug:false,idle_timeout:4,connection:{statement_timeout:20000},onnotice:()=>{}}
}

import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
function ouvrir(role,hote){etape='CLI_'+role;return postgres(options(role,hote))}
function fichier(path){
 const src=execFileSync('git',['show','0067a92:'+path],{windowsHide:true})
 assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),src.toString('utf8').replaceAll('\r\n','\n'))
 return src.toString('utf8')
}
const scripts=[
 'db/migrations/008_parametres_maintenance.sql','db/migrations/009_espaces_gestion.sql',
 'db/migrations/010_permission_benevoles.sql','db/migrations/011_politique_alertes.sql'
]
const matrice=fichier('db/controles/qualification-neon-b.sql')
const contenu=scripts.map(fichier)
let m,s,g
async function identite(sql,role){
 const [vu]=await sql`SELECT current_user::text AS role,session_user::text AS session,current_database() AS base,
    current_setting('server_version_num') AS version`
 assert(vu.role===role&&vu.session===role&&vu.base==='neondb'&&Number(vu.version)>=180000)
 console.log(JSON.stringify({etape,tlsClient:'verify-full',channelBinding:'require',...vu}))
}
try{
 m=ouvrir('fr_recette_migration',direct)
 s=ouvrir('fr_recette_service',pooler)
 etape='DIRECT_MIGRATION'
 await identite(m,'fr_recette_migration')
 etape='POOLER_SERVICE'
 await identite(s,'fr_recette_service')
 etape='MATRICE_001_007'
 const preuve=await m.unsafe(matrice).simple()
 assert((Array.isArray(preuve)?preuve:[]).some(v=>v?.[0]?.resultat==='MATRICE_NEON_B_OK'))
 console.log(etape+' OK')
 etape='INVENTAIRE_DELTA'
 const [delta]=await m`SELECT NOT EXISTS(SELECT FROM app_auth."user") AS vide,
  to_regclass('app_auth.parametres_maintenance') IS NULL AND to_regclass('app_auth.controles_maintenance') IS NULL AS m008,
  NOT EXISTS(SELECT FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name='espaces_gestion') AS m009,
  NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='app_auth.profil_securite'::regclass AND conname='espaces_gestion_valides') AS m010,
  to_regclass('app_alertes.politique') IS NULL AND to_regclass('app_alertes.tentative') IS NULL AND to_regclass('app_alertes.decision') IS NULL AS m011,
  to_regnamespace('app_preview') IS NULL AS gel,
  has_database_privilege(current_user,current_database(),'CREATE') AS gelMigration`
 assert(delta.vide&&delta.m008&&delta.m009&&delta.m010&&delta.m011&&delta.gel)
 if(!delta.gelMigration){
  g=ouvrir('neondb_owner',direct)
  etape='DIRECT_PROPRIETAIRE_GEL'
  await identite(g,'neondb_owner')
 }
 for(const [i,d] of contenu.entries()){
  etape=scripts[i]
  await m.unsafe(d).simple()
  console.log(etape+' COMMIT '+createHash('sha256').update(d).digest('hex'))
 }
 etape='GEL_FERME'
 await (g??m).unsafe(fichier('db/propositions/gel-preview.sql')).simple()
 const [vu]=await s`SELECT
  (SELECT ouvert FROM app_preview.admission WHERE singleton) AS ouvert,
  (SELECT suspendu FROM app_alertes.politique WHERE singleton) AS alertes_suspendues,
  has_table_privilege(current_user,'app_auth.parametres_maintenance','SELECT') AS maintenance,
  has_table_privilege(current_user,'app_preview.admission','UPDATE') AS ecriture_gel`
 assert(vu.ouvert===false&&vu.alertes_suspendues===true&&vu.maintenance===true&&vu.ecriture_gel===false)
 console.log(JSON.stringify(vu))
} catch(e){
 const description=String(e.message??'')
 const diagnostic=description.match(/(?:ROLE|SCHEMA|PERMISSIONS|INVENTAIRE_TABLES|CONTEXTE)_NEON_B_INATTENDU(?:ES)?/)?.[0]
 console.error(etape+' '+String(e.code||e.name||'').replace(/[^A-Z0-9_]/gi,'').slice(0,40)+(diagnostic?' '+diagnostic:''))
 process.exitCode=1
} finally{
 await Promise.allSettled([m,s,g].filter(Boolean).map(sql=>sql.end({timeout:3})))
}

'@ | node --input-type=module
exit $LASTEXITCODE
```

</details>

<details>
<summary>Contrôles SQL finaux</summary>

```powershell
@'

import { spawnSync } from 'node:child_process'
import { checkServerIdentity } from 'node:tls'
import assert from 'node:assert/strict'
import postgres from 'postgres'
import { lireOptionsPostgresPreview } from './server/vercel/auth-preview.js'
const projet='odd-king-71032936', branche='br-lingering-star-bgdcqejo'
const direct='ep-floral-fog-bg5mrbs4.c-9.eu-central-1.aws.neon.tech'
const pooler=direct.replace('.','-pooler.')
let etape='CLI'
function options(role, hote) {
 const args=['/d','/c','neon.cmd','connection-string',branche,'--project-id',projet,'--role-name',role,
  '--database-name','neondb','--ssl','verify-full',...(hote===pooler?['--pooled']:[])]
 const {status,stdout,stderr,error}=spawnSync('cmd.exe',args,{encoding:'utf8',windowsHide:true,timeout:14000,
  env:{...process.env,CI:'1',NO_COLOR:'1'},stdio:['ignore','pipe','pipe']})
 if(status!==0){
  const detail=String(stderr||stdout||'')
  throw Object.assign(new Error('CLI'),{ code:error?.code ?? (/login|auth|api.key|credential|token/i.test(detail)?'AUTH_CLI_REQUISE':'CLI_ECHEC')})
 }
 const lignes=stdout.trim().split(/\r?\n/).filter(s=>/^postgresql:\/\/\S+$/.test(s))
 assert.equal(lignes.length,1)
 const u=new URL(lignes[0])
 assert(u.protocol==='postgresql:'&&u.hostname===hote&&(!u.port||u.port==='5432')&&u.pathname==='/neondb'&&u.username===role&&u.password&&!u.hash)
 assert.equal(u.searchParams.get('sslmode'),'verify-full')
 const binding=u.searchParams.get('channel_binding')
 assert(binding===null||binding==='require')
 const secret=decodeURIComponent(u.password)
 assert(secret&&!/[\x00-\x1f]/.test(secret))
 if(role==='fr_recette_service'){
   u.searchParams.set('channel_binding','require')
   return {...lireOptionsPostgresPreview({neon:{direct,pooler}},hote===pooler?'pooler':'direct',u.href),max:1,idle_timeout:4,connection:{statement_timeout:20000}}
 }
 return {host:hote,database:'neondb',username:role,password:secret,port:5432,
    ssl:{rejectUnauthorized:true,servername:hote,minVersion:'TLSv1.2',checkServerIdentity},
    require_auth:'scram-sha-256',channel_binding:'require',connect_timeout:6,max:1,prepare:false,
    debug:false,idle_timeout:4,connection:{statement_timeout:20000},onnotice:()=>{}}
}

let m,s
try {
 m=postgres(options('fr_recette_migration',direct))
 s=postgres(options('fr_recette_service',pooler))
 etape='INVENTAIRE_FINAL'
 const [vu]=await m`SELECT
  (SELECT pg_get_constraintdef(oid) LIKE '%benevoles%' FROM pg_constraint WHERE conrelid='app_auth.profil_securite'::regclass AND conname='espaces_gestion_valides') AS m010,
  to_regclass('app_alertes.politique') IS NOT NULL AND to_regclass('app_alertes.tentative') IS NOT NULL AND to_regclass('app_alertes.decision') IS NOT NULL AS m011,
  (SELECT count(*)::int FROM app_auth."user") AS utilisateurs`
 assert(vu.m010&&vu.m011&&vu.utilisateurs===0); console.log(JSON.stringify(vu))
 etape='REFUS_SERVICE'
 for(const lecture of [
  () => s`SELECT * FROM app_alertes.decision LIMIT 0`,
  () => s`SELECT remise_id FROM app_alertes.tentative LIMIT 0`
 ]){
  // Le service lit un historique expurgé mais ni les UUID des acteurs ni les entrées de remise.
  let refuse=false
  try{await lecture()}catch(e){if(e.code!=='42501')throw e;refuse=true}
  assert(refuse)
 }
 console.log(etape+' OK_42501')
} catch(e){console.error(etape+' '+String(e.code||e.name||'').replace(/[^A-Z0-9_]/gi,'').slice(0,40));process.exitCode=1}
finally{await Promise.allSettled([m,s].filter(Boolean).map(sql=>sql.end({timeout:3})))}

'@ | node --input-type=module
exit $LASTEXITCODE
```

</details>
