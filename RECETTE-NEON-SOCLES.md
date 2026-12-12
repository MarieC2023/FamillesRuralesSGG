# Recette connectée Neon des socles

Exécution soumise à une autorisation distincte par palier. Le projet de production est hors périmètre. La migration 001 est déjà appliquée sur la recette existante.

## Palier A sur 001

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

**Arrêt immédiat** en cas de cible ou permission différente, négociation sans PLUS, erreur de signature ou de certificat, absence de preuve sur le pooler, dépassement du périmètre ou nettoyage indémontrable.

## Palier B sur une cible jetable

Autorisation supplémentaire requise pour le provisionnement, l’application des migrations et le démontage d’une branche Neon jetable. Une instance PostgreSQL 18 locale convient pour la prévalidation, avec des preuves séparées. La cible A demeure réservée au palier A.

1. Relever l’identité de la cible jetable, sa date de retrait et l’empreinte des fichiers SQL proposés. Autoriser la connexion de migration uniquement pour cette cible. Installer 001, 002 et 003 sur cette cible neuve à l’intérieur de la fenêtre approuvée. Le DDL Admin+ et les permissions du journal nécessitent leur validation distincte.
2. Connecter le runtime de recette au rôle service. Vérifier les droits effectifs sur tables, colonnes et fonctions, y compris les refus. Exécuter connexion par identifiant, invitation, changement de mot de passe, désactivation, révocation, TOTP et secours Admin+ uniquement si son DDL est approuvé. Vérifier aussi les courses avec Better Auth et la fermeture du pool après rollback incertain.
3. Attribuer des UUID synthétiques au passage et isoler tous les comptes dans la cible jetable. Les parcours peuvent effectuer leurs propres COMMIT sur plusieurs connexions. Avant démontage, inventorier comptes et lignes associées, fermer le runtime et les pools, retirer les accès, détruire la cible sur l’autorisation correspondante puis vérifier sa disparition et celle de ses endpoints. Un démontage incomplet suspend la qualification.
4. Conserver le SHA du code, les empreintes des migrations, les résultats des parcours, les refus, les écarts et la preuve de nettoyage. Arrêter au premier écart de périmètre, de droit, de révocation ou de persistance inattendue.

La recette détaillée précédente et la matrice Admin+ sont les référentiels de contrôle complémentaires. Aucun palier connecté n’est exécuté pendant la préparation de ce dossier.
