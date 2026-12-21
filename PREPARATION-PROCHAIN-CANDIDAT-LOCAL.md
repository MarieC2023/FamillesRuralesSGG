# Préparation du prochain candidat local

## État et sauvegardes

Le nouveau candidat est préparé dans `D:/Marie/FamillesRurales-corrections-recette-isolee`. Le serveur actuel sur 4188 utilise le candidat antérieur de `D:/Marie/FamillesRurales-reprise-technique-isolee`. Aucun basculement, arrêt, accès authentifié ou changement du volume n’a été exécuté. Le PostgreSQL de recette et les données de la dernière recette manuelle restent sous contrôle de la responsable technique.

Les six worktrees avec des fichiers modifiés ou nouveaux ont fait l’objet d’une copie privée au niveau des fichiers, avec inventaire des worktrees propres, des références Git et de l’index. Le dossier est `%LOCALAPPDATA%\FamillesRurales-Sauvegardes\sources-avant-candidat-9cHxd5`. Les fichiers copiés ont été relus et comparés par SHA-256. Manifeste : `3b988e81694c7dac042afb09fc8f800b5725056b627c6645335dc30b60625747`. Aucun fichier n’était indexé. L’entrée orpheline du worktree temporaire `develop` est conservée dans l’inventaire. Les instantanés sont relatifs aux références Git relevées, avec les fichiers modifiés et non suivis en sus.

Le candidat conserve les lots Restauration et Loisirs, les documents historiques, les permissions personnalisables, l’équipe, Bénévoles et la Maintenance. Aucun changement de schéma nouveau. Le lanceur préparé, avec `-RecetteExistante`, exige le conteneur existant et la présence du schéma 008 à 010. Il refuse les options d’initialisation, ne rejoue aucune migration et vérifie le montage attendu. Les tests utilisant les migrations s’exécutent uniquement sur le PostgreSQL jetable.

## Contrôles à réaliser pendant la fenêtre autorisée

1. Attester le processus Node en écoute sur 4188 et le conteneur existant `fr-candidat-commun-local` avec le volume `fr-candidat-commun-pg18`. Vérifier de nouveau le verrou des sources et que le candidat précédent reste relançable.
2. Arrêter uniquement le serveur HTTP après accord. Garder PostgreSQL et les données en place. Produire une **nouvelle sauvegarde privée chiffrée** et une restauration de contrôle dans une instance jetable. La sauvegarde antérieure à 009 est une preuve historique et ne capture pas les saisies de recette faites depuis. Avant et après le démarrage, comparer les relations et confirmer sans divulgation la conservation des comptes, sessions, permissions, salariés, portraits, sections et brouillons Bénévoles, paramètres de maintenance et du budget cible de 800 Mo (`800000000` octets). Si une valeur ou un schéma diverge, arrêter et rendre compte. La sauvegarde et le relevé de départ se feront avec la fenêtre de bascule.
3. Démarrer depuis CMD, seulement après accord et après confirmation du prévol.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-corrections-recette-isolee\scripts\recette\lancer-candidat-persistant.ps1" -RecetteExistante
```

4. Vérifier le port, le marqueur de catalogue actif, les routes publiques, les neuf PDF historiques, le refus anonyme des API privées et la présence de `CANDIDAT COMPOSITION VALIDATEURS_LOCAUX`. Maintenir la recette manuelle ouverte.

### Retour arrière

Pour un problème du nouveau code, arrêter son seul processus HTTP et relancer, avec validation, la source précédente `D:/Marie/FamillesRurales-reprise-technique-isolee` au moyen de son lanceur existant. Ce candidat fonctionne déjà avec 008, 009 et 010 et le catalogue V3. Les améliorations utilisent le même format de catalogue et le même schéma. Ne pas réamorcer de conteneur ni rejouer de migration. Contrôler le volume et les données avant et après le retour. Toute restauration du volume persistant exige une autorisation distincte. En cas d’incompatibilité de données ou de sauvegarde non restaurable, garder les écritures suspendues et arrêter.

## PDF et attestation

Les outils résident maintenant dans `%LOCALAPPDATA%\FamillesRurales-Outils\pdf-windows-qpdf-12.4.3`. QPDF 12.4.3 a été extrait de l’archive locale déjà qualifiée, SHA-256 `a57bcfb65b55586401a53a70a723c5ab831cbfcd88333ed230e401ba10b885fb`. Sharp 0.35.6 et son arbre existant ont été copiés avec comparaison des empreintes. Prérequis locaux : Python 3 (3.12 sur ce poste), PowerShell Windows, moteur Windows.Data.Pdf et les bibliothèques fournies avec QPDF et Sharp. Le prévol de la même entrée que le lanceur, exécuté avec un `TEMP` neuf sans `FR_PDF_OUTILS_LOCAUX`, a détecté le dossier stable et rendu le PDF de référence en deux pages WebP. Les codes distinguent QPDF absent, inexécutable ou inattendu, Sharp indisponible et Python inexécutable. Aucune installation réseau. La composition sur le prochain candidat persistant et la qualification PDF distante restent à démontrer.

L’attestation `%LOCALAPPDATA%\FamillesRurales-Sauvegardes\attestation-restauration-locale.json` a été dérivée de `preuve-restauration.json.dpapi` après validation du SHA-256 `6da76a09f8a160150bf119abea4fc8b272f40b9f6f62f303fdd2f39266b6a56b` et du résultat de restauration. Le fichier privé marque **20 décembre 2026 à 19:06:18.177 UTC**, horodatage Windows d’écriture de cette preuve, après comparaison des **21 relations**. La lecture a été vérifiée via `--prevol-outils-locaux`. Le format contient seulement date, type de preuve et nombre de relations. Le prévol et le rapport distinguent cette restauration PostgreSQL jetable locale des sauvegardes fournisseur, dont la qualification reste ouverte.

## Comparer les volumes sur une même révision

Dans Maintenance, ouvrir **Comparer les montants sur le même relevé**, relever la révision, l’instant et les octets, puis exporter le rapport depuis ce même écran. Comparer les quatre montants à partir de cette seule réponse, sans rafraîchir ou modifier le catalogue entre la lecture et l’export.

- La valeur équivalente au tableau de bord Admin+ compte les documents gérés et leurs fichiers connus, sans les portraits de l’équipe. Le catalogue Maintenance ajoute les portraits et déduplique chaque ID de fichier.
- La ventilation affecte chaque fichier à une seule catégorie. Le résumé Archives compte les fichiers distincts rattachés aux archives documentaires, y compris un fichier encore utilisé dans une publication. Le détail indique dans quelles catégories ces mêmes fichiers ont été rangés, et indique les octets de la ventilation Archives hors du résumé documentaire.
- Les images Bénévoles dynamiques et les fichiers techniques sont visibles séparément dans la ventilation. Les deux images historiques intégrées au site représentent **317 730 octets** hors catalogue. Les fichiers inconnus de l’index n’entrent pas dans un total de catalogue ; l’occupation physique reste un indicateur différent.
- Les relevés anciens étaient 65,61 Mo, 77,54 Mo, 12,22 Mo et 10,22 Mo. Leur écart exact reste à vérifier sur un même état réel. Le scénario synthétique confirme qu’un original de 120 octets à la fois publié et archivé n’est compté qu’une fois dans le catalogue, reste dans le résumé Archives et apparaît sous Originaux dans la ventilation.

## Recette ciblée, après basculement autorisé

1. **Administration et équipe**. Ouvrir les panneaux avatar et cloche, contrôler la croix, le clavier et le focus. Examiner la grille, l’icône historique et le message après une opération Équipe.
2. **Utilisateurs**. Vérifier la lisibilité d’un Gestionnaire à plusieurs permissions et du statut Actif. Ouvrir la confirmation de désactivation et l’annuler. Contrôler la page d’accès sans session et son lien de retour sur ordinateur et mobile.
3. **Bénévoles**. Sur un brouillon autorisé, vérifier la mise en forme d’une sélection, un lien, les listes, l’aperçu et la reprise du titre seul. Vérifier que la saisie abandonnée ou le retour au brouillon ne change pas la page publique.
4. **Maintenance**. Comparer les volumes et l’export sur la même révision, vérifier le budget de 800 Mo, la conservation de la configuration et la présentation de l’attestation de restauration locale.
5. **PDF**. Composer un document de test, vérifier l’aperçu et la conversion des pages, puis suivre le parcours de publication et de retrait de la fixture. Recontrôler un lien historique. La qualification Linux sur la Preview reste distincte.
6. **Courriel**. Le transport reste désactivé pour la recette locale. Voir le [guide séparé Resend](GUIDE-QUALIFICATION-RESEND.md).

## Décision de basculement

Une autorisation séparée doit couvrir l’arrêt du serveur 4188, la sauvegarde de la base avec ses nouvelles données de recette, la vérification de restauration sur un environnement jetable, le lancement du candidat corrigé sur le volume existant et l’éventuel retour au code précédent. Le port 4188 reste sur le candidat actuel jusqu’à cette autorisation.
## Qualification finale et relevé

| Contrôle | Résultat |
| --- | --- |
| Suite automatisée | 274 réussis, aucun échec ni test ignoré. Le nouveau cas vérifie une archive partagée. |
| Banc PostgreSQL jetable | 20 réussis, restauration logique avant et après migrations. |
| Firefox, confirmation imbriquée | Trois passages consécutifs réussis. Chaque passage démarre son navigateur et son serveur de test. |
| Composition Windows | Deux pages rendues depuis un `TEMP` neuf, puis Chrome a qualifié la composition, le WebP, l’aperçu privé, la publication et les annexes. |
| Build public et Preview local | Réussis. Neuf PDF publics identiques. La Preview statique garde son marqueur et exclut les PDF historiques. |
| ESLint, diff et disponibilité | Réussis. 4188 reste en écoute sur 127.0.0.1. Le conteneur conserve sa date de démarrage et zéro redémarrage. |

Une première lecture de la preuve privée a été refusée dans le bac à sable ; elle a été reprise via l’autorisation déjà utilisée pour les contrôles de sauvegarde. La copie directe de QPDF a constaté que le dossier décompressé avait disparu du cache. L’archive qualifiée était encore disponible et a fourni la copie stable. Une première compilation a signalé un délimiteur JSX manquant dans le détail de stockage. Le premier test d’export a également révélé qu’un montant de 120 octets s’affichait comme 0 Mo. Le délimiteur a été corrigé et le détail affiche aussi les octets exacts. La recherche par glob Windows a été refaite avec le filtre `-g`.

Documentation externe consultée pour le guide e-mail : conditions de gratuité, domaines, clés, envoi de test, événements de livraison et variables Preview (liens dans le guide). Aucune opération sur ces services. Aucune requête HTTP effectuée sur 4188 dans cette intervention.

### Sauvegarde des worktrees

```powershell
@'
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const capacite = 512 * 1024 * 1024;
function executer(exe, args, input) {
  const reponse = spawnSync(exe, args, { input, maxBuffer: capacite, windowsHide: true });
  if (reponse.error || reponse.status !== 0) throw new Error(exe + ' : échec ' + (reponse.status ?? reponse.error?.code));
  return reponse.stdout;
}
function dpapi(octets, action) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; ' +
    '$flux=[IO.MemoryStream]::new(); [Console]::OpenStandardInput().CopyTo($flux); ' +
    '$donnees=[Security.Cryptography.ProtectedData]::' + action +
    '($flux.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::OpenStandardOutput().Write($donnees,0,$donnees.Length)';
  return executer('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],octets);
}
function sha256(octets) { return crypto.createHash('sha256').update(octets).digest('hex'); }

