# Corrections de recette et refonte de la gestion Bénévoles

## 1. Objectif et périmètre

Préparer les corrections dans `D:\Marie\FamillesRurales-refonte-benevoles-isolee`, détaché à `30a9b7a` et complété par une copie des sources locales du candidat. Les critères sont la conservation de la publication pendant un travail de brouillon, l’édition Bénévoles dans le rendu public, l’isolation des contrôles et la cohérence des indicateurs de stockage.

## 2. Actions et choix

1. Relecture de la demande, des règles, de la feuille de route et des sources concernées. Copie vers un worktree distinct et réutilisation des dépendances installées via une jonction. Le serveur 4188, ses sessions et le volume persistant sont restés hors du banc.
2. Équipe salariée. La version récupérée devient le brouillon. Le texte et le portrait publics sont conservés dans le même catalogue jusqu’à publication explicite. Une fiche déjà masquée demeure masquée pendant la récupération. La gestion affiche aussi la date et les états, avec confirmation de publication et retours après action.
3. Bénévoles. L’administration réutilise `ContenuBenevoles`, `BlocImageTexte`, `ModaleGestion` et les services de versionnement. Les crayons suivent les éléments réels. Les deux ordres sont indépendants. Le titre principal, le contact, les textes et les images alimentent le brouillon. L’éditeur utilise du texte mis en forme structuré, des liens bornés, un collage en texte brut et la validation serveur. Une image peut être remplacée, décrite, masquée ou retirée. Le retrait individuel passe par une confirmation.
4. Stockage. Un même calcul alimente le menu, le tableau de bord, Maintenance et l’export. Le budget lu correspond au paramétrage existant. L’API documentaire ne lit que les colonnes budget et seuils. Les mesures distinguent les documents accessibles, le catalogue complet avec portraits et une éventuelle mesure du fournisseur. Les écarts historiques liés aux portraits et à la ventilation dédupliquée des archives restent documentés.
5. Qualification sur fixtures en mémoire puis sur PostgreSQL jetable, mise à jour des scénarios qui ciblaient la grille remplacée, puis contrôles des navigateurs et des deux builds locaux.

## 3. Commandes et requêtes

Commandes de travail et diagnostics utilisés `git status --short --branch`, `git worktree list --porcelain`, `git rev-parse --show-toplevel`, `git diff --name-only -z HEAD --`, `git ls-files --others --exclude-standard -z`, `Get-Content -Encoding UTF8`, `rg -n` et `git diff --check`. Les fichiers ont été comparés octet par octet à ceux du worktree source. PowerShell a refusé une première recherche utilisant les accolades d’expansion Bash. La recherche a été rejouée avec les chemins explicites. Deux lots de substitutions ont été refusés avant écriture pour une erreur de syntaxe JavaScript et une apostrophe typographique différente du motif. Les substitutions ont été rejouées après correction.

Isolation, depuis le worktree source `D:\Marie\FamillesRurales-corrections-recette-isolee`

```powershell
$ErrorActionPreference='Stop'
$frCible='D:/Marie/FamillesRurales-refonte-benevoles-isolee'
if (Test-Path -LiteralPath $frCible) { throw 'Cible deja presente' }
git -c core.hooksPath=NUL worktree add --detach $frCible HEAD
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
@'
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const cible='D:/Marie/FamillesRurales-refonte-benevoles-isolee';
const git=(...args)=>cp.execFileSync('git',['-c','core.safecrlf=false',...args],{maxBuffer:24*1024*1024}).toString().split('\0').filter(Boolean);
const fichiers=new Set([...git('diff','--name-only','-z','HEAD','--'),...git('ls-files','--others','--exclude-standard','-z')]);
for(const f of fichiers){
  if(!/^[a-zA-Z0-9_./-]+\.(mjs|js|jsx|ps1|md|sql|css|json)$/i.test(f)||f.split('/').includes('..'))throw Error('Chemin inattendu: '+f);
  const sortie=path.join(cible,f);
  fs.mkdirSync(path.dirname(sortie),{recursive:true});fs.copyFileSync(f,sortie);
}
console.log(fichiers.size+' fichiers de travail copies');
'@ | node
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
New-Item -ItemType Junction -Path (Join-Path $frCible 'node_modules') -Target (Join-Path (Get-Location) 'node_modules') | Select-Object Name
```

