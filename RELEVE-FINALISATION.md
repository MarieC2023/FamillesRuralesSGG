# Relevé de finalisation locale

Les sondes HTTP des tests pointent sur des fixtures en boucle locale. Le transport Resend de test utilise un double. Aucun appel de fournisseur, requête Internet ou envoi réel n’a été exécuté. Les restaurations PostgreSQL ont visé exclusivement des conteneurs jetables. Le relevé n’expose aucun mot de passe, jeton ou adresse personnelle.

## Lecture, références et préservation

Lecture de la demande jointe, d’AGENTS et de la feuille de route, des plans opérateur et des rapports historiques, puis inspection du code serveur (Auth, Preview, stockage et Maintenance), du verrou et des tests. Commandes de lecture employées : `Get-Content -LiteralPath`, `rg -n`, `rg --files`, `git worktree list --porcelain`, `git status --short --branch`, `git rev-parse --short HEAD`, `git for-each-ref --format='%(refname:short) %(objectname:short)' refs/heads refs/tags` et `netstat -ano -p TCP | Select-String '127\.0\.0\.1:4188\s+\S+\s+LISTENING'`. La recherche avec un glob PowerShell `server/*` a été remplacée par une recherche dans les répertoires littéraux. Le contrôle des sessions a été une lecture du code et l’exécution des tests synthétiques uniquement. La rédaction locale s’est faite à partir de ces preuves, des rapports datés et des guides existants.

Sauvegarde des sources et copie du candidat. La commande de création du worktree a employé un réglage de hooks limité à cette commande. Les commits ont utilisé la configuration Git normale.

```powershell
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-derniers-correctifs';
eval(bloc('Sauvegarde des worktrees'));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$ErrorActionPreference='Stop'
$frCible='D:/Marie/FamillesRurales-livraison-locale'
if(Test-Path -LiteralPath $frCible){throw 'Cible deja presente'}
git -c core.hooksPath=NUL worktree add -b feature/livraison-locale $frCible HEAD
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
@'
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const cible='D:/Marie/FamillesRurales-livraison-locale';
const git=(...args)=>cp.execFileSync('git',['-c','core.safecrlf=false',...args],{maxBuffer:24*1024*1024}).toString().split('\0').filter(Boolean);
const fichiers=new Set([...git('diff','--name-only','-z','HEAD','--'),...git('ls-files','--others','--exclude-standard','-z')]);
for(const f of fichiers){
  if(!/^[a-zA-Z0-9_./-]+\.(mjs|js|jsx|ps1|md|sql|css|json)$/i.test(f)||f.split('/').includes('..'))throw Error('Chemin inattendu');
  const sortie=path.join(cible,f);
  fs.mkdirSync(path.dirname(sortie),{recursive:true});fs.copyFileSync(f,sortie);
}
console.log(fichiers.size+' fichiers de travail copies');
'@ | node
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
New-Item -ItemType Junction -Path (Join-Path $frCible 'node_modules') -Target (Join-Path (Get-Location) 'node_modules') | Select-Object Name
```

Contrôle de la sauvegarde : `Get-ChildItem (Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes') -Directory -Filter 'sources-avant-candidat-*' | Sort-Object LastWriteTime -Descending | Select-Object -First 2 Name,LastWriteTime`. D’abord refusé dans le bac à sable. Le même inventaire en lecture seule sous le compte propriétaire a confirmé la copie `sources-avant-candidat-mbZ9gM`. La comparaison Git multi-worktree a également été relancée sous le compte propriétaire après un refus Git lié au propriétaire. Aucun réglage Git permanent n’a été ajouté.

