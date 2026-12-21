# Basculement local — arrêt au contrôle de restauration

Le 20 décembre 2026, le basculement du candidat consolidé a été interrompu au contrôle de restauration. Le port 4188 n’écoute plus. PostgreSQL reste actif sur le seul volume autorisé. Aucune migration 009 ou 010, aucun démarrage d’un backend et aucune restauration sur le volume persistant n’ont été exécutés.

| Étape | Résultat |
| --- | --- |
| 1. Arrêt du serveur | Processus Node 6344 attesté sur 127.0.0.1:4188, puis arrêté. Port sans écoute après l’échec. |
| 2. Identité PostgreSQL | Conteneur `16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171`, volume local `fr-candidat-commun-pg18`, port 59002 sur boucle locale et Docker Desktop Linux local. |
| 3. Sauvegarde privée | Dump complet de `neondb` (84 206 920 octets avant chiffrement), rôles globaux et preuve source. EFS a été refusé comme non pris en charge avant arrêt. L’aller-retour DPAPI CurrentUser sur données synthétiques a réussi. Le répertoire est privé et les fichiers ont été chiffrés avant écriture. Déchiffrement de contrôle identique aux octets avant chiffrement. |
| 4. Restauration de contrôle | Intégrité du dump et des rôles déchiffrés vérifiée avant accès au banc. Conteneur jetable sans réseau, sans port ni volume persistant. L’appel `pg_restore --list` sur l’archive binaire transmise en entrée standard a déclenché une erreur chez le processus appelant alors que le code de sortie Docker relevé valait zéro. Le rapport d’erreur ne contient pas le code de transport. Les instructions de restauration du dump et des rôles n’ont pas été atteintes. Le nettoyage ciblé laisse zéro conteneur jetable de cette tentative. |
| 5. Conformité de 008 | Contrôle détaillé de cette intervention non atteint. L’application autorisée de 008 figure dans l’historique de recette. |
| 6 à 9. Migrations, prévol, démarrage et disponibilité | Non exécutés. Aucun accès authentifié, aucune session ou compteur utilisé comme fixture. |

La preuve agrégée a comparé 21 relations, avant et après l’export, sans changement. Les données persistantes n’ont reçu aucune écriture de cette intervention. L’interruption du serveur HTTP n’a pas supprimé de ligne de session ni utilisé de jeton. L’état applicatif des sessions et la comparaison après migration restent à vérifier à la reprise. La restauration n’est pas déclarée réussie. Une fermeture anticipée de l’entrée de `pg_restore --list` après lecture du sommaire pourrait expliquer l’erreur, sans confirmation à ce stade.

Dossier privé `C:\Users\Elden\AppData\Local\FamillesRurales-Sauvegardes\recette-consolidee-2026-12-20`. Les fichiers DPAPI nécessitent le compte Windows qui les a chiffrés. Les empreintes portent sur les fichiers **chiffrés**.

| Fichier | SHA-256 |
| --- | --- |
| `neondb-avant-009.dump.dpapi` | `bc0b8cf6085e3a12437b6ec3e3f27e8cd231c129fd7d5d629e15d5f9ac8e95fb` |
| `roles-avant-009.sql.dpapi` | `5447afd55b34e58fe0cd50e2b14c87e84ac5956c1d91536ec91ff4e2693c58d5` |
| `preuve-source.json.dpapi` | `bc1b2827f09f1a15cc8a765e079a3f5f8b09e4b9f2eeed99c1c14a294786e569` |

Les archives sources préalables restent en place. Voir [le plan de consolidation et le parcours manuel par fonctionnalité et profil](QUALIFICATION-CANDIDAT-CONSOLIDE.md). Le prochain point est de refaire le contrôle sur un nouveau PostgreSQL jetable, après accord, en faisant lire l’archive à `pg_restore` depuis un fichier de ce conteneur. Vérifier de nouveau identité et stabilité de la base persistante avant les migrations. Aucun fournisseur externe contacté.

## Commandes et résultats

Premiers diagnostics en lecture seule : `docker context inspect --format '{{.Endpoints.docker.Host}}'` a identifié un pipe local et signalé l’impossibilité de lire un fichier de configuration Docker dans le bac à sable. `Get-NetTCPConnection -LocalPort 4188 -State Listen | Select-Object LocalAddress,OwningProcess` y a été refusé. La tentative de formatage de l’identité Docker avec `docker inspect --format '{{.Id}} {{.Name}} {{.Image}} {{.State.Running}} {{index .Config.Labels "fr.candidat.fixture"}} {{json .HostConfig.PortBindings}} {{json .Mounts}}' fr-candidat-commun-local` a été refusée par le parseur de gabarit. La relance structurée autorisée ci-dessous a établi l’identité sans exposer les paramètres privés. `git -c core.safecrlf=false diff --check` a réussi. Les requêtes SQL utilisées par le basculement figurent dans les scripts ci-dessous. Aucune requête HTTP effectuée.

### Prévol d’identité autorisé

```powershell
$ErrorActionPreference='Stop'
if ($env:DOCKER_HOST) { throw 'Contexte Docker imposé' }
$frContext = docker.exe context inspect --format '{{.Endpoints.docker.Host}}'
if ($LASTEXITCODE -ne 0 -or $frContext -notin @('npipe:////./pipe/docker_engine','npipe:////./pipe/dockerDesktopLinuxEngine')) { throw 'Endpoint Docker inattendu' }
$frContainer = @(docker.exe inspect --type container fr-candidat-commun-local | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'Conteneur indisponible' }
$frVolume = @(docker.exe volume inspect fr-candidat-commun-pg18 | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'Volume indisponible' }
$frWeb = @(Get-NetTCPConnection -LocalPort 4188 -State Listen)
if ($frWeb.Count -ne 1 -or $frWeb[0].LocalAddress -ne '127.0.0.1') { throw 'Serveur HTTP inattendu' }
$frNode = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $frWeb[0].OwningProcess)
$frMontage = @($frContainer.Mounts | Where-Object Destination -eq '/var/lib/postgresql')
$frLiaison = @($frContainer.HostConfig.PortBindings.'5432/tcp')
if ($frContainer.Name -cne '/fr-candidat-commun-local' -or $frContainer.Config.Labels.'fr.candidat.fixture' -cne 'persistante-v1' -or $frContainer.Image -cne 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3' -or -not $frContainer.State.Running -or $frVolume.Name -cne 'fr-candidat-commun-pg18' -or $frVolume.Driver -cne 'local' -or $frMontage.Count -ne 1 -or $frMontage[0].Type -cne 'volume' -or $frMontage[0].Name -cne $frVolume.Name -or $frLiaison.Count -ne 1 -or $frLiaison[0].HostIp -cne '127.0.0.1' -or $frLiaison[0].HostPort -cne '59002') { throw 'Identité PostgreSQL inattendue' }
if ($frNode.Name -cne 'node.exe' -or $frNode.CommandLine -notmatch 'FamillesRurales-candidat-consolide[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs') { throw 'Identité du serveur HTTP inattendue' }
[pscustomobject]@{HttpPid=$frNode.ProcessId; HttpStart=$frNode.CreationDate.ToUniversalTime().ToString('o'); Docker=$frContext; Container=$frContainer.Id; Volume=$frVolume.Name; PortPg=$frLiaison[0].HostPort; Image=$frContainer.Image}
```