const dossier=fs.mkdtempSync(path.join(process.env.LOCALAPPDATA,'FamillesRurales-Sauvegardes','sources-avant-candidat-'));
const cwd=process.cwd();
const git=(racine,...args)=>executer('C:/Program Files/Git/cmd/git.exe',['-c','safe.directory='+racine.replaceAll('\\','/'),'-C',racine,...args]);
const etats=git(cwd,'worktree','list','--porcelain','-z').toString('utf8').split('\0\0').filter(Boolean);
const manifestes=[];
for(const bloc of etats){
  const infos=bloc.split('\0'), racine=infos[0].slice(9);
  if(!fs.existsSync(racine)){manifestes.push({racine,absent:true});continue}
  const cache=git(racine,'diff','--cached','--name-only','-z').toString('utf8').split('\0').filter(Boolean);
  const modifies=git(racine,'diff','--name-only','-z','HEAD','--').toString('utf8').split('\0').filter(Boolean);
  const nouveaux=git(racine,'ls-files','--others','--exclude-standard','-z').toString('utf8').split('\0').filter(Boolean);
  const fichiers=[];
  const id='worktree-'+String(manifestes.length+1).padStart(2,'0');
  for(const f of [...new Set([...cache,...modifies,...nouveaux])].sort()){
    if(f.split('/').some(v=>v==='..'||v==='.git')||/(?:^|\/)(?:\.env(?:[./]|$)|[^/]+\.(?:pfx|pem|key|dump|dpapi)$)/i.test(f))throw Error('Chemin inattendu, sauvegarde interrompue sans exposer le contenu');
    const src=path.join(racine,f), cible=path.join(dossier,id,'travail',f);
    if(!fs.existsSync(src)){fichiers.push({fichier:f,supprime:true});continue}
    const meta=fs.lstatSync(src);
    if(!meta.isFile()||meta.isSymbolicLink()||meta.size>30*1024*1024)throw Error('Fichier hors limites');
    const octets=fs.readFileSync(src);
    if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|vercel_blob_rw_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{30,}/.test(octets.toString('utf8')))throw Error('Signature sensible possible');
    fs.mkdirSync(path.dirname(cible),{recursive:true});fs.writeFileSync(cible,octets,{flag:'wx'});
    const sha=sha256(fs.readFileSync(cible)); if(sha!==sha256(octets))throw Error('Copie divergente');
    fichiers.push({fichier:f,sha256:sha,octets:octets.length});
  }
  for(const f of cache) {
    const entree=git(racine,'ls-files','--stage','-z','--',f).toString('utf8').split('\0').filter(Boolean);
    if(!entree.length) continue;
    if(entree.length!==1||!entree[0].match(/^[0-7]+ [a-f0-9]{40} 0\t/))throw Error('Index non ordinaire');
    const objet=entree[0].split(' ')[1], contenu=git(racine,'cat-file','blob',objet), sortie=path.join(dossier,id,'index',f);
    fs.mkdirSync(path.dirname(sortie),{recursive:true});fs.writeFileSync(sortie,contenu,{flag:'wx'});
    if(sha256(fs.readFileSync(sortie))!==sha256(contenu))throw Error('Index divergent');
  }
  manifestes.push({id,racine,infos,cache,modifies,nouveaux,fichiers});
}
const aConserver=Buffer.from(JSON.stringify(manifestes,null,2));
fs.writeFileSync(path.join(dossier,'MANIFESTE.json'),aConserver,{flag:'wx'});
console.log(dossier+' ; manifeste '+sha256(aConserver));
for(const m of manifestes)console.log(path.basename(m.racine)+': '+(m.absent?'entrée orpheline':m.fichiers.length+' éléments ; '+m.cache.length+' indexés'));

'@ | node
```


### Horodatage de la preuve

```powershell
$frFichier=Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/recette-consolidee-2026-12-20/preuve-restauration.json.dpapi'
$frItem=Get-Item -LiteralPath $frFichier -ErrorAction Stop
Get-FileHash -LiteralPath $frFichier -Algorithm SHA256 | Select-Object -ExpandProperty Hash
$frItem.LastWriteTimeUtc.ToString('o')
```


### Attestation locale

```powershell
@'
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const capacite = 512 * 1024 * 1024;
function executer(exe, args, input) {
  const reponse = spawnSync(exe, args, { input, maxBuffer: capacite, windowsHide: true });
  if (reponse.error || reponse.status !== 0) throw new Error(exe + ' : échec ' + (reponse.status ?? reponse.error?.code));
  return reponse.stdout;
}
function dpapi(octets, action) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; ' +
    '$flux=[IO.MemoryStream]::new(); [Console]::OpenStandardInput().CopyTo($flux); ' +
    '$donnees=[Security.Cryptography.ProtectedData]::' + action +
    '($flux.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::OpenStandardOutput().Write($donnees,0,$donnees.Length)';
  return executer('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],octets);
}
function sha256(octets) { return crypto.createHash('sha256').update(octets).digest('hex'); }

const sauvegardes=path.join(process.env.LOCALAPPDATA,'FamillesRurales-Sauvegardes');
const preuve=path.join(sauvegardes,'recette-consolidee-2026-12-20','preuve-restauration.json.dpapi');
const octets=fs.readFileSync(preuve);
if(sha256(octets)!=='6da76a09f8a160150bf119abea4fc8b272f40b9f6f62f303fdd2f39266b6a56b')throw Error('Empreinte de la preuve divergente');
const controle=JSON.parse(dpapi(octets,'Unprotect'));
if(controle.base!=='neondb'||controle.nombreRelations!==21||controle.controle008!==true)throw Error('Preuve locale incoherente');
const date=fs.statSync(preuve).mtime.toISOString();
const sortie=path.join(sauvegardes,'attestation-restauration-locale.json');
fs.writeFileSync(sortie,JSON.stringify({date,relations:controle.nombreRelations,preuve:'postgresql_jetable_verifie'})+'\n',{flag:'wx'});
console.log('Attestation locale dérivée : '+date+' UTC ; 21 relations ; '+sortie);

'@ | node
```


### Première recherche du cache PDF

```powershell
@'
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const capacite = 512 * 1024 * 1024;
function executer(exe, args, input) {
  const reponse = spawnSync(exe, args, { input, maxBuffer: capacite, windowsHide: true });
  if (reponse.error || reponse.status !== 0) throw new Error(exe + ' : échec ' + (reponse.status ?? reponse.error?.code));
  return reponse.stdout;
}
function dpapi(octets, action) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; ' +
    '$flux=[IO.MemoryStream]::new(); [Console]::OpenStandardInput().CopyTo($flux); ' +
    '$donnees=[Security.Cryptography.ProtectedData]::' + action +
    '($flux.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::OpenStandardOutput().Write($donnees,0,$donnees.Length)';
  return executer('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],octets);
}
function sha256(octets) { return crypto.createHash('sha256').update(octets).digest('hex'); }

const source=path.join(process.env.TEMP,'fr-reprise-technique-outils-30a9b7a','familles-rurales-prototypes-38c20f09');
const parent=path.join(process.env.LOCALAPPDATA,'FamillesRurales-Outils');
const cible=path.join(parent,'pdf-windows-qpdf-12.4.3');
const branches=['fichiers','outils/qpdf-win/qpdf-12.4.3-mingw64'];
const qpdf='outils/qpdf-win/qpdf-12.4.3-mingw64/bin/qpdf.exe';
const local=fs.existsSync(path.join(source,qpdf));
if(!local||fs.existsSync(cible)) throw Error('Cache source absent ou destination deja utilisee');
fs.mkdirSync(cible,{recursive:true});
let nombre=0,taille=0;
function copier(rel){
  const avant=path.join(source,rel),apres=path.join(cible,rel);
  const meta=fs.lstatSync(avant);
  if(meta.isSymbolicLink())throw Error('Lien non attendu dans les outils PDF');
  if(meta.isDirectory()){
    fs.mkdirSync(apres,{recursive:true});
    for(const nom of fs.readdirSync(avant))copier(path.join(rel,nom));
  } else {
    fs.copyFileSync(avant,apres,fs.constants.COPYFILE_EXCL);
    if(sha256(fs.readFileSync(avant))!==sha256(fs.readFileSync(apres)))throw Error('Copie divergente');
    nombre++;taille+=meta.size;
  }
}
for(const branche of branches)copier(branche);
console.log(nombre+' fichiers, '+taille+' octets, empreintes identiques : '+cible);

'@ | node
```

### Mise en place du PDF stable

```powershell
@'
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const capacite = 512 * 1024 * 1024;
function executer(exe, args, input) {
  const reponse = spawnSync(exe, args, { input, maxBuffer: capacite, windowsHide: true });
  if (reponse.error || reponse.status !== 0) throw new Error(exe + ' : échec ' + (reponse.status ?? reponse.error?.code));
  return reponse.stdout;
}
function dpapi(octets, action) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; ' +
    '$flux=[IO.MemoryStream]::new(); [Console]::OpenStandardInput().CopyTo($flux); ' +
    '$donnees=[Security.Cryptography.ProtectedData]::' + action +
    '($flux.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::OpenStandardOutput().Write($donnees,0,$donnees.Length)';
  return executer('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],octets);
}
function sha256(octets) { return crypto.createHash('sha256').update(octets).digest('hex'); }

