# Validation complémentaire et prochain basculement local

## Conditions levées par la qualification

- **Bénévoles.** Fonctions Ajouter une image et Ordre des images en tête de la colonne des photos. Ajouter une section et Ordre des textes en tête des textes. La reprise de la version publiée est avec les commandes principales. Le scénario vérifie cette position dans le DOM, l’absence du libellé de brouillon identique et l’espacement calculé de la colonne des images. L’indicateur de saisie repose sur une différence avec le brouillon enregistré. L’historique conserve les actions et expose une date courte dans une balise `time`.
- **Équipe.** Une fiche masquée au moment de la récupération reste hors diffusion. Pour un brouillon créé par le candidat actuel, sa fiche de référence reste associée à celui-ci. Pour un ancien brouillon, seul un original masqué encore récupérable permet un abandon. À échéance ou après suppression de cette archive, le serveur refuse l’abandon et le brouillon reste en place. L’action confirmée « Conserver masquée » permet de revenir à une fiche éditable privée avec le même texte et le même portrait. Elle n’efface aucun contenu et ne publie rien. Le test vérifie l’échéance, l’archive absente, le refus de l’abandon et le refus de servir le portrait au public.
- **Stockage.** Les trois emplacements utilisent une barre de hauteur 1,15 rem et les mêmes styles. Les mesures de navigateur emploient un total synthétique de 77,58 Mo sur 800 Mo, soit 9,7 %, et vérifient les couleurs au seuil normal, de vigilance, d’alerte et critique. Les profils autres qu’Admin+ restent limités à leurs permissions serveur.
- **Maintenance.** L’indicateur PostgreSQL local correspond à une lecture SQL de la recette et reste séparé de Neon distant. Les volumes par état proviennent de la même projection et des mêmes libellés dans l’interface et l’export. La date de restauration et les 21 relations alimentent la carte, le rapport et le prompt de l’action fournisseurs. Les preuves GitHub, Neon et Blob restent distinctes de cette attestation locale.
- **Compatibilité.** Le test HTTP sur copie restaurée confirme le secours public, les refus d’écriture, la conservation des 21 relations et la reprise normale des écritures. Il n’y a pas de migration SQL nouvelle.

## Qualification avant basculement

