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

Exécuter `node scripts/recette/preparer-environnement-qualification.mjs` avant la suite de qualification Windows. Préparer d’abord le `node_modules` du worktree avec les versions verrouillées. Cette commande vérifie l’empreinte des trois modules et du verrou historique livré, puis complète uniquement les éléments absents du cache temporaire. Voir le [rapport de préparation](RAPPORT-VERCEL-CLI-ET-PREPARATION.md#préparation-reproductible-de-la-qualification-locale).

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

### Cible attestée depuis le tableau de bord

Projet temporaire `familles-rurales-neon-b` (`odd-king-71032936`), branche par défaut renommée `qualification`, base `neondb`, PostgreSQL 18, AWS Europe Central 1 (Francfort), offre Free, rôle initial `neondb_owner`. Better Auth intégré à Neon est désactivé. Les deux hôtes relevés indépendamment sont épinglés dans le prévol et le montage isolé B.

- Direct : `ep-withered-pond-bg8a88d0.c-9.eu-central-1.aws.neon.tech`
- Pooler : `ep-withered-pond-bg8a88d0-pooler.c-9.eu-central-1.aws.neon.tech`

| Accord | Périmètre |
| --- | --- |
| Provisionnement | Projet créé manuellement. Relever les compteurs Free et la date de retrait à l’ouverture de la fenêtre. |
| Amorçage | Clos. La responsable a obtenu `PASSAGE OK` sur le direct. Quatre rôles sans mot de passe ni appartenance de groupe et un premier schéma vide. |
| Migrations | Lot 001–003 en direct avec le rôle migration, contrôle service, puis création des schémas complémentaires avec l’autorité et lot 004–007 en direct. |
| Qualification | Connexions directes et pooler, lectures et écritures synthétiques cantonnées à B. DDL Admin+ et journal et leurs parcours restent soumis à deux validations distinctes. |
| Retrait | Arrêter les runtimes, révoquer les accès temporaires, supprimer le seul projet B identifié et vérifier son retrait sur accord distinct. |

Le rôle migration possède les trois schémas applicatifs. Le rôle service ne reçoit que les droits d’authentification, le rôle préparation ceux des dossiers temporaires, le rôle alertes ceux de la file technique à transport fictif. L’accès migration et celui de l’autorité ne sont jamais injectés dans le runtime. Les rôles sont créés par SQL pour éviter l’appartenance `neon_superuser` attribuée normalement aux rôles créés via la console ou l’API. L’autorité dispose d’une appartenance au rôle migration avec `SET` et sans héritage pour transférer la propriété des schémas. La retirer au retrait du projet, ou après la création des schémas si aucune réparation autorisée n’en dépend. [Rôles Neon](https://neon.com/docs/manage/roles) · [GRANT PostgreSQL 18](https://www.postgresql.org/docs/18/sql-grant.html)

### Prévol hors réseau et ordre d’exécution proposé

Depuis CMD, l’inventaire vérifie les douze fichiers épinglés sans demander d’accès.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-neon-b.ps1" -Etape inventaire
```

Le même lanceur offre les étapes locales `autorite`, `migration`, `service`, `preparation` et `alertes`. Pour une invite masquée depuis CMD, coller l’URI brute **par clic droit**. Ctrl+V a introduit U+0016 lors du palier A. Le lanceur ne retire aucun caractère. Il ne transmet l’URI que dans l’environnement temporaire du processus enfant. Le diagnostic peut indiquer la position et le point Unicode d’un caractère interdit, sans reproduire la saisie. Les deux paramètres obligatoires sont `sslmode=verify-full` et `channel_binding=require`. La sortie valide se termine par `NEON_B LOCAL PREFLIGHT TERMINE_SANS_CONNEXION`. Ces étapes restent hors réseau. Le commutateur `-AmorcageConnecte` est réservé à la fenêtre distincte détaillée ci-dessous.

1. Après accord, ouvrir une fenêtre B dédiée. Relever les identifiants projet, branche et compute, confirmer les hôtes dans le tableau de bord, vérifier les douze SHA, puis contrôler en lecture seule par connexion directe le certificat, le nom d’hôte, SCRAM-PLUS, la version, la base, le rôle de session et l’absence de données ou de rôles préexistants. La marque de session `fr.neon_b_projet_atteste` ne vaut que comme garde-fou SQL après ce prévol et doit être positionnée sur la même session que le fichier d’autorité.
2. Exécuter `neon-b-amorcage.sql` avec l’autorité directe. Vérifier `CONNECT`, les attributs de rôle, l’absence d’héritage et de délégation pour les rôles applicatifs, et le propriétaire du seul schéma `app_auth`. Les fichiers SQL ne portent aucun mot de passe. La remise temporaire des quatre accès doit employer une invite masquée sans valeur dans la commande ou le journal. Fermer le processus d’autorité avant les parcours applicatifs.
3. En rôle migration direct, exécuter 001 puis vérifier les objets avant 002 et 003. Exécuter `db/controles/lot04_auth.sql`, puis `db/controles/lot04_refus_service.sql` en rôle service. Le contrôle service accepte les seuls refus `42501`, cible des ensembles vides et annule sa transaction. Il précède 006, qui ajoute une permission pour la réauthentification.
4. Sur une session d’autorité directe de nouveau attestée, utiliser `neon-b-schemas-qualification.sql` pour créer `app_preparation` et `app_alertes` sous propriété migration. Appliquer 004, 005, 006 et 007 en rôle migration, dans cet ordre. Chaque fichier conserve sa transaction et s’arrête à la première erreur. En cas de retour de COMMIT incertain, examiner le catalogue depuis une session fraîche avant tout rejeu. Exiger `MATRICE_NEON_B_OK` avant tout test applicatif.
5. Les validations de `db/propositions/admin-plus.sql` et de `db/propositions/journal-comptes.sql` restent distinctes. L’amorçage ne crée aucun des rôles associés. Le secours exige d’abord la vérification des propriétaires, privilèges et garanties de journalisation sur le canal direct.

| SQL proposé | SHA-256, texte UTF-8 normalisé en LF |
| --- | --- |
| `neon-b-amorcage.sql` (autorité) | `bde28132fbb25e6324e9476f8c1ab7a90bfcb22cebadcfd8ad5f67ba247d03e0` |
| `neon-b-schemas-qualification.sql` (autorité) | `2fbea0bc4bfc980298dfce1ab3de3f8e5ba7fddc84bde00c84d8b1f855fd7a2c` |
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
| Restauration | Inventorier les identifiants synthétiques et effectuer une restauration uniquement vers une cible jetable explicitement autorisée. Rejouer les permissions et vérifier que comptes désactivés et sessions révoquées restent inutilisables, et que les notifications déjà traitées ne sont pas remises. |
| Invariants publics | Site public indépendant du runtime Neon, neuf PDF et règles d’alias vérifiés. Garder la référence publique et les candidats locaux existants. |

Sur PostgreSQL 18 jetable, les migrations 001 à 007 et les refus SQL du rôle service ont passé. La matrice a rejeté trois écarts injectés séparément : lecture d’une colonne du journal, accès interschéma et appartenance à un rôle de service distinct. Le parcours d’invitation HTTP a passé avec Better Auth et le dialecte Postgres.js/Kysely candidat. Les tests de réauthentification, de persistance des préparations et d’alertes avec transport fictif sont également passés. La preuve en environnement géré reste à collecter en B.

### Vérifications du montage épinglé, 13 décembre 2026

- Depuis CMD, le lanceur d’inventaire a confirmé les douze empreintes et s’est arrêté avant toute connexion. La suite de 186 tests hors fournisseurs a réussi, dont huit contrôles supplémentaires comptés par Node. Elle couvre notamment l’injection de U+0016 dans la saisie masquée simulée, le rejet des mauvais hôtes et rôles, la modification d’un SQL épinglé et le refus d’un mode connecté.
- Le conteneur PostgreSQL 18 jetable a confirmé le refus sans marque d’attestation, l’amorçage sous une autorité non superutilisatrice, 001–003 et les contrôles de droits initiaux. En lecture seule, l’autorité retrouve les trois objets attendus via le catalogue tout en restant dépourvue de `USAGE` sur `app_auth`. La revue automatique a bloqué le rejeu de la création des schémas complémentaires, de 004–007 et du provisionnement des mots de passe fictifs. Les validations antérieures de 004–007 demeurent des preuves du montage antérieur. Le nouveau parcours de bout en bout et la restauration restent à qualifier.
- ESLint, compilation, intégrité des neuf PDF, exclusion du repli SPA pour les routes API et comparaison Chrome avec la référence publique ont réussi. Les sept candidats locaux répondent toujours.

### Rejeu local complet et restauration, 13 décembre 2026

Le refus automatique du premier rejeu concernait les DDL et le provisionnement des rôles. Après autorisation explicite, le rejeu a été accepté sur une nouvelle instance jetable, avec une image déjà en cache, sans téléchargement. Les deux instances utilisées sont liées uniquement à `127.0.0.1`.

- PostgreSQL 18.7. Refus attendu sans marque d’attestation. En base neuve, l’autorité non superutilisatrice a effectué l’amorçage. Les migrations 001–003, les droits initiaux, les schémas complémentaires et les migrations 004–007 ont passé dans l’ordre prévu. Résultat final `MATRICE_NEON_B_OK`. Le DDL Admin+ et le journal additionnel ne sont pas inclus.
- Les neuf tests PostgreSQL ont passé sur le montage. Le parcours HTTP enrichi a aussi passé avec les deux dialectes. Rejeu du jeton de récupération refusé, deux désactivations concurrentes (200/409), ancienne session révoquée et reconnexion refusée. Le banc exerce Better Auth 1.7.29, Postgres.js 4.3.0 et le dialecte Kysely 5.1.0. Il redirige explicitement le dialecte vers la boucle locale sans TLS. La négociation TLS/PLUS B et le pooler géré restent à éprouver.
- Sauvegarde `pg_dump -Fc --create` de la base synthétique et export des rôles `pg_dumpall --roles-only --no-role-passwords`, restaurés avec arrêt à la première erreur dans une seconde instance vide. Le rôle interne `postgres` existe déjà dans l’image et a été exclu de la création. Le SHA-256 des deux exports SQL générés avec la même clé de restriction est identique. La matrice restaurée est passée avant la réémission des mots de passe fictifs. Le `search_path` du rôle service, les refus de prise de rôle, le refus de connexion des comptes désactivés et l’absence de leurs sessions ont été vérifiés. La préparation conserve sa révision et ses octets. La remise déjà traitée n’est pas remise en file et le faux transport reste inutilisé. Les deux fichiers d’échange temporaires ont été retirés. Cette preuve couvre le montage PostgreSQL, indépendamment de Blob et de la sauvegarde gérée par Neon.
- Secours et maintenance. Les tests de cible indépendante, concurrence de l’amorçage Admin+, rollback, code consommable une fois, TOTP avant accès à la maintenance et lecture V3 de secours ont passé. Les observations Blob proviennent de doubles avec le SDK installé. Aucun transport mail réel.

Pour rejouer les parcours, utiliser les fichiers `tests/integration/verification-{activation,reauth,preparations,alertes-techniques}-postgres.mjs`, avec `FR_DIALECTE_POSTGRES_JS_LOCAL=1`, le port local dans `FR_PREPARATIONS_PG_PORT` et les deux variables de fixtures `FR_PREPARATIONS_PG_FIXTURE` et `FR_PG_AUDIT_LOCAL_FIXTURE`. Lancer la matrice avant les données de test et après restauration. Les 186 tests hors fournisseurs, ESLint, Vite, les neuf PDF et la comparaison Chrome de la référence publique ont aussi passé.

### Procédure historique d’amorçage direct

La responsable a autorisé un passage direct unique, avec le seul SQL d’amorçage. Le projet et la branche sont attestés depuis le tableau de bord. Le lanceur vérifie l’hôte et le rôle de l’URI, puis la base, la version, l’autorité et la vacuité côté PostgreSQL. Il ne consulte pas l’API du fournisseur.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-neon-b.ps1" -AmorcageConnecte
```

1. Depuis le tableau de bord du seul projet B, relever les compteurs au départ et copier l’URI PostgreSQL **directe** de `neondb_owner`, avec `sslmode=verify-full&channel_binding=require`. La saisie se fait une fois, par **clic droit** à l’invite masquée. Coller l’URI brute, sans commande `psql`, guillemets ni espace. Aucun secret ne transite par la conversation ou par les arguments du processus.
2. Le lanceur vérifie les deux scripts, le SQL d’amorçage et les fichiers installés de Postgres.js 4.3.0 avant la saisie. Dans le processus connecté, l’empreinte SQL est vérifiée sur le texte effectivement exécuté. L’hôte direct épinglé et son certificat sont vérifiés par le pilote, avec signature serveur SCRAM-PLUS obligatoire. La vue TLS du serveur PostgreSQL ne sert pas de preuve côté client pour ce passage.
3. Une seule connexion réservée. Le lanceur exige le rôle initial propriétaire, une base vide et les privilèges initiaux nécessaires. Il acquiert un verrou transactionnel et couvre avec une seule transaction le SQL épinglé et la matrice. L’autorité ne remet aucun mot de passe aux quatre nouveaux rôles. Le contrôle final exige les quatre rôles sans privilèges excessifs ni appartenance à un groupe, le seul schéma `app_auth` vide, les droits PUBLIC attendus et le `search_path` du rôle service. La matrice doit passer avant et après le COMMIT.
4. Le seul verdict de réussite est `NEON_B DIRECT PASSAGE OK`, précédé de `COMMIT OK` et de `MATRICE_APRES_COMMIT OK`. Conserver uniquement les lignes `NEON_B DIRECT` et, s’il y a lieu, `NEON_B LANCEUR`. En cas de refus, de délai, de confirmation perdue ou de contrôle final incomplet, arrêter et transmettre ces lignes. Une réconciliation en lecture seule devra être autorisée pour un état incertain. Aucun rejeu automatique ou retrait de rôle. Les connexions pooler, les migrations, les parcours Better Auth, Admin+ et le journal additionnel sont hors périmètre.

La transaction du lanceur et sa matrice ont réussi sur PostgreSQL 18 jetable via Postgres.js 4.3.0. Le lancement sur une configuration en lecture seule et le rejeu après succès ont tous deux été refusés avant le SQL d’amorçage. Le banc TLS local du pilote a de nouveau bloqué toute requête en cas d’absence de PLUS, de signature serveur invalide ou de certificat non approuvé. Les essais CMD et les doubles vérifient les refus avant connexion, l’annulation de la matrice et la perte du retour de COMMIT. Cette validation ne vaut pas preuve de la négociation sur Neon B. [Rôles Neon](https://neon.com/docs/manage/roles) · [Sécurité des connexions Neon](https://neon.com/docs/connect/connect-securely)

### Preuve distante et clôture de l’amorçage

Le passage opérateur sur `familles-rurales-neon-b` (`odd-king-71032936`), branche `qualification`, a réussi. Le tableau de bord était réglé sur la connexion directe, avec **Connection pooling désactivé**, selon la confirmation de la responsable. Le journal reçu atteste le prévol du client et le résultat des contrôles SQL.

```text
NEON_B DIRECT EMPREINTES OK_HORS_RESEAU
NEON_B DIRECT EMPREINTES OK
NEON_B DIRECT PREFLIGHT_URI OK
NEON_B DIRECT CONNEXION_TLS_PLUS OK
NEON_B DIRECT CIBLE_VACUITE_DROITS OK
NEON_B DIRECT AMORCAGE_SQL OK_DANS_TRANSACTION
NEON_B DIRECT MATRICE OK_DANS_TRANSACTION
NEON_B DIRECT COMMIT OK
NEON_B DIRECT MATRICE_APRES_COMMIT OK
NEON_B DIRECT PASSAGE OK
```

La connexion `neondb_owner` directe avec TLS vérifié et SCRAM-PLUS, et la création transactionnelle de `app_auth` vide et des quatre rôles sans mot de passe, sont validées dans ce périmètre. La matrice après COMMIT confirme l’état enregistré. Les migrations, les accès des rôles créés et le pooler restent à qualifier. L’amorçage est clos et son lanceur ne doit plus être exécuté sur B.

### Fenêtre autorisée du 14 décembre 2026, accès et migrations

Cible unique `familles-rurales-neon-b` (`odd-king-71032936`), branche `qualification`, base `neondb`, PostgreSQL 18 et hôte direct épinglé. Seuls `fr_recette_migration` et `fr_recette_service` sont provisionnés. Préserver les deux autres rôles pour la fenêtre applicative. La procédure réserve des sessions distinctes par rôle et tient un verrou d’autorité pendant chaque passage.

#### 1. Terminal CMD, bloquer les rôles et établir les valeurs jetables

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-migrations-neon-b.ps1" -Etape Initialiser
```

Le prévol contrôle les scripts, le pilote local Postgres.js et les treize SQL épinglés. La seule invite attendue demande l’URI brute directe de `neondb_owner`, issue du projet et de la branche ci-dessus, avec `sslmode=verify-full&channel_binding=require`. Dans CMD, coller **par clic droit** à l’invite masquée. Ne saisir ni commande `psql`, ni guillemets, ni espace ajouté. Ctrl+V peut introduire U+0016. Les URI restent dans la mémoire des processus dédiés.

L’amorçage existant doit être conforme avant toute mutation. Le lanceur place les deux rôles en `NOLOGIN`, confirme et relit le COMMIT, puis vérifie de nouveau leur état avant d’attribuer deux valeurs distinctes issues d’une source cryptographique. Seules ces valeurs jetables passent en SQL. Elles peuvent subsister dans les traces du fournisseur et restent inutilisables tant que les rôles sont bloqués. La dernière relecture doit confirmer `NOLOGIN PERSISTE`, puis le lanceur doit afficher `PASSAGE ROTATION_CONSOLE_ATTENDUE`. Arrêter et transmettre uniquement les lignes `NEON_B` avant la suite.

#### 2. Console Neon, remplacer les deux valeurs

Après confirmation du premier passage, ouvrir **ce seul projet**, sélectionner `qualification`, puis **Postgres database → Roles**. Utiliser **Reset password** successivement sur les deux rôles existants. La console génère les deux valeurs définitives. Vérifier une confirmation explicite pour chacun. La documentation Neon indique que cette opération préserve `NOLOGIN`. L’exécution suivante le vérifiera dans PostgreSQL avant toute réactivation. En cas d’incertitude ou d’attribut modifié, arrêter et laisser les rôles bloqués. Garder les accès hors de la conversation, des copies d’écran, des fichiers versionnés et des commandes. [Premier mot de passe et conservation de NOLOGIN](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql)

#### 3. Terminal CMD, valider les accès et migrer

Résultat opérateur reçu le 14 décembre 2026. Le premier passage a retourné `NOLOGIN PERSISTE`, `VALEURS_JETABLES COMMIT_OK` et `PASSAGE ROTATION_CONSOLE_ATTENDUE`. La responsable confirme les deux rotations pour `fr_recette_migration` et `fr_recette_service` depuis la console Neon, sur `familles-rurales-neon-b` / `qualification`, avec pooling désactivé. La preuve SQL du maintien en `NOLOGIN` après rotation reste le premier contrôle du second passage.

Un essai CMD hors réseau a validé l’ordre des trois invites masquées. Une URI pooler fournie à la troisième invite a été refusée avant toute connexion et aucun COMMIT n’a été tenté.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-migrations-neon-b.ps1" -Etape Migrer -RotationsConfirmees
```

Les trois invites masquées prennent successivement les URI directes de `neondb_owner`, `fr_recette_migration`, puis `fr_recette_service`. Les deux dernières utilisent les valeurs générées par Neon. Toutes imposent `sslmode=verify-full&channel_binding=require`. Conserver **Connection pooling désactivé**. Le commutateur atteste les deux rotations opérateur. Le lanceur vérifie `NOLOGIN` sur les deux rôles, valide leur réactivation, puis vérifie les deux accès et le contrôle avant 001. Si un accès échoue avant toute migration, il remet les rôles en `NOLOGIN` et relit l’état, si le canal d’autorité le permet.

Ensuite, le lanceur applique 001, vérifie la structure, applique 002 et 003, exige la matrice intermédiaire et les refus du rôle service, crée seulement les deux schémas complémentaires puis applique 004–007. Chaque fichier DDL a son propre COMMIT contrôlé. La matrice doit réussir avant et après le renouvellement de la connexion migration. Le verdict attendu est `PASSAGE OK`, précédé de `ETAT_PERSISTE OK_CONNEXION_FRAICHE`. Sur refus, délai ou retour de COMMIT incertain, s’arrêter et reporter les lignes `NEON_B`, notamment le dernier COMMIT confirmé. Un état incertain devra être réconcilié en lecture seule sur accord séparé. Aucun rejeu automatique.

Le 14 décembre, PostgreSQL 18 local a confirmé le passage en `NOLOGIN`, le blocage des rôles si l’accès service est refusé, les COMMIT 001–007, les refus intermédiaires et la matrice relue depuis une nouvelle connexion. La rotation console a été simulée avec des identifiants fictifs. Cette validation préalable a été réalisée hors réseau. Pooler, parcours applicatifs, DDL Admin+, journal additionnel, restauration gérée et retrait restent hors de cette fenêtre.

Le contrôle `neon-b-avant-001.sql` a pour SHA-256 UTF-8 normalisé en LF `4cbe2bf12d184b26cf33c92183a824160b6f0724b29afc03915ca9790c4dab1b`. Sur PostgreSQL 18 local, il a accepté l’état issu de l’amorçage, refusé un droit `CREATE` excessif sur `public` et refusé un schéma déjà migré. L’inventaire d’origine des douze fichiers est valide et ses empreintes sont inchangées. [Rôles Neon et premier mot de passe](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql)

### Migrations distantes clôturées, 14 décembre 2026

Le résultat opérateur confirme la réactivation des deux rôles et les deux connexions directes sous TLS vérifié et SCRAM-PLUS. Le journal reçu atteste les étapes suivantes.

```text
ACTIVATION COMMIT_OK
TLS_PLUS_FR_RECETTE_MIGRATION OK
TLS_PLUS_FR_RECETTE_SERVICE OK
001 COMMIT_OK
STRUCTURE_001 OK
002 COMMIT_OK
003 COMMIT_OK
MATRICE_003 OK
REFUS_SERVICE_003 OK
SCHEMAS_COMPLEMENTAIRES COMMIT_OK
004 COMMIT_OK
005 COMMIT_OK
006 COMMIT_OK
007 COMMIT_OK
MATRICE_007 OK
ETAT_PERSISTE OK_CONNEXION_FRAICHE
PASSAGE OK
```

Le contrôle après reconnexion confirme l’état persisté de la matrice. Clore l’amorçage, l’initialisation et les migrations. Aucun de ces passages ne doit être rejoué. Cette preuve couvre le canal direct et le schéma, y compris les refus de permissions prévus. La qualification du pooler et les parcours Better Auth avec écritures restent à réaliser.

### Fenêtre suivante proposée, pooler et authentification

Proposer un seul créneau opérateur et une seule autorisation bornée sur B. Les URI directes et pooler du rôle service existant sont mises à disposition à deux invites masquées. L’accès direct de `fr_recette_migration` ne sert qu’au constat ciblé et au nettoyage autorisé, dans un processus distinct du runtime. Aucun premier accès ni rotation pour les rôles déjà actifs. L’autorité `neondb_owner` n’intervient pas dans ce bloc. Aucune URI dans les échanges, les arguments du processus ou les journaux.

| Jalon | Opérations proposées et preuve |
| --- | --- |
| Prévol direct et pooler | Confirmer projet/branche, base et les deux hôtes épinglés depuis le tableau de bord. Valider les URI ensemble avant toute connexion. Utiliser Postgres.js 4.3.0 avec TLS `verify-full` et SCRAM-PLUS obligatoire, `prepare: false`. Vérifier deux connexions fraîches par transport, les permissions et la résolution non qualifiée de `app_auth.verification` sans injecter de `search_path`. Vérifier le backend dans chaque transaction en lecture seule et son annulation. Aucun passage applicatif si un transport échoue. |
| Parcours Better Auth | Deux comptes synthétiques au maximum, un `ADMIN` direction initial et un `MANAGER`. Identifier la campagne et ses comptes par UUID et identifiants synthétiques. Le banc exécute les requêtes HTTP en mémoire avec Better Auth et Kysely, et aucun serveur public. Répartir invitation, rotation, activation unique, connexion, réauthentification, récupération, désactivation concurrente et révocation entre les deux transports. Comparer les lectures par l’autre transport après COMMIT. Exiger les refus interprofils, l’absence d’ancienne session utilisable et l’absence de rejeu des codes. Le test utilise un compte de direction et conserve le DDL Admin+ hors périmètre. Réserver les deux identifiants exacts avant les appels. Si une réponse de création se perd, rapprocher l’UUID depuis l’identifiant exact avant tout rejeu ou nettoyage. |
| Constat et nettoyage | Le rôle service ne peut pas supprimer les comptes. Autoriser une transaction de nettoyage dédiée en rôle migration propriétaire, avec inventaire des deux UUID, des références d’invitation, des sessions et des clés de compteurs dérivées par le banc. Vérifier les dépendances avant toute suppression. Borner chaque opération aux fixtures recensées, y compris les seules lignes d’audit synthétiques qui les référencent. Vérifier l’absence résiduelle en connexion fraîche et conserver uniquement les comptages expurgés. Si une dépendance n’est pas attribuable ou un COMMIT reste incertain, arrêter et soumettre la réconciliation. Aucun nettoyage global, aucune réapplication de migration. |

Le banc de prévol en lecture seule est préparé. Trois tests avec doubles vérifient le refus de la mauvaise paire, les reconnexions, la résolution de schéma, les droits et la stabilité du backend dans chaque transaction. Sur PostgreSQL 18 jetable, les mêmes requêtes ont réussi via la boucle locale et le banc a refusé un `search_path` incorrect. Les deux transports ont été redirigés vers cette instance pour ce test SQL. Avant la fenêtre d’écriture, sceller et éprouver localement le lanceur de campagne et le nettoyage exact. Les tests PostgreSQL locaux existants restent des références de comportement. Certains utilisent le rôle `postgres`, un transport forcé vers la boucle locale ou une table de test temporaire. Ils ne constituent pas une commande de recette connectée.

Les préparations documentaires et la file d’alertes techniques nécessitent encore l’activation de leurs deux rôles et une autorisation distincte pour les écritures. Les regrouper lors d’un créneau ultérieur si le noyau d’authentification est qualifié. Les tests mail restent sur transport fictif. Le DDL Admin+, le journal additionnel, la restauration gérée et le retrait du projet gardent leurs propres autorisations. Aucun accès aux autres projets, aucune Preview ni configuration Vercel.

Terminer la phase technique, intégrer les corrections métier convenues, puis livrer un candidat consolidé avec une base commune aux trois profils. La recette fonctionnelle commencera par Admin+. Le profil Bénévole est hors périmètre.

### Exécution opérateur autorisée, prévol et parcours Better Auth

Un seul passage depuis CMD pour Neon B. Garder la branche `qualification` et réserver le projet à cette campagne pendant le passage. Aucune autre session applicative ne doit écrire en parallèle.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-auth-neon-b.ps1" -ParcoursApprouve
```

L’inventaire vérifie les empreintes des fichiers utilisés, des SQL et des composants contrôlés. Les trois invites masquées prennent successivement `fr_recette_service` **direct**, `fr_recette_service` **pooler**, puis `fr_recette_migration` **direct**. Relever les variantes dans la console du même projet et sélectionner Connection pooling seulement pour la deuxième URI. Toutes exigent `sslmode=verify-full&channel_binding=require`. Dans CMD, coller l’URI brute par clic droit. Les secrets ne figurent ni dans les arguments, ni dans les résultats, ni dans un fichier de recette.

Le prévol contrôle les deux connexions et leur réouverture avant les écritures. Un processus privé et distinct, détenteur du seul accès migration, vérifie la matrice et exige que les treize tables `app_auth` soient vides. Le passage réserve deux identifiants synthétiques exacts. La référence `FIXTURES nb…` est émise avant le premier INSERT. Les requêtes Better Auth sont exécutées en mémoire et utilisent les deux transports. Le processus migration ne reçoit que l’inventaire exact nécessaire au nettoyage après fermeture des pools service.

Un succès exige `NETTOYAGE COMMIT_OK`, `ABSENCE OK_CONNEXION_FRAICHE` et `PASSAGE OK`. Un écart de parcours peut être suivi d'un nettoyage borné si les connexions service ont été fermées. Un résidu non attribuable entraîne l’annulation du nettoyage. En cas d’arrêt, ne pas relancer. Transmettre uniquement les lignes `NEON_B AUTH`. Un COMMIT incertain, un résidu inattendu ou une interruption avant collecte des clés exactes demandent une réconciliation sur autorisation distincte.

Sur PostgreSQL 18 jetable, les parcours ont réussi avec les transports redirigés vers la boucle locale. Le nettoyage a supprimé deux comptes et sept compteurs, et la nouvelle connexion a confirmé l’absence de résidu. Une ligne étrangère synthétique ajoutée après le prévol a provoqué l’annulation du nettoyage et a été préservée. CMD et le processus IPC ont refusé le pooler pour le rôle migration. La preuve du pooler Neon réel reste à collecter.

### Authentification et pooler clôturés, 14 décembre 2026

Le passage opérateur sur B a rendu les preuves suivantes.

```text
DIRECT SESSION_1 LECTURE_SEULE_OK
DIRECT SESSION_2 LECTURE_SEULE_OK
POOLER SESSION_1 LECTURE_SEULE_OK
POOLER SESSION_2 LECTURE_SEULE_OK
PREUVE_INITIALE MATRICE_ET_BASE_VIDE_OK
DIRECTION PERSISTANCE_INTER_TRANSPORT_OK
INVITATION ROTATION_ET_USAGE_UNIQUE_OK
RESTAURATION PERMISSIONS_REAUTHENTIFICATION_ET_REVOCATION_OK
RECUPERATION DESACTIVATION_ET_SESSION_REVOQUEE_OK
NETTOYAGE COMMIT_OK comptes=2 compteurs=7
ABSENCE OK_CONNEXION_FRAICHE
PASSAGE OK
```

La preuve porte sur Postgres.js et Better Auth dans le banc qualifié avec `prepare: false`, sur les deux transports. Le COMMIT du nettoyage et la lecture fraîche confirment l’absence des fixtures. Le libellé `RESTAURATION` désigne le profil Responsable restauration. La restauration d’une base reste à qualifier. Le passage d’authentification est clos et son lanceur ne doit plus être exécuté sur B.

### Qualifications techniques suivantes

Regrouper en priorité **préparations documentaires et alertes techniques** sur B. Les deux schémas sont présents et les rôles `fr_recette_preparation` et `fr_recette_alertes` existent sans mot de passe. Réemployer le protocole qualifié pour les accès, mais avec un lanceur borné à ces deux rôles et un accord explicite. Sous autorité directe, confirmer leur `NOLOGIN` avant d’établir les deux valeurs jetables, puis vérifier l’état après les rotations opérateur dans la console avant réactivation. Gérer les deux rotations en un seul passage console. Arrêter si un rôle a été réactivé en dehors de cette séquence.

| Bloc | Autorisation et preuve attendue |
| --- | --- |
| Préparations documentaires | Un dossier et une pièce synthétiques sur le seul schéma `app_preparation`, avec nonce, UUID et expiration bornée. Éprouver la prise en charge entre deux sessions, la révision, le refus interportée, la persistance des octets et le rattrapage, puis supprimer par la clé composée exacte. Vérifier depuis une connexion fraîche. Aucun Blob réel. |
| Alertes techniques | Deux remises synthétiques au maximum, mêmes bornes de projet et de rôles. Prouver la déduplication et la reprise avec transport fictif uniquement, y compris le cas de confirmation perdue. Identifier les lignes par leurs IDs calculés avant le passage, supprimer ces seules lignes et vérifier depuis une connexion fraîche. Aucune adresse réelle ni envoi. |
| Admin+ | Relire et faire approuver séparément le DDL et l’habilitation temporaire de l’opérateur. Utiliser uniquement le canal direct et une branche de test identifiée, jetable si l’ancrage persiste. Prouver les paramètres de journalisation sans envoyer de code, puis amorçage unique, secours, rejet du rejeu et échec concurrent des anciennes sessions. Réconcilier un résultat de COMMIT incertain en lecture seule par `operation_id`. Refermer l’opérateur en fin de fenêtre. |
| Journal additionnel | Faire approuver un DDL séparant création des rôles et droits sur les objets. Qualifier la fenêtre UTC de trois mois, la liste fermée d’événements, la lecture bornée et les refus d’accès à la table sous-jacente. Le service reste dépourvu de lecture du journal. Un branchement applicatif durable du lecteur ne relève pas de l’essai DDL. |
| Restauration gérée | Autoriser séparément le provisionnement et le retrait d’une branche jetable dérivée d’un point B sélectionné dans sa fenêtre de rétention. Comparer les inventaires et habilitations attendus, l’état de révocation et les remises déjà acquittées. Vérifier la marge Free et l’absence de ressource facturable avant création. Aucun retour arrière sur la branche `qualification`. |

#### Prérequis DDL observés localement

- **Admin+.** La proposition actuelle refuse toute appartenance au propriétaire des fonctions sauf celle du rôle migration. PostgreSQL 18 accorde automatiquement au créateur non superutilisateur `ADMIN TRUE, SET FALSE, INHERIT FALSE`. Le test reproduit `Contexte opérateur non conforme` avec `neondb_owner` comme créateur. Ce lien administratif est distinct de la délégation temporaire `SET` à la migration. Proposer une assertion limitée au créateur attendu et à ses options exactes, en excluant toute capacité `SET` ou `INHERIT` durable pour l’autorité et toute appartenance du runtime. Le créateur conserve la capacité administrative de se réattribuer un droit. Si la règle exige une séparation absolue vis-à-vis du créateur, ce schéma de provisionnement doit être arbitré avant application. Le connecteur exige les deux longueurs de journalisation des paramètres à zéro. Toute impossibilité de les attester sur le direct empêche d’envoyer un code. [Attributs de rôle PostgreSQL 18](https://www.postgresql.org/docs/18/role-attributes.html)
- **Journal.** Le test avec une autorité non superutilisatrice échoue sur `app_auth` avant la création de la vue. La proposition combine création des rôles, délégation par le propriétaire des tables et `SET ROLE`, alors que l’autorité B ne possède pas ces tables. Proposer que l’autorité crée les rôles et le schéma, que le rôle migration accorde les droits de colonnes qu’il possède et crée la vue via une délégation `SET` nominative et temporaire, puis que cette délégation soit retirée. Les vérifications finales doivent accepter seulement les liens administratifs de création attendus, jamais un droit de lecture du service. Le script de vérification existant suppose un exécutant capable de passer sous le lecteur puis sous le service. Pour B, séparer les preuves par rôle, maintenir les écritures de contrôle dans une transaction annulée et valider ce montage sur PostgreSQL 18 local avant la demande distante.

Admin+ et journal peuvent partager la même plage opérateur et une branche d’essai, **avec deux validations et deux points d’arrêt**. L’autorité ne mélange pas ces opérations avec l’activation des rôles documentaires. Une restauration utilise un autre endpoint épinglé, sans intégration applicative, et une lecture de contrôle indépendante. Les rôles d’une branche enfant sont recopiés au point retenu. Traiter ces accès comme présents et les désactiver ou les renouveler sur la cible avant tout essai. Utiliser un point postérieur à la révocation ou vérifier explicitement les preuves périmées, sans restaurer de session utilisable. Ne pas supprimer la branche source. La restauration logique locale déjà réussie reste une preuve distincte. [Branches Neon](https://neon.com/docs/manage/branches) · [Rôles et branches Neon](https://neon.com/docs/manage/roles)

**Fenêtre préparations et alertes autorisée.** Le lanceur suivant a été qualifié sur PostgreSQL 18 jetable. Les quatre connexions applicatives de l’essai local ont été redirigées vers la boucle locale. Les accès Neon restent à qualifier.

1. Depuis CMD, exécuter `powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-persistance-neon-b.ps1" -Etape Initialiser`. Saisir l’URI directe de `neondb_owner` sur B. Coller **par clic droit** à l’invite masquée. Le lanceur confirme les deux `NOLOGIN` avant de produire deux valeurs jetables distinctes. Attendre `NOLOGIN PERSISTE`, `VALEURS_JETABLES COMMIT_OK` et `PASSAGE ROTATION_CONSOLE_ATTENDUE`.
2. Dans la console du projet `familles-rurales-neon-b` et de la branche `qualification`, réinitialiser les mots de passe des deux rôles existants `fr_recette_preparation` et `fr_recette_alertes`. Regrouper les deux rotations et relever la réussite de chacune. Les valeurs d’initialisation peuvent subsister dans les traces fournisseur. Les rôles restent bloqués pendant ces rotations. Aucun accès ne figure dans les rapports ou les commandes.
3. Depuis CMD, exécuter `powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-qualification-technique\scripts\recette\lancer-persistance-neon-b.ps1" -Etape Parcours -RotationsConfirmees`. Les invites prennent, dans cet ordre, l’URI directe de `neondb_owner`, l’URI pooler de `fr_recette_preparation` et l’URI pooler de `fr_recette_alertes`. Chaque URI doit contenir `sslmode=verify-full&channel_binding=require`. La rotation confirmée dans la console est une attestation opérateur. Le lanceur vérifie lui-même les deux `NOLOGIN` avant réactivation. Il vérifie ensuite l’exclusivité de la campagne, les droits et la vacuité des schémas testés.
4. Le parcours écrit un dossier et une pièce binaires synthétiques, vérifie le rejeu, la portée, la révision, l’ordre et la reprise de l’original, puis vérifie la déduplication et la reprise de deux remises avec transport fictif. Il supprime uniquement la clé composée du dossier et les deux IDs de remise prévus. Le succès exige les deux COMMIT de nettoyage, `ABSENCE OK_CONNEXIONS_FRAICHES` et `PASSAGE OK`. En cas de refus, de délai ou de COMMIT incertain, s’arrêter et transmettre uniquement les lignes `NEON_B PERSISTANCE`. Le lanceur signale le dernier COMMIT confirmé et ne rejoue aucune mutation. La phase d’activation remet les deux rôles en `NOLOGIN` si la vérification d’un accès échoue avant les parcours et si le canal d’autorité reste certain.

La correction JSONB transmet les objets au pilote SQL pour `etat` et `finalisation`. Le premier essai Postgres.js a révélé le double encodage d’un texte JSON dans une colonne qui exige un objet. L’essai réel local de persistance et la non-régression ciblée avec `pg` ont réussi après correction.

#### Clôture opérateur des préparations et alertes

La responsable confirme la réussite intégrale du passage Neon B, les deux nettoyages validés, l’absence de résidu depuis des connexions fraîches et `PASSAGE OK`. La preuve couvre les préparations documentaires et la file technique avec transport fictif sur les rôles dédiés. Elle n’ouvre aucun droit d’envoi réel. Ne pas rejouer le lanceur. La restauration gérée, Admin+ et le journal additionnel gardent leurs propres autorisations.

#### Correctifs DDL locaux à valider séparément

Les scripts `admin-plus-autorite-neon-b.sql` et `journal-comptes-autorite-neon-b.sql` préparent chacun leurs deux rôles et leur schéma sous autorité distincte. Les DDL objet s’exécutent ensuite sous `fr_recette_migration`. Retirer sous autorité la délégation temporaire `SET` de la migration avant d’exécuter les contrôles finaux. PostgreSQL crée un lien administratif pour `neondb_owner` avec `SET FALSE` et `INHERIT FALSE`. Le contrôle le borne à ce rôle et aux seules options de création attendues. Pendant le DDL, le chemin de rôle indirect via migration existe. Après révocation, la matrice exige la disparition de ce chemin. Aucun accès supplémentaire n’est accordé au service. Les privilèges de rôle peuvent toujours être administrés par leur créateur qualifié.

Le rejeu local a confirmé les deux DDL, les refus d’accès directs, l’unicité et le rejeu du secours Admin+, ainsi que la fenêtre UTC du journal. Un droit injecté de prise du rôle propriétaire par le service et une lecture injectée de la vue du journal par le service ont chacun fait échouer leur matrice. Le contrôle Admin+ en environnement géré garde l’exigence d’attestation de la journalisation avant toute transmission de matériel technique. Toute application distante reste à autoriser.

#### DDL Admin+ et journal installés le 14 décembre 2026

Résultat transmis par l’opératrice sur `familles-rurales-neon-b`, branche `qualification`, en connexion directe. Les empreintes, le prévol des URI, TLS avec SCRAM-SHA-256-PLUS puis la matrice initiale sont passés. Pour chaque bloc, les COMMIT de l’autorité, du DDL et de la révocation de l’habilitation temporaire sont confirmés. Les deux matrices ont rendu `OK_CONNEXION_FRAICHE`. Le verdict est `PASSAGE DDL_ET_MATRICES_OK`. Étape d’installation clôturée. Les rôles fonctionnels restent à activer dans leur fenêtre dédiée. Aucun parcours opérateur, événement synthétique ni restauration n’a été exécuté pendant cette installation.

#### Restauration gérée sur une cible distincte

Créer seulement après accord une branche jetable dérivée de B. Ne pas déplacer la branche `qualification`. Relever dans la console le projet, la branche source, l’ID et l’hôte unique de la cible, la fenêtre de rétention, les quotas et l’heure de retrait. Épingler ce nouvel hôte dans une lanceuse propre à la cible. Les rôles copiés doivent être bloqués ou renouvelés sur la cible avant les essais. L’opération de restauration et le retrait des seules branches d’essai, y compris les branches de sauvegarde créées par le fournisseur, ont chacun leur accord séparé.

Dans cette cible, constituer seulement les preuves synthétiques nécessaires, puis marquer T0 **après** désactivation d’un compte, révocation d’une session et traitement d’une remise fictive. Relever les comptages, les droits, APP/DDL, les identifiants de fixtures et l’heure UTC. À T1, modifier uniquement un marqueur synthétique traçable, puis restaurer **la cible jetable** à T0. En connexion fraîche, contrôler le retour du marqueur, le maintien de la révocation, l’absence de renvoi et les droits des rôles. Arrêter si T0 sort de la fenêtre, si l’hôte diverge ou si le retrait n’est pas borné. Consigner ce résultat séparément de la restauration logique PostgreSQL déjà vérifiée. [Restauration et branches Neon](https://neon.com/docs/manage/branches)

La [séquence consolidée](QUALIFICATIONS-RESTANTES.md) décrit le prévol hors réseau et le lanceur commun aux deux DDL, éprouvés localement. Les qualifications connectées restent à terminer pendant la consolidation fonctionnelle locale. La recette fonctionnelle commencera par Admin+, vue par vue, après livraison du candidat persistant commun. Le profil Bénévole reste hors périmètre.

### Nettoyage et arrêt

Le palier B utilise un projet dédié, car les parcours Better Auth et les tâches de test peuvent valider plusieurs transactions sur plusieurs connexions. Un rollback global ne garantit donc pas leur effacement. Avant la clôture, inventorier les seules lignes de recette par leurs identifiants synthétiques et consigner les comptages, le SHA, les refus et les écarts. Ne pas supprimer à l’aveugle des lignes à partir d’un préfixe large. Fermer les runtimes et les pools, désactiver ou révoquer les rôles et mots de passe temporaires et retirer les clés du processus. Avec l’autorisation de démontage, supprimer le seul projet B et contrôler dans la Console le retrait des endpoints et l’absence de dépense. Neon documente une possibilité de récupération du projet dans les sept jours, d’où la révocation préalable des accès. [Retrait et récupération d’un projet Neon](https://neon.com/docs/manage/projects#delete-a-project)

Arrêter au premier écart de cible, de certificat, de SCRAM-PLUS, de schéma, de droit, de révocation, de périmètre synthétique ou de taille de l’enveloppe. Si le projet ne peut pas être retiré, maintenir les accès révoqués, relever l’identifiant et le statut et laisser la qualification ouverte. N’utiliser ni A ni la production comme solution de repli.

### Préparation historique du palier A

1. Dans Neon, ouvrir le projet de recette, puis vérifier la branche, la base, la version, la région et le rôle de service. Relever les hôtes dans les variantes direct et pooler du panneau de connexion. Comparer les noms à la cible épinglée et à sa variante dédiée. Garder les mots de passe et les URI complètes hors de la conversation et des commandes conservées.
2. Le verrou du prototype fixe Postgres.js 4.3.0, Kysely 0.29.9 et `kysely-postgres-js` 5.1.0. Les essais Better Auth utilisent l’installation 1.7.29 du répertoire d’intégration voisin. Les scripts, le manifeste et le verrou sont recopiés hors Git dans `D:/Marie/FamillesRurales-reprise-locale/prevol-neon-a-sources`. Pour reconstruire, recréer un répertoire `scram` voisin d’un répertoire `integration` au verrou Better Auth attendu, restaurer les dépendances exactes depuis le cache npm avec `npm ci --offline` dans le prototype isolé, puis recréer uniquement le certificat synthétique et sa clé de boucle locale. Ces deux fichiers et les accès de recette ne font pas partie de la copie des sources.
3. Le certificat de l’ancien prototype avait expiré. Le prévol a été rejoué dans `scram-prevol-validation-ui` avec un certificat synthétique SAN `127.0.0.1`, valable jusqu’au 15 décembre 2026 à 15 h 58 à Paris. Les refus sans PLUS, signature invalide et certificat non approuvé ont eu lieu avec zéro requête. Le nominal, le dialecte officiel, la concurrence et les trois tests Better Auth sont passés.
4. Signer le périmètre exact décrit ci-dessus. Mettre ensuite les deux URI dans l’environnement temporaire du processus avec `sslmode=verify-full` et `channel_binding=require`. Utiliser le prévol local du lanceur révisé. Le mode connecté exige une nouvelle autorisation. Vérifier la fermeture des connexions et le résultat de la relecture depuis une connexion fraîche, puis retirer les accès temporaires. La migration 001 déjà appliquée est préservée.
