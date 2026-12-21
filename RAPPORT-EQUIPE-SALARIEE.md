# Recette locale — Gestion de l’équipe salariée

## Objectif et périmètre

Permettre à la Direction et à l’Admin+ de gérer les membres depuis le cadre d’administration existant. Conserver la page publique et les huit profils de départ dans leur ordre d’origine, les mêmes cartes, le texte introductif, le cadrage ovale et la grille responsive. Le Responsable restauration conserve ses seuls accès métier.

## Fonctionnalités et réutilisation

- L’entrée Équipe salariée reprend les cartes TeamCard dans l’espace de gestion existant. Les personnes masquées sont identifiées. Les formulaires partagés, les icônes de modification, les flèches d’ordre, les confirmations et la corbeille commune sont réutilisés.
- On peut ajouter une fiche visible par défaut, modifier le prénom, la fonction et la citation facultative, remplacer le portrait sans changer l’identité de la fiche, réordonner les fiches visibles et masquées, et déplacer une fiche en corbeille. La restauration rend la fiche disponible dans l’administration en état masqué. La mise en ligne reste une décision explicite.
- L’aperçu local utilise une URL temporaire révoquée à la fermeture ou au changement de fichier. JPG/JPEG, PNG et WebP sont proposés, avec un plafond de 1,5 Mo côté formulaire et une validation effective du contenu côté serveur. Les originaux et rendus WebP restent distincts.
- Les écritures transmettent une clé d’idempotence et une version de fiche ou une révision d’ordre. Après une réponse indéterminée, le formulaire réutilise la même demande. En cas de conflit, la liste est relue et la demande périmée est fermée avant d’éditer à nouveau.
- La corbeille affiche les fiches issues du catalogue partagé. La suppression physique suit les protections existantes sur les références aux fichiers. Voir le rapport d’intégration pour les essais sur PostgreSQL et les garanties de restauration et de gel.

## Données, sécurité et transition

Le catalogue porte le type de fiche équipe, la visibilité, les données éditables et les références aux objets. La reprise utilise directement le jeu historique local et les portraits existants. Une initialisation réussie ne doit jamais recréer une fiche supprimée ou écraser une fiche modifiée. Les routes publiques consultent la projection autorisée sans session ni accès à Neon. Une version différente, une fiche masquée ou une fiche supprimée rend l’ancienne URL dynamique inéligible. La projection d’administration utilise ses propres URL protégées.

Le site historique statique conserve ses textes et portraits. Le build connecté ne doit embarquer ni la copie des portraits historiques ni leurs données éditoriales. Un build local avec le drapeau connecté a confirmé l’absence des noms des anciens fichiers et des citations historiques dans les bundles JavaScript. Le montage connecté n’affiche pas ces profils si la lecture du catalogue échoue. Les anciens déploiements statiques, les copies téléchargées et certaines caches clients ne sont pas modifiables depuis ce catalogue. Qualifier la fermeture des anciens accès lors de la bascule.

## Fichiers d’interface et scénarios

| Fichier | Apport |
| --- | --- |
| src/pages/TeamAnim.jsx | Sélection de la projection connectée, indépendance de la session et conservation du rendu historique statique |
| src/components/partials/TeamCard.jsx | Même carte pour un nom de portrait historique ou une URL contrôlée, emplacement des commandes en administration |
| src/admin/equipe/GestionEquipe.jsx | Édition contextuelle, ajout, ordre, aperçu, visibilité et fiches dans la corbeille commune |
| src/admin/equipe/clientEquipe.js | Transport same-origin, contrôles de saisie photo et clé d’idempotence |
| src/admin/equipe/equipe.css | Mise en page des commandes et formulaires d’administration uniquement |
| src/admin/Administration.jsx, src/admin/CadreAdministration.jsx, src/admin/GestionDocumentaire.jsx | Montage dans la navigation et la corbeille existantes |
| tests/integration/verification-equipe-navigateurs.mjs | Scénarios Chrome et Firefox exécutés avec navigateurs et profils locaux |

