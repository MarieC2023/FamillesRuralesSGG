# Relevé de la suite hors réseau

Base `feature/livraison-locale` à `fdeb27c`, avec suivi du même serveur de recette sur 4188. Les requêtes HTTP des essais sont locales et portent sur des fixtures synthétiques. Le prévol distant est une validation de fichiers locaux uniquement. Les commandes ci-dessous ne contiennent ni données personnelles ni secrets réels.

## Prévol et historique Git

Lecture de la demande par `Get-Content -Raw -Encoding UTF8 -LiteralPath '<chemin local de la demande jointe>'`. Le réglage facultatif `[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)` a été refusé par le mode PowerShell contraint. La lecture a réussi et a présenté quelques accents remplacés. Vérification initiale avec `git status --short --branch`, `git rev-parse --short HEAD`, `git count-objects -v`, `git for-each-ref --format='%(refname)'` et `git worktree list --porcelain`. Recherches `rg -n` et `rg --files` dans les plans, scripts, tests et garde-fous du serveur. Le glob Windows `vite.config.*` passé comme chemin a été refusé et le rapprochement de build a été effectué avec des chemins explicites.

L’audit utilise `git --no-replace-objects cat-file --batch-all-objects --batch-check='%(objectname) %(objecttype) %(objectsize)'`, `git --no-replace-objects rev-list --objects --all --reflog` et un flux borné d’objets traité dans Node. Le rapprochement des signaux utilise `git --no-replace-objects cat-file -p <objet>` et `git --no-replace-objects ls-tree -r HEAD`. Les valeurs lues ne sont restituées ni par le scanner ni dans le rapport. Le même flux `git rev-list --objects --all --reflog` a aussi servi à compter les extensions de documents, images et chemins sensibles, sans afficher les noms. Le comptage des identités d’auteur et de committer a utilisé `git log --all --reflog --format=%ae%n%ce` comme entrée interne d’un compteur, sans afficher la sortie de Git.

## Chiffrement portable et restauration synthétique

Recherche d’outils par `Get-Command age, age-keygen, gpg, 7z, gitleaks, trufflehog, docker, node, npm.cmd -ErrorAction SilentlyContinue`, `where.exe git`, `where.exe openssl`, `where.exe tar`, `where.exe wsl`, `wsl.exe --list --quiet` et `rg --files --hidden --no-ignore 'C:/Program Files/Git' -g '*gpg*.exe' -g '*openssl*.exe' -g '*age*.exe'`. GnuPG est présent dans Git for Windows sans inscription au PATH. Aucun téléchargement.

Tentative 1 : `docker cp` a retourné 1 lors du transfert du dump synthétique. Le détail de stderr n’a pas été conservé par le banc. Tentative 2 : transfert par `docker exec ... cat` en binaire et écriture directe du flux sur le seul conteneur synthétique. GnuPG a retourné 2 avec les chemins Windows fournis directement. Tentative 3 détaillée ci-dessous, avec chemins MSYS, réussie. Chaque conteneur créé a été arrêté après attestation de son identité. Les supports temporaires n’ont été ni déplacés ni supprimés.

