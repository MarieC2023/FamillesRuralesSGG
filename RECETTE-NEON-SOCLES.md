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
| Prévol connecté | Mettre à disposition du processus seulement `FR_RECETTE_PG_DIRECT` et `FR_RECETTE_PG_POOLER` contenant les accès temporaires du rôle service, avec `sslmode=verify-full` et `channel_binding=require`. Utiliser le prévol local du lanceur révisé. Le mode connecté exige une nouvelle autorisation. | Le script vérifie les deux hôtes avant toute écriture. TLS vérifie certificat et nom, PostgreSQL est en version 18, le rôle et la base correspondent. Les privilèges du rôle correspondent à la matrice avant les mutations. |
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

La responsable a lancé l’ancien script depuis CMD, a renseigné les deux invites masquées et a obtenu uniquement `CAMPAGNE_REFUSEE_OU_INCOMPLETE`. L’exécution a atteint le diagnostic de l’ancien script Node. Ce message couvrait aussi bien des refus de saisie que des erreurs de connexion ou de base non répertoriées. Trois reproductions avant toute connexion ont produit exactement ce statut avec une URI malformée, une URI entourée de guillemets et un encodage par pourcentage invalide. Ces reproductions ne déterminent pas la cause du passage réel.

| Transport | Connexion et contrôles | Écriture et absence |
| --- | --- | --- |
| Direct | Indéterminés. Aucune preuve TLS, SCRAM-PLUS ou de permissions n’a été émise. | L’INSERT a pu être tenté avant le verdict du direct. Son état et l’absence de résidu restent indéterminés. |
| Pooler | Le contrôle initial en lecture a pu être tenté. Son résultat reste indéterminé. | L’INSERT ne pouvait commencer qu’après le verdict du direct. En supposant la sortie complète, cette étape n’a pas été atteinte. |

L’ancien lanceur utilisait un répertoire de travail enfant fixé et des saisies `Read-Host -AsSecureString`. Le caractère `&` saisi à l’invite est du texte et ne fait pas partie de la commande CMD. Un essai avec des entrées masquées simulées a confirmé leur transmission au nouveau script Node depuis un répertoire CMD différent. Il ne reconstitue pas le contenu du presse-papiers lors du passage réel.

Le lanceur révisé est hors réseau sans option. Il vérifie le verrou et l’empreinte du script versionné, puis transmet les URI uniquement à Node. Le prévol signale séparément l’absence d’URI, l’enveloppe de collage, les caractères parasites, la cible, les paramètres TLS et l’encodage. En mode connecté autorisé, les statuts distinguent le transport, le prévol connecté, la tentative d’INSERT, l’annulation, les reconnexions, le test des requêtes préparées et la vérification d’absence depuis une connexion fraîche. Les erreurs sont réduites à des constantes. Seul l’UUID synthétique peut être indiqué si le nettoyage reste indémontrable. Le nouveau passage connecté exige une autorisation distincte.

Les cinq tests hors réseau du nouveau script vérifient les erreurs de saisie, le refus avant toute écriture si le second transport échoue, l’isolation des diagnostics et le nettoyage borné. Les requêtes révisées ont également passé deux parcours sur PostgreSQL 18 jetable en boucle locale, avec le schéma issu de 001 et zéro fixture résiduelle. Les deux parcours ont utilisé la même instance locale. Ils ne qualifient ni TLS/SCRAM sur Neon ni le pooler géré.

Le prévol local se lance avec `powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-neon-a.ps1"`. Saisir les deux URI seules, dans l’ordre directe puis pooler, avec `sslmode=verify-full&channel_binding=require`. Le résultat attendu est `NEON_A LOCAL PREFLIGHT TERMINE_SANS_CONNEXION`. Communiquer seulement les statuts expurgés.

### Diagnostic local du collage de l’URI directe

Le nouveau prévol exécuté par la responsable a signalé `DIRECT PREFLIGHT_URI URI_CARACTERE_BLANC_OU_CONTROLE`. L’exécution a donc bloqué à la validation de la valeur reçue par Node, avant chargement du pilote. Ce premier message ne donne ni le point de code exact ni son origine. La présence d’un BOM, d’un blanc Unicode ou d’un contrôle reste à départager sur la saisie concernée.