Les fichiers serveur, tests d’intégration du catalogue et procédures transversales sont repris dans le rapport d’intégration.

## Vérifications d’interface

- Chrome et Firefox, profil jetable et serveur sur 127.0.0.1. Les quatre scénarios ont réussi et couvrent séparément le site public et l’administration Direction. Les huit fiches, prénoms, fonctions, citations, ordre et chemins d’images historiques correspondent aux sources. Les photos historiques sont chargées, ovales et cadrées avec object-fit cover. Vérifications de largeur à 1440, 768, 390 et 320 px.
- La projection publique connectée présente une fiche synthétique sans citation et avec une URL contrôlée. Une réponse 503 fait disparaître la projection lors du chargement, sans reprise des fiches historiques.
- Les scénarios Direction couvrent l’ouverture des outils, les modales d’ajout et d’ordre, l’annulation de l’ordre, la fermeture clavier et le retour du focus, la modification de la visibilité, la confirmation graphique de suppression et la restauration dans la corbeille commune. Ils vérifient les trois écritures du parcours et la présence de leurs clés d’idempotence. Les réponses d’équipe injectées dans ces scénarios sont synthétiques. Les comportements réels du stockage, des autorisations serveur et de la persistance relèvent des contrôles d’intégration séparés.

Commandes de recette depuis le candidat, dossier de build et captures placés sous TEMP.

```powershell
$env:FR_CANDIDAT_DIST=Join-Path $env:TEMP 'fr-build-equipe-visuel-candidat'
$env:FR_CAPTURES_AUTH=Join-Path $env:TEMP 'fr-captures-equipe-candidat'
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
New-Item -ItemType Directory -Force -Path $env:FR_CAPTURES_AUTH | Out-Null
node node_modules/vite/bin/vite.js build --configLoader runner --outDir $env:FR_CANDIDAT_DIST | Select-Object -Last 4
node --test tests/integration/verification-equipe-navigateurs.mjs
node node_modules/eslint/bin/eslint.js src/pages/TeamAnim.jsx src/components/partials/TeamCard.jsx src/admin/equipe tests/integration/verification-equipe-navigateurs.mjs
git -c core.safecrlf=false diff --check
```

Première tentative de recette publique lancée avant la disponibilité du routeur d’équipe côté serveur. Les imports de l’hôte d’administration ont été rendus propres au scénario d’administration. Firefox BiDi renvoyait ensuite une représentation structurée différente de Chrome pour les tableaux d’objets. La comparaison passe désormais par un JSON sérialisé par le navigateur.

## Captures et recette manuelle à réaliser

Captures produites hors dépôt dans `%TEMP%\fr-captures-equipe-candidat`. Les fichiers préfixés chrome et firefox comprennent la page publique et les vues administration, ajout, modification, ordre et confirmation. Les données affichées dans les captures sont synthétiques. Inspection visuelle effective des captures ordinateur et mobile, notamment des formulaires d’ajout et d’édition, de l’ordre et de la confirmation.

1. Ouvrir la page publique sur ordinateur et mobile. Vérifier le texte, le portrait et la citation facultative.
2. En Direction puis en Admin+, ajouter un profil avec une petite photo, modifier sa citation et remplacer sa photo. Vérifier dans une seconde fenêtre la nouvelle projection publique.
3. Réordonner, masquer puis réafficher le profil. Vérifier l’ancienne URL de portrait avant et après remplacement, puis après masquage.
4. Supprimer le profil depuis la confirmation commune et le restaurer depuis la corbeille. Vérifier qu’il reste masqué après restauration. Faire l’essai de suppression définitive sur un objet synthétique uniquement.
5. Avec le profil Responsable restauration, vérifier l’absence de l’entrée et le refus d’un accès direct aux opérations. Vérifier l’absence de fuite en consultation non connectée.

Les transferts réels Blob, le runtime de conversion sur Vercel, la politique de cache du déploiement protégé et la fermeture effective des anciens accès restent à qualifier à distance après autorisation.

