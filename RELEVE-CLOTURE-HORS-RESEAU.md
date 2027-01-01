# Relevé de la clôture hors réseau

Base de travail `feature/livraison-locale` à `fdeb27c`, avec les changements de la campagne précédente. Lecture de la demande jointe via `node -e "process.stdout.write(require('node:fs').readFileSync(process.argv[1]))" '<chemin local de la demande>'`. Vérifications Git avec `git status --short --branch`, `git log -3 --oneline` et lectures `rg -n`, `rg --files` et `Get-Content -Encoding UTF8` sur les migrations, les garde-fous du serveur, les scripts opérateur et les tests. Les commandes de lecture ponctuelles de titres ne sont pas toutes conservées.

## Politique des alertes et suite

La migration 011 a été testée sur des conteneurs neufs et conservés. Premier passage : les vingt contrôles historiques passent, la politique échoue sur `could not determine data type of parameter $3`. Correction par typage explicite des paramètres optionnels. La deuxième exécution a vérifié l’état terminal, les délais, la réconciliation, la cadence, les limites quotidiennes et mensuelles, et l’arrêt entre réservation et émission. Le dernier passage vérifie aussi la pause de toutes les réservations après un quota fournisseur. Les requêtes exactes sont la migration et le test PostgreSQL versionnés. Les seuls rôles et mots de passe utilisés sont ceux des fixtures. Aucune connexion au volume persistant.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur | Tee-Object -FilePath (Join-Path $frBanc 'postgres-politique-alertes-final.log') | Select-String 'tests|pass|fail|not ok|Conteneur|cohérente|Error|ERROR|exception'
exit $LASTEXITCODE
```

Le premier passage global a obtenu 286/287, à cause du verrou historique absent de son cache. Un second essai avec un nouveau dossier temporaire a eu sept échecs de prévol car les autres outillages déjà épinglés n’y étaient pas présents. Les contrôles d’empreintes des lanceurs ont été préservés. Le verrou manquant a été recopié depuis la source locale correspondant à son SHA-256, sans écrasement. Le prévol et les 288 tests ont alors réussi.

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$frVerrou = 'D:/Marie/FamillesRurales-reprise-locale/scram/package-lock.json'
$frCible=Join-Path $frBanc 'familles-rurales-prototypes-38c20f09/scram/package-lock.json'
$frAttendu='87368F12459F79D40E44D201CC040D719E46549442FF8FB4061C7D3176FB3BA2'
if((Get-FileHash -LiteralPath $frVerrou).Hash -cne $frAttendu){throw 'Verrou historique divergent'}
$env:FR_VERROU_SOURCE=$frVerrou
$env:FR_VERROU_CIBLE=$frCible
node -e "const fs=require('node:fs');const a=process.env.FR_VERROU_SOURCE,b=process.env.FR_VERROU_CIBLE;if(!fs.existsSync(b))fs.copyFileSync(a,b,fs.constants.COPYFILE_EXCL);"
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
if((Get-FileHash -LiteralPath $frCible).Hash -cne $frAttendu){throw 'Copie du verrou divergente'}
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node scripts/recette/qualifier-auth-neon-b.mjs --inventaire
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-politique-alertes-finale.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

Contrôles ciblés : secours HTTP, politique Maintenance et nouveau cycle de vie des profils.

```powershell
node --test tests/integration/recette-secours-v3.test.mjs tests/integration/maintenance-admin-plus-http.test.mjs tests/integration/profils-navigateur-local.test.mjs | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

Chrome a d’abord dépassé le délai lors de la fermeture du processus. Le profil de cet essai a été conservé. Après fermeture par le protocole et attente de sortie, Chrome et Firefox ont passé chacun le parcours des cartes historiques, sans capture.

```powershell
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node --test --test-concurrency=1 --test-name-pattern 'cartes historiques' tests/integration/verification-equipe-navigateurs.mjs
exit $LASTEXITCODE
```


## Sauvegarde GnuPG

La première commande a échoué avant création de la fixture, car PowerShell a converti un caractère accentué du repère de lecture. La relance emploie une échappée Unicode. L’archive, son empreinte et la phrase synthétique sont remises dans deux dossiers privés distincts. Aucune sauvegarde existante n’a été modifiée. Les chemins de remise sont documentés dans le [guide](GUIDE-SAUVEGARDE-PORTABLE.md).