```powershell
@'

const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'fr-portabilite-'));
const dir=(name)=>{const p=path.join(root,name);fs.mkdirSync(p);return p;};
const a=dir('export'),b=dir('restauration'),g1=dir('gnupg-export'),g2=dir('gnupg-import');
const exe='C:/Program Files/Git/usr/bin/gpg.exe';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const digest=p=>hash(fs.readFileSync(p));
function call(exe,args,{input,acceptable=[0]}={}) {
 const r=cp.spawnSync(exe,args,{input,windowsHide:true,maxBuffer:16*1024*1024,timeout:45000});
 if(!acceptable.includes(r.status)&&exe.endsWith('gpg.exe'))console.error(r.stderr?.toString().replaceAll(root,'<BANC>')); if(!acceptable.includes(r.status)) throw Error(path.basename(exe)+': '+args[0]+' code '+(r.status??r.error?.code));
 return r;
}
const dk=(...args)=>call('docker.exe',args).stdout.toString().trim();
assert(!process.env.DOCKER_HOST);
assert.equal(dk('context','inspect','--format','{{.Endpoints.docker.Host}}'),'npipe:////./pipe/dockerDesktopLinuxEngine');
console.log(call(exe,['--version']).stdout.toString().split(/\r?\n/)[0]);
const image='sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3';
const nom='fr-portabilite-'+crypto.randomBytes(6).toString('hex');
let cont;
try{
 cont=dk('run','--detach','--pull=never','--network','none','--name',nom,'--label','fr.fixture=sauvegarde-portable','--tmpfs','/var/lib/postgresql:rw,size=128m','--env','POSTGRES_HOST_AUTH_METHOD=trust',image);
 assert.match(cont,/^[a-f0-9]{64}$/);
 assert.equal(dk('inspect','--format','{{.Name}} {{.HostConfig.NetworkMode}} {{index .Config.Labels "fr.fixture"}}',cont),'/'+nom+' none sauvegarde-portable');
 let pret=false;for(let i=0;i<30&&!pret;i++){pret=call('docker.exe',['exec',cont,'pg_isready','-q','-U','postgres'],{acceptable:[0,1,2]}).status===0;if(!pret)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,500);}
 assert(pret);
 const sql=(db,req)=>dk('exec',cont,'psql','-X','-v','ON_ERROR_STOP=1','-At','-U','postgres','-d',db,'-c',req);
 dk('exec',cont,'createdb','-U','postgres','source');
 sql('source',"CREATE TABLE inventaire (id integer PRIMARY KEY, nom text NOT NULL); INSERT INTO inventaire VALUES (1,'synthetique-1'),(2,'synthetique-2'); CREATE VIEW total AS SELECT count(*) FROM inventaire;");
 dk('exec',cont,'pg_dump','-U','postgres','-Fc','--file=/var/lib/postgresql/fixture.dump','source');
 fs.writeFileSync(path.join(a,'fixture.dump'),call('docker.exe',['exec',cont,'cat','/var/lib/postgresql/fixture.dump']).stdout);
 fs.writeFileSync(path.join(a,'document-synthetique.txt'),'Document synthetique de test\n');
 const noms=['fixture.dump','document-synthetique.txt'];
 const manifeste=Object.fromEntries(noms.map(n=>[n,digest(path.join(a,n))]));
 fs.writeFileSync(path.join(a,'manifest.json'),JSON.stringify(manifeste));
 const archive=path.join(root,'export.tar');
 call('tar.exe',['-cf',archive,'-C',a,...noms,'manifest.json']);
 const chiffre=path.join(root,'export.tar.gpg'), extrait=path.join(root,'restaure.tar');
 const phrase=crypto.randomBytes(32).toString('base64')+'\n';
 const msys=p=>p.replace(/^[A-Za-z]:/,d=>'/'+d[0].toLowerCase()).replaceAll('\\','/');
 const opts=home=>['--no-options','--homedir',msys(home),'--batch','--pinentry-mode','loopback','--passphrase-fd','0','--no-symkey-cache','--no-auto-key-retrieve'];
 call(exe,[...opts(g1),'--cipher-algo','AES256','--output',msys(chiffre),'--symmetric',msys(archive)],{input:phrase});
 call(exe,[...opts(g2),'--output',msys(extrait),'--decrypt',msys(chiffre)],{input:phrase});
 assert.equal(digest(archive),digest(extrait));
 const mauvais=call(exe,[...opts(g2),'--output',msys(path.join(root,'refus-phrase.tar')),'--decrypt',msys(chiffre)],{input:'fixture-phrase-incorrecte\n',acceptable:[0,1,2]});
 assert.notEqual(mauvais.status,0);
 const falsifie=path.join(root,'corruption.gpg');const data=fs.readFileSync(chiffre);data[data.length-10]^=1;fs.writeFileSync(falsifie,data);
 const altered=call(exe,[...opts(g2),'--output',msys(path.join(root,'refus-integrite.tar')),'--decrypt',msys(falsifie)],{input:phrase,acceptable:[0,1,2]});
 assert.notEqual(altered.status,0);
 const liste=call('tar.exe',['-tf',extrait]).stdout.toString().trim().split(/\r?\n/);
 assert.deepEqual(liste,[...noms,'manifest.json']);
 call('tar.exe',['-xf',extrait,'-C',b]);
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(b,'manifest.json'),'utf8')),manifeste);
 for(const n of noms)assert.equal(digest(path.join(b,n)),manifeste[n]);
 call('docker.exe',['exec','-i',cont,'sh','-c','cat > /var/lib/postgresql/restaure.dump'],{input:fs.readFileSync(path.join(b,'fixture.dump'))});
 assert.match(dk('exec',cont,'pg_restore','--list','/var/lib/postgresql/restaure.dump'),/inventaire/);
 dk('exec',cont,'createdb','-U','postgres','restauree');
 dk('exec',cont,'pg_restore','--exit-on-error','--single-transaction','-U','postgres','-d','restauree','/var/lib/postgresql/restaure.dump');
 const projection='SELECT sha256(convert_to(json_agg(inventaire ORDER BY id)::text,\'UTF8\')) FROM inventaire;';
 assert.equal(sql('source',projection),sql('restauree',projection));
 assert.equal(sql('restauree','SELECT * FROM total;'),'2');
 console.log('Chiffrement, nouveau profil GnuPG, refus phrase, refus alteration, manifeste, restauration PostgreSQL et document : OK. Banc '+nom);
}finally{if(cont){assert.equal(dk('inspect','--format','{{.Name}} {{index .Config.Labels "fr.fixture"}}',cont),'/'+nom+' sauvegarde-portable');dk('stop','--time','5',cont);}}

'@ | node
```