const source=path.join(process.env.TEMP,'fr-reprise-technique-outils-30a9b7a','familles-rurales-prototypes-38c20f09');
const parent=path.join(process.env.LOCALAPPDATA,'FamillesRurales-Outils');
const cible=path.join(parent,'pdf-windows-qpdf-12.4.3');
const branches=['fichiers'];
const qpdf='outils/qpdf-win/qpdf-12.4.3-mingw64/bin/qpdf.exe';
const archive=path.join(source,'outils/qpdf-win/qpdf-12.4.3-mingw64.zip');
const empreinte='a57bcfb65b55586401a53a70a723c5ab831cbfcd88333ed230e401ba10b885fb';
if(sha256(fs.readFileSync(archive))!==empreinte||fs.existsSync(cible)) throw Error('Archive divergente ou destination deja utilisee');
const racineZip='qpdf-12.4.3-mingw64/';
const entrees=executer('tar.exe',['-tf',archive]).toString().trim().split(/\r?\n/);
if(entrees.some(f=>!f.startsWith(racineZip)||f.split('/').includes('..')||f.includes('\\'))||
   !entrees.includes(racineZip+'bin/qpdf.exe')) throw Error('Archive hors perimetre');
fs.mkdirSync(cible,{recursive:true});
let nombre=0,taille=0;
function copier(rel){
  const avant=path.join(source,rel),apres=path.join(cible,rel);
  const meta=fs.lstatSync(avant);
  if(meta.isSymbolicLink())throw Error('Lien non attendu dans les outils PDF');
  if(meta.isDirectory()){
    fs.mkdirSync(apres,{recursive:true});
    for(const nom of fs.readdirSync(avant))copier(path.join(rel,nom));
  } else {
    fs.copyFileSync(avant,apres,fs.constants.COPYFILE_EXCL);
    if(sha256(fs.readFileSync(avant))!==sha256(fs.readFileSync(apres)))throw Error('Copie divergente');
    nombre++;taille+=meta.size;
  }
}
const outils=path.join(cible,'outils','qpdf-win');
fs.mkdirSync(outils,{recursive:true});
executer('tar.exe',['-xf',archive,'-C',outils]);
for(const branche of branches)copier(branche);
console.log(executer(path.join(cible,qpdf),['--version']).toString().trim().split('\n')[0]);
console.log(nombre+' fichiers, '+taille+' octets, empreintes identiques : '+cible);

'@ | node
```


### Prévol et rendu Windows

```powershell
$frTemp=New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('fr-controle-pdf-'+[guid]::NewGuid().ToString('N')))
$env:TEMP=$frTemp.FullName
$env:TMP=$frTemp.FullName
if (Test-Path Env:FR_PDF_OUTILS_LOCAUX) { Remove-Item Env:FR_PDF_OUTILS_LOCAUX }
node scripts/recette/servir-candidat-persistant.mjs --prevol-outils-locaux
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/documents/qualifier-rendu-pdf-windows.mjs 'D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/deux-pages-distinctes.pdf'
exit $LASTEXITCODE
```


### Suite automatisée

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-preparation-candidat.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```


### Build public et trois passages Firefox

```powershell
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location) 'dist'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 3
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
for($frI=1;$frI -le 3;$frI++){
  "Passage Firefox $frI"
  node --test --test-name-pattern 'firefox protège la saisie' tests/integration/verification-fermeture-modales-navigateurs.mjs
  if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
}
```


### Banc PostgreSQL et build Preview

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions | Tee-Object -FilePath (Join-Path $frBanc 'postgres-preparation-candidat.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build'
exit $LASTEXITCODE
```

### Composition Chrome

```powershell
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location) 'dist'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
$env:FR_PDF_REEL='D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/deux-pages-distinctes.pdf'
$env:FR_PDF_SUPPLEMENT='D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/annexe-synthetique.pdf'
$env:FR_ANNEXE_DOCX='D:/Marie/FamillesRurales-reprise-locale/composition-1213/annexe-de-recette.docx'
$env:FR_PAGES_IMPORT='3'
node --test tests/integration/verification-composition-reelle-chrome.mjs
exit $LASTEXITCODE
```


### ESLint

```powershell
npm.cmd run lint
```


### Intégrité Git

```powershell
git -c core.safecrlf=false diff --check
```


### Disponibilité 4188 et Docker

```powershell
Get-NetTCPConnection -LocalPort 4188 -State Listen | Select-Object LocalAddress,LocalPort
docker.exe inspect --format '{{.State.Running}} {{.State.StartedAt}} {{.RestartCount}}' 16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171
```


### Fichiers des migrations

```powershell
git status --short -- db/migrations
Get-FileHash -Algorithm SHA256 -LiteralPath 'db/migrations/008_parametres_maintenance.sql','db/migrations/009_espaces_gestion.sql','db/migrations/010_permission_benevoles.sql' | Select-Object Hash,@{n='Nom';e={ Split-Path $_.Path -Leaf }}
```
## Basculement effectué et vérifications

Le candidat corrigé a été démarré sur le seul volume `fr-candidat-commun-pg18`. Le serveur précédent a reçu Ctrl+C dans sa console dédiée après vérification des processus. Le premier contrôle a repéré quatre processus attachés et s’est arrêté avant le signal. Le processus supplémentaire était `esbuild.exe`, enfant du Node du candidat. Le port a ensuite été libéré par l’arrêt propre.

### Sauvegarde et conservation de la recette

Dossier privé `%LOCALAPPDATA%\FamillesRurales-Sauvegardes\recette-consolidee-2026-12-20-apres-recettes`. Le dump complet de `neondb` représentait 84 313 936 octets avant chiffrement DPAPI. Il a été chiffré avant toute écriture locale. Les SHA-256 ci-dessous portent sur les fichiers chiffrés.

| Fichier | SHA-256 |
| --- | --- |
| `neondb-avant-bascule-correctifs.dump.dpapi` | `6be3905176822a213381a60bd45be4e76decf175c64f0df5f97667243ff17447` |
| `roles-avant-bascule-correctifs.sql.dpapi` | `e4d1c071cfe227c582ef384bf11c14b302a80c32216e2b8bce84a9a5193fa2e1` |
| `preuve-source.json.dpapi` | `384ed8b5f634bc3411c34c3a76d184a3f5130c30adce5f5243e240f8df0c28c7` |
| `preuve-restauration-correctifs.json.dpapi` | `9dc25ca56194af2ec09d65658e44a40eeee5bffec72b092263af5d36ee584f00` |

La restauration de contrôle a comparé **21 relations** et le schéma entre la source et la copie. Les rôles, leurs délégations et le budget de **800 000 000 octets** ont concordé. Après démarrage, le volume, le schéma et les empreintes des mêmes relations correspondaient encore à la sauvegarde. Ces contrôles couvrent les comptes, profils, permissions, sessions, paramètres d’authentification, fiches, portraits, brouillons et paramètres de Maintenance. Le prévol a attesté **008, 009 et 010** sans les rejouer. Aucun dump n’a été restauré sur le volume persistant. Le banc de restauration a utilisé un conteneur temporaire sans réseau et sans volume nommé.

Trois premiers essais ont été interrompus par le contrôle du relevé sur la copie jetable. Le premier demandait la colonne `singleton` du catalogue au lieu de `unique_row`. Le deuxième transmettait au rapport un objet de paramètres sans liste de destinataires. Le troisième vérifiait des accents altérés par l’encodage de l’entrée de Node. Les correctifs ont concerné les paramètres et assertions de l’essai. La dernière exécution a validé toutes les comparaisons.

### Révision 318 — rapprochement des montants

Le même catalogue restauré a alimenté le calcul du tableau de bord et de la barre latérale, le rapport de Maintenance et l’export Markdown. Le navigateur authentifié de la recette reste réservé à la responsable.

| Indicateur | Octets | Affichage arrondi |
| --- | ---: | ---: |
| Documents gérés, barre latérale et tableau de bord | 65 611 244 | 65,61 Mo |
| Catalogue complet, Maintenance et export | 77 537 234 | 77,54 Mo |
| Résumé Archives | 12 216 573 | 12,22 Mo |
| Catégorie Archives de la ventilation | 10 216 849 | 10,22 Mo |

L’écart entre le catalogue complet et les documents gérés est de **11 925 990 octets**, exactement le volume des portraits enregistrés. L’écart entre les deux montants Archives est de **1 999 724 octets** de fichiers déjà rangés sous **Originaux** (188 746 octets) ou **Corbeille** (1 810 978 octets). Ils restent inclus dans le résumé des archives mais sont comptés une seule fois dans la ventilation. La catégorie Archives de la ventilation ne contient aucun octet hors du résumé sur ce relevé.

Les images Bénévoles historiques totalisent **317 730 octets** en dehors du catalogue. La ligne des images Bénévoles dynamiques vaut **0 octet** à cette révision. La ligne Autres comprend **11 911 295 octets** de fichiers classés techniques, temporaires ou sans affectation plus précise. Le total est un inventaire logique de fichiers, indépendamment de la mesure physique du volume.

### Serveur, PDF et attestation

- [Recette corrigée](http://127.0.0.1:4188/) en écoute sur la boucle locale. Accueil, pages Équipe et Bénévoles, page d’administration et API publiques testées répondent en 200. L’API administrative de stockage répond en 403 sans session. Les neuf PDF historiques sont servis et restent identiques aux fichiers du dépôt.
- QPDF **12.4.3** et Sharp **0.35.6** ont été trouvés dans l’emplacement Windows stable. Le lancement sur le volume existant affiche `CANDIDAT COMPOSITION VALIDATEURS_LOCAUX` et `CANDIDAT PORTRAITS OPTIMISEUR_LOCAL`. Le parcours complet de composition, aperçu, publication et annexes a réussi sur un serveur Chrome jetable. Aucune publication ou modification n’a été effectuée dans les données de recette.
- L’attestation locale affichable correspond à la restauration vérifiée le **20 décembre 2026 à 20:08:15.056 UTC**, avec **21 relations**. La projection Maintenance et le rapport exporté ont été vérifiés sur la copie. La précédente attestation est conservée dans le dossier privé. La consultation authentifiée du panneau sur 4188 reste dans la recette manuelle. L’attestation porte sur PostgreSQL local et ne vaut pas qualification d’une sauvegarde distante.
- Aucun déploiement, envoi réel, purge, service payant ou capture. La recette manuelle et les qualifications distantes restent ouvertes.

### Recette manuelle ciblée sur ce candidat

1. Vérifier la croix, le clavier et le clic extérieur dans Avatar et Notifications. Dans Équipe, vérifier la grille, l’icône d’historique et la visibilité de la confirmation après une action de test.
2. Sur un Gestionnaire existant, déplier les permissions et vérifier le statut sur mobile. Ouvrir puis annuler la désactivation. Depuis une fenêtre privée, vérifier l’accueil de l’administration sans session et le bouton de connexion. Les parcours de création et de récupération déjà validés peuvent être conservés.
3. Dans un brouillon Bénévoles, essayer la mise en forme d’une sélection, l’aperçu, la consultation de l’historique et la reprise du titre seul. Vérifier que la page publique reste inchangée tant que le brouillon n’est pas publié.
4. En Maintenance, comparer les quatre montants sur un même relevé, exporter le rapport et consulter l’attestation de restauration locale et le budget de 800 Mo.
5. Pour le PDF, vérifier la composition et l’aperçu sur un document synthétique. Le parcours de publication est déjà qualifié sur le serveur jetable. Toute publication sur la recette doit rester limitée à une fixture autorisée.

### Commande de démarrage depuis CMD

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-corrections-recette-isolee\scripts\recette\lancer-candidat-persistant.ps1" -RecetteExistante
```