### Répertoire privé et essai EFS

```powershell
$ErrorActionPreference='Stop'
$frCible = Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes'
if (Test-Path -LiteralPath $frCible) { throw 'Répertoire de sauvegarde déjà présent, à vérifier' }
$frDossier = New-Item -ItemType Directory -Path $frCible
$frOperatrice = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
icacls.exe $frDossier.FullName /inheritance:r /grant:r ("${frOperatrice}:(OI)(CI)F") '*S-1-5-18:(OI)(CI)F'
if ($LASTEXITCODE -ne 0) { throw 'Protection du répertoire refusée' }
cipher.exe /e $frDossier.FullName
if ($LASTEXITCODE -ne 0) { throw 'Chiffrement EFS indisponible' }
if (-not ((Get-Item -LiteralPath $frDossier.FullName).Attributes -band [IO.FileAttributes]::Encrypted)) { throw 'Chiffrement EFS non attesté' }
$frDossier.FullName
```


### Essai synthétique DPAPI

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

const test = crypto.randomBytes(1024);
const chiffre = dpapi(test,'Protect');
if (chiffre.equals(test) || !dpapi(chiffre,'Unprotect').equals(test)) throw Error('Contrôle DPAPI échoué');
console.log('DPAPI CurrentUser : aller-retour réussi sur données synthétiques');
'@ | node
```


### Arrêt du seul serveur HTTP

```powershell
$ErrorActionPreference='Stop'
if ($env:DOCKER_HOST) { throw 'Contexte Docker imposé' }
$frContext = docker.exe context inspect --format '{{.Endpoints.docker.Host}}'
if ($LASTEXITCODE -ne 0 -or $frContext -notin @('npipe:////./pipe/docker_engine','npipe:////./pipe/dockerDesktopLinuxEngine')) { throw 'Endpoint Docker inattendu' }
$frContainer = @(docker.exe inspect --type container fr-candidat-commun-local | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'Conteneur indisponible' }
$frVolume = @(docker.exe volume inspect fr-candidat-commun-pg18 | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'Volume indisponible' }
$frWeb = @(Get-NetTCPConnection -LocalPort 4188 -State Listen)
if ($frWeb.Count -ne 1 -or $frWeb[0].LocalAddress -ne '127.0.0.1') { throw 'Serveur HTTP inattendu' }
$frNode = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $frWeb[0].OwningProcess)
$frMontage = @($frContainer.Mounts | Where-Object Destination -eq '/var/lib/postgresql')
$frLiaison = @($frContainer.HostConfig.PortBindings.'5432/tcp')
if ($frContainer.Name -cne '/fr-candidat-commun-local' -or $frContainer.Config.Labels.'fr.candidat.fixture' -cne 'persistante-v1' -or $frContainer.Image -cne 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3' -or -not $frContainer.State.Running -or $frVolume.Name -cne 'fr-candidat-commun-pg18' -or $frVolume.Driver -cne 'local' -or $frMontage.Count -ne 1 -or $frMontage[0].Type -cne 'volume' -or $frMontage[0].Name -cne $frVolume.Name -or $frLiaison.Count -ne 1 -or $frLiaison[0].HostIp -cne '127.0.0.1' -or $frLiaison[0].HostPort -cne '59002') { throw 'Identité PostgreSQL inattendue' }
if ($frNode.Name -cne 'node.exe' -or $frNode.CommandLine -notmatch 'FamillesRurales-candidat-consolide[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs') { throw 'Identité du serveur HTTP inattendue' }

if ($frNode.ProcessId -ne 6344 -or $frNode.CreationDate.ToUniversalTime().ToString('o') -cne '2026-12-20T13:40:42.2247770Z' -or $frContainer.Id -cne '16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171') { throw 'Les cibles ont changé depuis le prévol' }
Stop-Process -Id $frNode.ProcessId -ErrorAction Stop
for ($frEssai=0; $frEssai -lt 20; $frEssai++) {
  if (-not (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 250
}
if (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 4188 toujours occupé' }
'Serveur HTTP 6344 arrêté ; conteneur PostgreSQL laissé actif'
```

### Sauvegarde avec chiffrement avant écriture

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
const jour = '2026-12-20';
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
stockerChiffre('neondb-avant-009.dump.dpapi',dump);
stockerChiffre('roles-avant-009.sql.dpapi',roles);
stockerChiffre('preuve-source.json.dpapi',Buffer.from(JSON.stringify({inventaire,structure,shaDump:sha256(dump),shaRoles:sha256(roles)})));
console.log('Sauvegarde complète privée créée dans '+dossier+' ; '+inventaire.split('\n').length+' relations comparées.');

'@ | node
```

### Restauration jetable arrêtée au sommaire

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
const jour = '2026-12-20';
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
const archive = lireChiffre('neondb-avant-009.dump.dpapi');
const roles = lireChiffre('roles-avant-009.sql.dpapi');
const preuve = JSON.parse(lireChiffre('preuve-source.json.dpapi'));
if (sha256(archive)!==preuve.shaDump||sha256(roles)!==preuve.shaRoles) throw Error('Empreintes de la sauvegarde divergentes');
const marque = crypto.randomBytes(6).toString('hex');
const nom = 'fr-controle-bascule-'+marque, admin = 'fr_controle_'+marque;
if (roles.includes(admin)) throw Error('Nom opérateur de contrôle en collision');
process.env.POSTGRES_PASSWORD = crypto.randomBytes(24).toString('hex');
let id, atteste=false;
try {
  id=texte(docker(['run','--detach','--rm','--pull=never','--network','none','--name',nom,
    '--label','fr.fixture=bascule-restauration-jetable','--tmpfs','/var/lib/postgresql:rw,size=512m',
    '--env','POSTGRES_PASSWORD','--env','POSTGRES_USER='+admin,image]));
  const [fixture]=JSON.parse(docker(['inspect','--type','container',id]));
  if (id===sourceId||fixture.Id!==id||fixture.Name!=='/'+nom||fixture.Image!==image||
      fixture.Config.Labels['fr.fixture']!=='bascule-restauration-jetable'||fixture.HostConfig.NetworkMode!=='none'||
      fixture.HostConfig.Tmpfs['/var/lib/postgresql']!=='rw,size=512m'||
      fixture.Mounts.some(v=>v.Type!=='tmpfs')) throw Error('Identité du banc de restauration divergente');
  atteste=true;
  const attente=new Int32Array(new SharedArrayBuffer(4));
  let pret=false;
  for(let i=0;i<30&&!pret;i++){
    pret=spawnSync('docker.exe',['exec',id,'pg_isready','-q','-h','127.0.0.1','-U',admin],{windowsHide:true}).status===0;
    if(!pret)Atomics.wait(attente,0,0,1000);
  }
  if(!pret) throw Error('Banc de restauration indisponible');
  const sommaire=texte(docker(['exec','-i',id,'pg_restore','--list'],archive));
  if(!sommaire.includes('app_auth')||!sommaire.includes('recette_locale')) throw Error('Table des matières inattendue');
  docker(['exec','-i',id,'psql','-X','-v','ON_ERROR_STOP=1','-U',admin,'-d','postgres'],roles);
  docker(['exec',id,'createdb','-U',admin,'-O','neondb_owner','neondb']);
  docker(['exec','-i',id,'pg_restore','--exit-on-error','--single-transaction','-U',admin,'-d','neondb'],archive);
  if(preuves(id)!==preuve.inventaire||preuveStructure(id)!==preuve.structure) throw Error('La restauration diffère de la source');
  qualifierAvant(id);
  qualifierAvant(sourceId);
  const droits="SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls FROM pg_roles WHERE rolname NOT LIKE 'pg_%' AND rolname NOT LIKE 'fr_controle_%' ORDER BY rolname;";
  if(sql(id,droits)!==sql(sourceId,droits)) throw Error('Rôles restaurés divergents');
  if(sql(sourceId, "SELECT count(DISTINCT voie)=1 FROM (SELECT tableowner AS voie FROM pg_tables WHERE schemaname='app_auth' AND tablename IN ('parametres_maintenance','controles_maintenance')) AS s;")!=='t') throw Error('Propriétaires incohérents');
  attentesSourceSansServeur();
  if(preuves(sourceId)!==preuve.inventaire||preuveStructure(sourceId)!==preuve.structure) throw Error('Modification de la source depuis sa sauvegarde');
  stockerChiffre('preuve-restauration.json.dpapi',Buffer.from(JSON.stringify({sourceId,fixtureId:id,base:'neondb',controle008:true,avant010:profilsAttendus(sourceId,false),nombreRelations:preuve.inventaire.split('\n').length})));
  console.log('Restauration jetable : structure identique, '+preuve.inventaire.split('\n').length+' relations et rôles identiques. Prévol 008 conforme et 009/010 absentes.');
} finally {
  if(atteste) docker(['stop','--time','2',id]);
}

'@ | node
```

### État des ressources après l’arrêt

```powershell
$ErrorActionPreference='Stop'
$frContainer = @(docker.exe inspect --type container 16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171 | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'État du conteneur indisponible' }
$frPg = $frContainer.State.Running
$frHttp = @(Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue).Count
$frFixture = @(docker.exe ps -a --filter 'label=fr.fixture=bascule-restauration-jetable' --format '{{.ID}}')
if ($LASTEXITCODE -ne 0) { throw 'État du conteneur jetable indisponible' }
[pscustomobject]@{PgActif=$frPg; Volume=($frContainer.Mounts | Where-Object Destination -eq '/var/lib/postgresql').Name; HttpEnEcoute=$frHttp; JetablesRestants=$frFixture.Count}
```


### Empreintes chiffrées après l’arrêt

```powershell
$frDossier = Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/recette-consolidee-2026-12-20'
Get-ChildItem -LiteralPath $frDossier -File | ForEach-Object { Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName } | Select-Object Hash,@{n='Nom';e={ Split-Path $_.Path -Leaf }}
```
## Reprise autorisée — restauration réussie, arrêt avant 009

- Les trois sauvegardes chiffrées ont été relues avec DPAPI. Le dump et les rôles en clair ont gardé les empreintes enregistrées dans la preuve. Le diagnostic a reproduit la lecture du sommaire via l’entrée standard. Docker a renvoyé le code 0 et 12 059 octets de sommaire, tandis que `spawnSync` a signalé `EOF` sur l’échange avec le processus. La commande de sommaire se termine avant la consommation de toute l’archive. La lecture depuis `/controle/neondb.dump` a réussi après contrôle du poids et du SHA-256 dans le conteneur.
- Le premier essai depuis un fichier a bloqué à la ligne 38 des délégations, SQLSTATE `42501`, avec un autre rôle d’amorçage. Le fichier sauvegardé indique `GRANTED BY postgres`. Le nouveau banc a été amorcé sous `postgres`, comme la source. Seule la copie jetable du script de rôles a omis l’instruction de création de ce rôle déjà présent. Le script chiffré est conservé intact. La restauration transactionnelle complète a réussi et toutes les délégations, y compris leurs donneurs et options, ont concordé.
- Le schéma et les empreintes agrégées des **21 relations** restaurées concordent avec la preuve sauvegardée. La source a été comparée en lecture seule et était toujours identique à la preuve. La migration 008 a été vérifiée sur la copie restaurée et sur la source. Les comptes, réglages, documents, sessions et facteurs sont couverts par ces contrôles agrégés. Aucun accès avec un compte de recette. L’attestation locale chiffrée `preuve-restauration.json.dpapi` est conservée à côté du dump. Son SHA-256 chiffré est `6da76a09f8a160150bf119abea4fc8b272f40b9f6f62f303fdd2f39266b6a56b`.
- Pendant le diagnostic, un processus Node 33448 issu du worktree isolé a été constaté sur 4188. Une première commande d’arrêt a échoué à l’analyse PowerShell, sans exécution. La commande corrigée a constaté que l’écoute n’était plus celle observée. La lecture suivante a confirmé l’absence d’écoute. Aucun arrêt de ce processus n’a été exécuté par cette reprise.
- Avant l’application de 009, le contrôle d’identité et d’état a interrompu le programme. L’inspection a confirmé que le conteneur persistant attendu était à l’état `exited`, code 255, horodatage Docker `2026-12-20T19:07:11.847304809Z`. Le nom, le montage `fr-candidat-commun-pg18`, l’image et le port SQL réservé sont ceux attendus. La cause de l’arrêt du conteneur n’est pas établie. Le code de migration n’a pas été atteint. 009 et 010 restent à appliquer, et 4188 n’écoute pas.
- La règle d’arrêt au premier écart est appliquée. Après accord, redémarrer uniquement le conteneur attesté sans lancer de backend, vérifier PostgreSQL, comparer à nouveau les 21 relations et 008 à la preuve, puis appliquer 009 et 010. Toute nouvelle différence de données doit être signalée avant de modifier le schéma. Les recettes manuelle et distantes restent ouvertes.

### Relevé des commandes de reprise

Une recherche historique dans `src/App.jsx` a échoué car ce fichier est absent. Le routage public a été retrouvé dans `server/documents/montage.js`. Les empreintes des fichiers 009, 010 et du prévol de compatibilité ont été relevées par `Get-FileHash -Algorithm SHA256`. Aucun appel HTTP ni test authentifié n’a été effectué pendant cette reprise.

### Lecture fichier et première tentative rôles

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
const jour = '2026-12-20';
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
const archive = lireChiffre('neondb-avant-009.dump.dpapi');
const roles = lireChiffre('roles-avant-009.sql.dpapi');
const preuve = JSON.parse(lireChiffre('preuve-source.json.dpapi'));
if (sha256(archive)!==preuve.shaDump||sha256(roles)!==preuve.shaRoles) throw Error('Empreintes de la sauvegarde divergentes');
const marque = crypto.randomBytes(6).toString('hex');
const nom = 'fr-controle-bascule-'+marque, admin = 'fr_controle_'+marque;
if (roles.includes(admin)) throw Error('Nom opérateur de contrôle en collision');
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
  const diagnostic=spawnSync('docker.exe',['exec','-i',id,'pg_restore','--list'],{input:archive,maxBuffer:capacite,windowsHide:true});
  console.log('Diagnostic sommaire via stdin : '+JSON.stringify({code:diagnostic.status,erreur:diagnostic.error?.code ?? null,appel:diagnostic.error?.syscall ?? null,sortie:diagnostic.stdout?.length ?? 0}));
  docker(['exec','-i',id,'sh','-c','umask 077; cat > /controle/neondb.dump'],archive);
  docker(['exec','-i',id,'sh','-c','umask 077; cat > /controle/roles.sql'],roles);
  const archives=[['/controle/neondb.dump',archive],['/controle/roles.sql',roles]];
  for(const [fichier,octets] of archives) {
    const empreinte=texte(docker(['exec',id,'sha256sum',fichier])).split(/\s+/)[0];
    const taille=texte(docker(['exec',id,'stat','-c','%s',fichier]));
    if(empreinte!==sha256(octets)||taille!==String(octets.length)) throw Error('Transfert incomplet : '+fichier);
  }
  const sommaire=texte(docker(['exec',id,'pg_restore','--list','/controle/neondb.dump']));
  if(!sommaire.includes('app_auth')||!sommaire.includes('recette_locale')) throw Error('Table des matières inattendue');
  docker(['exec',id,'psql','-X','-v','ON_ERROR_STOP=1','-U',admin,'-d','postgres','-f','/controle/roles.sql']);
  docker(['exec',id,'createdb','-U',admin,'-O','neondb_owner','neondb']);
  docker(['exec',id,'pg_restore','--exit-on-error','--single-transaction','-U',admin,'-d','neondb','/controle/neondb.dump']);
  if(preuves(id)!==preuve.inventaire||preuveStructure(id)!==preuve.structure) throw Error('La restauration diffère de la source');
  qualifierAvant(id);
  qualifierAvant(sourceId);
  const droits="SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls FROM pg_roles WHERE rolname NOT LIKE 'pg_%' AND rolname NOT LIKE 'fr_controle_%' ORDER BY rolname;";
  if(sql(id,droits)!==sql(sourceId,droits)) throw Error('Rôles restaurés divergents');
  if(sql(sourceId, "SELECT count(DISTINCT voie)=1 FROM (SELECT tableowner AS voie FROM pg_tables WHERE schemaname='app_auth' AND tablename IN ('parametres_maintenance','controles_maintenance')) AS s;")!=='t') throw Error('Propriétaires incohérents');
  attentesSourceSansServeur();
  if(preuves(sourceId)!==preuve.inventaire||preuveStructure(sourceId)!==preuve.structure) throw Error('Modification de la source depuis sa sauvegarde');
  stockerChiffre('preuve-restauration.json.dpapi',Buffer.from(JSON.stringify({sourceId,fixtureId:id,base:'neondb',controle008:true,avant010:profilsAttendus(sourceId,false),nombreRelations:preuve.inventaire.split('\n').length})));
  console.log('Restauration jetable : structure identique, '+preuve.inventaire.split('\n').length+' relations et rôles identiques. Prévol 008 conforme et 009/010 absentes.');
} finally {
  if(atteste) docker(['stop','--time','2',id]);
}

'@ | node
```

### Vérification d’écoute

```powershell
$frSockets = @(Get-NetTCPConnection -LocalPort 4188 -ErrorAction SilentlyContinue)
$frSockets | Select-Object LocalAddress,State,OwningProcess | Format-List
foreach ($frListener in ($frSockets | Where-Object State -eq 'Listen')) {
  $frProcess = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $frListener.OwningProcess)
  [pscustomobject]@{Pid=$frProcess.ProcessId; Nom=$frProcess.Name; Manuel=($frProcess.CommandLine -match 'FamillesRurales-candidat-consolide[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs'); Isole=($frProcess.CommandLine -match 'FamillesRurales-reprise-technique-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs')} | Format-List
}
```


### Tentative d’arrêt, en erreur de syntaxe

```powershell
$ErrorActionPreference='Stop'
$frSocket = @(Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue)
if ($frSocket.Count -ne 1 -or $frSocket[0].LocalAddress -ne '127.0.0.1' -or $frSocket[0].OwningProcess -ne 33448) { throw 'Écoute 4188 différente du constat de reprise' }
$frProcess = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $frSocket[0].OwningProcess)
if ($frProcess.Name -cne 'node.exe' -or $frProcess.CommandLine -notmatch 'FamillesRurales-reprise-technique-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs') { throw 'Identité HTTP inattendue' }
Stop-Process -Id $frProcess.ProcessId -ErrorAction Stop
for ($frEssai=0; $frEssai -lt 20; $frEssai++) {
  if (-not (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 250
}
if (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue) { throw 'Le serveur 4188 ne s’est pas arrêté' }
'Port 4188 libéré ; arrêt du seul candidat vérifié';

```


### Vérification d’identité avant arrêt, sans action

```powershell
$ErrorActionPreference='Stop'
$frSocket = @(Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue)
if ($frSocket.Count -ne 1 -or $frSocket[0].LocalAddress -ne '127.0.0.1' -or $frSocket[0].OwningProcess -ne 33448) { throw 'Écoute 4188 différente du constat de reprise' }
$frProcess = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $frSocket[0].OwningProcess)
if ($frProcess.Name -cne 'node.exe' -or $frProcess.CommandLine -notmatch 'FamillesRurales-reprise-technique-isolee[\\/]scripts[\\/]recette[\\/]servir-candidat-persistant\.mjs') { throw 'Identité HTTP inattendue' }
Stop-Process -Id $frProcess.ProcessId -ErrorAction Stop
for ($frEssai=0; $frEssai -lt 20; $frEssai++) {
  if (-not (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 250
}
if (Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 4188 toujours en ecoute' }
'Port 4188 libéré ; arrêt du seul candidat vérifié';

```


### État Docker et écoute au point d’arrêt

```powershell
$ErrorActionPreference='Stop'
$frId='16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171'
$frC = @(docker.exe inspect --type container $frId | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'Conteneur attendu introuvable' }
$frV = @(docker.exe volume inspect fr-candidat-commun-pg18 | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'Volume attendu introuvable' }
[pscustomobject]@{
Nom=$frC.Name; Etat=$frC.State.Status; Code=$frC.State.ExitCode; HeureArret=$frC.State.FinishedAt;
Image=$frC.Image; Volume=$frV.Name; Montages=($frC.Mounts | Where-Object Destination -eq '/var/lib/postgresql').Name;
PortSQL=$frC.HostConfig.PortBindings.'5432/tcp'.HostPort;
Connexions4188=@(Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue).Count
} | Format-List
```

### Restauration complète et contrôle de la source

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
const jour = '2026-12-20';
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

const archive = lireChiffre('neondb-avant-009.dump.dpapi');
const roles = lireChiffre('roles-avant-009.sql.dpapi');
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
  qualifierAvant(id);
  attesterSource();
  qualifierAvant(sourceId);
  const droits="SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls FROM pg_roles WHERE rolname NOT LIKE 'pg_%' ORDER BY rolname;";
  const adhesions="SELECT r.rolname,m.rolname,g.rolname,am.admin_option,am.inherit_option,am.set_option FROM pg_auth_members am JOIN pg_roles r ON r.oid=am.roleid JOIN pg_roles m ON m.oid=am.member JOIN pg_roles g ON g.oid=am.grantor ORDER BY 1,2,3;";
  if(sql(id,droits)!==sql(sourceId,droits)||sql(id,adhesions)!==sql(sourceId,adhesions)) throw Error('Rôles ou délégations divergents');
  if(preuves(sourceId)!==preuve.inventaire||preuveStructure(sourceId)!==preuve.structure) throw Error('Modification de la source depuis la sauvegarde');
  stockerChiffre('preuve-restauration.json.dpapi',Buffer.from(JSON.stringify({sourceId,fixtureId:id,base:'neondb',controle008:true,avant010:profilsAttendus(sourceId,false),nombreRelations:preuve.inventaire.split('\n').length})));
  console.log('Restauration complète : structure, 21 relations, rôles et délégations identiques ; source inchangée et 008 conforme.');
} finally {
  if(atteste) docker(['stop','--time','2',id]);
}

'@ | node
```

### Garde avant 009 et commande interrompue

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
const jour = '2026-12-20';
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

function controleCommun() {
  attesterSource();
  attentesSourceSansServeur();
  const preuve = JSON.parse(lireChiffre('preuve-source.json.dpapi'));
  const restauration = JSON.parse(lireChiffre('preuve-restauration.json.dpapi'));
  if(restauration.sourceId!==sourceId||restauration.base!=='neondb'||restauration.controle008!==true||
     restauration.nombreRelations!==21||sha256(lireChiffre('neondb-avant-009.dump.dpapi'))!==preuve.shaDump||
     sha256(lireChiffre('roles-avant-009.sql.dpapi'))!==preuve.shaRoles) throw Error('Attestation de restauration invalide');
  return {preuve,restauration};
}
function lancerMigration(fichier,hash) {
  const contenu=fs.readFileSync(fichier);
  if(sha256(contenu)!==hash) throw Error('Empreinte de migration divergente');
  const resultat=sql(sourceId,contenu.toString('utf8'),'fr_recette_migration');
  if(!resultat.split(/\r?\n/).includes('COMMIT')) throw Error('Validation transactionnelle absente');
}
function autresRelations(inventaire) {
  return inventaire.split('\n').filter(l=>!l.startsWith('app_auth.profil_securite|')).join('\n');
}
function verifierApres009(preuve, restauration, avec010) {
  qualifier008(sourceId);
  if(autresRelations(preuves(sourceId))!==autresRelations(preuve.inventaire)) throw Error('Autre relation modifiée');
  if(profilsAttendus(sourceId,true)!==restauration.avant010) throw Error('Transformation de profil inattendue');
  const nouvellesPreuves=sql(sourceId,'SELECT count(*) FROM app_auth.preuve_session a JOIN app_auth.session s ON s.id=a.session_id JOIN app_auth.profil_securite p ON p.user_id=s."userId" AND p.revision_acces=a.revision_acces;');
  if(nouvellesPreuves!=='0') throw Error('Une ancienne preuve correspond encore à la révision actuelle');
  const acl="SELECT has_column_privilege('fr_recette_service','app_auth.profil_securite','espaces_gestion','UPDATE'), (SELECT count(*)=0 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name='role');";
  if(sql(sourceId,acl)!=='t|t'||schemaControle(sourceId)!==(avec010?'t':'f')) throw Error('Garde ou privilège du schéma inattendu');
}

const {preuve,restauration}=controleCommun();
qualifierAvant(sourceId);
if(preuves(sourceId)!==preuve.inventaire||preuveStructure(sourceId)!==preuve.structure) throw Error('La source a changé depuis la sauvegarde');
lancerMigration('db/migrations/009_espaces_gestion.sql','b83f10d849417ea20b3ae7c5a61d439e8f38116c0bdc8e0530094095b7afea1e');
verifierApres009(preuve,restauration,false);
console.log('009 validée : permissions historiques conservées, anciennes preuves invalidées, autres relations intègres, démarrage encore refusé avant 010.');

'@ | node
```
## Basculement terminé après rétablissement de Docker

| Étape | Résultat |
| --- | --- |
| Diagnostic de l’arrêt 255 | Les journaux Docker montrent une demande de redémarrage, l’arrêt du moteur WSL et la fermeture du proxy. PostgreSQL signale une interruption sans arrêt propre suivie d’une récupération WAL achevée. La responsable technique a confirmé avoir arrêté des processus Docker, exécuté `wsl --shutdown` et relancé le conteneur. Ces faits concordent. |
| Moteur et stabilité | Docker Desktop Linux 28.0.4 et distribution `docker-desktop` WSL 2 en cours d’exécution. Le même conteneur existant a démarré à 19:09:25 UTC sur le même volume. Aucun redémarrage ni création effectués par Codex. PostgreSQL 18.7 a accepté les connexions pendant une fenêtre mesurée de **62 secondes**, avec date de démarrage, PID interne 441 et compteur Docker stables. |
| Contrôle avant migration | Identité du volume confirmée. Empreintes des **21 relations** et du schéma identiques à la sauvegarde. 008 conforme et aucun objet partiel de 009 ou 010. |
| Migration 009 | Appliquée explicitement. Les permissions historiques ont été reprises. Les anciennes preuves d’accès ne correspondent plus aux révisions des profils. Le prévol de démarrage est resté fermé avant 010. |
| Migration 010 et prévol | Appliquée explicitement après 009. Prévol SQL compatible. Aucun profil n’a reçu la permission Bénévoles. Les changements de la table des profils correspondent exactement aux valeurs attendues. |
| Intégrité après démarrage | Les **20 autres relations** sont toujours identiques à la sauvegarde, notamment les comptes, facteurs TOTP, sessions, paramètres de maintenance, catalogue et fichiers. Les lignes de session sont conservées et les anciennes preuves métier invalidées. |
| Candidat et lecture anonyme | `http://127.0.0.1:4188/` disponible. Accueil, Équipe, Bénévoles et page d’administration répondent en 200 avec le marqueur du catalogue connecté. Les trois API publiques testées répondent en JSON. Les neuf PDF historiques sont servis et identiques octet pour octet au dépôt. L’accès anonyme à l’API de stockage administrative répond 403. Image de portrait opérationnelle par l’optimiseur local. Le lanceur signale que les outils locaux de composition PDF sont indisponibles pour cette instance. |

Les sauvegardes sources et DPAPI ainsi que la preuve de restauration ont été conservées. Aucune restauration du volume persistant, connexion avec un compte de recette ou capture. La recette manuelle reste ouverte. Voir [le parcours de recette par fonctionnalité et profil](QUALIFICATION-CANDIDAT-CONSOLIDE.md#parcours-manuel-après-basculement-autorisé). Les qualifications distantes restent distinctes.

Commande de relance depuis CMD.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-reprise-technique-isolee\scripts\recette\lancer-candidat-persistant.ps1"
```

Le contrôle réseau a utilisé uniquement des GET anonymes sur 127.0.0.1. Les requêtes PostgreSQL de contrôle et les deux migrations sont reprises dans le relevé. La recherche `rg -n 'export.*routes|path:' src/routes*` a échoué de nouveau à cause du glob Windows ; le routage généré a été confirmé dans `src/main.jsx`. `git -c core.safecrlf=false diff --check` est le contrôle documentaire final.

### Contrôle docker

```powershell
docker.exe info --format '{{.ServerVersion}} {{.OperatingSystem}} {{.OSType}} {{.KernelVersion}} {{.ContainersRunning}}'
```


### Contrôle wsl

```powershell
wsl.exe --list --verbose
```


### Contrôle etat

```powershell
$ErrorActionPreference='Stop'
$frId='16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171'
$frC = @(docker.exe inspect --type container $frId | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'Conteneur attendu introuvable' }
$frV = @(docker.exe volume inspect fr-candidat-commun-pg18 | ConvertFrom-Json)[0]
if ($LASTEXITCODE -ne 0) { throw 'Volume attendu introuvable' }
[pscustomobject]@{
Nom=$frC.Name; Etat=$frC.State.Status; Code=$frC.State.ExitCode; HeureArret=$frC.State.FinishedAt;
Image=$frC.Image; Volume=$frV.Name; Montages=($frC.Mounts | Where-Object Destination -eq '/var/lib/postgresql').Name;
PortSQL=$frC.HostConfig.PortBindings.'5432/tcp'.HostPort;
Connexions4188=@(Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue).Count
} | Format-List
```


### Contrôle logs

```powershell
docker.exe logs --timestamps --since '2026-12-20T19:02:00Z' --until '2026-12-20T19:08:30Z' 16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171 2>&1 | Select-String 'LOG:.*(shutdown|starting|interrupted|recovery|checkpoint|ready|terminat)|PANIC|FATAL:.*(shutdown|interrupted|recovery)'
```


### Contrôle hostfiles

```powershell
Get-ChildItem -LiteralPath (Join-Path $env:LOCALAPPDATA 'Docker/log/host') -File | Where-Object { $_.Name -match 'backend|dockerd|desktop' } | Select-Object Name,LastWriteTime,Length
```


### Contrôle events

```powershell
docker.exe events --since '2026-12-20T19:04:00Z' --until '2026-12-20T19:12:00Z' --filter 'type=container' --filter 'container=16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171' --filter 'event=die' --filter 'event=start' --filter 'event=stop' --filter 'event=kill' --filter 'event=oom'
```


### Contrôle bout

```powershell
docker.exe logs --timestamps --since '2026-12-20T19:07:00Z' 16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171 2>&1 | Select-String 'LOG:.*(interrupted|starting|recovery|redo|checkpoint|ready|shut down)|PANIC' | Select-Object -First 25
```


### Contrôle backend

```powershell
$frLogs=Get-ChildItem -LiteralPath (Join-Path $env:LOCALAPPDATA 'Docker/log/host') -File -Filter 'com.docker.backend.exe.log*' | Select-Object -First 3
foreach($frLog in $frLogs) {
  Select-String -LiteralPath $frLog.FullName -Pattern '2026-12-20T19:0[5-9]:' | Where-Object { $_.Line -match 'shutdown|unexpected|restart|panic|stopping|engine.*start|API.*closed|WSL.*terminat' } | ForEach-Object {
    $ligne=$_.Line
    $horodatage=[regex]::Match($ligne,'2026-12-20T19:0[5-9]:[^ ]+').Value
    $classes=[regex]::Matches($ligne,'shutdown|unexpected|restart|panic|stopping|engine.*start|API.*closed|WSL.*terminat','IgnoreCase') | ForEach-Object { $_.Value -replace 'engine.*start','engine start' -replace 'WSL.*terminat','WSL termination' -replace 'API.*closed','API closed' }
    "$horodatage $($classes -join ', ')"
  } | Select-Object -First 35
}
```


### Contrôle stabilite

```powershell
$ErrorActionPreference='Stop'
$frId='16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171'
$frChrono=[Diagnostics.Stopwatch]::StartNew()
$frAncre=$null
do {
  $frC=@(docker.exe inspect --type container $frId | ConvertFrom-Json)[0]
  if($LASTEXITCODE -ne 0 -or $frC.Id -cne $frId -or $frC.Name -cne '/fr-candidat-commun-local' -or -not $frC.State.Running -or $frC.State.Restarting -or $frC.State.OOMKilled -or $frC.Config.Labels.'fr.candidat.fixture' -cne 'persistante-v1' -or $frC.Image -cne 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3' -or ($frC.Mounts | Where-Object Destination -eq '/var/lib/postgresql').Name -cne 'fr-candidat-commun-pg18') { throw 'Etat PostgreSQL instable ou inattendu' }
  $frEtat="$($frC.State.StartedAt) / $($frC.State.Pid) / $($frC.RestartCount)"
  if($frAncre -and $frAncre -cne $frEtat) { throw 'Redemarrage detecte pendant observation' }
  $frAncre=$frEtat
  docker.exe exec $frId pg_isready -q -h 127.0.0.1 -p 5432
  if($LASTEXITCODE -ne 0) { throw 'PostgreSQL ne repond pas' }
  "t=$([int]$frChrono.Elapsed.TotalSeconds)s : $frEtat ; connexions acceptees"
  if($frChrono.Elapsed.TotalSeconds -lt 60){ Start-Sleep -Seconds 10 }
} while($frChrono.Elapsed.TotalSeconds -lt 60)
if($frChrono.Elapsed.TotalSeconds -lt 60){ throw 'Observation trop courte' }
docker.exe exec $frId pg_isready -q -h 127.0.0.1 -p 5432
if($LASTEXITCODE -ne 0){ throw 'PostgreSQL indisponible au terme de la fenetre' }
"Observation validee : $([int]$frChrono.Elapsed.TotalSeconds) secondes"
```

### Contrôle source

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
const jour = '2026-12-20';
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
qualifierAvant(sourceId);
const preuve=JSON.parse(lireChiffre('preuve-source.json.dpapi'));
const restauration=JSON.parse(lireChiffre('preuve-restauration.json.dpapi'));
if(restauration.sourceId!==sourceId||restauration.nombreRelations!==21||restauration.controle008!==true||
 preuves(sourceId)!==preuve.inventaire||preuveStructure(sourceId)!==preuve.structure) throw Error('Etat different de la sauvegarde qualifiee');
console.log('Volume atteste ; schéma et 21 relations inchanges ; 008 conforme et aucune migration partielle.');
'@ | node
```

### Contrôle 009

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
const jour = '2026-12-20';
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

function controleCommun() {
  attesterSource();
  attentesSourceSansServeur();
  const preuve = JSON.parse(lireChiffre('preuve-source.json.dpapi'));
  const restauration = JSON.parse(lireChiffre('preuve-restauration.json.dpapi'));
  if(restauration.sourceId!==sourceId||restauration.base!=='neondb'||restauration.controle008!==true||
     restauration.nombreRelations!==21||sha256(lireChiffre('neondb-avant-009.dump.dpapi'))!==preuve.shaDump||
     sha256(lireChiffre('roles-avant-009.sql.dpapi'))!==preuve.shaRoles) throw Error('Attestation de restauration invalide');
  return {preuve,restauration};
}
function lancerMigration(fichier,hash) {
  const contenu=fs.readFileSync(fichier);
  if(sha256(contenu)!==hash) throw Error('Empreinte de migration divergente');
  const resultat=sql(sourceId,contenu.toString('utf8'),'fr_recette_migration');
  if(!resultat.split(/\r?\n/).includes('COMMIT')) throw Error('Validation transactionnelle absente');
}
function autresRelations(inventaire) {
  return inventaire.split('\n').filter(l=>!l.startsWith('app_auth.profil_securite|')).join('\n');
}
function verifierApres009(preuve, restauration, avec010) {
  qualifier008(sourceId);
  if(autresRelations(preuves(sourceId))!==autresRelations(preuve.inventaire)) throw Error('Autre relation modifiée');
  if(profilsAttendus(sourceId,true)!==restauration.avant010) throw Error('Transformation de profil inattendue');
  const nouvellesPreuves=sql(sourceId,'SELECT count(*) FROM app_auth.preuve_session a JOIN app_auth.session s ON s.id=a.session_id JOIN app_auth.profil_securite p ON p.user_id=s."userId" AND p.revision_acces=a.revision_acces;');
  if(nouvellesPreuves!=='0') throw Error('Une ancienne preuve correspond encore à la révision actuelle');
  const acl="SELECT has_column_privilege('fr_recette_service','app_auth.profil_securite','espaces_gestion','UPDATE'), (SELECT count(*)=0 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name='role');";
  if(sql(sourceId,acl)!=='t|t'||schemaControle(sourceId)!==(avec010?'t':'f')) throw Error('Garde ou privilège du schéma inattendu');
}

const {preuve,restauration}=controleCommun();
const [ancre]=JSON.parse(docker(['inspect','--type','container',sourceId]));
if(ancre.State.StartedAt!=='2026-12-20T19:09:25.737865964Z'||ancre.State.Pid!==441||ancre.RestartCount!==0) throw Error('Instance differente de la fenetre de stabilite');
qualifierAvant(sourceId);
if(preuves(sourceId)!==preuve.inventaire||preuveStructure(sourceId)!==preuve.structure) throw Error('La source a changé depuis la sauvegarde');
lancerMigration('db/migrations/009_espaces_gestion.sql','b83f10d849417ea20b3ae7c5a61d439e8f38116c0bdc8e0530094095b7afea1e');
verifierApres009(preuve,restauration,false);
console.log('009 validée : permissions historiques conservées, anciennes preuves invalidées, autres relations intègres, démarrage encore refusé avant 010.');

'@ | node
```

### Contrôle 010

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
const jour = '2026-12-20';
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

function controleCommun() {
  attesterSource();
  attentesSourceSansServeur();
  const preuve = JSON.parse(lireChiffre('preuve-source.json.dpapi'));
  const restauration = JSON.parse(lireChiffre('preuve-restauration.json.dpapi'));
  if(restauration.sourceId!==sourceId||restauration.base!=='neondb'||restauration.controle008!==true||
     restauration.nombreRelations!==21||sha256(lireChiffre('neondb-avant-009.dump.dpapi'))!==preuve.shaDump||
     sha256(lireChiffre('roles-avant-009.sql.dpapi'))!==preuve.shaRoles) throw Error('Attestation de restauration invalide');
  return {preuve,restauration};
}
function lancerMigration(fichier,hash) {
  const contenu=fs.readFileSync(fichier);
  if(sha256(contenu)!==hash) throw Error('Empreinte de migration divergente');
  const resultat=sql(sourceId,contenu.toString('utf8'),'fr_recette_migration');
  if(!resultat.split(/\r?\n/).includes('COMMIT')) throw Error('Validation transactionnelle absente');
}
function autresRelations(inventaire) {
  return inventaire.split('\n').filter(l=>!l.startsWith('app_auth.profil_securite|')).join('\n');
}
function verifierApres009(preuve, restauration, avec010) {
  qualifier008(sourceId);
  if(autresRelations(preuves(sourceId))!==autresRelations(preuve.inventaire)) throw Error('Autre relation modifiée');
  if(profilsAttendus(sourceId,true)!==restauration.avant010) throw Error('Transformation de profil inattendue');
  const nouvellesPreuves=sql(sourceId,'SELECT count(*) FROM app_auth.preuve_session a JOIN app_auth.session s ON s.id=a.session_id JOIN app_auth.profil_securite p ON p.user_id=s."userId" AND p.revision_acces=a.revision_acces;');
  if(nouvellesPreuves!=='0') throw Error('Une ancienne preuve correspond encore à la révision actuelle');
  const acl="SELECT has_column_privilege('fr_recette_service','app_auth.profil_securite','espaces_gestion','UPDATE'), (SELECT count(*)=0 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name='role');";
  if(sql(sourceId,acl)!=='t|t'||schemaControle(sourceId)!==(avec010?'t':'f')) throw Error('Garde ou privilège du schéma inattendu');
}

const {preuve,restauration}=controleCommun();
const [ancre]=JSON.parse(docker(['inspect','--type','container',sourceId]));
if(ancre.State.StartedAt!=='2026-12-20T19:09:25.737865964Z'||ancre.State.Pid!==441||ancre.RestartCount!==0) throw Error('Instance differente de la fenetre de stabilite');
verifierApres009(preuve,restauration,false);
lancerMigration('db/migrations/010_permission_benevoles.sql','90876a54fd24cad6eb701b8697294856626646d6118f8a87e5d0c286aa4a3dad');
verifierApres009(preuve,restauration,true);
if(sql(sourceId,"SELECT count(*) FROM app_auth.profil_securite WHERE 'benevoles'=ANY(espaces_gestion);")!=='0') throw Error('Une permission Benevoles a ete attribuee');
console.log('010 validee : prevol compatible, aucune attribution Benevoles, donnees conservees.');

'@ | node
```

### Contrôle lancement

```powershell
$ErrorActionPreference='Stop'
if(Get-NetTCPConnection -LocalPort 4188 -State Listen -ErrorAction SilentlyContinue){ throw 'Port 4188 deja occupe' }
$frDossier = Join-Path (Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/recette-consolidee-2026-12-20') ('demarrage-'+[guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Path $frDossier | Out-Null
$frScript='D:\Marie\FamillesRurales-reprise-technique-isolee\scripts\recette\lancer-candidat-persistant.ps1'
$frProcess=Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-File',$frScript) -WorkingDirectory 'D:\Marie\FamillesRurales-reprise-technique-isolee' -WindowStyle Hidden -RedirectStandardOutput (Join-Path $frDossier 'candidat.log') -RedirectStandardError (Join-Path $frDossier 'candidat-erreurs.log') -PassThru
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


### Contrôle http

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

### Contrôle apres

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
const jour = '2026-12-20';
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

function controleCommun() {
  attesterSource();
  attentesSourceSansServeur();
  const preuve = JSON.parse(lireChiffre('preuve-source.json.dpapi'));
  const restauration = JSON.parse(lireChiffre('preuve-restauration.json.dpapi'));
  if(restauration.sourceId!==sourceId||restauration.base!=='neondb'||restauration.controle008!==true||
     restauration.nombreRelations!==21||sha256(lireChiffre('neondb-avant-009.dump.dpapi'))!==preuve.shaDump||
     sha256(lireChiffre('roles-avant-009.sql.dpapi'))!==preuve.shaRoles) throw Error('Attestation de restauration invalide');
  return {preuve,restauration};
}
function lancerMigration(fichier,hash) {
  const contenu=fs.readFileSync(fichier);
  if(sha256(contenu)!==hash) throw Error('Empreinte de migration divergente');
  const resultat=sql(sourceId,contenu.toString('utf8'),'fr_recette_migration');
  if(!resultat.split(/\r?\n/).includes('COMMIT')) throw Error('Validation transactionnelle absente');
}
function autresRelations(inventaire) {
  return inventaire.split('\n').filter(l=>!l.startsWith('app_auth.profil_securite|')).join('\n');
}
function verifierApres009(preuve, restauration, avec010) {
  qualifier008(sourceId);
  if(autresRelations(preuves(sourceId))!==autresRelations(preuve.inventaire)) throw Error('Autre relation modifiée');
  if(profilsAttendus(sourceId,true)!==restauration.avant010) throw Error('Transformation de profil inattendue');
  const nouvellesPreuves=sql(sourceId,'SELECT count(*) FROM app_auth.preuve_session a JOIN app_auth.session s ON s.id=a.session_id JOIN app_auth.profil_securite p ON p.user_id=s."userId" AND p.revision_acces=a.revision_acces;');
  if(nouvellesPreuves!=='0') throw Error('Une ancienne preuve correspond encore à la révision actuelle');
  const acl="SELECT has_column_privilege('fr_recette_service','app_auth.profil_securite','espaces_gestion','UPDATE'), (SELECT count(*)=0 FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name='role');";
  if(sql(sourceId,acl)!=='t|t'||schemaControle(sourceId)!==(avec010?'t':'f')) throw Error('Garde ou privilège du schéma inattendu');
}

attesterSource();
const [ancre]=JSON.parse(docker(['inspect','--type','container',sourceId]));
if(ancre.State.StartedAt!=='2026-12-20T19:09:25.737865964Z'||ancre.State.Pid!==441||ancre.RestartCount!==0) throw Error('Instance differente apres demarrage');
const preuve=JSON.parse(lireChiffre('preuve-source.json.dpapi'));
const restauration=JSON.parse(lireChiffre('preuve-restauration.json.dpapi'));
verifierApres009(preuve,restauration,true);
console.log('Verification apres lancement : volume et processus PostgreSQL identiques, profils conformes, 20 autres relations identiques, preuve 008 et prevol 010 valides.');

'@ | node
```