## Prévol de qualification, alertes et non-régression

Tests ciblés : 36 réussis. Une invocation du prévol sur JSON synthétiques a accepté l’UTF-8 avec BOM, et a refusé la portée différente, le document trop grand et le chemin UNC, avant lecture de ce dernier.

```powershell
node --test --test-concurrency=2 tests/integration/fenetre-operateur.test.mjs tests/integration/approfondissement-preview.test.mjs tests/integration/preview-vercel.test.mjs tests/integration/mesure-pdf-preview.test.mjs tests/integration/restauration-preuve.test.mjs tests/integration/inventaire-dependances.test.mjs tests/integration/alertes-maintenance.test.mjs tests/integration/maintenance-admin-plus-http.test.mjs tests/documents/cible-blob.test.mjs tests/documents/maintenance-admin-plus.test.mjs tests/documents/transport-test-maintenance.test.mjs | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```


```powershell
@'

const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const d=fs.mkdtempSync(path.join(os.tmpdir(),'fr-prevol-cli-'));
const cible=type=>({vercel:{projet:'prj_fixture',deploiement:'dpl_'+type,hote:type+'.vercel.app',sha:'a'.repeat(40),protege:type==='recette'},neon:{projet:'projet-'+type,branche:'br-'+type,direct:'ep-'+type+'.c-1.eu-central-1.aws.neon.tech',pooler:'ep-'+type+'-pooler.c-1.eu-central-1.aws.neon.tech'},blob:{store:'store_'+type,prive:true}});
const maintenant=Date.now();
const a={operation:'pdf',debut:new Date(maintenant-60000).toISOString(),fin:new Date(maintenant+60000).toISOString(),recette:cible('recette'),production:cible('production')};
const aa=path.join(d,'accord.json'),oo=path.join(d,'observation.json'),xx=path.join(d,'trop-grand.json');
fs.writeFileSync(aa,'\uFEFF'+JSON.stringify(a));fs.writeFileSync(oo,JSON.stringify({environnement:'preview',cible:cible('recette')}));fs.writeFileSync(xx,' '.repeat(16385));
const run=(action,x,y)=>cp.spawnSync(process.execPath,['scripts/recette/verifier-fenetre-operateur.mjs',action,x,y],{encoding:'utf8',windowsHide:true,timeout:5000});
const ok=run('pdf',aa,oo);assert.equal(ok.status,0,ok.stderr);assert.match(ok.stdout,/CONCORDANCE_LOCALE/);
for(const [r,m] of [[run('blob',aa,oo),/FENETRE_OPERATEUR_REFUSEE/],[run('pdf',aa,xx),/USAGE_FENETRE_REFUSE/],[run('pdf',aa,'\\\\serveur-inaccessible.invalid\\partage\\observation.json'),/USAGE_FENETRE_REFUSE/]]){assert.equal(r.status,1);assert.match(r.stderr,m);}
console.log('CLI : accord avec BOM accepté, portée, taille et chemin UNC refusés.');

'@ | node
exit $LASTEXITCODE
```

La simulation du rejet définitif a donné un état différé. Le transport est exclusivement en mémoire. Aucun élément de remise réelle n’est revendiqué.