```powershell
@'
const fs=require('node:fs');
const fichier=fs.readFileSync('RELEVE-SUITE-LOCALE.md','utf8').replaceAll('\r\n','\n');
const bloc=fichier.split('## Chiffrement portable et restauration synth\u00e9tique')[1].split("@'\n")[1].split("\n'@ | node")[0];
if(!bloc.includes("POSTGRES_HOST_AUTH_METHOD=trust")||!bloc.includes("'--network','none'")||!bloc.includes('document-synthetique.txt')||bloc.includes("'--rm'"))throw Error('Banc portable inattendu');
const repere=" console.log('Chiffrement, nouveau profil GnuPG";
if (bloc.split(repere).length!==2)throw Error('Fin du banc inattendue');
const preuve=String.raw`
 const prive=path.join(process.env.LOCALAPPDATA,'FamillesRurales-Sauvegardes');
 const support=fs.mkdtempSync(path.join(prive,'fixture-transfert-'));
 const secret=fs.mkdtempSync(path.join(prive,'phrase-exercice-hors-support-'));
 fs.copyFileSync(chiffre,path.join(support,'fixture-portable.tar.gpg'),fs.constants.COPYFILE_EXCL);
 fs.writeFileSync(path.join(support,'SHA256.txt'),digest(chiffre)+'  fixture-portable.tar.gpg\n',{flag:'wx'});
 fs.writeFileSync(path.join(secret,'phrase-synthetique.txt'),phrase,{flag:'wx',mode:0o600});
 console.log('Fixture : '+path.basename(support)+' ; phrase de test : '+path.basename(secret));
`;
eval(bloc.replace(repere,preuve+repere));
'@ | node
exit $LASTEXITCODE
```

## Métadonnées et inventaires

L’analyse des références locales utilise `git --no-replace-objects rev-list --objects --all --reflog`, `git --no-replace-objects cat-file blob <identifiant>` et `git log --all --reflog --format=%h --find-object=<identifiant>`. Les adresses sont rapprochées dans la mémoire de l’analyse et exclues de la sortie. Premier passage PDF natif via stdin : 29 échecs de lecture. La relance avec des copies privées et `C:/Program Files/Git/mingw64/bin/pdftotext.exe CHEMIN -` produit le texte des 29 PDF en mémoire. L’exécutable pdfinfo Windows attendu n’est pas présent. Le contrôle Linux à partir du paquet local épinglé a qualifié les 29 métadonnées. Les valeurs d’auteur et les coordonnées ne sont ni imprimées ni consignées.

```powershell
$ErrorActionPreference='Stop'
if ($env:DOCKER_HOST -or (docker context inspect --format '{{.Endpoints.docker.Host}}') -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') { throw 'Contexte non local' }
$frPrive=Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes'
$frCopies=(Get-ChildItem -LiteralPath $frPrive -Directory -Filter 'banc-audit-pdf-*' | Sort-Object CreationTimeUtc -Descending | Select-Object -First 1).FullName
if (-not $frCopies -or @(Get-ChildItem -LiteralPath $frCopies -File -Filter '*.pdf').Count -ne 29) { throw 'Copies privees inattendues' }
$frPaquet=(Resolve-Path 'D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214').Path
if ((Get-FileHash -LiteralPath (Join-Path $frPaquet 'paquet-webp160.tar.gz')).Hash -cne 'AB569E7A8F07D117CF78F2572CDE0577E07239FE95E0F686D0E5A0C6ABA7C30E') {throw 'Paquet PDF inattendu'}
$frNom='fr-audit-pdf-'+[guid]::NewGuid().ToString('N').Substring(0,12)
Write-Output $frNom
@'
import glob, json, os, re, subprocess, tarfile
tarfile.open('/paquet/paquet-webp160.tar.gz').extractall('/tmp',filter='data')
racine='/tmp/paquet'
env={**os.environ,'LD_LIBRARY_PATH':racine+'/lib','FONTCONFIG_PATH':racine+'/etc/fonts','LC_ALL':'C'}
stats={'pdf':0,'meta':0,'auteurRenseigne':0,'xmp':0,'xmpAdresse':0,'objetsAvecAuteur':[]}
for f in sorted(glob.glob('/copies/*.pdf')):
    stats['pdf']+=1
    info=subprocess.run([racine+'/bin/pdfinfo',f],env=env,capture_output=True,timeout=10)
    if info.returncode!=0: continue
    stats['meta']+=1
    if re.search(rb'^Author:[ \t]*\S+',info.stdout,re.M):
        stats['auteurRenseigne']+=1
        stats['objetsAvecAuteur'].append(os.path.basename(f).split('.')[0])
    xmp=subprocess.run([racine+'/bin/pdfinfo','-meta',f],env=env,capture_output=True,timeout=10)
    if xmp.returncode==0 and xmp.stdout.strip():
        stats['xmp']+=1
        if re.search(rb'[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}',xmp.stdout): stats['xmpAdresse']+=1
print(json.dumps(stats))
'@ | docker run --name $frNom --pull=never --network none --read-only --memory 512m --pids-limit 64 --tmpfs '/tmp:rw,exec,size=128m' --interactive --mount "type=bind,source=$frPaquet,target=/paquet,readonly" --mount "type=bind,source=$frCopies,target=/copies,readonly" --entrypoint python3 'sha256:ebbcbcf6b1e3e57116b21657ebbd8104394e445a61d14bb9872ae0187b934046' -
exit $LASTEXITCODE
```

Les 59 chemins ont été rapprochés avec `git show HEAD:<chemin>` et les empreintes des fichiers dans chaque worktree. Les listes individuelles, les tailles et les catégories sont dans les rapports JSON privés nommés dans le [rapport de clôture](RAPPORT-CLOTURE-HORS-RESEAU.md). Les profils ont été comptés sans examiner les contenus ni traverser les liens. Aucun nettoyage historique autorisé ou exécuté.

