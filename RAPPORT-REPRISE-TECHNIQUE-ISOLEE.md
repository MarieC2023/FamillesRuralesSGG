# Reprise technique isolée — état et qualification

## Séparation des environnements

Candidat de recette conservé sous `D:/Marie/FamillesRurales-candidat-consolide` et sur le port 4188. Les 72 fichiers modifiés ou nouveaux ont été copiés dans un worktree détaché `D:/Marie/FamillesRurales-reprise-technique-isolee` au commit de base `30a9b7af194e0836000c8264c31cf1fce6f0e444`. Aucun transfert de fichiers ignorés ni modification du serveur HTTP n’est intervenu. Au retour de pause, l’API équipe renvoyait 503 parce que son PostgreSQL était arrêté. Le conteneur identifié `fr-candidat-commun-local` et son volume `fr-candidat-commun-pg18` ont été contrôlés puis le conteneur existant a été démarré. L’API répond de nouveau 200. Aucun SQL de modification n’a été exécuté sur la recette persistante.

## Pilote et Function

Les archives npm officielles de postgres 4.3.0, kysely 0.29.9 et kysely-postgres-js 5.1.0 correspondent aux SHA-512 du verrou. L’installation propre isolée, sans scripts npm, a réussi. Le verrou historique SCRAM a été vérifié avant de reconstituer son outillage sous TEMP. Le vérificateur de package et l’inventaire historique Better Auth confirment les versions attendues.

Le tracé local de l’entrée de la Function donne 1 328 fichiers et 6 813 420 octets JavaScript et dépendances. Les imports de postgres et de l’adaptateur ainsi que le refus HTTP d’une cible fermée ont été rejoués dans la copie tracée. Les motifs de secrets recherchés sont absents. OpenTelemetry est déclaré optionnel par Better Auth et son repli neutre est explicite dans le module installé. L’absence de cet import facultatif a été consignée à part de toute erreur de résolution d’une dépendance requise.

