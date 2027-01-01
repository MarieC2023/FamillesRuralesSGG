# Sauvegarde portable et reprise sans le poste d’origine

> Le 29 décembre, Marie a retenu une restauration représentative dans un environnement indépendant. Un second ordinateur sert d’option de preuve lorsque le banc jetable suffit déjà. La copie externe actualisée, le coffre et des points de sauvegarde cohérents avant intervention restent requis. Voir [la procédure de livraison](LIVRAISON-INTEGREE.md#sauvegarde-utile-et-indépendante).

## Choix et résultat

Le format OpenPGP de GnuPG est portable et utilisable sans abonnement ni Codex. L’essai utilise le chiffrement symétrique AES-256 de GnuPG 2.4.9, déchiffré avec un second répertoire GnuPG vierge sur le même Windows. La phrase de test est générée en mémoire et transmise seulement sur stdin au processus de test. L’essai rejette une phrase incorrecte et une archive altérée, compare l’empreinte de l’archive et des composants, puis restaure avec `pg_restore` un export réel de données synthétiques. La table, sa vue et le document associé sont contrôlés après restauration. Les fichiers d’essai, tous synthétiques, et les conteneurs arrêtés sont conservés. Une autre machine et un autre titulaire n’ont pas participé à l’exercice. La [documentation GnuPG](https://www.gnupg.org/documentation/manuals/gnupg/) est donnée pour préparer cet exercice ultérieur. Aucun chargement de page ni téléchargement n’a été réalisé pendant la campagne.

Les sauvegardes DPAPI actuelles sont conservées et restent le point de départ local. Si le prochain exercice portable réussit, créer une **copie indépendante supplémentaire**. Prévoir un support amovible conservé hors poste et une phrase aléatoire conservée dans un coffre distinct, avec un accès de secours attribué à une personne habilitée. Aucune phrase, clé ou donnée personnelle dans Git ou dans le rapport. Faire confirmer le support, le titulaire de secours et la rétention avant la première copie réelle.

## Produire la copie

1. Depuis un environnement dont l’identité est attestée, constituer une copie cohérente en suivant le [plan de reprise](PLAN-PRODUCTION-ET-REPRISE.md). Ajouter un manifeste des chemins relatifs et empreintes SHA-256, le SHA Git, le périmètre de la base, la révision du catalogue et les versions PostgreSQL et GnuPG. Conserver secrets et identifiants techniques dans le coffre séparé.
2. Travailler dans un emplacement temporaire à accès limité sur un disque chiffré. Choisir les fichiers explicitement. Les archives de recette peuvent contenir des données personnelles. Le nom de l’archive extérieure peut indiquer la date et l’environnement, à l’exclusion des noms de personnes.
3. Depuis ce dossier, documenter d’abord le contenu de l’archive avec le manifeste et créer une sortie neuve. Exemple Windows, avec les noms de l’exercice :
   ```powershell
   tar.exe -cf sauvegarde.tar manifest.json fixture.dump document-synthetique.txt
   ```
4. Ouvrir un terminal interactif avec GnuPG et son interface de saisie installée. Saisir la phrase au prompt. Contrôler que la sortie est nouvelle et que le code de retour est 0.
   ```powershell
   gpg --no-options --no-symkey-cache --cipher-algo AES256 --output sauvegarde.tar.gpg --symmetric sauvegarde.tar
   ```
5. Calculer `Get-FileHash -Algorithm SHA256 -LiteralPath sauvegarde.tar.gpg` et conserver l’empreinte avec le relevé privé indépendant. Transférer uniquement le fichier chiffré vers le support approuvé. Vérifier l’empreinte copiée, puis la restaurer sur fixture. Prévoir le traitement des copies en clair sous la politique de conservation et l’autorisation adéquate. Une sortie d’échec peut contenir des données partielles.

## Récupérer sur un autre ordinateur

1. Réunir le support chiffré, l’empreinte privée, la phrase obtenue hors support et GnuPG approuvé avec son interface de saisie. Prévoir Git, Node 22.x compatible avec le verrou, PostgreSQL et les outils du [plan de reprise](PLAN-PRODUCTION-ET-REPRISE.md). Consigner versions, espace libre et identité de la cible jetable.
2. Sur un volume local chiffré, vérifier l’empreinte du fichier. Ouvrir un nouveau répertoire de travail sans utiliser le profil GnuPG d’origine.
   ```powershell
   gpg --no-options --no-symkey-cache --output restauration.tar --decrypt sauvegarde.tar.gpg
   ```
3. Exiger le code retour 0 avant tout usage de la sortie. Examiner `tar.exe -tf restauration.tar` et comparer les entrées au manifeste attendu. Refuser les chemins absolus, remontées de répertoire ou liens inattendus. Extraire uniquement dans le dossier prévu. Recalculer chaque empreinte et vérifier celle du catalogue et de tous ses objets.
4. Attester le serveur PostgreSQL jetable, sa version, sa base vide et ses rôles. Vérifier l’archive avec `pg_restore --list chemin-vers-le-dump`. Restaurer dans la seule base jetable avec `pg_restore --exit-on-error --single-transaction --dbname base-de-controle chemin-vers-le-dump`, après vérification de la connexion. Comparer les inventaires, droits et empreintes. Vérifier les publications, les retraits et les refus d’accès. Si un secours est nécessaire, utiliser uniquement les projections compatibles avec le catalogue restauré.
5. Le test sur second poste est réussi lorsque la restauration complète et ses contrôles aboutissent sous l’identité indépendante. L’utilisation en production, une restauration persistante et toute modification des sauvegardes DPAPI exigent encore une décision distincte.

## Fixture pour le second poste

La copie synthétique est prête dans `%LOCALAPPDATA%/FamillesRurales-Sauvegardes/fixture-transfert-uE2Cdv`. Copier sur le futur support externe uniquement `fixture-portable.tar.gpg` et `SHA256.txt`. Récupérer la phrase de test séparément dans `%LOCALAPPDATA%/FamillesRurales-Sauvegardes/phrase-exercice-hors-support-37hCjr`, par un canal ou coffre distinct du support. Utiliser cette phrase pour la seule fixture synthétique. Le répertoire Windows local est un point de remise. Le support externe et le coffre indépendant restent à préparer.

Sur le second poste, contrôler l’empreinte avant déchiffrement, extraire l’archive dans un dossier neuf et comparer `manifest.json`, `fixture.dump` et `document-synthetique.txt`. Restaurer dans une base vide jetable et vérifier que la vue `total` renvoie `2`, que la table `inventaire` contient les deux lignes synthétiques et que les empreintes des fichiers correspondent. Relever les versions de GnuPG et PostgreSQL, les codes de retour et le résultat.

## Arrêt et autonomie

S’arrêter si identité, empreinte, phrase, version majeure PostgreSQL, restauration, droits ou références du catalogue diffèrent. Restaurer d’abord la capacité de lecture dans une copie isolée et conserver l’état ancien. Tant que la phrase, le support et les logiciels restent accessibles, aucun compte Windows d’origine ni service Codex n’est requis pour cette procédure.
