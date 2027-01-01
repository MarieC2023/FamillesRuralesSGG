# Ergonomie des fiches de l’équipe salariée

La responsable a validé manuellement le résultat sur le candidat de référence après le dernier basculement. Les preuves datées et le protocole de recette restent reproduits ci-dessous.

## Validation manuelle acquise

La responsable a confirmé Bénévoles, le stockage, la Maintenance locale et la composition PDF locale sur le candidat actuellement disponible. La présente correction reste à valider séparément.

## Changements

Les cartes avec brouillon conservent le repère jaune « Brouillon disponible ». Les boutons de modification, d’aperçu et d’abandon utilisent les icônes crayon, œil et flèche de retour, avec des cibles de 44 px, des infobulles et des libellés propres à la fiche. La confirmation d’abandon est maintenue. L’action « Publier le brouillon » utilise le composant principal corail. Le raccourci de récupération et le bouton de corbeille ne doublonnent plus les actions du brouillon sur la carte. Les commandes gardent le même alignement, avec quatre cartes au maximum par ligne.

Le serveur fournit deux informations indépendantes. La date de la version récupérable vient de l’historique. La visibilité du raccourci tient aussi compte du dernier abandon inscrit au journal. Le raccourci disparaît pendant le brouillon et reste masqué après son abandon, même si l’archive est toujours récupérable. Une nouvelle version effectivement archivée après l’abandon permet de proposer à nouveau le raccourci. Aucun champ persistant, nouvelle migration ou suppression historique. La version publique, ou l’absence de publication pour une fiche masquée, est conservée.

L’attestation lue localement correspond à **21 relations** restaurées le **21 décembre 2026 à 19 h 31** heure de Paris, soit `2026-12-21T18:31:01.906Z`. Le prompt de restauration utilise cette date et rappelle la preuve locale. Il énumère uniquement les fournisseurs dont la preuve est manquante ou échue. La vérification inclut un exemple où GitHub est déjà qualifié et le prompt ne demande que Neon et Blob. Aucun changement de présentation de la Maintenance.

## Périmètre des fichiers

- Interface `src/admin/equipe/GestionEquipe.jsx` et `src/admin/equipe/equipe.css`.
- Projection du raccourci `server/documents/equipe.js`.
- Périmètre du prompt `server/documents/rapport-maintenance.js`.
- Banc et assertions `scripts/recette/qualifier-retour-backend-local.ps1`, `tests/integration/verification-equipe-navigateurs.mjs`, `tests/integration/verification-equipe-maintenance-postgres.mjs` et `tests/documents/maintenance-admin-plus.test.mjs`.
- Documentation `ROADMAP.md` et ce rapport.

## Contrôles et traçabilité

La copie isolée de `30a9b7a` reprend 137 fichiers de travail du candidat. Les lectures de code ont utilisé `rg -n` et `Get-Content -Encoding UTF8`. `netstat` confirme que le serveur persistant écoute toujours sur 4188. La lecture de l’attestation ne communique aucun secret. Les deux scénarios navigateur utilisent exclusivement des fixtures HTTP locales. Le contrôle PostgreSQL utilise un compte synthétique sur base jetable et établit le résultat avec la session existante puis une nouvelle connexion. Le banc de secours restaure une copie représentative déjà chiffrée, selon la procédure documentée dans le [rapport de secours](RAPPORT-SECOURS-ET-BASCULE-REFONTE.md).

```powershell
$ErrorActionPreference='Stop'
$frCible='D:/Marie/FamillesRurales-equipe-ergonomie-isolee'
if(Test-Path -LiteralPath $frCible){throw 'Cible deja presente'}
git -c core.hooksPath=NUL worktree add --detach $frCible HEAD
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
@'
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const cible='D:/Marie/FamillesRurales-equipe-ergonomie-isolee';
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
$frChemin=Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/attestation-restauration-locale.json'
$frAttestation=Get-Content -Raw -Encoding UTF8 -LiteralPath $frChemin | ConvertFrom-Json
$frAttestation | Select-Object date,relations,preuve
netstat -ano -p TCP | Select-String '127\.0\.0\.1:4188\s+\S+\s+LISTENING'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-equipe-ergonomie.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur | Tee-Object -FilePath (Join-Path $frBanc 'postgres-equipe-ergonomie.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build'
exit $LASTEXITCODE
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
node node_modules/eslint/bin/eslint.js .
git -c core.safecrlf=false diff --check
```

- **282/282** tests de référence, aucun ignoré.
- **20/20** contrôles PostgreSQL jetables. L’historique avant et après abandon concorde. Le raccourci reste masqué lors d’une nouvelle lecture et d’une connexion fraîche. La fiche de la fixture reste masquée au public. Une version réellement archivée après abandon rend à nouveau le raccourci disponible.
- **4/4** scénarios Équipe sur Chrome et Firefox. Les actions compactes, leurs libellés, le bouton principal, la disparition du raccourci et le rechargement sont vérifiés.
- **1/1** parcours de secours HTTP sur copie restaurée. Les 21 relations, la protection des lectures et des écritures et le retour au mode normal ont passé le contrôle.
- Builds public et Preview local, intégrité des neuf PDF, ESLint et `git diff --check` conformes.
- L’écoute de 4188 est restée sur le processus du candidat en service. Les conteneurs de test ont été arrêtés et conservés.

Aucun basculement, accès distant, capture, envoi, déploiement, purge, nettoyage, commit ou opération sur les données du candidat actuel. Les qualifications distantes et le lot de pérennisation restent ouverts.