Ce tracé local reste distinct du bundle construit et exécuté par Vercel. Le PDF natif a été mesuré séparément. La cible d’attestation versionnée reste fermée et aucune Preview distante, connexion fournisseur ni opération Vercel n’a été engagée. Les conditions officielles du [format Build Output](https://vercel.com/docs/build-output-api) et des [limites de Functions](https://vercel.com/docs/functions/limitations) restent les références de la fenêtre distante.

## Composition des PDF

QPDF Windows 12.4.3 et Sharp 0.35.6 ont été restaurés dans le banc temporaire, hors dépendances du site. L’archive QPDF correspond au SHA-256 publié par [la release officielle](https://github.com/qpdf/qpdf/releases/tag/v12.4.3). Le scénario Chrome de composition réelle a réussi avec PDF multipage, image, annexe DOCX, relecture et publication dans une fixture jetable. Le candidat persistant actuellement ouvert n’a reçu aucun changement d’outillage.

Le paquet Linux épinglé a converti deux PDF synthétiques en quatre WebP chacun. Mesures locales de 1 161 ms et 2 920 ms, pics cgroup de 165 179 392 et 213 057 536 octets. Ces mesures concernent le conteneur local sans réseau et sous 512 MiB, pas le runtime Vercel.

## Maintenance et lots en attente

Les appels aux sondes, au quota, au relevé de versions, aux preuves de sauvegarde et à l’état des alertes sont bornés et reçoivent un signal d’annulation. Une réponse manquante ou tardive ne produit pas de preuve de panne et ne bloque pas les autres sondes. Le test ajoute une simulation de fournisseur lent, une erreur privée et une mesure concurrente correcte.

Le relevé public npm du 20 décembre 2026 à 13 h 50 UTC porte sur 346 versions verrouillées. Il signale 19 mises à jour directes et aucun avis dans ce relevé. La présentation rejette un relevé dont l’empreinte ne correspond pas au verrou. Aucun lot de mises à jour n’a été appliqué. Restent à autoriser et à qualifier les sondes et la sauvegarde indépendante chez les fournisseurs, le transport e-mail, leur cadence et leurs limites.

Les recettes manuelles Équipe et Maintenance restent ouvertes. Le cahier des charges Bénévoles a depuis été transmis. Le point de reprise et l’ordre de réalisation figurent dans [le rapport du lot Permissions](RAPPORT-LOT-A-PERMISSIONS.md).

## Résultats finaux après reprise

- **261 tests sur 261**, aucun échec ni saut. Les prévols historiques sont rétablis avec l’environnement strict d’origine. Un 404 de fixture intermédiaire provenait du dist absent dans le worktree isolé. Le build normal a rétabli cette précondition sans changer le test.
- Build public, vérification des neuf PDF historiques, lint et git diff --check réussis. L’artefact statique Preview a également été construit et contrôlé par le lanceur jetable.
- **9/9** pour Équipe, Maintenance, restitution logique et gel sur le banc PostgreSQL commun. **2/2** pour la file technique avec transport fictif. **1/1** pour le pilote PostgreSQL TLS strict, les permissions et la révocation. Fixtures distinctes du volume persistant.
- Le seul port de recette maintenu est 4188. Le candidat Équipe y répond 200 après redémarrage du conteneur PostgreSQL existant. Les modifications de ce worktree, y compris le durcissement des fournisseurs, restent isolées et sans commit.

## Relevé reproductible de la reprise

Les commandes ci-dessous correspondent aux vérifications exécutées après la pause. Avant la pause, les trois téléchargements d’archives ont été faits exclusivement à partir des entrées résolues du verrou npm, avec SHA-512 vérifié. Le paquet Windows provient de la release QPDF indiquée plus haut, avec contrôle du digest officiel. Le banc SCRAM est reproduit à partir du verrou historique attesté. Les analyses de vulnérabilités et versions utilisent le registre public npm. Aucun point d’accès Neon, Blob ou Vercel du projet n’a été interrogé.

```powershell
$ErrorActionPreference='Stop'
if ($env:DOCKER_HOST -or (docker context inspect --format '{{.Endpoints.docker.Host}}') -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') { throw 'Contexte non local' }
$i=(docker inspect fr-candidat-commun-local | ConvertFrom-Json)[0]
$m=@($i.Mounts | Where-Object Destination -eq '/var/lib/postgresql')
$b=@($i.HostConfig.PortBindings.'5432/tcp')
if($i.Id -cne '16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171' -or
   $i.Config.Labels.'fr.candidat.fixture' -cne 'persistante-v1' -or $m.Count -ne 1 -or $m[0].Name -cne 'fr-candidat-commun-pg18' -or
   $b.Count -ne 1 -or $b[0].HostIp -cne '127.0.0.1' -or $b[0].HostPort -cne '59002'){throw 'Cible inattendue'}
if(-not $i.State.Running){docker start $i.Id | Out-Null; if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}}
for($n=0;$n -lt 12;$n++){
 $s=curl.exe --noproxy '*' -s --max-time 2 -o NUL -w '%{http_code}' http://127.0.0.1:4188/api/documents/equipe
 if($s -eq '200'){Write-Output 'HTTP_4188_EQUIPE_200';exit 0}
 Start-Sleep -Seconds 1
}
throw "HTTP persistant : $s"
```

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 3
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-reprise-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
npm.cmd run lint
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
git -c core.safecrlf=false diff --check
exit $LASTEXITCODE
```

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Remove-Item Env:FR_PREPARATIONS_PG_PORT -ErrorAction SilentlyContinue
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_CANDIDAT_DIST=Join-Path $frBanc 'dist-public'
$env:FR_CAPTURES_AUTH=Join-Path $frBanc 'captures-pdf'
$env:FR_PDF_REEL='D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/deux-pages-distinctes.pdf'
$env:FR_PDF_SUPPLEMENT='D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/annexe-synthetique.pdf'
$env:FR_ANNEXE_DOCX='D:/Marie/FamillesRurales-reprise-locale/composition-1213/annexe-de-recette.docx'
$frQpdf=Join-Path $frBanc 'familles-rurales-prototypes-38c20f09/outils/qpdf-win/qpdf-12.4.3-mingw64/bin/qpdf.exe'
$env:FR_PAGES_IMPORT=([int](& $frQpdf --show-npages $env:FR_PDF_REEL)+[int](& $frQpdf --show-npages $env:FR_PDF_SUPPLEMENT)).ToString()
node scripts/documents/qualifier-rendu-pdf-windows.mjs $env:FR_PDF_REEL
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test tests/integration/verification-composition-reelle-chrome.mjs
exit $LASTEXITCODE
```

```powershell
$ErrorActionPreference='Stop'
if ($env:DOCKER_HOST -or (docker context inspect --format '{{.Endpoints.docker.Host}}') -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') { throw 'Contexte Docker non local' }
$frPaquet=(Resolve-Path 'D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214').Path
$frCode=(Resolve-Path 'scripts/documents').Path
if ((Get-FileHash -LiteralPath (Join-Path $frPaquet 'paquet-webp160.tar.gz')).Hash -cne 'AB569E7A8F07D117CF78F2572CDE0577E07239FE95E0F686D0E5A0C6ABA7C30E') {throw 'Paquet PDF inattendu'}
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
'@ | docker run --rm --pull=never --network none --read-only --memory 512m --cpus 1 --pids-limit 64 --tmpfs '/tmp:rw,exec,size=128m' --interactive --mount "type=bind,source=$frPaquet,target=/entree,readonly" --mount "type=bind,source=$frCode,target=/verificateurs,readonly" --entrypoint node 'sha256:ebbcbcf6b1e3e57116b21657ebbd8104394e445a61d14bb9872ae0187b934046' --input-type=module
exit $LASTEXITCODE
```

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -AuthStricte
exit $LASTEXITCODE
```

```powershell
$ErrorActionPreference='Stop'
$env:FR_ARTEFACT_REPRISE=Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a/artefact-function-trace'
@'
import {statSync,readdirSync,readFileSync} from 'node:fs'
import {join,relative} from 'node:path'
import {spawnSync} from 'node:child_process'
const base=process.env.FR_ARTEFACT_REPRISE
const fichiers=readdirSync(base,{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).map(x=>join(x.parentPath,x.name))
const total=fichiers.reduce((a,f)=>a+statSync(f).size,0)
const interdits=/(?:^|[\\/])\.env(?:[\\/.]|$)|\.(?:pem|key)$/i
for(const f of fichiers) {
 if(interdits.test(relative(base,f)))throw Error('Fichier hors périmètre')
 if(/\b(?:postgres(?:ql)?:\/\/[^\/\s:'"]+:[^@\s'"]+@|vercel_blob_rw_[A-Za-z0-9_]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(readFileSync(f,'utf8'))) throw Error('Motif sensible: '+relative(base,f))
}
const js = [
 "import assert from 'node:assert/strict'",
 "import { createServer } from 'node:http'",
 "import route from './api/[...route].js'",
 "import postgres from 'postgres'",
 "import { PostgresJSDialect } from 'kysely-postgres-js'",
 "assert.equal(typeof postgres,'function')",
 "assert.equal(typeof PostgresJSDialect,'function')",
 "const s=createServer(route); await new Promise((ok,ko)=>{s.once('error',ko);s.listen(0,'127.0.0.1',ok)})",
 "try{const r=await fetch('http://127.0.0.1:'+s.address().port+'/api/documents');assert.equal(r.status,404);console.log('IMPORTS ET REFUS HTTP OK')} finally{await new Promise(ok=>s.close(ok))}"
].join('\n')
const r=spawnSync(process.execPath,['--input-type=module','-e',js],{cwd:base,encoding:'utf8',env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH},timeout:15000})
if(r.status!==0)throw Error(r.stderr||'Import ou HTTP non qualifié')
console.log(r.stdout.trim())
console.log(JSON.stringify({fichiers:fichiers.length,octetsJavaScript:total}))
'@ | node --input-type=module
exit $LASTEXITCODE
```

```powershell
$ErrorActionPreference='Stop'
$env:FR_RELEVE_NPM=Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a/releve-dependances.json'
@'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {inventorierDependances} from './scripts/recette/inventorier-dependances.mjs'
const lire=f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const releve=lire(process.env.FR_RELEVE_NPM)
const resultat=inventorierDependances(lire('package.json'),lire('package-lock.json'),releve)
assert.equal(resultat.releveDate,releve.date)
assert.equal(inventorierDependances(lire('package.json'),lire('package-lock.json'),{...releve,empreinteVerrou:'0'.repeat(64)}).releveDate,null)
console.log(JSON.stringify({date:resultat.releveDate,paquets:resultat.paquetsVerrouilles,alertes:resultat.securite.length,misesAJour:resultat.directes.filter(d=>['majeure','mineure','correctif'].includes(d.evolution)).length}))
'@ | node --input-type=module
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
curl.exe --noproxy '*' --max-time 4 --silent -o NUL -w '%{http_code}' http://127.0.0.1:4188/api/documents/equipe
```