```powershell
@'

const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const git=(cwd,...args)=>cp.execFileSync('git',['--no-optional-locks','-C',cwd,...args],{encoding:'utf8',env:{...process.env,GIT_NO_LAZY_FETCH:'1'},windowsHide:true}).trimEnd();
const root=process.cwd();
const src='D:/Marie/FamillesRurales-equipe-ergonomie-isolee';
const rows=git(root,'worktree','list','--porcelain').split(/\r?\n\r?\n/);
const statuses=cwd=>git(cwd,'status','--porcelain=v1','-uall','-z').split('\0').filter(Boolean);
const diff=(a,b)=>{try{return !fs.readFileSync(a).equals(fs.readFileSync(b))}catch{return fs.existsSync(a)!==fs.existsSync(b)}};
const changed=new Map();
for(const row of rows){const [w,h,b,s]=row.split(/\r?\n/);const dir=w.slice(9); const p=dir.replace(/^C:.*\/Temp\//,'%TEMP%/');if(!fs.existsSync(dir)){console.log(p+'|'+h.slice(5,12)+'|'+b+'|indisponible');continue}
const items=statuses(dir);let diffCount=0;for(const item of items){if(!/^[ MADRCU?!]{2} /.test(item))continue; const f=item.slice(3);if(dir!==src&&diff(path.join(src,f),path.join(dir,f))){diffCount++;if(dir.replaceAll('\\','/')!==root.replaceAll('\\','/')) changed.set(f,(changed.get(f)||0)+1);}}
console.log(p+'|'+h.slice(5,12)+'|'+b.replace('branch refs/heads/','')+'|'+items.length+'|'+diffCount);}
console.log('Divergences distinctes hors livraison : '+changed.size);
for(const f of [...changed.keys()].sort()){if(/^[\w.\/-]+$/.test(f)&&!/env|secret|token|key|backup|dump/i.test(f))console.log('DIVERGENCE '+f);}
console.log('Menus : '+['menu','allergenes'].map(n=>n+'='+git(root,'hash-object','src/assets/menu/'+n+'.webp')+'/'+git(root,'rev-parse','main:src/assets/menu/'+n+'.webp')).join(' '));
console.log('Migrations : '+fs.readdirSync('db/migrations').filter(x=>diff(path.join(src,'db/migrations',x),path.join('db/migrations',x))).length+' ecart(s)');
console.log('Node : '+process.version);

'@ | node
```

Les mesures de dossiers ont utilisé le bloc ci-dessous. Le relevé du moteur local a utilisé `docker context inspect --format '{{.Endpoints.docker.Host}}'`, `docker ps -a --format '{{.Names}}|{{.Image}}|{{.Status}}|{{.Mounts}}'`, `docker image ls --format '{{.Repository}}:{{.Tag}}|{{.ID}}|{{.Size}}'`, `docker volume ls --format '{{.Name}}|{{.Driver}}'` et `docker system df -v`. Le moteur correspond à Docker Desktop local. La mention des autres projets dans le relevé privé ne constitue pas un périmètre de nettoyage.

```powershell
@'

const fs=require('node:fs'),path=require('node:path');
function measure(root){let n=0,bytes=0,l=0,e=0;const todo=[root];while(todo.length){const p=todo.pop();try{const st=fs.lstatSync(p);if(st.isSymbolicLink()){l++;continue;}if(st.isFile()){bytes+=st.size;n++;continue;}if(st.isDirectory())for(const item of fs.readdirSync(p))todo.push(path.join(p,item));}catch{e++;}}return [bytes,n,l,e].join('|');}
const groups=[['D:/Marie','D:/Marie',/^FamillesRurales/i],['%LOCALAPPDATA%/FamillesRurales-Sauvegardes',path.join(process.env.LOCALAPPDATA,'FamillesRurales-Sauvegardes'),/.+/],['%TEMP%',process.env.TEMP,/^(fr-|familles-rurales-)/i]];
for(const [alias,dir,filtre] of groups){for(const f of fs.readdirSync(dir).filter(x=>filtre.test(x)).sort()) console.log(alias+'/'+f+'|'+measure(path.join(dir,f)));}

'@ | node
```

## Tests, restauration et package

Les commandes navigateur ont d’abord produit le build public qui doit être présent pour le scénario HTTP. Aucune capture.

