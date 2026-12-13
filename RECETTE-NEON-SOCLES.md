# Recette connectée Neon des socles

Exécution soumise à une autorisation distincte par palier. Le projet de production est hors périmètre. La migration 001 est déjà appliquée sur la recette existante.

## Clôture du palier A — 13 décembre 2026

**Palier A clos et réussi sur les deux transports.** Preuve transmise par la responsable après exécution du lanceur sur `familles-rurales-recette / recette / neondb` à Francfort, avec `fr_recette_service` et le schéma 001. Le lanceur préparé sur l’arbre local `c5a785d` est la référence de ce passage. La sortie ne contient pas de SHA. Les hôtes avaient été confirmés indépendamment. Le candidat testé est Postgres.js 4.3.0, Kysely 0.29.9 et kysely-postgres-js 5.1.0.

| Preuve observée | Direct | Pooler |
| --- | --- | --- |
| `PREFLIGHT_URI`, `CONNEXION_TLS_PLUS`, `PREFLIGHT_CONNECTE` | OK | OK |
| `VERIFIER_RESIDU_ANTERIEUR`, `DROITS_AVANT_INSERT`, `RESIDU_JUSTE_AVANT_INSERT` | OK | OK |
| `TRANSACTION_ANNULEE`, `TYPES_ET_TRANSACTIONS_CONCURRENTES` | OK | OK |
| `ABSENCE_CONNEXION_FRAICHE`, `RECONNEXIONS` | OK | OK |
| `REQUETES_SANS_PREPARATION`, `REQUETES_AVEC_PREPARATION` | Hors scénario | OK |
| Verdict | `NEON_A DIRECT PASSAGE OK` | `NEON_A POOLER PASSAGE OK` |

La réussite avec validation du certificat, du nom et `channel_binding=require` atteste TLS vérifié et SCRAM-SHA-256-PLUS sans repli sur le candidat. La version TLS négociée n’est pas donnée par cette sortie. Les tests de requêtes préparées concernent le scénario borné de répétitions concurrentes. Le réglage applicatif candidat reste `prepare: false` jusqu’à sa qualification en B.

L’absence de résidu est établie pour la signature recherchée dans `app_auth.verification`, dont l’identifiant est exactement `recette-pg-` suivi de l’UUID de la ligne et la valeur exactement `fixture`. Les contrôles incluaient les lignes expirées et ont réussi sur les deux transports avant les INSERT. Les deux nouvelles fixtures ont été vérifiées absentes depuis des connexions fraîches. L’incertitude sur un résidu historique correspondant à cette signature est levée. L’historique exact des tentatives initiales et d’éventuelles lignes hors signature restent hors de cette preuve.