```powershell
@'

import assert from 'node:assert/strict'
import { traiterRemiseTechnique } from './server/documents/alertes-techniques.js'
const maintenant = '2026-12-21T12:00:00Z'
const scenarios=[
 ['deja_remis','remis','sans_objet','remis',0],
 ['etat_inconnu','inconnu','sans_objet','differe',0],
 ['absent_et_panne','absent',new Error('fixture temporaire'),'differe',1],
 ['absent_et_rejet','absent','refus_definitif','differe',1],
 ['absent_et_accepte','absent','remis','remis',1]
]
for(const [nom,etat,resultat,attendu,maxEnvois] of scenarios){
 let envois=0,prise=0;
 const pool={async query(sql,args){
   if(sql.includes('WITH candidate')){assert.match(sql,/tentative < 5/);assert.match(sql,/FOR UPDATE SKIP LOCKED/);prise++;return {rows:[{id:'fixture',code:'conversion_echec',niveau:'avertissement',destinataire:'test'}]};}
   assert.equal(args[2],attendu==='remis');
   return {rowCount:1};
 }};
 const transport={consulter:async()=>etat,envoyer:async()=>{envois++;if(resultat instanceof Error)throw resultat;return resultat;}};
 assert.equal(await traiterRemiseTechnique(pool,transport,{maintenant}),attendu);
 assert.equal(prise,1);
 assert.equal(envois,maxEnvois);
 console.log(nom+' : '+attendu+' / '+String(envois));
}

'@ | node --input-type=module
```

