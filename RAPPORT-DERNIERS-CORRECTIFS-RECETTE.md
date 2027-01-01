# Derniers correctifs de la recette manuelle

## Périmètre et validations acquises

Corrections dans le worktree `D:\Marie\FamillesRurales-derniers-correctifs-isolee` créé à partir de `30a9b7a` et de la copie des 133 fichiers de travail du candidat actuel. La préparation ne monte pas le volume persistant. La recette manuelle a validé la composition PDF locale, le principe de présentation Bénévoles et le tableau des dépendances de Maintenance. Le prochain candidat reste à basculer après validation.

## Corrections

| Sujet | Modification |
| --- | --- |
| Équipe | Une carte avec brouillon présente les actions Modifier, Aperçu, Publier et Abandonner ainsi qu’un repère dédié. La carte conserve la fiche réellement publiée quand elle existe. Un brouillon récupéré depuis une fiche masquée garde la fiche de référence en privé. L’abandon de certains anciens brouillons masqués nécessite encore l’archive de référence. Si elle a expiré, l’interface indique que l’abandon est indisponible. |
| Images et textes Bénévoles | Les images gardent leurs références, leur ordre et leurs propriétés lorsque le texte est masqué, modifié ou retiré. Une suppression de texte archive le texte seul. Le contact historique est fixe. Les boutons optionnels s’affichent au sein de leur section. Les commandes de colonne sont en tête. L’historique garde ses actions et affiche une date courte. |
| Listes Bénévoles | La feuille de style des liens supprimait globalement les puces. Les rendus Bénévoles redéfinissent les marqueurs et les éléments de liste. La lecture de l’éditeur conserve les listes insérées dans un conteneur HTML par un navigateur. Les deux moteurs ont été testés sur la touche Entrée, la sortie, le brouillon rouvert, l’aperçu et le rendu public après publication. |
| Stockage | Le serveur vérifie la permission Maintenance avant de retourner la mesure globale à Admin+. Les autres sessions reçoivent le périmètre autorisé, hors portraits. Le budget, les seuils et le format des mesures restent communs. Les quatre écrans Admin+ utilisent le catalogue complet comme référence. Le rapport exporte les mêmes groupes documentaires et distingue leur ventilation, qui peut recouper des usages. |
| Sauvegardes | La carte, la modale et l’export s’appuient sur l’attestation horodatée PostgreSQL locale. L’action préventive cible les preuves fournisseurs restantes. Une sauvegarde fournisseur et son contrôle ont des dates distinctes. |
| Services et versions | Le candidat local dispose du routeur API et du pool PostgreSQL. Il ne câble ni sondes distantes, ni collecteur de versions, ni transport Resend. Le bouton de vérification des mises à jour peut inventorier les dépendances du manifeste et du verrou. Il ne peut produire un relevé de versions externes sans source autorisée. Un inventaire en échec, un relevé absent, périmé ou inexploitable sont distingués. L’absence de sondes ne permet d’attribuer l’état de Neon, Blob ou Vercel à une panne réseau. |
| Resend | Le guide détaille l’offre à revalider, le domaine, la configuration Preview et les trois preuves d’un envoi, de l’acceptation à la réception. Le test et les alertes automatiques restent à qualifier. |

Aucun changement de dépendance ni migration SQL. Le catalogue accepte un champ facultatif de visibilité des images et les données de sauvegarde d’un brouillon salarié masqué. Le lecteur du prochain candidat comprend les catalogues précédents. Le repli à utiliser reste le mode lecture seule du même candidat compatible. L’ancien lecteur strict ne doit pas servir de reprise après écriture du nouveau format.

## Préparer les qualifications distantes

1. Vérifier l’identité de la Preview protégée et l’isolement de ses variables. Sélectionner des ressources Neon et Blob de recette. Obtenir l’autorisation des accès et consigner un état initial.
2. Câbler les sondes de manière explicite par environnement et relever chaque résultat, cible, portée et heure. Utiliser les permissions minimales.
3. Fournir un relevé horodaté des versions et avis pour le verrou effectivement déployé. Vérifier sa fraîcheur et la restitution des éléments manquants.
4. Qualifier séparément les sauvegardes GitHub, Neon et Blob par restauration ou lecture vérifiée sur des ressources isolées. Conserver des preuves indépendantes du relevé PostgreSQL local.
5. Suivre le [guide Resend](GUIDE-QUALIFICATION-RESEND.md), puis qualifier la réception avant les alertes automatiques.

## Relevé

La copie initiale a utilisé la commande suivante.