### Identité HTTP

```powershell
Get-NetTCPConnection -LocalPort 4188 -State Listen | ForEach-Object {
  $frP = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $_.OwningProcess)
  [pscustomobject]@{Adresse=$_.LocalAddress;Pid=$frP.ProcessId;Nom=$frP.Name;Parent=$frP.ParentProcessId;Debut=$frP.CreationDate.ToUniversalTime().ToString('o');Atteste=($frP.CommandLine -match 'FamillesRurales-reprise-technique-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs')}
} | Format-List
```


### Vérification de la console

```powershell
$ErrorActionPreference='Stop'
$frSocket=@(Get-NetTCPConnection -LocalPort 4188 -State Listen)
if($frSocket.Count -ne 1 -or $frSocket[0].LocalAddress -ne '127.0.0.1' -or $frSocket[0].OwningProcess -ne 53636){throw 'Identite HTTP modifiee'}
$frCible=Get-CimInstance Win32_Process -Filter 'ProcessId=53636'
if($frCible.Name -cne 'node.exe' -or $frCible.ParentProcessId -ne 45600 -or $frCible.CreationDate.ToUniversalTime().ToString('o') -cne '2026-12-20T19:12:52.1988920Z' -or $frCible.CommandLine -notmatch 'FamillesRurales-reprise-technique-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs'){throw 'Processus HTTP inattendu'}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Threading;
public static class ConsoleRecette {
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool FreeConsole();
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool AttachConsole(uint id);
  [DllImport("kernel32.dll",SetLastError=true)] static extern uint GetConsoleProcessList(uint[] ids,uint count);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetConsoleCtrlHandler(IntPtr fn,bool add);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool GenerateConsoleCtrlEvent(uint signal,uint groupe);
  public static string Arreter(uint noeud,uint lanceur) {
    FreeConsole();
    if(!AttachConsole(noeud)) return "ATTACHE_REFUSEE:"+Marshal.GetLastWin32Error();
    try {
      uint[] ids=new uint[16]; uint n=GetConsoleProcessList(ids,16);
      if(n==0||n>16) return "INVENTAIRE_REFUSE";
      return String.Join(",", new ArraySegment<uint>(ids,0,(int)n));
    } finally { FreeConsole(); }
  }
}
'@
$frIds=[ConsoleRecette]::Arreter(53636,45600)
$frInventaire=foreach($frIdentifiant in $frIds.Split(',')){
  if($frIdentifiant -notmatch '^\d+$'){throw 'Inventaire console indisponible'}
  $frProcess=Get-CimInstance Win32_Process -Filter ('ProcessId='+$frIdentifiant)
  [pscustomobject]@{Id=$frIdentifiant;Nom=$frProcess.Name;Parent=$frProcess.ParentProcessId;Helper=([int]$frIdentifiant -eq $PID);Candidat=($frProcess.CommandLine -match 'FamillesRurales-reprise-technique-isolee[\\/]scripts[\\/]recette[\\/]')}
}
$frInventaire | Format-List
```


### Arrêt propre

```powershell
$ErrorActionPreference='Stop'
$frSocket=@(Get-NetTCPConnection -LocalPort 4188 -State Listen)
if($frSocket.Count -ne 1 -or $frSocket[0].LocalAddress -ne '127.0.0.1' -or $frSocket[0].OwningProcess -ne 53636){throw 'Identite HTTP modifiee'}
$frCible=Get-CimInstance Win32_Process -Filter 'ProcessId=53636'
if($frCible.Name -cne 'node.exe' -or $frCible.ParentProcessId -ne 45600 -or $frCible.CreationDate.ToUniversalTime().ToString('o') -cne '2026-12-20T19:12:52.1988920Z' -or $frCible.CommandLine -notmatch 'FamillesRurales-reprise-technique-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs'){throw 'Processus HTTP inattendu'}
$frBuilder=Get-CimInstance Win32_Process -Filter 'ProcessId=40708'
if($frBuilder.Name -cne 'esbuild.exe' -or $frBuilder.ParentProcessId -ne 53636){throw 'Auxiliaire de build inattendu'}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Threading;
public static class ConsoleRecette {
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool FreeConsole();
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool AttachConsole(uint id);
  [DllImport("kernel32.dll",SetLastError=true)] static extern uint GetConsoleProcessList(uint[] ids,uint count);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetConsoleCtrlHandler(IntPtr fn,bool add);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool GenerateConsoleCtrlEvent(uint signal,uint groupe);
  public static string Arreter(uint noeud,uint lanceur) {
    FreeConsole();
    if(!AttachConsole(noeud)) return "ATTACHE_REFUSEE:"+Marshal.GetLastWin32Error();
    try {
      uint[] ids=new uint[16]; uint n=GetConsoleProcessList(ids,16);
      if(n<2||n>4) return "CONSOLE_NON_DEDIEE:"+n;
      uint courant=(uint)Process.GetCurrentProcess().Id; bool cible=false;
      for(int i=0;i<n;i++){if(ids[i]==noeud)cible=true;else if(ids[i]!=lanceur&&ids[i]!=courant&&ids[i]!=40708)return "PROCESSUS_TIERS";}
      if(!cible)return "NOEUD_ABSENT";
      if(!SetConsoleCtrlHandler(IntPtr.Zero,true)) return "PROTECTION_HELPER_REFUSEE";
      if(!GenerateConsoleCtrlEvent(0,0)) return "CTRL_C_REFUSE:"+Marshal.GetLastWin32Error();
      Thread.Sleep(1500);
      return "CTRL_C_TRANSMIS";
    } finally { FreeConsole(); }
  }
}
'@
$frResultat=[ConsoleRecette]::Arreter(53636,45600)
$frResultat
if($frResultat -cne 'CTRL_C_TRANSMIS'){throw 'Arret propre non demontre'}
for($frI=0; $frI -lt 30; $frI++){
 if(-not (Get-Process -Id 53636 -ErrorAction SilentlyContinue)){break}
 Start-Sleep -Milliseconds 250
}
if((Get-Process -Id 53636 -ErrorAction SilentlyContinue) -or (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue)){throw 'Candidat encore actif'}
'Port 4188 libre apres arret par Ctrl+C'
```

### Sauvegarde chiffrée