## Construction de référence

Première comparaison : installation hors réseau, mêmes versions et mêmes entrées applicatives. Les deux builds de 65 fichiers sont identiques. La comparaison normalise un checkout Windows par les règles Git de la branche et reprend une archive de référence. Le manifeste ne contient que les chemins de sortie, tailles et empreintes. L’artefact exact est à désigner par le SHA du commit effectivement construit.

```powershell
$banc=Join-Path $env:TEMP 'fr-build-reproductible-PDb6de'
node scripts/recette/verifier-build.mjs (Join-Path $banc 'archive/dist')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-build.mjs (Join-Path $banc 'checkout/dist')
exit $LASTEXITCODE
```

Les mêmes contrôles ont ensuite été exécutés sur deux copies issues du commit `16e8c8d`, avec Node 22.23.5 et le verrou intact. Les neuf PDF ont été contrôlés dans chaque sortie. Le manifeste comprend 65 fichiers et vaut `7e75b63caeec591850a8f1fb28dd7686f7c2e12452340e3e792a477aaa45bc1b`.

```powershell
@'

const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const source=process.cwd();
const root=fs.mkdtempSync(path.join(os.tmpdir(),'fr-build-reproductible-'));
const a=path.join(root,'archive'),b=path.join(root,'checkout');
fs.mkdirSync(a);fs.mkdirSync(b);
const run=(exe,args,cwd=source)=>{
 const r=cp.spawnSync(exe,args,{cwd,encoding:'utf8',windowsHide:true,maxBuffer:16e6,timeout:120000});
 if(r.status!==0)throw Error(exe+' '+args[0]+': '+(r.stderr||r.stdout||r.error?.code));
 return r.stdout.trim();
};
const sha=run('git',['rev-parse','HEAD']);
const archive=path.join(root,'sources.tar');
run('git',['archive','--format=tar','--output='+archive,sha]);
assert.equal(sha,'16e8c8d251cd1a06ca3a05d14d40718f71fea721');
const fichiers=[];
for(const cwd of [a,b]){
 run('tar.exe',['-xf',archive,'-C',cwd]);
 for(const f of fichiers){
  const v=fs.readFileSync(f,'utf8').replace(/\r?\n/g,cwd===a?'\n':'\r\n');
  fs.writeFileSync(path.join(cwd,f),v);
 }
}
run('git',['init','-q'],b);
run('git',['-c','core.autocrlf=true','add','--','.gitattributes','src','index.html','vite.config.js'],b);
run('git',['-c','core.autocrlf=true','checkout-index','-af'],b);
const taille=run('cmd.exe',['/d','/c','npm.cmd ci --offline --ignore-scripts --no-audit --no-fund'],a);
console.log(taille);
fs.symlinkSync(path.join(a,'node_modules'),path.join(b,'node_modules'),'junction');
const diagnostics=[];
for(const cwd of [a,b]){
 const build=run(process.execPath,['node_modules/vite/bin/vite.js','build','--configLoader','runner'],cwd);
 diagnostics.push(build.split('\n').filter(l=>/index-.*\.js/.test(l)).at(-1)?.trim());
 console.log(run(process.execPath,[path.join(source,'scripts/recette/verifier-build.mjs'),'dist'],cwd));
 const manifeste=run(process.execPath,[path.join(source,'scripts/recette/empreinte-livraison.mjs'),'dist',sha],cwd);
 fs.writeFileSync(path.join(cwd,'attestation.json'),manifeste+'\n');
}
const lire=cwd=>JSON.parse(fs.readFileSync(path.join(cwd,'attestation.json'),'utf8'));
const premier=lire(a),second=lire(b);
assert.deepEqual(premier,second,'Empreintes des artefacts divergentes');
console.log(JSON.stringify({banc:path.basename(root),fichiers:premier.fichiers.length,artefact:premier.artefact,diagnostics}));

'@ | node
exit $LASTEXITCODE
```

Le lint et les diffs ont été vérifiés avec `npm.cmd run lint` et `git -c core.safecrlf=false diff --check`. Les vérifications Git et le contrôle de présence du candidat sur 4188 n’ont interrogé ni fournisseur ni compte de recette. Le premier `git diff --check` a signalé une ligne finale de trop dans le test HTTP Maintenance. Seule cette ligne a été retirée. Trois fichiers historiques affichaient une divergence de métadonnées de checkout alors que `git diff --exit-code` et l’index étaient identiques. Le rafraîchissement n’a pas suffi. Après contrôle, `git checkout-index --force --` sur les trois chemins explicites a rétabli le format Windows sans changement de contenu. `netstat -ano -p TCP | Select-String '4188'` et `docker inspect --format '{{.State.Status}} {{.State.FinishedAt}} {{.State.ExitCode}}' fr-candidat-commun-local` ont constaté l’arrêt de la recette et préservé son état.
