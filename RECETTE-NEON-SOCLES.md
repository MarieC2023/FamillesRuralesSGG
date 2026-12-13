# Recette connectée Neon des socles

Exécution soumise à une autorisation distincte par palier. Le projet de production est hors périmètre. La migration 001 est déjà appliquée sur la recette existante.

## Autorisation du palier A

La fenêtre doit commencer par une vérification ensemble des deux hôtes dans le tableau de bord du projet `familles-rurales-recette`. Vérifier le direct contre l’empreinte déjà embarquée, son pooler contre le dérivé attendu, puis le rôle service, la branche et la base. Demander uniquement les deux accès temporaires du rôle service, avec TLS `verify-full` et liaison de canal exigée. Le candidat demeure Postgres.js 4.3.0 avec kysely-postgres-js 5.1.0, sous réserve des résultats sur les deux transports.

Autoriser explicitement les lectures du contexte et des permissions, un seul INSERT synthétique annulé par transport dans `app_auth.verification`, deux connexions pour vérifier l’isolation, puis la fermeture et la relecture depuis une connexion fraîche. Si le rollback est incertain, interrompre le passage. Le seul nettoyage proposé vise l’UUID et l’identifiant synthétiques exacts. Retirer les accès temporaires une fois le passage terminé. Consigner, par transport, les preuves d’identité, de TLS et de SCRAM-PLUS, les préparations du pooler, le rollback et l’absence de résidu. Toute divergence arrête le passage. La migration 001 est déjà en place, et les migrations 004 à 007 sont exclues de ce palier.

## Palier A sur 001

La recette métier du candidat Direction et Responsable restauration continue séparément. Préparer les deux hôtes et l’enveloppe déjà définie, puis vérifier le certificat de boucle locale et les versions verrouillées au jour du passage. Les échanges d’URI et l’ouverture des connexions restent soumis à l’autorisation propre au palier A. La validation du palier A ne vaut pas autorisation du palier B.

Cible prévue et déjà observée pour le lot 03. Projet `familles-rurales-recette`, branche `recette`, base `neondb`, PostgreSQL 18 à Francfort, rôle `fr_recette_service`. Relever ensemble les deux hôtes dans le tableau de bord au début de la fenêtre. Le nom de l’hôte direct doit correspondre à l’empreinte embarquée et le pooler à son dérivé attendu. Toute divergence arrête le passage. Aucune connexion n’a été ouverte lors de cette préparation.

| Vérification | Opération autorisée pendant la fenêtre | Critère et preuve |
| --- | --- | --- |
| Cible indépendante | Relever dans le tableau de bord le projet de recette, la branche, la base, la version, les deux hôtes et le rôle service. Comparer les hôtes à l’empreinte embarquée, sans journaliser les chaînes. | Hôtes en direct et via le pooler cohérents avec la même cible isolée. Aucun accès de migration ou de production dans le processus. |
| Prévol local | Dans le prototype existant, utiliser un certificat synthétique de boucle locale en cours de validité, puis lancer `node scram-fixture.mjs` et `$env:TEST_DIALECTE_OFFICIEL = '1'` suivi de `node --test better-auth-pont.test.mjs`. | Refus du serveur sans PLUS et de la signature serveur invalide avant toute requête. Qualifier Postgres.js 4.3.0, Kysely et kysely-postgres-js 5.1.0 avec Better Auth 1.7.29 verrouillés. |
| Prévol connecté | Mettre à disposition du processus seulement `FR_RECETTE_PG_DIRECT` et `FR_RECETTE_PG_POOLER` contenant les accès temporaires du rôle service, avec `sslmode=verify-full` et `channel_binding=require`. Dans le prototype, lancer `node recette-neon.mjs --recette-approuvee` après autorisation. | Le script vérifie les deux hôtes avant toute écriture. TLS vérifie certificat et nom, PostgreSQL est en version 18, le rôle et la base correspondent. Les privilèges du rôle correspondent à la matrice avant les mutations. |
| Transactions | Laisser le script écrire uniquement un UUID de recette dans `app_auth.verification`, vérifier l’isolation avec la deuxième connexion, annuler, puis recontrôler l’absence. Faire le passage direct puis pooler, avec fermeture et réouverture des connexions. | Un résultat distinct par transport. Tester le protocole étendu sur le pooler avec `prepare: false`, puis le test de préparation concurrente prévu. Les résultats restent attachés au réglage effectivement exercé. |
| Fin de passage | Fermer les pools, confirmer l’absence de la fixture et retirer les accès temporaires du processus. | Récapitulatif expurgé du transport, de la négociation stricte, des droits, des transactions et du nettoyage. En cas de résidu, seule la paire exacte de la fixture est admissible au nettoyage autorisé. |