```powershell
@'
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const capacite = 512 * 1024 * 1024;
function executer(exe, args, input) {
  const reponse = spawnSync(exe, args, { input, maxBuffer: capacite, windowsHide: true });
  if (reponse.error || reponse.status !== 0) throw new Error(exe + ' : échec ' + (reponse.status ?? reponse.error?.code));
  return reponse.stdout;
}
function dpapi(octets, action) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; ' +
    '$flux=[IO.MemoryStream]::new(); [Console]::OpenStandardInput().CopyTo($flux); ' +
    '$donnees=[Security.Cryptography.ProtectedData]::' + action +
    '($flux.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::OpenStandardOutput().Write($donnees,0,$donnees.Length)';
  return executer('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],octets);
}
function sha256(octets) { return crypto.createHash('sha256').update(octets).digest('hex'); }

const sourceNom = 'fr-candidat-commun-local';
const sourceId = '16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171';
const volumeNom = 'fr-candidat-commun-pg18';
const image = 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3';
const racine = path.join(process.env.LOCALAPPDATA,'FamillesRurales-Sauvegardes');
const jour = '2026-12-20-apres-recettes';
const dossier = path.join(racine,'recette-consolidee-'+jour);
const docker = (args, entree) => executer('docker.exe',args,entree);
const texte = octets => octets.toString('utf8').trim();
function stockerChiffre(fichier, octets) {
  const chiffrement = dpapi(octets,'Protect');
  const sortie = path.join(dossier,fichier);
  fs.writeFileSync(sortie,chiffrement,{flag:'wx'});
  const relu = fs.readFileSync(sortie);
  if (!relu.equals(chiffrement) || !dpapi(relu,'Unprotect').equals(octets)) throw Error('Contrôle DPAPI '+fichier);
  console.log(fichier+' : '+octets.length+' octets avant chiffrement ; SHA-256 chiffré '+sha256(relu));
}
function lireChiffre(fichier) { return dpapi(fs.readFileSync(path.join(dossier,fichier)),'Unprotect'); }
function attesterSource() {
  if (process.env.DOCKER_HOST || texte(docker(['context','inspect','--format','{{.Endpoints.docker.Host}}'])) !== 'npipe:////./pipe/dockerDesktopLinuxEngine') throw Error('Contexte non attesté');
  const [c] = JSON.parse(docker(['inspect','--type','container',sourceId]));
  const [v] = JSON.parse(docker(['volume','inspect',volumeNom]));
  const [p] = c.HostConfig.PortBindings['5432/tcp'];
  const montages = c.Mounts.filter(v => v.Destination === '/var/lib/postgresql');
  if(c.Id!==sourceId||c.Name!=='/'+sourceNom||c.Config.Labels['fr.candidat.fixture']!=='persistante-v1'||
      c.Image!==image||!c.State.Running||v.Name!==volumeNom||v.Driver!=='local'||montages.length!==1||
      montages[0].Type!=='volume'||montages[0].Name!==volumeNom||p.HostIp!=='127.0.0.1'||p.HostPort!=='59002') throw Error('Identité PostgreSQL divergente');
}
function sql(id, requete, role='postgres', base='neondb') {
  return texte(docker(['exec','-i',id,'psql','-X','-v','ON_ERROR_STOP=1','-At','-U',role,'-d',base],Buffer.from(requete)));
}
function attentesSourceSansServeur() {
  const sortie = texte(executer('netstat.exe',['-ano','-p','TCP']));
  if (sortie.split(/\r?\n/).some(l => /^\s*TCP\s+127\.0\.0\.1:4188\s+\S+\s+\S+\s+\d+\s*$/.test(l) && !/\bTIME_WAIT\b|\bFIN_WAIT\b/i.test(l))) throw Error('Connexion HTTP 4188 encore présente');
  if (sql(sourceId,"SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND backend_type='client backend' AND pid<>pg_backend_pid();") !== '0') throw Error('Client PostgreSQL encore présent');
}
const listeTables = "SELECT n.nspname||'.'||c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_%' ORDER BY 1;";
const ident = x => '"' + x.replaceAll('"','""') + '"';
function preuves(id) {
  const tables = sql(id,listeTables).split('\n').filter(Boolean);
  if (!tables.length || tables.some(v=>!/^[-a-zA-Z0-9_]+\.[-a-zA-Z0-9_]+$/.test(v))) throw Error('Inventaire des tables inattendu');
  const requetes = tables.map(v=>{
    const f = v.split('.').map(ident).join('.');
    return "SELECT '"+v+"' AS nom, count(*), encode(sha256(convert_to(coalesce(string_agg(empreinte,'' ORDER BY empreinte),''),'UTF8')),'hex') FROM (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') AS empreinte FROM "+f+" t) AS ligne;";
  });
  return sql(id,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\n'+requetes.join('\n')+'\nCOMMIT;')
    .split('\n').filter(v=>v.includes('|')).join('\n');
}
function preuveStructure(id) {
  return sql(id,"SELECT count(*), encode(sha256(convert_to(string_agg(concat_ws('|',table_schema,table_name,column_name,ordinal_position,data_type,is_nullable,coalesce(column_default,'')),E'\\n' ORDER BY table_schema,table_name,ordinal_position),'UTF8')),'hex') FROM information_schema.columns WHERE table_schema NOT IN ('information_schema','pg_catalog') AND table_schema NOT LIKE 'pg_%';");
}
const controle008 = ["SELECT",
"(SELECT pg_get_userbyid(nspowner)='fr_recette_migration' FROM pg_namespace WHERE nspname='app_auth'),",
"(SELECT array_agg(column_name::text ORDER BY ordinal_position)=ARRAY['singleton','revision','destinataires','budget_octets','seuils'] FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='parametres_maintenance'),",
"(SELECT array_agg(column_name::text ORDER BY ordinal_position)=ARRAY['singleton','revision','mesures'] FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='controles_maintenance'),",
"(SELECT count(*)=1 FROM app_auth.parametres_maintenance WHERE singleton AND revision>=0),",
"(SELECT count(*)=1 FROM app_auth.controles_maintenance WHERE singleton AND revision>=0),",
"(SELECT count(*)=2 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app_auth' AND c.relname IN ('parametres_maintenance','controles_maintenance') AND pg_get_userbyid(c.relowner)='fr_recette_migration' AND NOT EXISTS (SELECT 1 FROM aclexplode(c.relacl) WHERE grantee=0)),",
"has_table_privilege('fr_recette_service','app_auth.parametres_maintenance','SELECT') AND has_table_privilege('fr_recette_service','app_auth.controles_maintenance','SELECT'),",
"has_column_privilege('fr_recette_service','app_auth.parametres_maintenance','seuils','UPDATE') AND has_column_privilege('fr_recette_service','app_auth.controles_maintenance','mesures','UPDATE') AND NOT has_column_privilege('fr_recette_service','app_auth.parametres_maintenance','singleton','UPDATE');"].join('\n');
function qualifier008(id) {
  if (sql(id,controle008) !== Array(8).fill('t').join('|')) throw Error('Migration 008 non conforme');
}
function schemaControle(id) { return sql(id,fs.readFileSync('db/controles/recette-compatible-consolidee.sql','utf8')); }
function qualifierAvant(id) {
  if (schemaControle(id)!=='f' || sql(id,"SELECT count(*)=1 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name IN ('role','role_metier','espaces_gestion') AND column_name='role';") !== 't' ||
      sql(id,"SELECT count(*)=0 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name IN ('role_metier','espaces_gestion');") !== 't') throw Error('État avant 009 inattendu');
  qualifier008(id);
}
function profilsAttendus(id, nouveau) {
  const calcul = nouveau ? 'to_jsonb(p)' : "(to_jsonb(p)-'role')||jsonb_build_object('role_metier',role,'revision_acces',revision_acces+1,'espaces_gestion',CASE WHEN role='MANAGER' THEN ARRAY['restauration'] ELSE ARRAY[]::text[] END)";
  return sql(id, "SELECT count(*),encode(sha256(convert_to(coalesce(jsonb_agg("+calcul+" ORDER BY user_id)::text,'[]'),'UTF8')),'hex') FROM app_auth.profil_securite p;");
}

attesterSource();
attentesSourceSansServeur();
if (sql(sourceId,"SELECT count(*)=0 FROM pg_tablespace WHERE spcname NOT IN ('pg_default','pg_global');") !== 't') throw Error('Tablespace hors procédure');
const inventaire = preuves(sourceId);
const structure = preuveStructure(sourceId);
if (!inventaire || !structure) throw Error('Preuves de source manquantes');
const dump = docker(['exec',sourceId,'pg_dump','--no-password','-U','postgres','-d','neondb','-Fc']);
const roles = docker(['exec',sourceId,'pg_dumpall','--no-password','-U','postgres','--globals-only']);
if (dump.subarray(0,5).toString()!=='PGDMP'||!roles.toString().includes('CREATE ROLE')) throw Error('Format de sauvegarde inattendu');
attentesSourceSansServeur();
if (inventaire!==preuves(sourceId) || structure!==preuveStructure(sourceId)) throw Error('La source a changé pendant la sauvegarde');
fs.mkdirSync(dossier);
stockerChiffre('neondb-avant-bascule-correctifs.dump.dpapi',dump);
stockerChiffre('roles-avant-bascule-correctifs.sql.dpapi',roles);
stockerChiffre('preuve-source.json.dpapi',Buffer.from(JSON.stringify({inventaire,structure,shaDump:sha256(dump),shaRoles:sha256(roles)})));
console.log('Sauvegarde complète privée créée dans '+dossier+' ; '+inventaire.split('\n').length+' relations comparées.');

'@ | node
```

### Restauration et rapprochement

