# Qualification du secours public et basculement de la refonte

## Périmètre et critères

Même catalogue, mêmes contenus publics et mêmes permissions à la reprise. Aucune conversion SQL ou JSON. Protection des brouillons et des fichiers privés. Aucune mutation pendant le secours, puis reprise normale des écritures sur la copie jetable. Le volume persistant n’est utilisé qu’après tous les contrôles du banc.

## Architecture et données

Le mode secours est fourni par le serveur local actuel. L’hôte HTTP affiche une page de gestion indisponible, refuse les méthodes d’écriture et ferme les lectures privées. Il utilise le routeur documentaire existant sans initialisation de données. Le seul pool ouvert par ce mode est celui du stockage, avec transactions en lecture seule. La reprise relance le candidat normal, qui doit utiliser le même catalogue. Voir le [guide opérateur](GUIDE-SECOURS-RECETTE-LOCALE.md).

## Résultats avant basculement

- Référence automatisée **278/278**. Lors du premier passage, 277/278. L’inventaire historique Neon s’arrêtait par `ECHEC_EXPURGE`. La vérification unitaire de ses prérequis a établi un `ENOENT` sur le verrou du lot local sous TEMP. Le verrou manquant a été copié depuis le dossier SCRAM qualifié après comparaison SHA-256, sans écrasement. Le contrôle historique puis la suite entière ont réussi. L’inventaire et le test sont hors réseau.
- PostgreSQL jetable de référence **20/20**, groupes de 11, 7 et 2. Build Preview local et restauration logique réussis.
- Qualification HTTP sur sauvegarde représentative **1/1**. Le banc a restauré la sauvegarde du 20 décembre, le schéma et les **21 relations**. Le test a utilisé un compte synthétique créé exclusivement dans cette copie. L’édition d’un salarié, la récupération en brouillon, le remplacement du portrait, le dépôt d’une photo, l’édition et l’ordre Bénévoles, le masquage, les publications de test, le repli et la reprise ont réussi. La publication courante et les URL accessibles sont restées identiques du début à la fin du mode secours. Le test compare les empreintes des 21 relations avant, pendant et après le repli. Il vérifie la réponse d’indisponibilité, les refus HTTP des opérations privées ou d’écriture, le refus SQL `25006`, les 800 Mo et les neuf PDF historiques. Une écriture du brouillon a ensuite été acceptée en mode normal. Conteneur temporaire arrêté et conservé.
- Chrome et Firefox **6/6**, y compris les parcours Équipe et Bénévoles, sans capture.
- Build public et vérification des neuf PDF, ESLint et `git diff --check` réussis.

## Relevé de qualification