```powershell
$ErrorActionPreference='Stop'
$frCible='D:/Marie/FamillesRurales-derniers-correctifs-isolee'
if(Test-Path -LiteralPath $frCible){throw 'Cible deja presente'}
git -c core.hooksPath=NUL worktree add --detach $frCible HEAD
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
@'
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const cible='D:/Marie/FamillesRurales-derniers-correctifs-isolee';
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

Les commandes de lecture et de validation ont utilisé `Get-Content -Encoding UTF8`, `rg -n`, `git status --short --branch`, `git -c core.safecrlf=false diff --check` et la lecture des journaux de tests. Les changements ont été appliqués exclusivement à la copie. Le premier lint a signalé une variable de déstructuration inutilisée, retirée ensuite. Les premiers scénarios navigateur ont révélé un conteneur HTML déstructurant les listes, puis des différences de position du curseur et de sérialisation des valeurs entre les adaptateurs de test. Le premier banc PostgreSQL conservait un scénario qui attendait la disparition d’une image avec son texte. L’assertion vérifie désormais la suppression du texte, la disponibilité de l’image et le maintien des restrictions de restauration. Le premier rejeu du secours sur copie a reçu un 401 pour le compte synthétique. Le rejeu utilise une configuration d’authentification de test propre à cette copie.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-derniers-correctifs-finale.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur | Tee-Object -FilePath (Join-Path $frBanc 'postgres-derniers-correctifs-final.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build'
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
node --test --test-concurrency=1 tests/integration/verification-editeur-recette-navigateurs.mjs
exit $LASTEXITCODE
node node_modules/eslint/bin/eslint.js .
git -c core.safecrlf=false diff --check
```

La commande de restauration et la liste des opérations SQL sont dans le [rapport de qualification du secours](RAPPORT-SECOURS-ET-BASCULE-REFONTE.md). Elle a été rejouée avec le test `tests/integration/verification-secours-refonte-postgres.mjs`, qui exerce aussi la visibilité indépendante. Le script de qualification des versions, les tests de navigateur et les cas unitaires utilisent uniquement leurs ressources locales ou jetables.

## Résultats et point de reprise

- **281/281** tests automatisés au passage final, aucun ignoré.
- **20/20** contrôles PostgreSQL jetables au passage final, groupes de 11, 7 et 2, avec le build statique Preview local.
- **6/6** scénarios Chrome et Firefox sur les deux passages concluants. Quatre parcours Équipe et deux parcours Bénévoles enrichis. Les deux tests Bénévoles valident des listes sauvegardées puis rendues publiquement.
- **1/1** parcours HTTP de secours et de reprise sur une copie restaurée. Les 21 relations concordent pendant le secours, et une écriture est acceptée après retour au candidat principal.
- Build public, vérification des neuf PDF historiques, ESLint et `git diff --check` réussis.
- Le serveur persistant a été contrôlé par `netstat -ano -p TCP`. Il écoute toujours sur `127.0.0.1:4188`. Aucune requête HTTP du banc n’a été envoyée à ce port. L’index Git est resté hors intervention.

### Fichiers propres à cette intervention

- Équipe et validation du catalogue. `server/documents/equipe.js`, `server/documents/catalogue.js`, `src/admin/equipe/GestionEquipe.jsx` et `src/admin/equipe/equipe.css`.
- Bénévoles et listes. `server/documents/benevoles.js`, `shared/contenu-editorial.js`, `src/components/ContenuBenevoles.jsx`, `src/admin/GestionBenevoles.jsx`, `src/admin/EditeurSectionBenevoles.jsx`, `src/admin/SaisieEditoriale.jsx`, `src/admin/lireBlocsEditorial.js` et `src/pages/equipe.css`.
- Stockage et Maintenance. `server/documents/montage.js`, `server/documents/maintenance-http.js`, `server/documents/rapport-maintenance.js`, `src/admin/GestionDocumentaire.jsx`, `src/admin/MaintenanceAdmin.jsx`, `src/admin/rapportMaintenance.js` et `src/admin/maquettes-administration.css`.
- Tests. `scripts/recette/qualifier-retour-backend-local.ps1`, `tests/documents/benevoles.test.mjs`, `tests/documents/equipe.test.mjs`, `tests/documents/maintenance-admin-plus.test.mjs`, `tests/integration/verification-benevoles-postgres.mjs`, `tests/integration/verification-editeur-recette-navigateurs.mjs` et `tests/integration/verification-secours-refonte-postgres.mjs`.
- Documentation. `ROADMAP.md`, `GUIDE-QUALIFICATION-RESEND.md` et ce rapport.

### Préparation du prochain candidat

Après validation du lot et autorisation de basculement, sauvegarder l’état des sources et de la recette, vérifier la restauration des 21 relations, confirmer 008 à 010 sans rejeu et contrôler l’absence de client sur 4188 avant le lancement. La commande préparée reste à exécuter uniquement après ces étapes.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-derniers-correctifs-isolee\scripts\recette\lancer-candidat-persistant.ps1" -RecetteExistante
```

La prochaine recette devra vérifier les actions d’un brouillon Équipe et la fiche publique correspondante, puis l’indépendance images et textes, les listes et les boutons de section de Bénévoles. En Maintenance, comparer les quatre indicateurs Admin+, puis la preuve locale, l’action fournisseurs et les libellés de disponibilité. La composition PDF déjà validée reste dans les contrôles de non-régression. Aucun basculement, aucune écriture sur le volume persistant et aucun accès distant autorisé ou effectué dans ce lot.
