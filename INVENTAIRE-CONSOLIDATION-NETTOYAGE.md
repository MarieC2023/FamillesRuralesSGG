# Inventaire local et consolidation Git

Relevé de la campagne du 21 décembre 2026 avant les commits de livraison. L’inventaire individuel complet et le résultat brut Docker sont conservés dans le fichier privé `%LOCALAPPDATA%/FamillesRurales-Sauvegardes/inventaire-livraison-21dec-37bc1772.txt`. Les tailles en Mo sont décimales et comptent les fichiers lisibles, dépôts et caches sur place inclus. Les jonctions et liens sont exclus. Les couches Docker partagées ne s’additionnent pas. Les divergences désignent des chemins modifiés ou non suivis dont les octets diffèrent du candidat validé. Ce décompte ne prouve ni équivalence fonctionnelle sur d’autres historiques ni l’absence de données uniques. Plusieurs worktrees possèdent des changements propres à leurs étapes et sont préservés.

| Worktree | Base | Branche | Mo | Entrées Git | Chemins divergents | Recommandation |
| --- | --- | --- | ---: | ---: | ---: | --- |
| D:/Marie/FamillesRurales | f0af271 | feature/preparation-environnements | 303,7 | 6 | 4 | Conserver |
| %TEMP%/familles-rurales-lot03-develop-26117ee | cf759be | develop | — | indisponible | — | Conserver. Examiner les différences avant archivage |
| D:/Marie/FamillesRurales-candidat-consolide | 30a9b7a | feature/candidat-consolide-local | 199,2 | 72 | 45 | Conserver. Examiner les différences avant archivage |
| D:/Marie/FamillesRurales-composition-locale | d504631 | feature/composition-documentaire-locale | 59,1 | 0 | 0 | Archiver après contrôle des commits |
| D:/Marie/FamillesRurales-corrections-recette-isolee | 30a9b7a | detached | 60,9 | 125 | 40 | Conserver. Examiner les différences avant archivage |
| D:/Marie/FamillesRurales-derniers-correctifs-isolee | 30a9b7a | detached | 61,0 | 137 | 12 | Conserver. Examiner les différences avant archivage |
| D:/Marie/FamillesRurales-documents-locaux | 55acb97 | feature/finalisation-documentaire-locale | 59,0 | 0 | 0 | Archiver après contrôle des commits |
| D:/Marie/FamillesRurales-equipe-ergonomie-isolee | 30a9b7a | detached | 61,1 | 139 | 0 | Conserver |
| D:/Marie/FamillesRurales-finalisation-pdf | d6fd6dc | feature/validation-rendu-documentaire | 59,0 | 0 | 0 | Archiver après contrôle des commits |
| D:/Marie/FamillesRurales-integration-locale | 28210cc | feature/integration-socles-locaux | 58,9 | 0 | 0 | Archiver après contrôle des commits |
| D:/Marie/FamillesRurales-livraison-locale | 30a9b7a | feature/livraison-locale | 61,1 | 139 | 1 | Conserver |
| D:/Marie/FamillesRurales-lot04 | 26117ee | feature/authentification-utilisateurs | 168,9 | 55 | 55 | Conserver. Examiner les différences avant archivage |
| D:/Marie/FamillesRurales-lot05 | 26117ee | feature/gestion-documentaire | 171,3 | 51 | 51 | Conserver. Examiner les différences avant archivage |
| D:/Marie/FamillesRurales-maintenance-main | 6a76baa | main | 133,1 | 0 | 0 | Conserver |
| D:/Marie/FamillesRurales-qualification-technique | a7106f4 | feature/qualification-technique-locale | 59,5 | 0 | 0 | Archiver après contrôle des commits |
| D:/Marie/FamillesRurales-refonte-benevoles-isolee | 30a9b7a | detached | 61,0 | 133 | 31 | Conserver. Examiner les différences avant archivage |
| D:/Marie/FamillesRurales-reprise-technique-isolee | 30a9b7a | detached | 173,6 | 115 | 44 | Conserver. Examiner les différences avant archivage |
| D:/Marie/FamillesRurales-retrait-sondes | 976ab0d | feature/retrait-sondes-recette | 58,0 | 0 | 0 | Archiver après contrôle des commits |

Le worktree de livraison a été construit depuis le contenu réellement en service, pas depuis son seul HEAD. Le précontrôle relève 139 fichiers modifiés ou non suivis dans la référence, avec un écart intentionnel dans le banc jetable au moment de la comparaison, puis un saut de ligne final normalisé dans le fichier éditorial. L’intégration n’a écrit que dans la branche `feature/livraison-locale`. La comparaison a recensé 167 chemins divergents distincts dans d’autres worktrees. Exemples : lanceurs, tests d’interface, propositions SQL, en-têtes Vercel et composants des anciens lots. Les versions historiques appartiennent à leurs worktrees d’origine. Un candidat antérieur peut contenir un prototype ou une preuve qui ne doit pas être importé automatiquement. Les deux WebP du commit `6a76baa` concordent et les dix migrations SQL correspondent à la référence validée. La branche locale `main` est à `6a76baa`, `develop` à `cf759be`. Le tag `v1.0-avant-backend` et la branche `sauvegarde-avant-reset` sont conservés sans changement. Les références du serveur restent celles du dernier relevé local.

## Archives, ateliers, caches et sauvegardes