Depuis CMD, lancer `powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-neon-a.ps1" -ComparerCollageDirect`. À l’unique invite masquée sous CMD, coller l’URI directe uniquement par clic droit. Garder cette copie dans le presse-papiers jusqu’à la fin du contrôle. Ce mode est exclusif du mode connecté. Il ne demande pas l’URI pooler et ne peut pas charger le pilote.

- `PRESSE_PAPIERS_CARACTERE` indique le premier point interdit dans le texte brut lu sur demande. `PRESSE_PAPIERS IDENTIQUE` indique que ce texte correspond exactement à la réponse de l’invite. Un presse-papiers différent peut aussi avoir changé après le collage.
- `SAISIE_MASQUEE` examine la chaîne telle que restituée depuis le SecureString. `RECUPERATION_ANCIENNE` compare cette valeur à la conversion PSCredential utilisée auparavant.
- `TRANSMISSION IDENTIQUE` signifie que la chaîne reçue par Node correspond à celle transmise par PowerShell. La comparaison éphémère ne journalise ni sa clé ni sa preuve. `CARACTERE_RECU` indique le premier point interdit côté Node. Les positions commencent à 1 et comptent les points de code. Aucun extrait ni longueur d’URI n’est affiché. NUL et les substituts UTF-16 isolés sont bloqués avant le passage par l’environnement Windows.

Les entrées synthétiques ont vérifié BOM, espace insécable, tabulation, CRLF, contrôles et format invisible supplémentaire. La vraie invite masquée CMD d’une console isolée a conservé l’espace insécable synthétique jusqu’à Node. Les comparaisons du presse-papiers ont utilisé un double sans lire le presse-papiers de la responsable. Le validateur refuse les séparateurs et contrôles bruts sans modifier l’URI. Une donnée intentionnellement encodée par pourcentage est conservée et décodée comme auparavant.

Si le caractère est déjà dans la copie, reprendre la copie native de Neon. Si le presse-papiers lu est propre mais la saisie diffère à presse-papiers constant, changer de console, puis réessayer uniquement le mode local. Éviter la suppression globale de caractères et ne pas recopier une ligne de commande ou de configuration complète.

### Reprise connectée autorisée après correction du collage

La responsable a constaté que Ctrl+V introduisait `U+0016` dans l’invite masquée depuis CMD. Le collage par clic droit a corrigé la saisie. Les deux URI ont passé le prévol hors réseau avec `sslmode=verify-full&channel_binding=require`. La responsable a renouvelé l’autorisation du palier A, avec contrôle d’un éventuel résidu de la première tentative avant toute nouvelle écriture.

Après vérification de la cible et des permissions, chaque transport interroge uniquement `app_auth.verification` et cherche la signature exacte de l’ancienne fixture. L’identifiant doit correspondre à `recette-pg-` suivi de l’UUID de la ligne, et la valeur doit être `fixture`. Une ligne expirée reste détectable. La lecture retourne un booléen et n’affiche aucun identifiant ni aucune valeur. Les deux transports doivent réussir avant le premier INSERT et chacun refait ce contrôle dans la transaction avant son propre INSERT.

Si le lanceur affiche `RESIDU_ANTERIEUR_DETECTE` ou `CONTROLE_RESIDU_INDEMONTRABLE`, le passage s’arrête. Ne pas supprimer l’ancien résidu, ne pas rejouer le passage et transmettre les statuts expurgés. Le nettoyage de secours déjà autorisé reste limité à la paire exacte d’une fixture créée par le passage actuel. La qualification locale PostgreSQL 18 a détecté une ancienne fixture expirée sans la modifier. Trois lignes hors signature ont été conservées lors des deux passages nominaux locaux. Aucune fixture nouvelle n’est restée.

Depuis CMD, exécuter une seule fois :

```cmd
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-neon-a.ps1" -QualificationConnectee
```

Coller par clic droit l’URI directe, puis l’URI pooler, dans les invites masquées. Attendre les statuts séparés de chaque transport. En cas d’arrêt, communiquer uniquement les lignes `NEON_A`, sans URI ni capture d’accès.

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
4. Signer le périmètre exact décrit ci-dessus. Mettre ensuite les deux URI dans l’environnement temporaire du processus avec `sslmode=verify-full` et `channel_binding=require`. Utiliser le prévol local du lanceur révisé. Le mode connecté exige une nouvelle autorisation. Vérifier la fermeture des connexions et le résultat de la relecture depuis une connexion fraîche, puis retirer les accès temporaires. La migration 001 déjà appliquée est préservée.