## Retour de la première recette manuelle du candidat persistant

La responsable a relevé la soumission par Entrée irrégulière, l’absence de fermeture des modales par clic extérieur et l’impossibilité de charger l’équipe en Admin+. La recette manuelle reste ouverte.

- Le formulaire de connexion utilise l’envoi natif, avec focus initial sur le champ utile et verrou pendant l’envoi. Le bouton de visibilité ne soumet pas le formulaire. Le composant de fermeture partagé protège les saisies modifiées, la restitution du focus et les opérations sensibles.
- Sur le serveur persistant de recette, `GET http://127.0.0.1:4188/api/documents/equipe` a réellement renvoyé `503` avec `EQUIPE_NON_INITIALISEE`. L’adaptateur et la route répondent, tandis que le démarrage courant ne déclenchait pas l’initialisation réservée au banc jetable. L’équipe n’exige pas de migration SQL. Le catalogue privé comportait les documents existants mais pas l’indicateur de reprise attendu par la route.
- Le lanceur permet une initialisation explicite, non destructive et idempotente. Le démarrage ordinaire raccorde l’optimiseur local lorsque les outils validés sont disponibles. La campagne jetable reproduit le 503, initialise les huit fiches, compare les documents d’origine et rejoue l’initialisation avec résultat sans changement. La procédure n’a pas été exécutée sur le volume persistant.

Voir [la procédure opérateur](DEMARRER-RECETTE-LOCALE.md#reprise-des-lots-équipe-et-maintenance-sur-une-base-déjà-créée) et [le rapport transversal](RAPPORT-INTEGRATION-MAINTENANCE-EQUIPE.md).

## Reprise sur le volume de recette autorisé

Le serveur HTTP a été arrêté après identification du processus. Le conteneur et son montage `fr-candidat-commun-pg18` ont été contrôlés. La sauvegarde avant écriture de 70 750 221 octets a été relue intégralement par pg_restore, sans restauration dans la base. Son SHA-256 est `284f51c56ba9bb00c2377e80b0f3b475f8941564cb150375baa66fa8627cd0ab`. Les sauvegardes contenant des données privées restent dans l’espace temporaire de l’opérateur.

L’initialisation a créé huit fiches, huit originaux et huit WebP. Les empreintes des documents et fichiers hors équipe ainsi que celles des comptes, profils et sessions sont identiques avant et après. Le rejeu signale `EQUIPE_DEJA_INITIALISEE` et la révision du catalogue n’a pas changé.

Le prototype Sharp n’était plus complet sur la machine. Le décodeur WebP d’une image Docker locale épinglée a été qualifié sur les huit portraits et sur un PNG synthétique. Un fichier tronqué a été refusé. Ce repli local utilise un conteneur jetable sans réseau, sans montage, en lecture seule et avec ressources bornées. Le candidat persistant compile maintenant l’artefact statique connecté pour écarter les anciennes URL de portraits et conserver les URL contrôlées. Ce port local n’est pas destiné à Vercel.

Les contrôles Chrome et Firefox sur ressources jetables ont réussi **14/14**, dont Entrée depuis les champs, TOTP, activation, clic extérieur, sauvegarde de la saisie lors du refus d’abandon, annulation d’une confirmation de suppression et parcours Équipe et Maintenance. [Captures du rejeu](</C:/Users/Elden/AppData/Local/Temp/fr-recette-reprise-ab4cf73b441d4db7813957e759b6af02/captures-locales>).

Après redémarrage, la page publique et l’API équipe répondent. Les huit fiches ont été comparées à la source officielle du projet, en ordre. Les huit WebP contrôlés répondent avec Cache-Control no-store. Les huit anciennes URL statiques renvoient 404. L’accès anonyme à l’API d’administration des fiches renvoie 403. La recette manuelle du candidat persistant demeure attendue. Le terminal annonce `CANDIDAT PORTRAITS OPTIMISEUR_LOCAL` et signale séparément l’absence d’outils de composition PDF complète.