Qualification finale, depuis le worktree isolé. Le premier passage de la suite rapportait 274 tests avant l’ajout des trois nouveaux contrôles. Le premier passage du banc PostgreSQL a échoué sur un sélecteur de l’ancienne présentation Bénévoles. Le sélecteur a été remplacé et les trois groupes ont réussi. Un passage Chromium du scénario enrichi a aussi échoué sur l’ouverture du dialogue de connexion. Le banc de l’éditeur réutilise maintenant la session de la fixture à partir de sa propre API et le passage Chrome/Firefox a réussi. Le dialogue de connexion conserve ses tests de référence.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-refonte-finale.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions | Tee-Object -FilePath (Join-Path $frBanc 'postgres-refonte-final.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build'
exit $LASTEXITCODE
node node_modules/eslint/bin/eslint.js .
node node_modules/vite/bin/vite.js build --configLoader runner
node scripts/recette/verifier-build.mjs
git diff --check
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node --test --test-concurrency=1 tests/integration/verification-editeur-recette-navigateurs.mjs
exit $LASTEXITCODE
```

Relecture détaillée des tests ciblés `node --test tests/documents/equipe.test.mjs tests/documents/benevoles.test.mjs tests/documents/maintenance-admin-plus.test.mjs`. Contrôles navigateur équipe réutilisés `node --test --test-concurrency=1 tests/integration/verification-editeur-recette-navigateurs.mjs tests/integration/verification-equipe-navigateurs.mjs`.

Les requêtes des fixtures ont visé exclusivement `127.0.0.1` et leurs ports choisis par le banc. Le scénario de l’éditeur utilise `POST /api/auth/sign-in/username` avec un compte généré par la fixture, `POST /api/admin/benevoles` pour l’initialisation, puis `GET /api/documents/benevoles` pour mesurer la publication. Le détail des appels HTTP et SQL des suites de permissions, équipe, maintenance et restauration est dans les scripts exécutés, notamment `scripts/recette/qualifier-retour-backend-local.ps1`. Aucune requête SQL directe au volume persistant et aucune source externe consultée.

## 4. Fichiers

- Composant ajouté `src/admin/IndicateurStockage.jsx`.
- Équipe et catalogue `server/documents/equipe.js`, `server/documents/catalogue.js`, `src/admin/equipe/GestionEquipe.jsx`, `src/components/partials/Icone.jsx`.
- Bénévoles `server/documents/benevoles.js`, `server/documents/benevoles-http.js`, `shared/contenu-editorial.js`, `src/components/ContenuBenevoles.jsx`, `src/components/partials/BlocImageTexte.jsx`, `src/admin/GestionBenevoles.jsx`, `src/admin/EditeurSectionBenevoles.jsx`, `src/admin/SaisieEditoriale.jsx`, `src/admin/lireBlocsEditorial.js`.
- Stockage et styles `shared/parametres-maintenance.js`, `server/documents/montage.js`, `server/documents/parametres-maintenance.js`, `server/documents/rapport-maintenance.js`, `src/admin/CadreAdministration.jsx`, `src/admin/GestionDocumentaire.jsx`, `src/admin/MaintenanceAdmin.jsx`, `src/admin/maquettes-administration.css`, `src/admin/rapportMaintenance.js`.
- Qualification `scripts/recette/qualifier-retour-backend-local.ps1`, `tests/documents/benevoles.test.mjs`, `tests/documents/equipe.test.mjs`, `tests/documents/maintenance-admin-plus.test.mjs`, `tests/integration/verification-benevoles-postgres.mjs`, `tests/integration/verification-editeur-recette-navigateurs.mjs`, `tests/integration/verification-equipe-maintenance-postgres.mjs`.
- Documentation `ROADMAP.md`, `RAPPORT-REFONTE-BENEVOLES-RECETTE.md`.

Aucun fichier source supprimé. Ni dépendance ni migration SQL ajoutée.

## 5. Modèle et retour arrière

L’ordre des images, le soulignement et la visibilité individuelle sont des champs éditoriaux optionnels. Les anciens catalogues gardent leur ordre historique tant qu’aucun ordre indépendant n’est enregistré. Les fiches salariées utilisent la publication `current` et une métadonnée facultative pendant le brouillon récupéré. Les formats précédents restent lisibles avec le nouveau code. Un ancien analyseur strict peut refuser un catalogue après un premier enregistrement utilisant les nouveaux champs. Avant un éventuel basculement, prévoir une copie privée et une restauration de contrôle du catalogue courant ainsi qu’un contrôle des écritures récentes. Le branchement de l’ancien backend sur un catalogue ainsi modifié exige une qualification séparée. Les images historiques intégrées au site suivent la diffusion du catalogue pour leur affichage sur la page, et leurs ressources statiques restent disponibles pour le repli public.

## 6. Résultats

| Contrôle | Attendu | Obtenu |
| --- | --- | --- |
| Référence automatisée | Aucune régression | 277/277, aucun ignoré |
| PostgreSQL jetable | Permissions, restauration, historique et invariants du catalogue | 20/20, groupes de 11, 7 et 2 |
| Navigateurs équipe | Fiches publiques et administration sur Chrome et Firefox | 4/4 |
| Navigateurs Bénévoles | Rendu sans débordement à 320, 390, 768, 1024 et 1440 px, mise en forme, lien, masquage d’image limité au brouillon et absence de commandes publiques | 2/2 sur les scénarios enrichis |
| ESLint et contrôle Git | Aucun défaut de lint ou d’espace blanc | Réussis. Git signale des conversions LF/CRLF sur des fichiers de travail hérités |
| Build public | Neuf PDF historiques identiques, routes API exclues du repli | Réussi |
| Build Preview local | Marqueur connecté, exclusion des PDF historiques et absence de fuite détectée | Réussi sur fixture locale |
| Validation visuelle et candidat persistant | Recette de la responsable technique après autorisation | À faire |

## 7. Risques, limites et validations restantes

Vérifier manuellement la fidélité du rendu éditorial, les libellés, la gestion d’un lien existant, le dépôt et remplacement d’images, l’indépendance des deux ordres et les couleurs avec le budget configuré. Les contrôles automatisés vérifient les structures et parcours mentionnés, et la recette visuelle reste réservée à la responsable. Le budget affiché dépend du paramétrage de la cible. Aucune valeur n’a été modifiée sur la recette. Les qualifications distantes Preview, Blob, PDF et fournisseurs restent ouvertes selon la ROADMAP.

## 8. Bilan et point de reprise

Le worktree isolé contient les corrections locales sans commit. Le lot final de nettoyage et de pérennisation reste planifié. Le candidat 4188 conserve sa version courante. Avant le prochain basculement, revoir l’écart exact entre les deux worktrees, préparer la preuve de sauvegarde et le contrôle de restauration, puis attendre l’autorisation. La recette ciblée porte sur la récupération et publication d’une fiche salariée, le rendu et les commandes Bénévoles, et les trois indicateurs avec l’export Maintenance. Aucun déploiement, accès distant, envoi réel, purge ni capture pendant cette intervention.