```powershell
@'
;(async () => {
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const capacite = 512 * 1024 * 1024;
function executer(exe, args, input) {
  const reponse = spawnSync(exe, args, { input, maxBuffer: capacite, windowsHide: true });
  if (reponse.error || reponse.status !== 0) throw new Error(exe + ' : échec ' + (reponse.status ?? reponse.error?.code));
  return reponse.stdout;
}
function dpapi(octets, action) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; ' +
    '$flux=[IO.MemoryStream]::new(); [Console]::OpenStandardInput().CopyTo($flux); ' +
    '$donnees=[Security.Cryptography.ProtectedData]::' + action +
    '($flux.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::OpenStandardOutput().Write($donnees,0,$donnees.Length)';
  return executer('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],octets);
}
function sha256(octets) { return crypto.createHash('sha256').update(octets).digest('hex'); }

const sourceNom = 'fr-candidat-commun-local';
const sourceId = '16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171';
const volumeNom = 'fr-candidat-commun-pg18';
const image = 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3';
const racine = path.join(process.env.LOCALAPPDATA,'FamillesRurales-Sauvegardes');
const jour = '2026-12-20-apres-recettes';
const dossier = path.join(racine,'recette-consolidee-'+jour);
const docker = (args, entree) => executer('docker.exe',args,entree);
const texte = octets => octets.toString('utf8').trim();
function stockerChiffre(fichier, octets) {
  const chiffrement = dpapi(octets,'Protect');
  const sortie = path.join(dossier,fichier);
  fs.writeFileSync(sortie,chiffrement,{flag:'wx'});
  const relu = fs.readFileSync(sortie);
  if (!relu.equals(chiffrement) || !dpapi(relu,'Unprotect').equals(octets)) throw Error('Contrôle DPAPI '+fichier);
  console.log(fichier+' : '+octets.length+' octets avant chiffrement ; SHA-256 chiffré '+sha256(relu));
}
function lireChiffre(fichier) { return dpapi(fs.readFileSync(path.join(dossier,fichier)),'Unprotect'); }
function attesterSource() {
  if (process.env.DOCKER_HOST || texte(docker(['context','inspect','--format','{{.Endpoints.docker.Host}}'])) !== 'npipe:////./pipe/dockerDesktopLinuxEngine') throw Error('Contexte non attesté');
  const [c] = JSON.parse(docker(['inspect','--type','container',sourceId]));
  const [v] = JSON.parse(docker(['volume','inspect',volumeNom]));
  const [p] = c.HostConfig.PortBindings['5432/tcp'];
  const montages = c.Mounts.filter(v => v.Destination === '/var/lib/postgresql');
  if(c.Id!==sourceId||c.Name!=='/'+sourceNom||c.Config.Labels['fr.candidat.fixture']!=='persistante-v1'||
      c.Image!==image||!c.State.Running||v.Name!==volumeNom||v.Driver!=='local'||montages.length!==1||
      montages[0].Type!=='volume'||montages[0].Name!==volumeNom||p.HostIp!=='127.0.0.1'||p.HostPort!=='59002') throw Error('Identité PostgreSQL divergente');
}
function sql(id, requete, role='postgres', base='neondb') {
  return texte(docker(['exec','-i',id,'psql','-X','-v','ON_ERROR_STOP=1','-At','-U',role,'-d',base],Buffer.from(requete)));
}
function attentesSourceSansServeur() {
  const sortie = texte(executer('netstat.exe',['-ano','-p','TCP']));
  if (sortie.split(/\r?\n/).some(l => /^\s*TCP\s+127\.0\.0\.1:4188\s+\S+\s+\S+\s+\d+\s*$/.test(l) && !/\bTIME_WAIT\b|\bFIN_WAIT\b/i.test(l))) throw Error('Connexion HTTP 4188 encore présente');
  if (sql(sourceId,"SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND backend_type='client backend' AND pid<>pg_backend_pid();") !== '0') throw Error('Client PostgreSQL encore présent');
}
const listeTables = "SELECT n.nspname||'.'||c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_%' ORDER BY 1;";
const ident = x => '"' + x.replaceAll('"','""') + '"';
function preuves(id) {
  const tables = sql(id,listeTables).split('\n').filter(Boolean);
  if (!tables.length || tables.some(v=>!/^[-a-zA-Z0-9_]+\.[-a-zA-Z0-9_]+$/.test(v))) throw Error('Inventaire des tables inattendu');
  const requetes = tables.map(v=>{
    const f = v.split('.').map(ident).join('.');
    return "SELECT '"+v+"' AS nom, count(*), encode(sha256(convert_to(coalesce(string_agg(empreinte,'' ORDER BY empreinte),''),'UTF8')),'hex') FROM (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') AS empreinte FROM "+f+" t) AS ligne;";
  });
  return sql(id,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\n'+requetes.join('\n')+'\nCOMMIT;')
    .split('\n').filter(v=>v.includes('|')).join('\n');
}
function preuveStructure(id) {
  return sql(id,"SELECT count(*), encode(sha256(convert_to(string_agg(concat_ws('|',table_schema,table_name,column_name,ordinal_position,data_type,is_nullable,coalesce(column_default,'')),E'\\n' ORDER BY table_schema,table_name,ordinal_position),'UTF8')),'hex') FROM information_schema.columns WHERE table_schema NOT IN ('information_schema','pg_catalog') AND table_schema NOT LIKE 'pg_%';");
}
const controle008 = ["SELECT",
"(SELECT pg_get_userbyid(nspowner)='fr_recette_migration' FROM pg_namespace WHERE nspname='app_auth'),",
"(SELECT array_agg(column_name::text ORDER BY ordinal_position)=ARRAY['singleton','revision','destinataires','budget_octets','seuils'] FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='parametres_maintenance'),",
"(SELECT array_agg(column_name::text ORDER BY ordinal_position)=ARRAY['singleton','revision','mesures'] FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='controles_maintenance'),",
"(SELECT count(*)=1 FROM app_auth.parametres_maintenance WHERE singleton AND revision>=0),",
"(SELECT count(*)=1 FROM app_auth.controles_maintenance WHERE singleton AND revision>=0),",
"(SELECT count(*)=2 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app_auth' AND c.relname IN ('parametres_maintenance','controles_maintenance') AND pg_get_userbyid(c.relowner)='fr_recette_migration' AND NOT EXISTS (SELECT 1 FROM aclexplode(c.relacl) WHERE grantee=0)),",
"has_table_privilege('fr_recette_service','app_auth.parametres_maintenance','SELECT') AND has_table_privilege('fr_recette_service','app_auth.controles_maintenance','SELECT'),",
"has_column_privilege('fr_recette_service','app_auth.parametres_maintenance','seuils','UPDATE') AND has_column_privilege('fr_recette_service','app_auth.controles_maintenance','mesures','UPDATE') AND NOT has_column_privilege('fr_recette_service','app_auth.parametres_maintenance','singleton','UPDATE');"].join('\n');
function qualifier008(id) {
  if (sql(id,controle008) !== Array(8).fill('t').join('|')) throw Error('Migration 008 non conforme');
}
function schemaControle(id) { return sql(id,fs.readFileSync('db/controles/recette-compatible-consolidee.sql','utf8')); }
function qualifierAvant(id) {
  if (schemaControle(id)!=='f' || sql(id,"SELECT count(*)=1 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name IN ('role','role_metier','espaces_gestion') AND column_name='role';") !== 't' ||
      sql(id,"SELECT count(*)=0 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name IN ('role_metier','espaces_gestion');") !== 't') throw Error('État avant 009 inattendu');
  qualifier008(id);
}
function profilsAttendus(id, nouveau) {
  const calcul = nouveau ? 'to_jsonb(p)' : "(to_jsonb(p)-'role')||jsonb_build_object('role_metier',role,'revision_acces',revision_acces+1,'espaces_gestion',CASE WHEN role='MANAGER' THEN ARRAY['restauration'] ELSE ARRAY[]::text[] END)";
  return sql(id, "SELECT count(*),encode(sha256(convert_to(coalesce(jsonb_agg("+calcul+" ORDER BY user_id)::text,'[]'),'UTF8')),'hex') FROM app_auth.profil_securite p;");
}

const archive = lireChiffre('neondb-avant-bascule-correctifs.dump.dpapi');
const roles = lireChiffre('roles-avant-bascule-correctifs.sql.dpapi');
const preuve = JSON.parse(lireChiffre('preuve-source.json.dpapi'));
if (sha256(archive)!==preuve.shaDump||sha256(roles)!==preuve.shaRoles) throw Error('Empreintes de la sauvegarde divergentes');
const marque = crypto.randomBytes(6).toString('hex');
const nom = 'fr-controle-bascule-'+marque, admin = 'postgres';
const texteRoles = roles.toString('utf8');
if ((texteRoles.match(/^CREATE ROLE postgres;\r?$/gm) ?? []).length !== 1) throw Error('Déclaration du rôle d’amorçage inattendue');
const rolesControle = Buffer.from(texteRoles.replace(/^CREATE ROLE postgres;\r?\n/m,''));

process.env.POSTGRES_PASSWORD = crypto.randomBytes(24).toString('hex');
let id, atteste=false;
try {
  id=texte(docker(['run','--detach','--rm','--pull=never','--network','none','--name',nom,
    '--label','fr.fixture=bascule-restauration-jetable','--tmpfs','/var/lib/postgresql:rw,size=512m',
    '--tmpfs','/controle:rw,noexec,nosuid,nodev,size=192m','--env','POSTGRES_PASSWORD','--env','POSTGRES_USER='+admin,image]));
  const [fixture]=JSON.parse(docker(['inspect','--type','container',id]));
  if (id===sourceId||fixture.Id!==id||fixture.Name!=='/'+nom||fixture.Image!==image||
      fixture.Config.Labels['fr.fixture']!=='bascule-restauration-jetable'||fixture.HostConfig.NetworkMode!=='none'||
      fixture.HostConfig.Tmpfs['/var/lib/postgresql']!=='rw,size=512m'||
      fixture.HostConfig.Tmpfs['/controle']!=='rw,noexec,nosuid,nodev,size=192m'||
      fixture.Mounts.some(v=>v.Type!=='tmpfs')) throw Error('Identité du banc de restauration divergente');
  atteste=true;
  const attente=new Int32Array(new SharedArrayBuffer(4));
  let pret=false;
  for(let i=0;i<30&&!pret;i++){
    pret=spawnSync('docker.exe',['exec',id,'pg_isready','-q','-h','127.0.0.1','-U',admin],{windowsHide:true}).status===0;
    if(!pret)Atomics.wait(attente,0,0,1000);
  }
  if(!pret) throw Error('Banc de restauration indisponible');
  docker(['exec','-i',id,'sh','-c','umask 077; cat > /controle/neondb.dump'],archive);
  docker(['exec','-i',id,'sh','-c','umask 077; cat > /controle/roles.sql'],roles);
  docker(['exec','-i',id,'sh','-c','umask 077; cat > /controle/roles-controle.sql'],rolesControle);
  const archives=[['/controle/neondb.dump',archive],['/controle/roles.sql',roles],['/controle/roles-controle.sql',rolesControle]];
  for(const [fichier,octets] of archives) {
    const empreinte=texte(docker(['exec',id,'sha256sum',fichier])).split(/\s+/)[0];
    const taille=texte(docker(['exec',id,'stat','-c','%s',fichier]));
    if(empreinte!==sha256(octets)||taille!==String(octets.length)) throw Error('Transfert incomplet : '+fichier);
  }
  const sommaire=texte(docker(['exec',id,'pg_restore','--list','/controle/neondb.dump']));
  if(!sommaire.includes('app_auth')||!sommaire.includes('recette_locale')) throw Error('Table des matières inattendue');
  const rr=spawnSync('docker.exe',['exec',id,'psql','-X','-v','ON_ERROR_STOP=1','--set=VERBOSITY=verbose','-U',admin,'-d','postgres','-f','/controle/roles-controle.sql'],{windowsHide:true,maxBuffer:capacite});
  if(rr.error||rr.status!==0) {
    const err=texte(rr.stderr ?? Buffer.alloc(0));
    const categorie=err.match(/ERROR: +([0-9A-Z]{5}):[^\n]*/)?.[1] ?? '';
    const numero=err.match(/roles\.sql:(\d+):/)?.[1] ?? '';
    const raison=['already exists','must be superuser','permission denied','does not exist','syntax error','invalid','cannot','not permitted'].find(v=>err.toLowerCase().includes(v)) ?? '';
    const lignes=roles.toString('utf8').split(/\r?\n/);
    const instruction=lignes[Number(numero)-1]?.match(/^(CREATE ROLE|ALTER ROLE|GRANT|SET|REVOKE|SELECT|\\restrict|\\unrestrict)/)?.[0] ?? '';
    const roleTechnique=lignes[Number(numero)-1]?.match(/^(?:CREATE ROLE|ALTER ROLE) ((?:postgres|fr_recette_\w+|neondb_owner|neon_superuser))\b/)?.[1] ?? '';
    console.log(JSON.stringify({etape:'roles',code:rr.status,categorie,numero,raison,instruction,roleTechnique}));
    throw Error('Restauration des rôles : interruption du banc');
  }
  docker(['exec',id,'createdb','-U',admin,'-O','neondb_owner','neondb']);
  docker(['exec',id,'pg_restore','--exit-on-error','--single-transaction','-U',admin,'-d','neondb','/controle/neondb.dump']);
  if(preuves(id)!==preuve.inventaire||preuveStructure(id)!==preuve.structure) throw Error('La restauration diffère de la source');
  qualifier008(id);
  if(schemaControle(id)!=='t') throw Error('008-010 non conformes dans la copie');
  attesterSource();
  attentesSourceSansServeur();
  qualifier008(sourceId);
  if(schemaControle(sourceId)!=='t') throw Error('008-010 non conformes dans la source');
  const droits="SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls FROM pg_roles WHERE rolname NOT LIKE 'pg_%' ORDER BY rolname;";
  const adhesions="SELECT r.rolname,m.rolname,g.rolname,am.admin_option,am.inherit_option,am.set_option FROM pg_auth_members am JOIN pg_roles r ON r.oid=am.roleid JOIN pg_roles m ON m.oid=am.member JOIN pg_roles g ON g.oid=am.grantor ORDER BY 1,2,3;";
  if(sql(id,droits)!==sql(sourceId,droits)||sql(id,adhesions)!==sql(sourceId,adhesions)) throw Error('Rôles ou délégations divergents');
  if(preuves(sourceId)!==preuve.inventaire||preuveStructure(sourceId)!==preuve.structure) throw Error('Modification de la source depuis la sauvegarde');
  const budget="SELECT budget_octets FROM app_auth.parametres_maintenance WHERE singleton;";
  if(sql(id,budget)!=='800000000'||sql(sourceId,budget)!=='800000000') throw Error('Budget de recette different de 800 Mo');
  const catalogue=JSON.parse(sql(id,'SELECT contenu::text FROM recette_locale.catalogue WHERE unique_row;'));
  const { lireIndicateursStockage }=await import('./server/documents/indicateurs-stockage.js');
  const { creerRapportMaintenance }=await import('./server/documents/rapport-maintenance.js');
  const { exporterMaintenanceMarkdown }=await import('./src/admin/rapportMaintenance.js');
  const maintenant=new Date().toISOString();
  const options={maintenant,autoriser:async()=>true,autoriserEspace:async()=>true,autoriserMaintenance:async()=>true};
  const port={ lireCatalogue:async()=>({ catalogue,etag:'"copie-qualifiee"' }) };
  const tableau=await lireIndicateursStockage(port,options);
  const lecture=await lireIndicateursStockage(port,{...options,rapportMaintenance:true});
  if(lecture.octetsTableauDocuments!==tableau.octetsConnusUniques||
     lecture.octetsConnusUniques!==lecture.octetsTableauDocuments+lecture.repartitionMaintenance.photosEquipe||
     Object.values(lecture.repartitionMaintenance).reduce((a,b)=>a+b,0)!==lecture.octetsConnusUniques||
     Object.values(lecture.archivesDansVentilation).reduce((a,b)=>a+b,0)!==lecture.octetsArchivesDocumentaires) throw Error('Rapprochement stockage incoherent');
  const nombreRelations=preuve.inventaire.split('\n').length;
  const attestation={date:maintenant,relations:nombreRelations,preuve:'postgresql_jetable_verifie'};
  const rapport=creerRapportMaintenance({lecture,instant:maintenant,environnement:'local',
    parametres:{budgetOctets:800000000,destinataires:[]},preuvesSauvegardes:{restaurationLocale:attestation}});
  if(rapport.restaurationLocale?.relations!==nombreRelations||rapport.restaurationLocale.date!==maintenant||
     rapport.sauvegardes.base.testReussiAu!==null) throw Error('Attestation locale confondue avec celle du fournisseur');
  const markdown=exporterMaintenanceMarkdown(rapport);
  if(!markdown.includes(maintenant)||!markdown.includes('du tableau de bord au')||
    !markdown.includes('hors catalogue')) throw Error('Export incomplet');
  const donnees={revision:catalogue.revision,tableau:lecture.octetsTableauDocuments,maintenance:lecture.octetsConnusUniques,
    resumesArchives:lecture.octetsArchivesDocumentaires,ventilationArchives:lecture.repartitionMaintenance.archives,
    archivesDansVentilation:lecture.archivesDansVentilation,archivesHorsResume:lecture.octetsArchivesVentilationHorsResume,
    repartition:lecture.repartitionMaintenance,imagesHistoriques:lecture.octetsImagesBenevolesHistoriques,budget:800000000};
  stockerChiffre('preuve-restauration-correctifs.json.dpapi',Buffer.from(JSON.stringify({sourceId,fixtureId:id,
     base:'neondb',migration008a010:true,nombreRelations,attestation,donnees})));
  console.log('Source et copie concordantes : '+nombreRelations+' relations, roles, delegations et budget 800 Mo.');
  console.log(JSON.stringify({attestation,stockage:donnees}));
} finally {
  if(atteste) docker(['stop','--time','2',id]);
}

})().catch(err=>{console.error(err.message);process.exitCode=1})
'@ | node
```