La sortie ne comporte aucune erreur selon le relevé transmis. La clôture porte sur la connexion et les opérations synthétiques sous 001. Better Auth applicatif, les migrations suivantes, la protection des droits métier et le choix final du pilote relèvent du [palier B](#palier-b-sur-une-cible-jetable). Le journal ci-dessous conserve la préparation et l’incident de saisie à titre historique.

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

### Cible et autorisations

Cible proposée : un projet Neon Free **neuf et jetable** à Francfort, PostgreSQL 18, base `neondb`. Retenir un nom unique commençant par `familles-rurales-neon-b-`. Activer uniquement PostgreSQL. Vérifier la marge de l’offre Free avant la fenêtre, relever l’identifiant du projet, de la branche et du compute, puis vérifier les hôtes direct et pooler dans le panneau de connexion. Ne cloner ni la production ni la cible du palier A. [Création d’un projet Neon](https://neon.com/docs/manage/projects#create-a-project) · [Offre Free](https://neon.com/docs/introduction/plans)

| Accord indépendant | Périmètre exact |
| --- | --- |
| Provisionnement | Un projet Free vide et temporaire, PostgreSQL 18, Francfort. Aucune liaison Vercel, extension ou facturation additionnelle. Fixer la fenêtre et la date de retrait. |
| Amorçage et SQL | Autoriser les connexions directes de l’autorité du seul projet B. Créer les rôles minimaux, vérifier leurs appartenances, préparer les schémas et appliquer les migrations 001 à 007 dont les empreintes figurent ci-dessous. Séparer la lecture de contrôle des opérations de migration. |
| Recette applicative | Limiter le runtime de test aux hôtes B et aux accès temporaires. Autoriser les lectures et écritures synthétiques sur cette cible, y compris les transactions propres à Better Auth. Les permissions proposées pour Admin+ et le journal demandent un accord distinct avant leur DDL et leurs parcours. |
| Retrait | Arrêter les runtimes, révoquer les accès temporaires, supprimer le seul projet B identifié et vérifier son retrait. Prévoir ces actions même si le passage échoue. |

Le projet créé fournit un accès d’administration qui n’est utilisable que pour l’amorçage et le retrait. Créer les rôles minimaux par SQL, car les rôles créés par la Console ou l’API reçoivent normalement l’appartenance `neon_superuser`. Garder l’accès d’administration et l’accès migration hors des processus applicatifs. Vérifier la capacité de créer les schémas sous le propriétaire voulu, puis le retrait de toute appartenance transitoire devenue inutile. [Rôles Neon](https://neon.com/docs/manage/roles)

### Prévol et séquence SQL

1. Relever phase, SHA, région, version, base, les deux hôtes, identité du projet, absence de données et compteurs. Faire correspondre une référence approuvée indépendamment aux deux hôtes. Le lanceur A ne sert pas au passage. La configuration du runtime candidat actuel épingle l’hôte A. Un montage local isolé du candidat B doit recevoir l’empreinte approuvée du nouveau projet et démontrer ses refus avant toute connexion B. Les gardes du runtime existant demeurent strictes.
2. Préparer `fr_recette_migration` pour la DDL directe, `fr_recette_service` pour l’authentification, `fr_recette_preparation` pour les dossiers temporaires et `fr_recette_alertes` pour la file technique à transport fictif. Vérifier `CONNECT`, les attributs de rôle, l’absence d’appartenances héritées et les interdictions de délégation. Fermer les droits publics sur la base de test et préparer le schéma vide `app_auth`, propriété du rôle migration. Avant 001, le rôle migration ne doit avoir aucun droit CREATE hors de `app_auth`.
3. Exécuter 001, vérifier la structure, puis exécuter 002 et 003 sur la seule cible B. Exercer `db/controles/lot04_auth.sql` et, en rôle service, `db/controles/lot04_refus_service.sql`. Ce dernier teste des requêtes sur des ensembles vides, admet uniquement les refus attendus `42501` et annule sa transaction. Exécuter ce contrôle de matrice initiale avant 006, qui ajoute une permission colonne à la preuve de réauthentification.
4. Créer `app_preparation` juste avant 004, appliquer 004, 005 et 006, puis créer `app_alertes` juste avant 007. Chaque fichier doit s’arrêter à la première erreur et conserver sa transaction. Vérifier `MATRICE_NEON_B_OK` avec `db/controles/qualification-neon-b.sql`, en lecture seule. La matrice vérifie séparément les droits de base, les appartenances aux rôles, les schémas, les tables, les colonnes et les droits PUBLIC.
5. Traiter `db/propositions/admin-plus.sql` et `db/propositions/journal-comptes.sql` uniquement après validation nominative. Vérifier le propriétaire non connectable, les droits temporaires stricts de l’opérateur et les protections du canal direct. Si les garanties de journalisation des paramètres ne sont pas démontrables sur le service géré, laisser ce parcours fermé et consigner le blocage. Ne jamais desserrer ces conditions pour poursuivre le scénario de secours.

| SQL proposé | SHA-256, texte UTF-8 normalisé en LF |
| --- | --- |
| `001_app_auth.sql` | `f0a238ca2c18b068f64e4d180c0f47059a7d938838da2bc03e143209d4bd0028` |
| `002_app_auth_integrite.sql` | `37bec08b1e604a4c11d4c3683de8f1ed28dbb02ed555888b6e7c4b042ebde758` |
| `003_app_auth_securite.sql` | `f41ccbb703cc8027a914c55110fff8169892c6cbb4df959b65c03bfac8351e13` |
| `004_preparations_documentaires.sql` | `e37227218d60db5f806d6653ac5c2d0917c3bcd8773f4fc1a19a0c4c7c41413e` |
| `005_codes_activation.sql` | `68a5c29c7b501af86423bfd09e52968e992534f62f83358ccd28419f264711a8` |
| `006_preuve_reauthentification.sql` | `42ed4457a62ea72423414ae3f555cf1a6f248b0ae47737678966ea4803f153e2` |
| `007_alertes_techniques.sql` | `24a194a6899da915bb747e9d0b2d6bbfaf8d5af3e37db06152b940223db19b3d` |
| `qualification-neon-b.sql` (contrôle) | `af6ee3969efd5a472a63316715ecb1d935bbd008b7cd56b0d5d94d125c28cd52` |

### Parcours de qualification

Attribuer un identifiant synthétique à la fenêtre et inventorier les UUID des comptes de test avant les opérations. Utiliser exclusivement des personnes et adresses fictives. Garder les URI dans le processus concerné et les clés de test hors des preuves. La qualification ne requiert ni service mail ni Blob réel.

| Parcours | Critère |
| --- | --- |
| Pilote et résolution | TLS vérifié et SCRAM-PLUS strict en direct et pooler. Démarrer avec `prepare: false`. Vérifier sur chaque nouvelle connexion et transaction la résolution de `app_auth` nécessaire à Better Auth. Si le pooler change de contexte ou que le schéma ne peut pas être fixé avec les protections prévues, arrêter le passage concerné. |
| Better Auth | Identifiant local, invitation à code court avec rotation et expiration, activation unique, connexion refusée, changement de mot de passe, désactivation et invalidation effective des sessions. Contrôler expiration et réponses HTTP sans secrets. |
| Permissions | Un compte fictif par profil. Contrôler les droits de compte côté serveur et les refus croisés entre service, préparation et alertes. Vérifier le journal et l’ancrage Admin+ uniquement avec le DDL autorisé pour ces parcours. |
| TOTP et secours | Tester enrôlement, refus, limites, réauthentification et révocation. Avec l’autorisation Admin+, concurrencer une authentification, un défi, une session ou un enrôlement avec le secours. Une preuve antérieure ne doit plus donner de droits. Un retour de COMMIT incertain se réconcilie par la même référence technique. |
| Concurrence et reprise | Tester transactions simultanées, rollback, protocole pooler et reconnexions. Une connexion dont l’annulation échoue doit être écartée. Tester l’expiration et l’isolation des préparations, les reprises idempotentes et l’absence d’envoi réel de la file technique. |
| Invariants publics | Site public indépendant du runtime Neon, neuf PDF et règles d’alias vérifiés. Garder la référence publique et les candidats locaux existants. |

Sur PostgreSQL 18 jetable, les migrations 001 à 007 et les refus SQL du rôle service ont passé. La matrice a rejeté trois écarts injectés séparément : lecture d’une colonne du journal, accès interschéma et appartenance à un rôle de service distinct. Le parcours d’invitation HTTP a passé avec Better Auth et le dialecte Postgres.js/Kysely candidat. Les tests de réauthentification, de persistance des préparations et d’alertes avec transport fictif sont également passés. La preuve en environnement géré reste à collecter en B.

### Nettoyage et arrêt

Le palier B utilise un projet dédié, car les parcours Better Auth et les tâches de test peuvent valider plusieurs transactions sur plusieurs connexions. Un rollback global ne garantit donc pas leur effacement. Avant la clôture, inventorier les seules lignes de recette par leurs identifiants synthétiques et consigner les comptages, le SHA, les refus et les écarts. Ne pas supprimer à l’aveugle des lignes à partir d’un préfixe large. Fermer les runtimes et les pools, désactiver ou révoquer les rôles et mots de passe temporaires et retirer les clés du processus. Avec l’autorisation de démontage, supprimer le seul projet B et contrôler dans la Console le retrait des endpoints et l’absence de dépense. Neon documente une possibilité de récupération du projet dans les sept jours, d’où la révocation préalable des accès. [Retrait et récupération d’un projet Neon](https://neon.com/docs/manage/projects#delete-a-project)

Arrêter au premier écart de cible, de certificat, de SCRAM-PLUS, de schéma, de droit, de révocation, de périmètre synthétique ou de taille de l’enveloppe. Si le projet ne peut pas être retiré, maintenir les accès révoqués, relever l’identifiant et le statut et laisser la qualification ouverte. N’utiliser ni A ni la production comme solution de repli.

### Préparation historique du palier A

1. Dans Neon, ouvrir le projet de recette, puis vérifier la branche, la base, la version, la région et le rôle de service. Relever les hôtes dans les variantes direct et pooler du panneau de connexion. Comparer les noms à la cible épinglée et à sa variante dédiée. Garder les mots de passe et les URI complètes hors de la conversation et des commandes conservées.
2. Le verrou du prototype fixe Postgres.js 4.3.0, Kysely 0.29.9 et `kysely-postgres-js` 5.1.0. Les essais Better Auth utilisent l’installation 1.7.29 du répertoire d’intégration voisin. Les scripts, le manifeste et le verrou sont recopiés hors Git dans `D:/Marie/FamillesRurales-reprise-locale/prevol-neon-a-sources`. Pour reconstruire, recréer un répertoire `scram` voisin d’un répertoire `integration` au verrou Better Auth attendu, restaurer les dépendances exactes depuis le cache npm avec `npm ci --offline` dans le prototype isolé, puis recréer uniquement le certificat synthétique et sa clé de boucle locale. Ces deux fichiers et les accès de recette ne font pas partie de la copie des sources.
3. Le certificat de l’ancien prototype avait expiré. Le prévol a été rejoué dans `scram-prevol-validation-ui` avec un certificat synthétique SAN `127.0.0.1`, valable jusqu’au 15 décembre 2026 à 15 h 58 à Paris. Les refus sans PLUS, signature invalide et certificat non approuvé ont eu lieu avec zéro requête. Le nominal, le dialecte officiel, la concurrence et les trois tests Better Auth sont passés.
4. Signer le périmètre exact décrit ci-dessus. Mettre ensuite les deux URI dans l’environnement temporaire du processus avec `sslmode=verify-full` et `channel_binding=require`. Utiliser le prévol local du lanceur révisé. Le mode connecté exige une nouvelle autorisation. Vérifier la fermeture des connexions et le résultat de la relecture depuis une connexion fraîche, puis retirer les accès temporaires. La migration 001 déjà appliquée est préservée.