Les corps HTTP et requêtes SQL propres au parcours se trouvent dans `tests/integration/verification-secours-refonte-postgres.mjs`. Le parcours utilise des serveurs HTTP Node et une copie PostgreSQL ouverte uniquement en boucle locale. Il n’adresse aucune requête au serveur de recette.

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

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-secours-http.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
@'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const source='D:/Marie/FamillesRurales-reprise-locale/scram/package-lock.json'
const cible=path.join(process.env.TEMP,'familles-rurales-prototypes-38c20f09','scram','package-lock.json')
const lire=x=>crypto.createHash('sha256').update(fs.readFileSync(x)).digest('hex')
const sha='87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2'
if(lire(source)!==sha)throw Error('Empreinte source divergente')
if(!fs.existsSync(cible))fs.copyFileSync(source,cible,fs.constants.COPYFILE_EXCL)
if(lire(cible)!==sha)throw Error('Empreinte copie divergente')
'@ | node
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test tests/integration/verification-parcours-auth-neon-b.test.mjs
exit $LASTEXITCODE
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-secours-http-finale.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node --test --test-concurrency=1 tests/integration/verification-editeur-recette-navigateurs.mjs tests/integration/verification-equipe-navigateurs.mjs
exit $LASTEXITCODE
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur | Tee-Object -FilePath (Join-Path $frBanc 'postgres-secours-http.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build'
exit $LASTEXITCODE
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 4
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-build.mjs
exit $LASTEXITCODE
node node_modules/eslint/bin/eslint.js .
git -c core.safecrlf=false diff --check
```

Les commandes de lecture ont utilisé `Get-Content -Encoding UTF8`, `rg -n`, `Get-FileHash -Algorithm SHA256` et `git rev-parse --short HEAD`. Deux tentatives initiales d’édition se sont arrêtées en prévalidation à cause de motifs de sélection différents du fichier. Aucun fichier n’a été écrit lors de ces tentatives. Une première trace temporaire du test Neon a échoué sur un échappement de regex. La reprise a permis de lire le statut expurgé puis de vérifier le prérequis manquant.

## Fichiers et dépendances

- Lanceurs `scripts/recette/lancer-candidat-persistant.ps1` et `scripts/recette/servir-candidat-persistant.mjs`, pour l’activation explicite et l’absence d’initialisation sur la recette existante.
- Hôte HTTP, routeur de recette et pools `tests/integration/hote-documentaire.mjs`, `lancer-recette-locale.mjs`, `candidat-postgres-local.mjs` et `ouvrir-pool-preparations-local.mjs`. Ils isolent les accès du secours et préservent les montages historiques utilisés par les suites.
- `tests/integration/recette-secours-v3.test.mjs` et `verification-secours-refonte-postgres.mjs`, pour le contrôle HTTP simple et le parcours de restauration complet.
- `scripts/recette/qualifier-retour-backend-local.ps1`, avec une option de conservation du conteneur temporaire arrêté.
- `GUIDE-SECOURS-RECETTE-LOCALE.md`, `RAPPORT-SECOURS-ET-BASCULE-REFONTE.md` et `ROADMAP.md`.

Aucune dépendance ou migration SQL ajoutée. Aucune opération Git d’intégration.

## Basculement persistant

Le nouveau candidat est actif en mode normal à l’adresse http://127.0.0.1:4188/. Le serveur précédent était arrêté. Le seul conteneur PostgreSQL existant a été redémarré et observé pendant 65 secondes, sans changement d’heure de démarrage ni de compteur de redémarrages. Le volume `fr-candidat-commun-pg18` est resté le même.

| Étape | Résultat |
| --- | --- |
| Sauvegarde des worktrees | Copie des changements locaux et vérification des empreintes. Dossier privé `sources-avant-candidat-lXKDrl`, manifeste SHA-256 `61fe1ec859e2e9df70c99577c7a2929fb41045627cd6b58971df6c23566d9fa0`. L’entrée develop orpheline préexistante a été inventoriée et laissée intacte. |
| Sauvegarde PostgreSQL | Dump complet de 84 362 183 octets avant chiffrement. Dump, rôles et preuve contrôlés par relecture et DPAPI dans le dossier privé `recette-consolidee-2026-12-21-secours-qualifie`. |
| Restauration de contrôle | Sur le conteneur en mémoire `fr-bascule-refonte-b1c67df18075`, sans réseau. Les 21 relations, le schéma, les rôles et délégations concordent. Les migrations 008, 009 et 010 ont été relues sans rejeu. |
| Attestation | Renouvelée après sauvegarde de la preuve précédente. Date de restauration contrôlée `2026-12-21T17:07:58.600Z`, 21 relations. |
| Démarrage | `CANDIDAT PRET`, `OPTIMISEUR_LOCAL` et `VALIDATEURS_LOCAUX` attestés. |
| Conservation après démarrage | Les mêmes 21 relations et le schéma concordent avec la sauvegarde, notamment comptes, permissions, sessions, configuration d’authentification, versions, portraits, textes, images, brouillons et paramètres. Le budget vaut 800 Mo. |
| Disponibilité anonyme | Accueil, Équipe, Bénévoles et entrée Administration en 200. JSON Équipe, Bénévoles et espaces Loisirs en 200. API de stockage administrative en 403. Les 9 PDF sont servis et identiques octet pour octet. |

Le rapprochement de la révision 325 donne 65 652 526 octets de documents gérés et 77 578 516 octets dans le catalogue complet. La différence de 11 925 990 octets correspond aux portraits. Les archives totalisent 12 216 573 octets dans leur résumé et 10 216 849 dans leur groupe de ventilation. L’écart correspond toujours aux originaux et aux objets en corbeille déjà comptés dans leur groupe. L’attestation locale porte sur la restauration vérifiée, distincte des qualifications distantes.

### Commandes de basculement

La première commande de renouvellement de l’attestation a rencontré `EEXIST` parce qu’elle avait sélectionné le bloc de création initiale. Elle s’est arrêtée avant de lancer le serveur. Le bloc de renouvellement a ensuite sauvegardé l’attestation existante et installé la nouvelle. Aucun retour arrière du volume n’a été nécessaire.

```powershell
docker context inspect --format '{{.Endpoints.docker.Host}}'
docker inspect --type container --format '{{.Id}} {{.State.Status}} {{.RestartCount}} {{range .Mounts}}{{.Name}} {{.Destination}}{{end}}' fr-candidat-commun-local
netstat -ano -p TCP | Select-String '127\.0\.0\.1:(4188|59002)\s+\S+\s+LISTENING'
Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/recette-consolidee-2026-12-21-secours-qualifie')
$ErrorActionPreference='Stop'
@'
const cp=require('node:child_process'),assert=require('node:assert/strict')
const id='16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171'
const image='sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3'
const docker=(...args)=>cp.execFileSync('docker.exe',args,{encoding:'utf8',windowsHide:true}).trim()
assert(!process.env.DOCKER_HOST)
assert.equal(docker('context','inspect','--format','{{.Endpoints.docker.Host}}'),'npipe:////./pipe/dockerDesktopLinuxEngine')
function etat(){
  const [c]=JSON.parse(docker('inspect','--type','container',id))
  const [v]=JSON.parse(docker('volume','inspect','fr-candidat-commun-pg18'))
  assert(c.Id===id&&c.Name==='/fr-candidat-commun-local'&&c.Config.Labels['fr.candidat.fixture']==='persistante-v1'&&c.Image===image)
  const [p]=c.HostConfig.PortBindings['5432/tcp']
  assert(p.HostIp==='127.0.0.1'&&p.HostPort==='59002')
  const montages=c.Mounts.filter(v=>v.Destination==='/var/lib/postgresql')
  assert(montages.length===1&&montages[0].Type==='volume'&&montages[0].Name===v.Name&&v.Name==='fr-candidat-commun-pg18'&&v.Driver==='local')
  return {actif:c.State.Running,etat:c.State.Status,debut:c.State.StartedAt,reprises:c.RestartCount}
}
const reseau=cp.execFileSync('netstat.exe',['-ano','-p','TCP'],{encoding:'utf8'})
assert(!/^\s*TCP\s+127\.0\.0\.1:4188\s+\S+\s+\S+\s+\d+\s*$/m.test(reseau.split('\n').filter(l=>!/TIME_WAIT|FIN_WAIT/i.test(l)).join('\n')),'Port 4188 occupe')
const avant=etat()
console.log('Avant : '+avant.etat)
if(!avant.actif){
  assert.equal(avant.etat,'exited')
  assert.equal(docker('start',id),id)
}
const attendre=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms)
const reference=etat()
assert(reference.actif)
let pret=false
for(let i=0;i<30&&!pret;i++){
  assert.deepEqual(etat(),reference)
  pret=cp.spawnSync('docker.exe',['exec',id,'pg_isready','-q','-h','127.0.0.1','-U','postgres'],{windowsHide:true}).status===0
  if(!pret)attendre(1000)
}
assert(pret)
const debut=Date.now()
while(Date.now()-debut<60_000){
  assert.deepEqual(etat(),reference)
  assert.equal(cp.spawnSync('docker.exe',['exec',id,'pg_isready','-q','-h','127.0.0.1','-U','postgres'],{windowsHide:true}).status,0)
  attendre(5000)
}
assert.deepEqual(etat(),reference)
console.log('PostgreSQL stable '+Math.floor((Date.now()-debut)/1000)+' s ; fr-candidat-commun-pg18 ; seul conteneur existant demarre.')
'@ | node
exit $LASTEXITCODE
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-secours-qualifie';
eval(bloc('Sauvegarde des worktrees'));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-secours-qualifie';
eval(bloc('Sauvegarde '+String.fromCharCode(99,104,105,102,102,114,233,101)).replace('2026-12-20-apres-recettes',jour));
'@ | node
exit $LASTEXITCODE
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-secours-qualifie';
let choisi=bloc('Restauration et rapprochement').replace('2026-12-20-apres-recettes',jour).replace("'--detach','--rm','--pull=never'","'--detach','--pull=never'").replace("'fr-controle-bascule-'","'fr-bascule-refonte-'");
if(choisi.includes("'--rm'")||!choisi.includes("attesterSource()")||!choisi.includes("'--network','none'"))throw Error('Procedure restauree inattendue');
choisi=choisi.replace('atteste=true;',"atteste=true; console.log('Banc de controle conserve : '+nom);").replace('parametres:{budgetOctets:800000000,destinataires:[]}', 'parametres:{budgetOctets:800000000,destinataires:[]}');
eval(choisi);
'@ | node
exit $LASTEXITCODE
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque).at(-1).split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-secours-qualifie';
eval(bloc('Attestation locale').replace('2026-12-20-apres-recettes',jour));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$ErrorActionPreference='Stop'
$frSocket=@(netstat -ano -p TCP | Select-String '127\.0\.0\.1:4188\s+\S+\s+LISTENING')
if($frSocket.Count -ne 0){throw 'Port 4188 deja occupe'}
$frCandidat='D:\Marie\FamillesRurales-refonte-benevoles-isolee'
$frScript=Join-Path $frCandidat 'scripts/recette/lancer-candidat-persistant.ps1'
$frDossier = Join-Path (Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/recette-consolidee-2026-12-21-secours-qualifie') ('demarrage-'+[guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Path $frDossier | Out-Null
$frProcess=Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-File',$frScript,'-RecetteExistante') -WorkingDirectory $frCandidat -WindowStyle Hidden -RedirectStandardOutput (Join-Path $frDossier 'candidat.log') -RedirectStandardError (Join-Path $frDossier 'candidat-erreurs.log') -PassThru
for($frI=0; $frI -lt 45; $frI++) {
  if(Select-String -Quiet -LiteralPath (Join-Path $frDossier 'candidat.log') -SimpleMatch 'CANDIDAT PRET http://127.0.0.1:4188'){break}
  if((Get-Process -Id $frProcess.Id -ErrorAction SilentlyContinue) -eq $null){break}
  Start-Sleep -Seconds 1
}
Get-Content -LiteralPath (Join-Path $frDossier 'candidat.log') | Select-String '^CANDIDAT (PRET|PORTRAITS|COMPOSITION)'
Get-Content -LiteralPath (Join-Path $frDossier 'candidat-erreurs.log') | Select-String '^CANDIDAT '
if(-not (Select-String -Quiet -LiteralPath (Join-Path $frDossier 'candidat.log') -SimpleMatch 'CANDIDAT PRET http://127.0.0.1:4188')) { throw 'Demarrage non confirme' }
if(-not (Select-String -Quiet -LiteralPath (Join-Path $frDossier 'candidat.log') -SimpleMatch 'CANDIDAT COMPOSITION VALIDATEURS_LOCAUX')) { throw 'Composition locale indisponible' }
$frDossier
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-secours-qualifie';
eval(bloc('Int'+String.fromCharCode(233)+'grit'+String.fromCharCode(233)+' de la base apr'+String.fromCharCode(232)+'s lancement').replace('2026-12-20-apres-recettes',jour));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-secours-qualifie';
eval(bloc('Disponibilit'+String.fromCharCode(233)+' anonyme').replace("  const garde=await lire", "  assert.equal(pdf,9); assert.equal(identiques,9);\n  const garde=await lire"));
'@ | node
exit $LASTEXITCODE
```

Aucun test automatisé authentifié sur le port 4188, aucune capture, aucun envoi réel, aucune purge, aucun déploiement, aucun nouveau commit et aucune suppression de worktree, dossier de travail ou ressource Docker. Aucun accès aux services distants.

## Recette manuelle ciblée

1. **Équipe.** Récupérer une fiche de test en brouillon. Vérifier la date, l’icône, le message et le maintien du texte et du portrait publics. Publier explicitement après validation.
2. **Bénévoles.** Vérifier les deux colonnes sur ordinateur et leur adaptation mobile. Modifier l’introduction, un lien, l’alternative d’une image et les deux ordres indépendants. Prévisualiser, tester l’abandon et la reprise du titre seul. Utiliser une fixture autorisée pour publier.
3. **Stockage.** Comparer le menu, le tableau de bord, la Maintenance et l’export dans leurs périmètres respectifs. Vérifier le budget de 800 Mo et la date de l’attestation.
4. **PDF.** Composer et prévisualiser un document synthétique. Le parcours de publication reste à mener sur une fixture autorisée. La qualification PDF distante demeure séparée.

Commande CMD de démarrage normal

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-refonte-benevoles-isolee\scripts\recette\lancer-candidat-persistant.ps1" -RecetteExistante
```

La procédure de désactivation du mode secours figure dans le guide associé. La recette graphique reste ouverte, ainsi que les qualifications distantes, Maintenance, PDF, Resend, Preview Vercel, suivi des fournisseurs, sauvegardes distantes, préparation de production et nettoyage final.