### Prévol PDF

```powershell
node scripts/recette/servir-candidat-persistant.mjs --prevol-outils-locaux
```


### Composition sur serveur jetable

```powershell
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location) 'dist'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
$env:FR_PDF_REEL='D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/deux-pages-distinctes.pdf'
$env:FR_PDF_SUPPLEMENT='D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/annexe-synthetique.pdf'
$env:FR_ANNEXE_DOCX='D:/Marie/FamillesRurales-reprise-locale/composition-1213/annexe-de-recette.docx'
$env:FR_PAGES_IMPORT='3'
node --test tests/integration/verification-composition-reelle-chrome.mjs
exit $LASTEXITCODE
```


### Attestation locale

```powershell
@'
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const capacite = 512 * 1024 * 1024;
function executer(exe, args, input) {
  const reponse = spawnSync(exe, args, { input, maxBuffer: capacite, windowsHide: true });
  if (reponse.error || reponse.status !== 0) throw new Error(exe + ' : échec ' + (reponse.status ?? reponse.error?.code));
  return reponse.stdout;
}
function dpapi(octets, action) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; ' +
    '$flux=[IO.MemoryStream]::new(); [Console]::OpenStandardInput().CopyTo($flux); ' +
    '$donnees=[Security.Cryptography.ProtectedData]::' + action +
    '($flux.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::OpenStandardOutput().Write($donnees,0,$donnees.Length)';
  return executer('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],octets);
}
function sha256(octets) { return crypto.createHash('sha256').update(octets).digest('hex'); }

const prive=path.join(process.env.LOCALAPPDATA,'FamillesRurales-Sauvegardes');
const dossier=path.join(prive,'recette-consolidee-2026-12-20-apres-recettes');
const entree=path.join(dossier,'preuve-restauration-correctifs.json.dpapi');
const preuve=JSON.parse(dpapi(fs.readFileSync(entree),'Unprotect'));
const attestation=preuve.attestation;
if(preuve.nombreRelations!==21||preuve.migration008a010!==true||preuve.donnees.budget!==800000000||
   attestation.relations!==21||attestation.preuve!=='postgresql_jetable_verifie'||
   !Number.isFinite(Date.parse(attestation.date))) throw Error('Attestation non conforme');
const cible=path.join(prive,'attestation-restauration-locale.json');
fs.copyFileSync(cible,path.join(dossier,'attestation-restauration-locale-precedente.json'),fs.constants.COPYFILE_EXCL);
const nouveau=path.join(dossier,'attestation-restauration-locale-nouvelle.json');
const octets=JSON.stringify(attestation)+'\n';
fs.writeFileSync(nouveau,octets,{flag:'wx'});
const travail=path.join(prive,'attestation-restauration-locale-'+crypto.randomBytes(6).toString('hex')+'.json');
fs.copyFileSync(nouveau,travail,fs.constants.COPYFILE_EXCL);
fs.renameSync(travail,cible);
if(fs.readFileSync(cible,'utf8')!==octets)throw Error('Copie attestation divergente');
console.log('Attestation de restauration locale : '+attestation.date+', '+attestation.relations+' relations');

'@ | node
```


### Démarrage

```powershell
$ErrorActionPreference='Stop'
if(Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue){ throw 'Port 4188 deja occupe' }
$frDossier = Join-Path (Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/recette-consolidee-2026-12-20-apres-recettes') ('demarrage-'+[guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Path $frDossier | Out-Null
$frScript='D:\Marie\FamillesRurales-corrections-recette-isolee\scripts\recette\lancer-candidat-persistant.ps1'
$frProcess=Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-File',$frScript,'-RecetteExistante') -WorkingDirectory 'D:\Marie\FamillesRurales-corrections-recette-isolee' -WindowStyle Hidden -RedirectStandardOutput (Join-Path $frDossier 'candidat.log') -RedirectStandardError (Join-Path $frDossier 'candidat-erreurs.log') -PassThru
for($frI=0; $frI -lt 45; $frI++) {
  if(Select-String -Quiet -LiteralPath (Join-Path $frDossier 'candidat.log') -SimpleMatch 'CANDIDAT PRET http://127.0.0.1:4188'){break}
  if((Get-Process -Id $frProcess.Id -ErrorAction SilentlyContinue) -eq $null){break}
  Start-Sleep -Seconds 1
}
Get-Content -LiteralPath (Join-Path $frDossier 'candidat.log') | Select-String '^CANDIDAT (PRET|PORTRAITS|COMPOSITION)'
Get-Content -LiteralPath (Join-Path $frDossier 'candidat-erreurs.log') | Select-String '^CANDIDAT '
if(-not (Select-String -Quiet -LiteralPath (Join-Path $frDossier 'candidat.log') -SimpleMatch 'CANDIDAT PRET http://127.0.0.1:4188')) { throw 'Demarrage non confirme' }
$frDossier
```

### Intégrité de la base après lancement