Le banc PostgreSQL a réussi 20 contrôles. Les instructions SQL exactes sont celles versionnées dans le lanceur. Le corpus, les mots de passe et les schémas sont synthétiques. L’exercice couvre les rapprochements de restauration, les transitions de schéma, la concurrence sur le gel et la reprise.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur | Tee-Object -FilePath (Join-Path $frBanc 'postgres-suite-livraison.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build|file persistante|Conteneur jetable'
exit $LASTEXITCODE
```

L’installation propre sous 22.23.5 a installé 297 paquets hors réseau. Suivent le build et les vérifications de package, PDF et ESLint.

```powershell
$ErrorActionPreference='Stop'
$frDestination=Join-Path $env:TEMP ('fr-reprise-sans-codex-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $frDestination | Out-Null
$frArchive=Join-Path $frDestination 'sources.tar'
git archive --format=tar --output=$frArchive fdeb27c
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
tar.exe -xf $frArchive -C $frDestination
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
Set-Location -LiteralPath $frDestination
npm.cmd ci --offline --ignore-scripts --no-audit --no-fund
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-package-preview.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 3
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run lint
exit $LASTEXITCODE
```

Sur la livraison avec le nouveau prévol : build, neuf PDF inchangés et 286 tests réussis, aucun ignoré.

```powershell
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 2
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-apres-prevol-operateur.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

## Reproductibilité et fins de ligne du build

Comparaison de 217 fichiers, avec 54 écarts exclusivement CRLF et les mêmes versions de Vite, Rollup, esbuild, React et React Router. La troisième copie, dont seules ces fins de ligne ont changé, reproduit le bundle du worktree, et le vérificateur de build réussit.

```powershell
$frCopie=Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter 'fr-reprise-sans-codex-*' | Sort-Object CreationTimeUtc -Descending | Select-Object -First 1
if(-not $frCopie){throw 'Copie propre absente'}
$env:FR_REPRISE_COMPARE=$frCopie.FullName
@'
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const source=process.cwd(),ref=process.env.FR_REPRISE_COMPARE;
const fichiers=cp.execFileSync('git',['ls-files','-z','--','src','public','server','package.json','package-lock.json','vite.config.js','index.html'],{encoding:'utf8'}).split('\0').filter(Boolean);
const diff=fichiers.filter(n=>!fs.readFileSync(path.join(source,n)).equals(fs.readFileSync(path.join(ref,n))));
const lf=diff.filter(n=>fs.readFileSync(path.join(source,n),'utf8').replace(/\r\n/g,'\n')===fs.readFileSync(path.join(ref,n),'utf8').replace(/\r\n/g,'\n'));
const vite=(root)=>JSON.parse(fs.readFileSync(path.join(root,'node_modules','vite','package.json'),'utf8')).version;
const lock=(root)=>Object.fromEntries(['vite','rollup','esbuild','react','react-router','@vitejs/plugin-react'].map(p=>[p,JSON.parse(fs.readFileSync(path.join(root,'node_modules',p,'package.json'),'utf8')).version]));
const index=(root)=>fs.readdirSync(path.join(root,'dist','assets')).filter(n=>/^index-.*\.js$/.test(n));
console.log(JSON.stringify({fichiers:fichiers.length,ecarts:diff.length,seulementCRLF:lf.length,autres:diff.filter(n=>!lf.includes(n)),versionsSource:lock(source),versionsCopie:lock(ref),indexSource:index(source),indexCopie:index(ref)}));
'@ | node
exit $LASTEXITCODE
```

```powershell
$ErrorActionPreference='Stop'
$frReference=Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter 'fr-reprise-sans-codex-*' | Sort-Object CreationTimeUtc -Descending | Select-Object -First 1
if(-not $frReference){throw 'Copie propre de reference absente'}
$frCible=Join-Path $env:TEMP ('fr-reprise-crlf-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $frCible | Out-Null
$frArchive=Join-Path $frCible 'sources.tar'
git archive --format=tar --output=$frArchive fdeb27c
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
tar.exe -xf $frArchive -C $frCible
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
$env:FR_COPIE_CRLF=$frCible
@'
const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const fichiers=cp.execFileSync('git',['ls-files','-z','--','src','public','server','package.json','package-lock.json','vite.config.js','index.html'],{encoding:'utf8'}).split('\0').filter(Boolean);
let n=0;
for(const f of fichiers){
 const cible=path.join(process.env.FR_COPIE_CRLF,f),a=fs.readFileSync(f),b=fs.readFileSync(cible);
 if(a.equals(b))continue;
 if(a.toString('utf8').replace(/\r\n/g,'\n')!==b.toString('utf8').replace(/\r\n/g,'\n'))throw Error('Changement non CRLF');
 fs.copyFileSync(f,cible);n++;
}
console.log('Entrees modifiees uniquement par les fins de ligne : '+n);
'@ | node
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
New-Item -ItemType Junction -Path (Join-Path $frCible 'node_modules') -Target (Join-Path $frReference.FullName 'node_modules') | Out-Null
Set-Location -LiteralPath $frCible
node node_modules/vite/bin/vite.js build --configLoader runner | Select-String 'dist/assets/index-.*\.js'
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
exit $LASTEXITCODE
```

## Inventaire et clôture

Inventaire des objets, worktrees, montages et profils sans lecture de leur contenu. `docker context inspect --format '{{.Endpoints.docker.Host}}'` a attesté le moteur local, `docker ps -a --format '{{.Names}}|{{.Image}}|{{.Status}}|{{.Mounts}}'` a fourni la liste. Une invocation PowerShell filtrée à huit lignes a retourné 1 après avoir produit ces lignes. Le manifeste privé de clôture contient les profils, les octets, les erreurs, les groupes et chemins à préserver. L’analyse s’appuie sur `git status --porcelain=v1 -uall -z`, `git rev-list --objects HEAD`, `git hash-object -- <chemin>` et les métadonnées fichiers. Les détails d’identité du candidat et de ses dépendances restent dans le rapport et le fichier privé.

Contrôles de clôture : `npm.cmd run lint`, `git -c core.safecrlf=false diff --check`, `git --no-optional-locks status --short --branch`, `git log -1 --format=%h`, `git show -s --format='%h %s' main develop` et `netstat -ano -p TCP | Select-String '127\.0\.0\.1:4188\s+\S+\s+LISTENING'`.

## Script du contrôle d’historique

```powershell
@'

const cp=require('node:child_process'),crypto=require('node:crypto');
const env={...process.env,GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'};
const git=(...args)=>cp.execFileSync('git',['--no-replace-objects',...args],{env,encoding:'utf8',maxBuffer:20e6});
const rows=git('cat-file','--batch-all-objects','--batch-check=%(objectname) %(objecttype) %(objectsize)').trim().split(/\r?\n/).map(x=>x.split(' '));
const paths=new Map();
for(const l of git('rev-list','--objects','--all','--reflog').split('\n')){const i=l.indexOf(' ');if(i>0)paths.set(l.slice(0,i),l.slice(i+1).trimEnd());}
const regs={
 cle_privee:/-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY(?: BLOCK)?-----/g,
 token_github:/\b(?:gh[pousr]_[A-Za-z0-9]{28,}|github_pat_[A-Za-z0-9_]{40,})\b/g,
 token_blob:/\bvercel_blob_rw_[A-Za-z0-9_]{20,}\b/g,
 token_resend:/\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{12,}\b/g,
 cle_aws:/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
 token_autre:/\b(?:sk_live_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{15,}|AIza[A-Za-z0-9_-]{30,})\b/g,
 dsn:/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\/@\s"']+:[^\/@\s"']+@[A-Za-z0-9_.-]+/ig,
 affectation:/\b(?:[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_KEY)[A-Z0-9_]*)\s*[:=]\s*(['"])[A-Za-z0-9_\-+/=]{16,}\1/gi,
 email:/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
};
const types={}, matches={}, review=[], people=new Set();
let total=0,bin=0,texte=0;
function scan(hash,type,b){
 total+=b.length;
 if(type==='blob'&&b.includes(0)){bin++;return;}
 texte++;
 const s=b.toString('utf8');
 const file=paths.get(hash)||'';
 const ctx=/^(?:tests|test)\//.test(file)?'test':/\.(?:md|txt)$/i.test(file)?'doc':/^\.(?:env(?:\..*)?|npmrc)$/.test(file.split('/').at(-1)||'')?'config_sensible':file?'source':'sans_chemin';
 if(ctx==='config_sensible') review.push({hash,ctx,cat:'nom_configuration'});
 for(const [cat,reg] of Object.entries(regs)){
  let n=0;
  for(const m of s.matchAll(reg)){
   if(cat==='email'){if(type==='commit'||type==='tag')continue; if(/@(?:example\.(?:org|net|com|test|invalid)|[^@]+\.(?:invalid|test)|users\.noreply\.github\.com)$/i.test(m[0]))continue; people.add(crypto.createHash('sha256').update(m[0].toLowerCase()).digest('hex'));}
   if(cat==='dsn'&&/@(?:localhost|127\.0\.0\.1|example(?:\.|$)|[A-Za-z0-9.-]+\.(?:invalid|test))(?:$|[/:])/i.test(m[0]))continue;
   if(cat==='cle_privee'&&!s.includes('-----END '))continue;
   n++;
  }
  if(n){const k=cat+':'+ctx;matches[k]=(matches[k]||0)+1;review.push({hash,ctx,cat,n});}
 }
}
(async()=>{
 const items=rows.filter(r=>r[1]!=='tree');
 for(const [,type] of rows)types[type]=(types[type]||0)+1;
 const p=cp.spawn('git',['--no-replace-objects','cat-file','--batch'],{env,windowsHide:true,stdio:['pipe','pipe','ignore']});
 const term=new Promise((ok,ko)=>{p.once('error',ko);p.once('close',ok)});
 p.stdin.end(items.map(r=>r[0]+'\n').join(''));
 let buf=Buffer.alloc(0), idx=0;
 for await(const part of p.stdout){buf=Buffer.concat([buf,part]);while(buf.length){const nl=buf.indexOf(10);if(nl<0)break;const [hash,type,sz]=buf.subarray(0,nl).toString('ascii').split(' ');const n=Number(sz);if(!Number.isSafeInteger(n))throw Error('Objet manquant ou invalide');if(buf.length<nl+n+2)break;if(hash!==items[idx]?.[0]||type!==items[idx][1]||buf[nl+n+1]!==10)throw Error('Flux incoherent');scan(hash,type,buf.subarray(nl+1,nl+n+1));buf=buf.subarray(nl+n+2);idx++;}}
 if(await term!==0||idx!==items.length||buf.length)throw Error('Lecture incomplete');
 console.log(JSON.stringify({types,paths:paths.size,texte,bin,total,matches,emailDistinct:people.size,reflogs:paths.size,review:review.filter(r=>r.cat!=='email'||r.ctx==='sans_chemin'),emailCandidates:review.filter(r=>r.cat==='email').map(r=>[r.hash,r.ctx,r.n])}));
})().catch(e=>{console.error(e.message);process.exitCode=1});

'@ | node
```

Le présent relevé couvre les commandes déterminantes et les échecs connus. Les recherches exploratoires de titres et certains détails d’invocation ne sont pas retranscrits à l’unité. Les résultats, limites et décisions sont regroupés dans le [rapport de suite](RAPPORT-SUITE-LOCALE.md).
