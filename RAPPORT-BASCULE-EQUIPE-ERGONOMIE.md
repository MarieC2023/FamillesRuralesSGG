# Dernier basculement fonctionnel local — Équipe salariée

Le candidat du worktree `FamillesRurales-equipe-ergonomie-isolee` est en service sur http://127.0.0.1:4188/. Le basculement a suivi l’autorisation explicite. La validation graphique et fonctionnelle finale de l’équipe a été confirmée par la responsable après ce basculement. La section de recette ci-dessous conserve le parcours exécuté comme référence.

## Vérifications et conservation

| Étape | Preuve |
| --- | --- |
| Prévol du code | Qualification précédente validée. 282 tests de référence, 20 contrôles PostgreSQL, 4 parcours navigateur, secours HTTP, builds et lint. Les dix fichiers SQL de migration ont les mêmes empreintes que le candidat précédent. Aucune migration nouvelle nécessaire. |
| Cible | Conteneur `fr-candidat-commun-local`, volume persistant `fr-candidat-commun-pg18`. PostgreSQL observé 65 secondes, même démarrage et aucun redémarrage. |
| Arrêt | Arrêt par Ctrl+C de la console dédiée. Le dossier statique temporaire a été conservé dans le même répertoire sous le nom `fr-candidat-retenu-4mLknK`. |
| État des sources | Copie des changements locaux et vérification des empreintes. Dossier privé `sources-avant-candidat-coBRdZ`. Empreinte du manifeste `290b89d23916549b220ae373227ef924792c4c69b1c538a59a41aec8fbc57012`. L’entrée Git orpheline préexistante a été laissée en place. |
| Sauvegarde chiffrée | Dump complet de 84 366 468 octets avant chiffrement. Dump, rôle et preuve vérifiés par relecture DPAPI. Dossier privé `recette-consolidee-2026-12-21-equipe-ergonomie`. |
| Restauration sur copie jetable | Les 21 relations, le schéma, rôles et délégations concordent. Les migrations 008, 009 et 010 ont été contrôlées sans rejeu. Le nouveau validateur et les projections Équipe et Bénévoles lisent le catalogue restauré. Le parcours HTTP de secours et de reprise avait déjà réussi sur une autre copie jetable. |
| Conservation après démarrage | Les mêmes empreintes des 21 relations et du schéma concordent. Elles couvrent notamment comptes, permissions, sessions valides, configuration d’authentification, fiches, portraits, historiques, contenus et brouillons, documents et Maintenance. Budget de 800 000 000 octets. |
| Disponibilité et outils | Accueil, Équipe, Bénévoles et entrée Administration en 200. Les trois API publiques testées répondent en JSON. L’API administrative de stockage renvoie 403 sans session. Les neuf PDF historiques sont servis à l’identique. QPDF 12.4.3 et Sharp 0.35.6 détectés. |
| Attestation | Nouvelle preuve de restauration locale datée du 21 décembre 2026 à 20 h 08, heure de Paris, soit `2026-12-21T19:08:28.666Z`. Le prévol confirme sa lisibilité. |

Les contrôles ont réussi sans échec bloquant. Aucun appel authentifié sur 4188, écriture sur la base de recette, migration, suppression de dossier ou ressource Docker, accès externe, mail, purge ou déploiement. L’archive du candidat précédent et le conteneur temporaire sont conservés. Aucun commit.

## Relevé des commandes

Les inspections de préparation ont également utilisé `git status --short --branch`, `git rev-parse --short HEAD`, `rg -n` et une lecture des dossiers temporaires. Les requêtes d’inventaire et comparaison font partie des blocs de la procédure locale réutilisée. Les seules requêtes HTTP de vérification du candidat persistant sont les GET publics et la vérification du refus de l’API privée sans session.