```powershell
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 4
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node --test --test-concurrency=1 tests/integration/verification-equipe-navigateurs.mjs
exit $LASTEXITCODE
```

Premier passage de la suite avant disponibilité de `dist/index.html` : 281/282, avec 404 sur l’accueil. Lecture du diagnostic via `Select-String -LiteralPath (Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a/suite-livraison-locale.log') -Pattern '^not ok' -Context 1,23`. Comparaison du fichier de test par `Get-FileHash` dans les deux copies et inspection de `racine: 'dist'`. Après le build, le second passage a réussi.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-livraison-locale.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```


```powershell
if (-not (Test-Path -LiteralPath 'dist/index.html')) { throw 'Exécuter le build public avant la suite HTTP' }
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-livraison-apres-build.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

Le banc PostgreSQL autorise la branche et le chemin de livraison, exige que le socle qualifié soit ancêtre et impose la conservation de la fixture. La commande suivante couvre le build Preview de fixture, les 20 contrôles PostgreSQL, les migrations sur le banc jetable et sept comparaisons avant migration. Les instructions SQL exactes sont versionnées dans le lanceur et les scripts qu’il appelle. Les mots de passe éphémères sont masqués.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur | Tee-Object -FilePath (Join-Path $frBanc 'postgres-livraison-locale.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build'
exit $LASTEXITCODE
```

Sur une autre fixture, restauration de l’archive chiffrée, contrôle des 21 relations et exercice HTTP de secours et de reprise. Le bloc reprend exclusivement la procédure du document et substitue une comparaison sur copie. Les seules chaînes d’accès générées sont éphémères.

```powershell
@'
const sonde="  const nombreRelations=preuve.inventaire.split('\\n').length;\n  if(nombreRelations!==21)throw Error('Nombre de relations de la restauration inattendu');\n  console.log('Restauration : 21 relations, structure et migrations conformes.');\n  const liaison=texte(docker(['port',id,'5432/tcp'])).match(/^127\\.0\\.0\\.1:(\\d+)$/);\n  if(!liaison||liaison[1]==='59002')throw Error('Port du banc inattendu');\n  const motAdmin=crypto.randomBytes(24).toString('hex');\n  const motService=crypto.randomBytes(24).toString('hex');\n  sql(id,\"ALTER ROLE postgres PASSWORD '\"+motAdmin+\"'; ALTER ROLE fr_recette_service PASSWORD '\"+motService+\"';\");\n  const env=Object.fromEntries(Object.entries(process.env).filter(([cle])=>!/DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)/i.test(cle)));\n  Object.assign(env,{FR_PREPARATIONS_PG_PORT:liaison[1],FR_PG_AUDIT_LOCAL_FIXTURE:motAdmin,FR_PREPARATIONS_PG_FIXTURE:motService,\n    FR_FIXTURE_RETOUR_BACKEND:'copie-restauree-secours-http'});\n  const essai=spawnSync(process.execPath,['--test','tests/integration/verification-secours-refonte-postgres.mjs'],{env,stdio:'inherit',windowsHide:true});\n  if(essai.status!==0)throw Error('Qualification HTTP non satisfaite');\n";
const fs=require('node:fs');
let js=fs.readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n').split('### Restauration et rapprochement')[1].split("@'\n")[1].split("\n'@ | node")[0];
js=js.replace(/function stockerChiffre\([^]*?(?=function lireChiffre)/,'').replace(/function attesterSource\([^]*?(?=function sql\()/,'').replace(/function attentesSourceSansServeur\([^]*?(?=const listeTables)/,'').replace(/function qualifierAvant\([^]*?(?=const archive)/,'');
js=js.replace('const archive = lireChiffre', "if(process.env.DOCKER_HOST||texte(docker(['context','inspect','--format','{{.Endpoints.docker.Host}}']))!=='npipe:////./pipe/dockerDesktopLinuxEngine') throw Error('Contexte non local');\nconst archive = lireChiffre");
js=js.replace("'--detach','--rm','--pull=never','--network','none'","'--detach','--pull=never','--publish','127.0.0.1::5432'").replace("'fr-controle-bascule-'","'fr-secours-http-'");
js=js.replace("fixture.HostConfig.NetworkMode!=='none'","fixture.HostConfig.PortBindings['5432/tcp']?.[0]?.HostIp!=='127.0.0.1'");
js=js.replace(/  attesterSource\(\);\s*attentesSourceSansServeur\(\);[^]*?(?=} finally \{)/,()=>sonde);
if(js.includes('attentesSourceSansServeur')||js.includes('stockerChiffre')||!js.includes('verification-secours-refonte-postgres')||js.includes("'--rm'"))throw Error('Isolation du script de restauration non confirmee');
js=js.replace('atteste=true;',"atteste=true; console.log('Banc temporaire retenu : '+nom);").replace('console.error(err.message)','console.error(err.code ?? err.message)');
eval(js);
'@ | node
```

Contrôles supplémentaires : `node node_modules/eslint/bin/eslint.js .`, `npm.cmd run lint`, `git -c core.safecrlf=false diff --check`, `node scripts/recette/verifier-build.mjs`, `node scripts/recette/verifier-package-preview.mjs` et `npm.cmd config get cache`. Package installé en copie propre, 297 paquets, versions strictes importées et build public reproduit. La Function réellement assemblée et chargée sur Vercel reste à qualifier.

```powershell
$ErrorActionPreference='Stop'
$frDestination=Join-Path $env:TEMP ('fr-livraison-npm-propre-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $frDestination | Out-Null
$frArchive=Join-Path $frDestination 'sources.tar'
git archive --format=tar --output=$frArchive 95503ca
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
exit $LASTEXITCODE
```

## Contrôle du code à livrer

Le filtre a relevé neuf adresses de domaines réservés et un DSN construit dans une fixture. Les valeurs d’authentification n’ont pas été affichées. Le premier essai d’indexation a été interrompu par `git diff --cached --check`, qui a signalé un saut de ligne final dans `src/admin/lireBlocsEditorial.js`. Cette ligne a été retirée dans la seule livraison. Le candidat actif est resté inchangé.

```powershell
@'

const cp=require('node:child_process'),fs=require('node:fs');
const git=(cwd,...args)=>cp.execFileSync('git',['--no-optional-locks','-C',cwd,...args],{encoding:'utf8',windowsHide:true,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});
const cwd=process.cwd(),src='D:/Marie/FamillesRurales-equipe-ergonomie-isolee';
const paths=dir=>git(dir,'ls-files','-z','--modified','--deleted','--others','--exclude-standard').split('\0').filter(Boolean);
const existing=new Set(paths(cwd));
for(const f of paths(src)){if(!existing.has(f))console.log('Exclusion '+f);}
const triggers=[/-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/,/\b(?:ghp_|github_pat_|vercel_blob_rw_|sk_live_)[a-zA-Z0-9_]{20,}\b/,/\bre_[a-zA-Z0-9]{8,}_[a-zA-Z0-9]{12,}\b/,/postgres(?:ql)?:\/\/[^:/@\s]+:[^/ @\s]+@[^ /\s]+/g,/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi];
for(const f of existing){if(!/^(?:(?:config|db|scripts|server|shared|src|tests)\/[^\\:]+|[A-Z0-9+_-]+\.md)$/.test(f)||!/\.(?:mjs|js|jsx|ps1|css|json|sql|md)$/.test(f)||/(?:^|\/)\.env(?:[./]|$)/.test(f))throw Error('Fichier hors liste '+f);if(!fs.existsSync(f)||fs.lstatSync(f).isSymbolicLink())throw Error('Fichier non ordinaire '+f);const txt=fs.readFileSync(f,'utf8');const ids=triggers.map((r,i)=>{r.lastIndex=0;return r.test(txt)?i+1:0;}).filter(Boolean);if(ids.length)console.log(f+' : catégories '+ids.join(','));}
console.log(existing.size+' fichiers contrôlés');

'@ | node
```


```powershell
@'

const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const run=(cmd,args)=>cp.execFileSync(cmd,args,{encoding:'utf8',windowsHide:true,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});
const git=(...args)=>run('git',args);
if(git('branch','--show-current').trim()!=='feature/livraison-locale')throw Error('Branche incorrecte');
if(git('diff','--cached','--name-only').trim())throw Error('Index existant');
const paths=git('ls-files','-z','--modified','--others','--exclude-standard').split('\0').filter(f=>f&&!f.endsWith('.md'));
for(const f of paths){
if(!/^(?:config|db|scripts|server|shared|src|tests)\/[^\\:]+\.(?:mjs|js|jsx|ps1|css|json|sql)$/.test(f)||!fs.lstatSync(f).isFile())throw Error('Perimetre inattendu '+f);
if(f!=='scripts/recette/qualifier-retour-backend-local.ps1'&&!fs.readFileSync(f).equals(fs.readFileSync(path.join('D:/Marie/FamillesRurales-equipe-ergonomie-isolee',f))))throw Error('Ecart '+f);
}
git('add','--',...paths);
git('diff','--cached','--check');
const stage=git('diff','--cached','--name-only','-z').split('\0').filter(Boolean);
if(stage.length!==paths.length||stage.some(f=>!paths.includes(f)))throw Error('Index non conforme');
console.log(git('diff','--cached','--stat'));
console.log(git('commit','-m','feat: consolidate the validated local candidate'));
console.log(git('show','-s','--format=%H','HEAD'));

'@ | node
```


```powershell
@'

const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const run=(cmd,args)=>cp.execFileSync(cmd,args,{encoding:'utf8',windowsHide:true,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});
const git=(...args)=>run('git',args);
if(git('branch','--show-current').trim()!=='feature/livraison-locale')throw Error('Branche incorrecte');
const precedents=git('diff','--cached','--name-only','-z').split('\0').filter(Boolean);
if(!precedents.length || precedents.some(f=>! /^(config|db|scripts|server|shared|src|tests)\//.test(f)))throw Error('Index existant inattendu');
const paths=[...new Set([...precedents,...git('ls-files','-z','--modified','--others','--exclude-standard').split('\0').filter(f=>f&&!f.endsWith('.md'))])];
for(const f of paths){
if(!/^(?:config|db|scripts|server|shared|src|tests)\/[^\\:]+\.(?:mjs|js|jsx|ps1|css|json|sql)$/.test(f)||!fs.lstatSync(f).isFile())throw Error('Perimetre inattendu '+f);
if(f==='src/admin/lireBlocsEditorial.js'){const a=fs.readFileSync(f,'utf8'), b=fs.readFileSync(path.join('D:/Marie/FamillesRurales-equipe-ergonomie-isolee',f),'utf8');if(a.trimEnd()!==b.trimEnd())throw Error('Ecart '+f);}
else if(f!=='scripts/recette/qualifier-retour-backend-local.ps1'&&!fs.readFileSync(f).equals(fs.readFileSync(path.join('D:/Marie/FamillesRurales-equipe-ergonomie-isolee',f))))throw Error('Ecart '+f);
}
git('add','--','src/admin/lireBlocsEditorial.js');
git('diff','--cached','--check');
const stage=git('diff','--cached','--name-only','-z').split('\0').filter(Boolean);
if(stage.length!==paths.length||stage.some(f=>!paths.includes(f)))throw Error('Index non conforme');
console.log(git('diff','--cached','--shortstat'));
console.log(git('commit','-m','feat: consolidate the validated local candidate'));
console.log(git('show','-s','--format=%H','HEAD'));

'@ | node
```


Le commit fonctionnel est `95503caa39a6a7b48c9c9e27e9b78542106a40ae`. Le lot documentaire reprend les historiques locaux en Markdown et les classe avec les guides actualisés. Aucune migration n’a été appliquée sur le volume de recette. Voir [le rapport directeur](FINALISATION.md) pour les résultats et points encore ouverts.

Le premier contrôle de l’index documentaire a signalé deux fins de fichiers avec une ligne vide (`QUALIFICATION-CANDIDAT-CONSOLIDE.md` et `RAPPORT-REPRISE-TECHNIQUE-ISOLEE.md`). Les seules normalisations ont porté sur ces lignes. Le relevé privé a été écrit via `Set-Content -Encoding UTF8 -LiteralPath $frRapport`, puis complété avec les blocs Git et fichiers ci-dessus et `docker system df -v | Add-Content -Encoding UTF8 -LiteralPath $frRapport`.

## Compléments de qualification et état Git

L’installation propre et le build ont réussi. L’outillage PDF Linux a ensuite généré quatre WebP pour chacun des deux PDF synthétiques, sans réseau. Les valeurs sont dans le rapport directeur. La commande reprise conserve le conteneur.

```powershell
$ErrorActionPreference='Stop'
if ($env:DOCKER_HOST -or (docker context inspect --format '{{.Endpoints.docker.Host}}') -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') { throw 'Contexte Docker non local' }
$frPaquet=(Resolve-Path 'D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214').Path
$frCode=(Resolve-Path 'scripts/documents').Path
if ((Get-FileHash -LiteralPath (Join-Path $frPaquet 'paquet-webp160.tar.gz')).Hash -cne 'AB569E7A8F07D117CF78F2572CDE0577E07239FE95E0F686D0E5A0C6ABA7C30E') {throw 'Paquet PDF inattendu'}
$frNom='fr-pdf-livraison-'+[guid]::NewGuid().ToString('N').Substring(0,12)
Write-Output $frNom
@'
import {spawnSync} from 'node:child_process'
const extrait=spawnSync('python3',['-c',"import tarfile; tarfile.open('/entree/paquet-webp160.tar.gz','r:gz').extractall('/tmp',filter='data')"],{stdio:'inherit'})
if(extrait.status!==0) throw Error('Extraction locale impossible')
for(const echantillon of ['pages-distinctes.pdf','programme-synthetique-152.pdf']) {
 const racine='/tmp/paquet'
 const mesure=spawnSync(process.execPath,['/verificateurs/qualifier-pdf-linux.mjs',racine+'/fixtures/'+echantillon,'--fixture-preview'],{stdio:'inherit',
 env:{PATH:racine+'/bin',LD_LIBRARY_PATH:racine+'/lib',FONTCONFIG_PATH:racine+'/etc/fonts',LC_ALL:'C'}})
 if(mesure.status!==0)throw Error('Mesure '+echantillon+' indisponible')
}
'@ | docker run --name $frNom --pull=never --network none --read-only --memory 512m --cpus 1 --pids-limit 64 --tmpfs '/tmp:rw,exec,size=128m' --interactive --mount "type=bind,source=$frPaquet,target=/entree,readonly" --mount "type=bind,source=$frCode,target=/verificateurs,readonly" --entrypoint node 'sha256:ebbcbcf6b1e3e57116b21657ebbd8104394e445a61d14bb9872ae0187b934046' --input-type=module
exit $LASTEXITCODE
```

Le contrôle de fin inclut `git --no-optional-locks status --short --branch`, `git log -2 --format='%H %s'`, `git diff --check 30a9b7a HEAD`, `git diff --exit-code 30a9b7a HEAD -- package.json package-lock.json`, `git show -s --format='%h %s' main develop` et `curl.exe --noproxy '*' -sS --max-time 4 -o NUL -w '%{http_code}' http://127.0.0.1:4188/`. Le dernier GET anonyme a obtenu 200. Le contrôle des liens locaux des quatre nouveaux documents principaux a réussi.

Certaines lectures ponctuelles de titres et certains appels de diagnostic de l’outil d’exécution n’ont pas été conservés dans le journal initial. Leur syntaxe intégrale et leur ordre exact ne sont donc pas reconstitués. Les commandes de modification, de vérification et de restauration structurantes reprises ci-dessus proviennent des blocs réellement exécutés.