- `D:/Marie/FamillesRurales-reprise-locale` : 1254,3 Mo. Atelier de reprise ou conservation hors worktree. Maintenir les fixtures PDF et les outils locaux utilisés par les procédures.
- Sauvegardes privées : `11` entrées mesurées sous `%LOCALAPPDATA%/FamillesRurales-Sauvegardes` (469,2 Mo). Conserver la sauvegarde des worktrees `sources-avant-candidat-mbZ9gM`, la copie chiffrée de la dernière recette et les preuves de restauration. Les contenus et identifiants de sauvegarde restent privés.
- Les répertoires temporaires `fr-*` et `familles-rurales-*` ont été mesurés. Conserver les caches d’outils nécessaires, le cache npm et ses archives exactes ainsi que les copies utiles aux preuves. Pour les profils navigateur, builds, archives et autres fixtures, autoriser toute suppression sur une liste précise après vérification des processus, des liaisons et des copies. Les groupes ci-dessous aident à préparer cette décision.

| Groupe temporaire | Nombre | Mo | Liens exclus | Erreurs de lecture |
| --- | ---: | ---: | ---: | ---: |
| fr-admin-captures | 6 | 11,2 | 0 | 0 |
| fr-audit-transversal-pdf | 3 | 22,0 | 0 | 0 |
| fr-build-lots-21 | 2 | 79,9 | 0 | 0 |
| fr-build-maintenance | 4 | 109,8 | 0 | 0 |
| fr-candidat-retenu | 2 | 25,2 | 0 | 0 |
| fr-candidat-statique | 10 | 215,6 | 0 | 0 |
| fr-captures-maintenance-admin-plus | 4 | 3,7 | 0 | 0 |
| fr-cloture-index | 1 | 148,2 | 0 | 0 |
| fr-cloture-loisirs-captures-fr-cloture-loisirs | 3 | 4,2 | 0 | 0 |
| fr-cloture-pdf | 6 | 44,0 | 0 | 0 |
| fr-ergo-preview | 2 | 25,1 | 0 | 0 |
| fr-fin-recette | 4 | 110,5 | 0 | 0 |
| fr-fin-recette-pdf | 2 | 14,7 | 0 | 0 |
| fr-firefox-recette | 2 | 70,5 | 0 | 0 |
| fr-loisirs-cloture-visuel | 5 | 43,7 | 0 | 0 |
| fr-loisirs-pdf | 3 | 22,0 | 0 | 0 |
| fr-lot02-refonte-pdf | 2 | 14,7 | 0 | 0 |
| fr-navigateur-auth | 573 | 18251,4 | 0 | 0 |
| fr-reprise-technique-outils-30a9b7a | 1 | 7151,3 | 6 | 0 |
| fr-source-secours | 19 | 1311,2 | 0 | 0 |
| fr-statique-preview-package | 2 | 35,4 | 0 | 0 |
| fr-suppression-repli | 2 | 55,2 | 0 | 0 |

## Docker local

- Le service persistant `fr-candidat-commun-local` utilise le volume `fr-candidat-commun-pg18` de 148,3 Mo et l’image `b13c09fd6715` de 458 Mo. Préserver les trois. Le volume historique `fr-pg18-codex-1212-data` de 67 Mo relève d’un autre jeu de qualification. Le conserver jusqu’à vérification explicite de la valeur de ses données.
- Les conteneurs de restauration, secours, repli et prévol utilisent cette même image PostgreSQL épinglée. Les conteneurs arrêtés ne sont à considérer pour retrait qu’après archivage des rapports et examen des montages. Les fixtures de cette campagne ont été conservées.
- Images de qualification : `fr-pdf-al2023-chaine-webp-1213` 748 Mo, `fr-pdf-al2023-chaine-1213` 473 Mo, `fr-pdf-al2023-qualification-1213` 235 Mo, `fr-poppler-webp-qualification-1213` 528 Mo, `fr-poppler-qualification-1213` 288 Mo, couche sans tag `d7eefb6a0418` 288 Mo, Amazon Linux 2023 150 Mo, Debian sid-slim 82,5 Mo. Garder les images nécessaires à la qualification Linux et à la reproduction des mesures. Vérifier la dépendance des couches avant toute proposition de retrait.
- Les images et volumes d’autres projets ou sans attribution démontrée restent hors nettoyage. La présence d’un volume non monté n’indique pas que ses données sont dispensables.

### Ressources PostgreSQL de cette campagne

- `fr-retour-backend-e818b15404e0` : fixture de qualification locale.
- `fr-secours-http-50ffb5f4237c` : exercice sur la copie restaurée. Base jetable, hors volume persistant.
- `fr-pdf-livraison-bca2508695bf` : conteneur de conversion PDF local, sans réseau et limité à 512 Mio. Il a été conservé.

## Relevé approfondi hors réseau

Le [rapport de suite](RAPPORT-SUITE-LOCALE.md#nettoyage-préparé) rapproche l’inventaire d’origine des fichiers de livraison tels qu’ils existent après consolidation. Il confirme 573 profils principaux (18,25 Go) et relève 235 profils supplémentaires dans le banc d’outils (4,83 Go). La liste des chemins, tailles, groupes et jonctions est conservée dans `%LOCALAPPDATA%/FamillesRurales-Sauvegardes/inventaire-suite-locale-1797883208342.json`. Les fichiers et les conteneurs restent en place.

## Ordre proposé pour le nettoyage ultérieur

1. Conserver le dépôt principal, le candidat de recette et la branche de livraison jusqu’à validation de la bascule et du repli distant. Vérifier où aboutissent les jonctions d’outillage.
2. Archiver les seuls dossiers contenant des preuves, fixtures ou modifications uniques après contrôle d’ouverture de la copie. Confirmer les commits et différences avant de traiter une branche ou un worktree. Conserver l’entrée Git orpheline jusqu’à l’opération autorisée.
3. Proposer une liste datée avec chemins et identifiants exacts, état arrêté, dépendances, taille et preuve de copie, puis obtenir une autorisation distincte. Préserver les ressources d’autres projets. Aucune suppression effectuée.