```powershell
@'
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const capacite = 512 * 1024 * 1024;
function executer(exe, args, input) {
  const reponse = spawnSync(exe, args, { input, maxBuffer: capacite, windowsHide: true });
  if (reponse.error || reponse.status !== 0) throw new Error(exe + ' : échec ' + (reponse.status ?? reponse.error?.code));
  return reponse.stdout;
}
function dpapi(octets, action) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; ' +
    '$flux=[IO.MemoryStream]::new(); [Console]::OpenStandardInput().CopyTo($flux); ' +
    '$donnees=[Security.Cryptography.ProtectedData]::' + action +
    '($flux.ToArray(),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::OpenStandardOutput().Write($donnees,0,$donnees.Length)';
  return executer('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],octets);
}
function sha256(octets) { return crypto.createHash('sha256').update(octets).digest('hex'); }

const sourceNom = 'fr-candidat-commun-local';
const sourceId = '16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171';
const volumeNom = 'fr-candidat-commun-pg18';
const image = 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3';
const racine = path.join(process.env.LOCALAPPDATA,'FamillesRurales-Sauvegardes');
const jour = '2026-12-20-apres-recettes';
const dossier = path.join(racine,'recette-consolidee-'+jour);
const docker = (args, entree) => executer('docker.exe',args,entree);
const texte = octets => octets.toString('utf8').trim();
function stockerChiffre(fichier, octets) {
  const chiffrement = dpapi(octets,'Protect');
  const sortie = path.join(dossier,fichier);
  fs.writeFileSync(sortie,chiffrement,{flag:'wx'});
  const relu = fs.readFileSync(sortie);
  if (!relu.equals(chiffrement) || !dpapi(relu,'Unprotect').equals(octets)) throw Error('Contrôle DPAPI '+fichier);
  console.log(fichier+' : '+octets.length+' octets avant chiffrement ; SHA-256 chiffré '+sha256(relu));
}
function lireChiffre(fichier) { return dpapi(fs.readFileSync(path.join(dossier,fichier)),'Unprotect'); }
function attesterSource() {
  if (process.env.DOCKER_HOST || texte(docker(['context','inspect','--format','{{.Endpoints.docker.Host}}'])) !== 'npipe:////./pipe/dockerDesktopLinuxEngine') throw Error('Contexte non attesté');
  const [c] = JSON.parse(docker(['inspect','--type','container',sourceId]));
  const [v] = JSON.parse(docker(['volume','inspect',volumeNom]));
  const [p] = c.HostConfig.PortBindings['5432/tcp'];
  const montages = c.Mounts.filter(v => v.Destination === '/var/lib/postgresql');
  if(c.Id!==sourceId||c.Name!=='/'+sourceNom||c.Config.Labels['fr.candidat.fixture']!=='persistante-v1'||
      c.Image!==image||!c.State.Running||v.Name!==volumeNom||v.Driver!=='local'||montages.length!==1||
      montages[0].Type!=='volume'||montages[0].Name!==volumeNom||p.HostIp!=='127.0.0.1'||p.HostPort!=='59002') throw Error('Identité PostgreSQL divergente');
}
function sql(id, requete, role='postgres', base='neondb') {
  return texte(docker(['exec','-i',id,'psql','-X','-v','ON_ERROR_STOP=1','-At','-U',role,'-d',base],Buffer.from(requete)));
}
function attentesSourceSansServeur() {
  const sortie = texte(executer('netstat.exe',['-ano','-p','TCP']));
  if (sortie.split(/\r?\n/).some(l => /^\s*TCP\s+127\.0\.0\.1:4188\s+\S+\s+\S+\s+\d+\s*$/.test(l) && !/\bTIME_WAIT\b|\bFIN_WAIT\b/i.test(l))) throw Error('Connexion HTTP 4188 encore présente');
  if (sql(sourceId,"SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND backend_type='client backend' AND pid<>pg_backend_pid();") !== '0') throw Error('Client PostgreSQL encore présent');
}
const listeTables = "SELECT n.nspname||'.'||c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_%' ORDER BY 1;";
const ident = x => '"' + x.replaceAll('"','""') + '"';
function preuves(id) {
  const tables = sql(id,listeTables).split('\n').filter(Boolean);
  if (!tables.length || tables.some(v=>!/^[-a-zA-Z0-9_]+\.[-a-zA-Z0-9_]+$/.test(v))) throw Error('Inventaire des tables inattendu');
  const requetes = tables.map(v=>{
    const f = v.split('.').map(ident).join('.');
    return "SELECT '"+v+"' AS nom, count(*), encode(sha256(convert_to(coalesce(string_agg(empreinte,'' ORDER BY empreinte),''),'UTF8')),'hex') FROM (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') AS empreinte FROM "+f+" t) AS ligne;";
  });
  return sql(id,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\n'+requetes.join('\n')+'\nCOMMIT;')
    .split('\n').filter(v=>v.includes('|')).join('\n');
}
function preuveStructure(id) {
  return sql(id,"SELECT count(*), encode(sha256(convert_to(string_agg(concat_ws('|',table_schema,table_name,column_name,ordinal_position,data_type,is_nullable,coalesce(column_default,'')),E'\\n' ORDER BY table_schema,table_name,ordinal_position),'UTF8')),'hex') FROM information_schema.columns WHERE table_schema NOT IN ('information_schema','pg_catalog') AND table_schema NOT LIKE 'pg_%';");
}
const controle008 = ["SELECT",
"(SELECT pg_get_userbyid(nspowner)='fr_recette_migration' FROM pg_namespace WHERE nspname='app_auth'),",
"(SELECT array_agg(column_name::text ORDER BY ordinal_position)=ARRAY['singleton','revision','destinataires','budget_octets','seuils'] FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='parametres_maintenance'),",
"(SELECT array_agg(column_name::text ORDER BY ordinal_position)=ARRAY['singleton','revision','mesures'] FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='controles_maintenance'),",
"(SELECT count(*)=1 FROM app_auth.parametres_maintenance WHERE singleton AND revision>=0),",
"(SELECT count(*)=1 FROM app_auth.controles_maintenance WHERE singleton AND revision>=0),",
"(SELECT count(*)=2 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app_auth' AND c.relname IN ('parametres_maintenance','controles_maintenance') AND pg_get_userbyid(c.relowner)='fr_recette_migration' AND NOT EXISTS (SELECT 1 FROM aclexplode(c.relacl) WHERE grantee=0)),",
"has_table_privilege('fr_recette_service','app_auth.parametres_maintenance','SELECT') AND has_table_privilege('fr_recette_service','app_auth.controles_maintenance','SELECT'),",
"has_column_privilege('fr_recette_service','app_auth.parametres_maintenance','seuils','UPDATE') AND has_column_privilege('fr_recette_service','app_auth.controles_maintenance','mesures','UPDATE') AND NOT has_column_privilege('fr_recette_service','app_auth.parametres_maintenance','singleton','UPDATE');"].join('\n');
function qualifier008(id) {
  if (sql(id,controle008) !== Array(8).fill('t').join('|')) throw Error('Migration 008 non conforme');
}
function schemaControle(id) { return sql(id,fs.readFileSync('db/controles/recette-compatible-consolidee.sql','utf8')); }
function qualifierAvant(id) {
  if (schemaControle(id)!=='f' || sql(id,"SELECT count(*)=1 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name IN ('role','role_metier','espaces_gestion') AND column_name='role';") !== 't' ||
      sql(id,"SELECT count(*)=0 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name IN ('role_metier','espaces_gestion');") !== 't') throw Error('État avant 009 inattendu');
  qualifier008(id);
}
function profilsAttendus(id, nouveau) {
  const calcul = nouveau ? 'to_jsonb(p)' : "(to_jsonb(p)-'role')||jsonb_build_object('role_metier',role,'revision_acces',revision_acces+1,'espaces_gestion',CASE WHEN role='MANAGER' THEN ARRAY['restauration'] ELSE ARRAY[]::text[] END)";
  return sql(id, "SELECT count(*),encode(sha256(convert_to(coalesce(jsonb_agg("+calcul+" ORDER BY user_id)::text,'[]'),'UTF8')),'hex') FROM app_auth.profil_securite p;");
}

attesterSource();
qualifier008(sourceId);
if(schemaControle(sourceId)!=='t') throw Error('Schema 008-010 inattendu');
const ancien=JSON.parse(lireChiffre('preuve-source.json.dpapi'));
if(preuves(sourceId)!==ancien.inventaire||preuveStructure(sourceId)!==ancien.structure) throw Error('Source differente de la sauvegarde apres le demarrage');
if(sql(sourceId,'SELECT budget_octets FROM app_auth.parametres_maintenance WHERE singleton;')!=='800000000') throw Error('Budget inattendu');
console.log('Verification apres lancement : schema et 21 relations identiques a la sauvegarde, volume existant, budget 800 Mo');

'@ | node
```


### Disponibilité anonyme

```powershell
@'
const fs=require('node:fs');
const assert=require('node:assert/strict');
const origine='http://127.0.0.1:4188';
async function lire(chemin) { return fetch(origine+chemin,{method:'GET',redirect:'error',signal:AbortSignal.timeout(6000)}); }
async function controles(){
  for(const p of ['/','/TeamAnim','/Benevoles','/administration']){
    const r=await lire(p); const html=await r.text();
    assert.equal(r.status,200,p);
    assert(html.includes('<meta name="catalogue-public" content="actif">'),p);
    console.log(p+' : 200, catalogue actif');
  }
  for(const p of ['/api/documents/equipe','/api/documents/benevoles','/api/documents?espaces=loisirs']){
    const r=await lire(p);
    assert.equal(r.status,200,p);
    const resultat=await r.json();
    assert(resultat && typeof resultat==='object',p);
    console.log(p+' : 200 JSON');
  }
  let pdf=0;
  let identiques=0;
  for(const nom of fs.readdirSync('public/docs').filter(n=>n.endsWith('.pdf'))){
    const r=await lire('/docs/'+encodeURIComponent(nom));
    if(r.status===404||r.status===410){console.log('/docs/'+nom+' : '+r.status);continue;}
    assert.equal(r.status,200,nom);
    const fichier=Buffer.from(await r.arrayBuffer());
    assert.equal(fichier.subarray(0,5).toString(),'%PDF-',nom);
    pdf++;
    if(fichier.equals(fs.readFileSync('public/docs/'+nom))) identiques++;
  }
  console.log('Alias PDF : '+pdf+' servis, '+identiques+' identiques au depot');
  const garde=await lire('/api/admin/documents/stockage');
  assert.equal(garde.status,403);
  console.log('/api/admin/documents/stockage : 403 anonyme');
}
controles().catch(e=>{console.error(e.message);process.exitCode=1;});
'@ | node
```