Les builds public et Preview local, les neuf PDF historiques, ESLint et le contrôle Git sont conformes. 282 tests de référence, 20 contrôles PostgreSQL, six scénarios Équipe et Bénévoles et le secours HTTP ont réussi. L’adaptateur Firefox restitue des tableaux typés. Le premier contrôle CSS a constaté les valeurs attendues dans cette représentation mais l’assertion n’était pas adaptée. Le contrôle a été rejoué en sérialisant la mesure en JSON.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-bascule-complements.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur | Tee-Object -FilePath (Join-Path $frBanc 'postgres-bascule-complements.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build'
exit $LASTEXITCODE
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 4
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node --test --test-concurrency=1 tests/integration/verification-editeur-recette-navigateurs.mjs tests/integration/verification-equipe-navigateurs.mjs
exit $LASTEXITCODE
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node --test --test-concurrency=1 tests/integration/verification-maintenance-navigateurs.mjs
exit $LASTEXITCODE
node node_modules/eslint/bin/eslint.js .
git -c core.safecrlf=false diff --check
```

Le parcours de secours a réutilisé la commande de restauration temporaire documentée dans le [rapport de secours](RAPPORT-SECOURS-ET-BASCULE-REFONTE.md), contre une copie déjà sauvegardée. Le banc restauré n’adresse aucune requête au candidat persistant. Les restrictions sans capture, purge, déploiement, accès distant, envoi ni changement DNS ont été maintenues.

## Basculement

Le nouveau candidat est actif en mode normal à l’adresse http://127.0.0.1:4188/.

| Étape | Résultat |
| --- | --- |
| Cible | Conteneur existant `fr-candidat-commun-local`, volume `fr-candidat-commun-pg18`, écoute PostgreSQL de boucle locale attestée. 65 secondes stables, sans redémarrage pendant cette intervention. |
| Arrêt | Console dédiée attestée. Ctrl+C transmis. L’instantané statique temporaire a été déplacé sous `fr-candidat-retenu-0U7ITR` dans le même répertoire temporaire pour le conserver. |
| Sources | Sauvegarde des états des worktrees et comparaison des fichiers. Le manifeste privé porte l’empreinte `5c07e109f50131169fb93c1c36f7a6286ce46bcf2fc500694fed12245e37c0e3`. L’entrée develop orpheline préexistante reste en place. |
| Sauvegarde PostgreSQL | Dump de 84 364 830 octets avant chiffrement. Dump, rôles et preuve contrôlés par relecture DPAPI dans le dossier privé `recette-consolidee-2026-12-21-derniers-correctifs`. |
| Restauration | PostgreSQL jetable sans réseau, conteneur arrêté et conservé. Concordance des 21 relations, du schéma, des rôles et délégations. Migrations 008, 009 et 010 conformes sans rejeu. Attestation `2026-12-21T18:31:01.906Z`, 21 relations. |
| Après démarrage | Les mêmes empreintes des 21 relations et du schéma concordent. Les comptes, permissions, sessions, configurations, fiches, portraits, versions, textes, brouillons, documents et paramètres de Maintenance sont couverts. Le budget reste à 800 Mo. |
| Disponibilité | Accueil, Équipe, Bénévoles et entrée Administration en 200. Les trois API publiques testées répondent en JSON. L’API administrative de stockage renvoie 403 sans session. Les neuf PDF historiques sont servis et identiques. |
| Outils | QPDF 12.4.3 et Sharp 0.35.6 détectés. Validateurs de composition et optimiseur de portraits disponibles au démarrage. Nouvelle attestation locale lisible. |

Le rapprochement de la révision 341 confirme 77 578 516 octets dans le catalogue complet, soit 9,7 % du budget. Le sous-total des documents hors portraits est de 65 652 526 octets. L’écart de 11 925 990 octets correspond aux portraits. Les archives totalisent 12 216 573 octets dans leur résumé et 10 216 849 dans leur groupe de ventilation. Le reste est comptabilisé parmi les originaux et la corbeille.

### Relevé du basculement

Le premier contrôle de stabilité s’est arrêté avant le délai sur un temporisateur absent dans l’adaptation de la commande. La reprise a observé 65 secondes. Le premier examen automatique de l’arrêt a refusé la commande en considérant la recette non autorisée à basculer. La même opération a été réexaminée avec la section 3 du document joint et les conditions vérifiées. L’arrêt autorisé a ensuite réussi.

```powershell
$ErrorActionPreference='Stop'
docker context inspect --format '{{.Endpoints.docker.Host}}'
docker inspect --type container --format '{{.Id}} {{.State.Running}} {{.State.StartedAt}} {{.RestartCount}} {{range .Mounts}}{{.Name}} {{.Destination}}{{end}}' fr-candidat-commun-local
$frSocket=@(Get-NetTCPConnection -LocalPort 4188 -State Listen)
foreach($frS in $frSocket) {
  $frN=Get-CimInstance Win32_Process -Filter ('ProcessId='+$frS.OwningProcess)
  $frP=Get-CimInstance Win32_Process -Filter ('ProcessId='+$frN.ParentProcessId)
  [pscustomobject]@{Adresse=$frS.LocalAddress;Noeud=$frN.ProcessId;Nom=$frN.Name;Parent=$frP.ProcessId;ParentNom=$frP.Name;Date=$frN.CreationDate.ToUniversalTime().ToString('o');Atteste=($frN.CommandLine -match 'FamillesRurales-refonte-benevoles-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs')}
  Get-CimInstance Win32_Process -Filter ('ParentProcessId='+$frN.ProcessId) | Select-Object ProcessId,ParentProcessId,Name
}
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
console.log('PostgreSQL stable '+Math.floor((Date.now()-debut)/1000)+' s ; fr-candidat-commun-pg18 ; aucun redemarrage.')
'@ | node
exit $LASTEXITCODE
$ErrorActionPreference='Stop'
$frSocket=@(Get-NetTCPConnection -LocalPort 4188 -State Listen)
if($frSocket.Count -ne 1 -or $frSocket[0].LocalAddress -ne '127.0.0.1' -or $frSocket[0].OwningProcess -ne 8464){throw 'Identite HTTP modifiee'}
$frCible=Get-CimInstance Win32_Process -Filter 'ProcessId=8464'
$frParent=Get-CimInstance Win32_Process -Filter 'ProcessId=12152'
$frBuilder=Get-CimInstance Win32_Process -Filter 'ProcessId=29456'
if($frCible.Name -cne 'node.exe' -or $frCible.ParentProcessId -ne 12152 -or $frCible.CreationDate.ToUniversalTime().ToString('o') -cne '2026-12-21T17:08:19.3175440Z' -or $frCible.CommandLine -notmatch 'FamillesRurales-refonte-benevoles-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs'){throw 'Processus HTTP inattendu'}
if($frParent.Name -cne 'powershell.exe' -or $frBuilder.Name -cne 'esbuild.exe' -or $frBuilder.ParentProcessId -ne 8464){throw 'Console ou enfant inattendu'}
$frTemp=(Resolve-Path -LiteralPath $env:TEMP).Path
$frDir=Get-Item -LiteralPath (Join-Path $frTemp 'fr-candidat-statique-0U7ITR')
$frConserve=Join-Path $frTemp 'fr-candidat-retenu-0U7ITR'
if(-not $frDir.PSIsContainer -or ($frDir.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $frDir.Parent.FullName -cne $frTemp -or (Test-Path -LiteralPath $frConserve) -or
  [Math]::Abs(($frDir.CreationTimeUtc - $frCible.CreationDate.ToUniversalTime()).TotalSeconds) -gt 3 -or
  -not (Select-String -Quiet -LiteralPath (Join-Path $frDir.FullName 'index.html') -SimpleMatch '<meta name="catalogue-public" content="actif">')){throw 'Instantane a conserver non atteste'}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Threading;
public static class ConsoleDerniersCorrectifs {
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool FreeConsole();
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool AttachConsole(uint id);
  [DllImport("kernel32.dll",SetLastError=true)] static extern uint GetConsoleProcessList(uint[] ids,uint count);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetConsoleCtrlHandler(IntPtr fn,bool add);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool GenerateConsoleCtrlEvent(uint signal,uint groupe);
  public static string Controle(uint noeud,uint lanceur,uint auxiliaire,bool arreter) {
    FreeConsole();
    if(!AttachConsole(noeud)) return "ATTACHE_REFUSEE:"+Marshal.GetLastWin32Error();
    try {
      uint[] ids=new uint[16]; uint n=GetConsoleProcessList(ids,16);
      if(n<2||n>4) return "CONSOLE_NON_DEDIEE:"+n;
      uint courant=(uint)Process.GetCurrentProcess().Id; bool cible=false;
      for(int i=0;i<n;i++){if(ids[i]==noeud)cible=true;else if(ids[i]!=lanceur&&ids[i]!=courant&&ids[i]!=auxiliaire)return "PROCESSUS_TIERS";}
      if(!cible)return "NOEUD_ABSENT";
      if(!arreter)return "CONSOLE_ATTESTEE";
      if(!SetConsoleCtrlHandler(IntPtr.Zero,true)) return "PROTECTION_HELPER_REFUSEE";
      if(!GenerateConsoleCtrlEvent(0,0)) return "CTRL_C_REFUSE:"+Marshal.GetLastWin32Error();
      Thread.Sleep(1500);
      return "CTRL_C_TRANSMIS";
    } finally { FreeConsole(); }
  }
}
'@
if([ConsoleDerniersCorrectifs]::Controle(8464,12152,29456,$false) -cne 'CONSOLE_ATTESTEE'){throw 'Console non dediee'}
Move-Item -LiteralPath $frDir.FullName -Destination $frConserve
$frResultat=[ConsoleDerniersCorrectifs]::Controle(8464,12152,29456,$true)
$frResultat
if($frResultat -cne 'CTRL_C_TRANSMIS'){
  if((Get-Process -Id 8464 -ErrorAction SilentlyContinue) -and -not (Test-Path -LiteralPath $frDir.FullName)){
    Move-Item -LiteralPath $frConserve -Destination $frDir.FullName
  }
  throw 'Arret propre non demontre'
}
for($frI=0; $frI -lt 30; $frI++){
 if(-not (Get-Process -Id 8464 -ErrorAction SilentlyContinue)){break}
 Start-Sleep -Milliseconds 250
}
if((Get-Process -Id 8464 -ErrorAction SilentlyContinue) -or (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue)){throw 'Candidat encore actif'}
'Port 4188 libre apres arret par Ctrl+C. Instantane statique conserve.'
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-derniers-correctifs';
eval(bloc('Sauvegarde des worktrees'));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-derniers-correctifs';
eval(bloc('Sauvegarde '+String.fromCharCode(99,104,105,102,102,114,233,101)).replace('2026-12-20-apres-recettes',jour));
'@ | node
exit $LASTEXITCODE
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-derniers-correctifs';
let choisi=bloc('Restauration et rapprochement').replace('2026-12-20-apres-recettes',jour).replace("'--detach','--rm','--pull=never'","'--detach','--pull=never'").replace("'fr-controle-bascule-'","'fr-bascule-derniers-correctifs-'");
if(choisi.includes("'--rm'")||!choisi.includes("attesterSource()")||!choisi.includes("'--network','none'"))throw Error('Procedure restauree inattendue');
choisi=choisi.replace('atteste=true;',"atteste=true; console.log('Banc de controle conserve : '+nom);").replace('parametres:{budgetOctets:800000000,destinataires:[]}', 'parametres:{budgetOctets:800000000,destinataires:[]}');
eval(choisi);
'@ | node
exit $LASTEXITCODE
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque).at(-1).split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-derniers-correctifs';
eval(bloc('Attestation locale').replace('2026-12-20-apres-recettes',jour));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$ErrorActionPreference='Stop'
$frSocket=@(netstat -ano -p TCP | Select-String '127\.0\.0\.1:4188\s+\S+\s+LISTENING')
if($frSocket.Count -ne 0){throw 'Port 4188 deja occupe'}
$frCandidat='D:\Marie\FamillesRurales-derniers-correctifs-isolee'
$frScript=Join-Path $frCandidat 'scripts/recette/lancer-candidat-persistant.ps1'
$frDossier = Join-Path (Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/recette-consolidee-2026-12-21-derniers-correctifs') ('demarrage-'+[guid]::NewGuid().ToString('N').Substring(0,8))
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
const jour='2026-12-21-derniers-correctifs';
eval(bloc('Int'+String.fromCharCode(233)+'grit'+String.fromCharCode(233)+' de la base apr'+String.fromCharCode(232)+'s lancement').replace('2026-12-20-apres-recettes',jour));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-derniers-correctifs';
eval(bloc('Disponibilit'+String.fromCharCode(233)+' anonyme').replace("  const garde=await lire", "  assert.equal(pdf,9); assert.equal(identiques,9);\n  const garde=await lire"));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/servir-candidat-persistant.mjs --prevol-outils-locaux
exit $LASTEXITCODE
```

Aucun test automatisé authentifié sur 4188, aucun déploiement, accès distant, envoi réel, changement DNS, purge, suppression d’un dossier de travail, worktree ou ressource Docker. Aucun commit.

### Démarrage normal ultérieur depuis CMD

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-derniers-correctifs-isolee\scripts\recette\lancer-candidat-persistant.ps1" -RecetteExistante
```

### Dernière recette manuelle ciblée

1. **Équipe.** Récupérer une fiche de test en brouillon. Vérifier les actions et l’aperçu, puis contrôler que la publication reste inchangée avant décision. L’action « Conserver masquée » des anciens brouillons orphelins a été qualifiée sur fixture et n’a pas à être provoquée sur une fiche réelle.
2. **Bénévoles.** Vérifier les commandes en tête de colonne, l’état de brouillon, l’historique, les listes et le contact fixe sur ordinateur et mobile.
3. **Maintenance.** Avec Admin+, comparer les trois barres et l’export. Vérifier la preuve locale du 21 décembre à 19 h 31, heure de Paris, puis la distinction avec les contrôles fournisseurs.

## Qualifications distantes

Le [plan opérateur](PLAN-QUALIFICATION-DISTANTE-OPERATEUR.md) indique l’ordre, les dépendances, les autorisations, les coûts à vérifier et les critères de passage. Aucune opération externe n’a été effectuée. Le lot final de nettoyage, consolidation et pérennisation reste ouvert.