```powershell
$frSource='D:/Marie/FamillesRurales-derniers-correctifs-isolee/db/migrations'
$frCible=Join-Path (Get-Location) 'db/migrations'
$frAnciennes=@(Get-ChildItem -LiteralPath $frSource -File | Sort-Object Name)
$frNouvelles=@(Get-ChildItem -LiteralPath $frCible -File | Sort-Object Name)
if(Compare-Object @($frAnciennes.Name) @($frNouvelles.Name)){throw 'Inventaire migrations modifie'}
foreach($frFichier in $frNouvelles){
  if((Get-FileHash -LiteralPath $frFichier.FullName).Hash -cne (Get-FileHash -LiteralPath (Join-Path $frSource $frFichier.Name)).Hash){throw 'Migration modifiee'}
}
'Migrations identiques au candidat existant : '+$frNouvelles.Count
$ErrorActionPreference='Stop'
docker context inspect --format '{{.Endpoints.docker.Host}}'
docker inspect --type container --format '{{.Id}} {{.State.Running}} {{.State.StartedAt}} {{.RestartCount}} {{range .Mounts}}{{.Name}} {{.Destination}}{{end}}' fr-candidat-commun-local
$frSocket=@(Get-NetTCPConnection -LocalPort 4188 -State Listen)
foreach($frS in $frSocket) {
  $frN=Get-CimInstance Win32_Process -Filter ('ProcessId='+$frS.OwningProcess)
  $frP=Get-CimInstance Win32_Process -Filter ('ProcessId='+$frN.ParentProcessId)
  [pscustomobject]@{Adresse=$frS.LocalAddress;Noeud=$frN.ProcessId;Nom=$frN.Name;Parent=$frP.ProcessId;ParentNom=$frP.Name;Date=$frN.CreationDate.ToUniversalTime().ToString('o');Atteste=($frN.CommandLine -match 'FamillesRurales-derniers-correctifs-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs')}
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
if($frSocket.Count -ne 1 -or $frSocket[0].LocalAddress -ne '127.0.0.1' -or $frSocket[0].OwningProcess -ne 56996){throw 'Identite HTTP modifiee'}
$frCible=Get-CimInstance Win32_Process -Filter 'ProcessId=56996'
$frParent=Get-CimInstance Win32_Process -Filter 'ProcessId=58560'
$frBuilder=Get-CimInstance Win32_Process -Filter 'ProcessId=50624'
if($frCible.Name -cne 'node.exe' -or $frCible.ParentProcessId -ne 58560 -or $frCible.CreationDate.ToUniversalTime().ToString('o') -cne '2026-12-21T18:31:11.2566310Z' -or $frCible.CommandLine -notmatch 'FamillesRurales-derniers-correctifs-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs'){throw 'Processus HTTP inattendu'}
if($frParent.Name -cne 'powershell.exe' -or $frBuilder.Name -cne 'esbuild.exe' -or $frBuilder.ParentProcessId -ne 56996){throw 'Console ou enfant inattendu'}
$frTemp=(Resolve-Path -LiteralPath $env:TEMP).Path
$frDir=Get-Item -LiteralPath (Join-Path $frTemp 'fr-candidat-statique-4mLknK')
$frConserve=Join-Path $frTemp 'fr-candidat-retenu-4mLknK'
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
if([ConsoleDerniersCorrectifs]::Controle(56996,58560,50624,$false) -cne 'CONSOLE_ATTESTEE'){throw 'Console non dediee'}
Move-Item -LiteralPath $frDir.FullName -Destination $frConserve
$frResultat=[ConsoleDerniersCorrectifs]::Controle(56996,58560,50624,$true)
$frResultat
if($frResultat -cne 'CTRL_C_TRANSMIS'){
  if((Get-Process -Id 56996 -ErrorAction SilentlyContinue) -and -not (Test-Path -LiteralPath $frDir.FullName)){
    Move-Item -LiteralPath $frConserve -Destination $frDir.FullName
  }
  throw 'Arret propre non demontre'
}
for($frI=0; $frI -lt 30; $frI++){
 if(-not (Get-Process -Id 56996 -ErrorAction SilentlyContinue)){break}
 Start-Sleep -Milliseconds 250
}
if((Get-Process -Id 56996 -ErrorAction SilentlyContinue) -or (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue)){throw 'Candidat encore actif'}
'Port 4188 libre apres arret par Ctrl+C. Instantane statique conserve.'
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-equipe-ergonomie';
eval(bloc('Sauvegarde des worktrees'));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-equipe-ergonomie';
eval(bloc('Sauvegarde '+String.fromCharCode(99,104,105,102,102,114,233,101)).replace('2026-12-20-apres-recettes',jour));
'@ | node
exit $LASTEXITCODE
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-equipe-ergonomie';
let choisi=bloc('Restauration et rapprochement').replace('2026-12-20-apres-recettes',jour).replace("'--detach','--rm','--pull=never'","'--detach','--pull=never'").replace("'fr-controle-bascule-'","'fr-bascule-equipe-ergonomie-'");
if(choisi.includes("'--rm'")||!choisi.includes("attesterSource()")||!choisi.includes("'--network','none'"))throw Error('Procedure restauree inattendue');
choisi=choisi.replace('atteste=true;',"atteste=true; console.log('Banc de controle conserve : '+nom);").replace('parametres:{budgetOctets:800000000,destinataires:[]}', 'parametres:{budgetOctets:800000000,destinataires:[]}');
const repere="  const { lireIndicateursStockage }=await import('./server/documents/indicateurs-stockage.js');";
if(!choisi.includes(repere))throw Error('Repere de controle absent');
choisi=choisi.replace(repere,"  const { validerCatalogue } = await import('./server/documents/catalogue.js');\n  const { lireEquipe } = await import('./server/documents/equipe.js');\n  const { lireBenevoles } = await import('./server/documents/benevoles.js');\n  const verifie = validerCatalogue(catalogue);\n  const lectureAu = new Date().toISOString();\n  if (!Array.isArray(lireEquipe(verifie,false,lectureAu).membres) || !lireBenevoles(verifie,false,lectureAu).page) throw Error('Projection publique actuelle non validee');\n  console.log('Catalogue restaure compatible avec le validateur et les projections publiques du secours.');\n"+repere);
eval(choisi);
'@ | node
exit $LASTEXITCODE
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque).at(-1).split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-equipe-ergonomie';
eval(bloc('Attestation locale').replace('2026-12-20-apres-recettes',jour));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$ErrorActionPreference='Stop'
$frSocket=@(netstat -ano -p TCP | Select-String '127\.0\.0\.1:4188\s+\S+\s+LISTENING')
if($frSocket.Count -ne 0){throw 'Port 4188 deja occupe'}
$frCandidat='D:\Marie\FamillesRurales-equipe-ergonomie-isolee'
$frScript=Join-Path $frCandidat 'scripts/recette/lancer-candidat-persistant.ps1'
$frDossier = Join-Path (Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/recette-consolidee-2026-12-21-equipe-ergonomie') ('demarrage-'+[guid]::NewGuid().ToString('N').Substring(0,8))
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
const jour='2026-12-21-equipe-ergonomie';
eval(bloc('Int'+String.fromCharCode(233)+'grit'+String.fromCharCode(233)+' de la base apr'+String.fromCharCode(232)+'s lancement').replace('2026-12-20-apres-recettes',jour));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
@'
const source=require('node:fs').readFileSync('PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md','utf8').replaceAll('\r\n','\n');
const bloc=titre=>{const marque='### '+titre+'\n';if(!source.includes(marque))throw Error('Procedure absente');return source.split(marque)[1].split("@'\n")[1].split("\n'@ | node")[0];};
const jour='2026-12-21-equipe-ergonomie';
eval(bloc('Disponibilit'+String.fromCharCode(233)+' anonyme').replace("  const garde=await lire", "  assert.equal(pdf,9); assert.equal(identiques,9);\n  const garde=await lire"));
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/servir-candidat-persistant.mjs --prevol-outils-locaux
exit $LASTEXITCODE
git -c core.safecrlf=false diff --check
git diff --cached --name-only
```

## Démarrage normal depuis CMD

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-equipe-ergonomie-isolee\scripts\recette\lancer-candidat-persistant.ps1" -RecetteExistante
```

## Dernière recette manuelle

Vérifier sur une fiche de test le repère jaune, l’alignement des trois icônes et le bouton principal. Abandonner le brouillon, constater que le raccourci disparaît, puis actualiser et se reconnecter. Comparer enfin le contenu public ou l’absence de la fiche masquée avec l’état avant abandon. Bénévoles, stockage, Maintenance locale et PDF local conservent leurs validations manuelles.

## Transition

Le [plan de qualification distante](PLAN-QUALIFICATION-DISTANTE-OPERATEUR.md), le [guide Resend](GUIDE-QUALIFICATION-RESEND.md) et le [guide de secours](GUIDE-SECOURS-RECETTE-LOCALE.md) correspondent au worktree actif. Après la recette manuelle, le premier point sera l’attestation en lecture seule des cibles Preview, Neon et Blob, sur autorisation. Les opérations distantes et le lot de consolidation, nettoyage et pérennisation restent ouverts.