Le prévol du 12 décembre a d’abord échoué avec `CERT_HAS_EXPIRED`. Un certificat synthétique de trois jours, avec SAN `127.0.0.1`, a permis le rejeu strict sans modifier le prototype original. Le nominal, le refus sans PLUS, la signature invalide, les transactions concurrentes et les trois contrôles Better Auth ont été vérifiés en boucle locale.

Le script utilise `channel_binding: 'require'` et `require_auth: 'scram-sha-256'` en plus de TLS vérifié. Le premier réglage impose une preuve liée au canal TLS et le second borne la famille d’authentification. Le banc local a démontré qu’une offre sans PLUS ou une signature serveur invalide bloque toute requête SQL. Le succès futur de chaque connexion avec ces contraintes sera la preuve de négociation stricte du candidat. Une vue TLS côté serveur seule n’atteste pas SCRAM-PLUS.

Le prototype local existant se trouve dans `familles-rurales-prototypes-38c20f09/scram` sous le répertoire temporaire Windows du poste. Retrouver son dossier avant la fenêtre et vérifier son verrou de dépendances. Les URI restent dans l’environnement temporaire du processus. Le recours au pilote candidat dépend des résultats en direct et via le pooler. [Documentation Neon sur les connexions](https://neon.com/docs/connect/connect-from-any-app)

### Autorisation proposée

Un seul passage palier A. Autoriser les lectures de contexte et de droits, les requêtes synthétiques de lecture et les ouvertures/fermetures nécessaires sur les deux hôtes. Autoriser au maximum un INSERT sous transaction annulée par transport dans `app_auth.verification` et, en cas de résidu, un DELETE de secours borné à l’UUID et à son identifiant synthétique. Le compteur de calcul ou de transfert peut augmenter, le pooler peut révéler une incompatibilité de préparation et une connexion interrompue peut rendre le résultat d’une transaction incertain. Recontrôler l’absence depuis une connexion fraîche avant de déclarer la recette valide. Aucune migration, écriture métier ou configuration distante n’entre dans cette autorisation.

Le script prépare un UUID puis marque la tentative avant d’envoyer l’INSERT. Après fermeture du pool, une connexion fraîche revérifie le contexte et l’absence de cet UUID. Si un résidu existe, le DELETE est limité à la paire UUID et identifiant synthétique. Le script s’arrête même si le nettoyage réussit. Si la vérification ou le nettoyage échoue, seul l’UUID synthétique peut être indiqué avec un statut constant pour la réconciliation. Aucun nouvel INSERT n’est permis.

Sur PostgreSQL 18 jetable, le dialecte candidat a exécuté le nominal avec annulation, une erreur simulée après l’INSERT et un nettoyage d’une ligne synthétique injectée séparément. Une connexion fraîche a constaté zéro ligne résiduelle à chaque passage. Le script complet a aussi refusé le lancement sans accord et la cible locale hors empreinte. Les empreintes SHA-256 du prototype vérifié sont `f081c3be00bd4dc2f82c4734ee90c49c74099a65ccc9618e0518ec8a35883bb1` pour `recette-neon.mjs` et `87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2` pour `package-lock.json`. Les preuves Neon direct et pooler restent à obtenir.

**Arrêt immédiat** en cas de cible ou permission différente, négociation sans PLUS, erreur de signature ou de certificat, absence de preuve sur le pooler, dépassement du périmètre ou nettoyage indémontrable.

### Fenêtre autorisée le 13 décembre 2026

La responsable a vérifié indépendamment les deux hôtes de `familles-rurales-recette / recette / neondb` à Francfort. L’hôte direct correspond à l’empreinte embarquée. L’hôte pooler est le dérivé attendu. Les empreintes du script et du verrou ont été revérifiées. Un essai avec deux URI synthétiques hors cible a confirmé le refus local avant connexion.

Les accès temporaires sont absents du processus Codex. Lancer `& 'D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-neon-a.ps1'` dans un terminal PowerShell local. Coller successivement les URI directe et pooler du rôle de service aux invites masquées. Conserver les paramètres `sslmode=verify-full&channel_binding=require`. Le lanceur vérifie les empreintes, transmet les URI uniquement au processus enfant et ne crée aucun fichier de secrets. Communiquer seulement les résultats expurgés. En cas d’arrêt, conserver le statut et le transport identifiable avant toute nouvelle décision.

| Transport | État connecté | TLS et SCRAM-PLUS | Permissions, annulation et absence |
| --- | --- | --- | --- |
| Direct | En attente de la saisie locale | À vérifier | À vérifier |
| Pooler | En attente de la saisie locale | À vérifier | À vérifier |

## Palier B sur une cible jetable

Autorisation supplémentaire requise pour le provisionnement, l’application des migrations et le démontage d’une branche Neon jetable. Une instance PostgreSQL 18 locale convient pour la prévalidation, avec des preuves séparées. La cible A demeure réservée au palier A.

1. Relever l’identité de la cible jetable, sa date de retrait et l’empreinte des fichiers SQL proposés. Autoriser la connexion de migration uniquement pour cette cible. Installer 001, 002 et 003 sur cette cible neuve à l’intérieur de la fenêtre approuvée. Le DDL Admin+ et les permissions du journal nécessitent leur validation distincte.
2. Connecter le runtime de recette au rôle service. Vérifier les droits effectifs sur tables, colonnes et fonctions, y compris les refus. Exécuter connexion par identifiant, invitation, changement de mot de passe, désactivation, révocation, TOTP et secours Admin+ uniquement si son DDL est approuvé. Vérifier aussi les courses avec Better Auth et la fermeture du pool après rollback incertain.
3. Attribuer des UUID synthétiques au passage et isoler tous les comptes dans la cible jetable. Les parcours peuvent effectuer leurs propres COMMIT sur plusieurs connexions. Avant démontage, inventorier comptes et lignes associées, fermer le runtime et les pools, retirer les accès, détruire la cible sur l’autorisation correspondante puis vérifier sa disparition et celle de ses endpoints. Un démontage incomplet suspend la qualification.
4. Conserver le SHA du code, les empreintes des migrations, les résultats des parcours, les refus, les écarts et la preuve de nettoyage. Arrêter au premier écart de périmètre, de droit, de révocation ou de persistance inattendue.

Les migrations de qualification 004 à 007 restent locales. Si elles entrent ultérieurement dans le palier B, installer et contrôler 001 à 003 avant de créer les schémas privés de préparation et d’alertes. Le prévol de 001 refuse les droits CREATE du rôle de migration hors de `app_auth`. Ajouter les rôles dédiés sans appartenance au rôle service. Tester le nouveau lecteur de preuve avec 006 et les refus croisés avant de démarrer le runtime concerné. Le périmètre de toute autorisation future doit nommer ces migrations et leurs empreintes.

La recette détaillée précédente et la matrice Admin+ sont les référentiels de contrôle complémentaires. Aucun palier connecté n’est exécuté pendant la préparation de ce dossier.

### Préparation guidée du palier A

1. Dans Neon, ouvrir le projet de recette, puis vérifier la branche, la base, la version, la région et le rôle de service. Relever les hôtes dans les variantes direct et pooler du panneau de connexion. Comparer les noms à la cible épinglée et à sa variante dédiée. Garder les mots de passe et les URI complètes hors de la conversation et des commandes conservées.
2. Le verrou du prototype fixe Postgres.js 4.3.0, Kysely 0.29.9 et `kysely-postgres-js` 5.1.0. Les essais Better Auth utilisent l’installation 1.7.29 du répertoire d’intégration voisin. Les scripts, le manifeste et le verrou sont recopiés hors Git dans `D:/Marie/FamillesRurales-reprise-locale/prevol-neon-a-sources`. Pour reconstruire, recréer un répertoire `scram` voisin d’un répertoire `integration` au verrou Better Auth attendu, restaurer les dépendances exactes depuis le cache npm avec `npm ci --offline` dans le prototype isolé, puis recréer uniquement le certificat synthétique et sa clé de boucle locale. Ces deux fichiers et les accès de recette ne font pas partie de la copie des sources.
3. Le certificat de l’ancien prototype avait expiré. Le prévol a été rejoué dans `scram-prevol-validation-ui` avec un certificat synthétique SAN `127.0.0.1`, valable jusqu’au 15 décembre 2026 à 15 h 58 à Paris. Les refus sans PLUS, signature invalide et certificat non approuvé ont eu lieu avec zéro requête. Le nominal, le dialecte officiel, la concurrence et les trois tests Better Auth sont passés.
4. Signer le périmètre exact décrit ci-dessus. Mettre ensuite les deux URI dans l’environnement temporaire du processus avec `sslmode=verify-full` et `channel_binding=require`. Dans le dossier isolé, exécuter `node recette-neon.mjs --recette-approuvee` une seule fois après autorisation. Vérifier la fermeture des connexions et le résultat de la relecture depuis une connexion fraîche, puis retirer les accès temporaires. La migration 001 déjà appliquée est préservée.
