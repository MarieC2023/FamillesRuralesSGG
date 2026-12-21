# Dernières qualifications techniques et candidat commun

## État au 14 décembre 2026

Neon A est clos. Sur Neon B, l'amorçage, les migrations 001 à 007, le pooler, Better Auth et la persistance des préparations et alertes sont acquis. Sur cette dernière campagne, les deux nettoyages ont été validés, l'absence de résidu a été confirmée depuis deux connexions fraîches et l'opératrice a relevé `PASSAGE OK`. Les preuves complètes restent dans [RECETTE-NEON-SOCLES.md](RECETTE-NEON-SOCLES.md). Ces campagnes sont closes.

## 1. Neon B, installation et contrôle des deux DDL clôturés

L’opératrice a confirmé les deux installations, leurs révocations d’habilitation et les matrices depuis des connexions fraîches le 14 décembre. Le verdict est `PASSAGE DDL_ET_MATRICES_OK`. Les commandes ci-dessous restent dans l’historique de la campagne. Les prochaines validations sont fonctionnelles.

L'opératrice peut autoriser dans un même message les deux périmètres, en nommant chacun. La qualification a lieu uniquement sur le direct de `familles-rurales-neon-b` (`odd-king-71032936`), branche `qualification`, base `neondb` PostgreSQL 18. Comparer à nouveau le direct dans la console avec `ep-withered-pond-bg8a88d0.c-9.eu-central-1.aws.neon.tech`, pooling désactivé.

Le premier mode est hors réseau et sans invite. Une seule commande est à lancer pour ce prévol depuis CMD.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-candidat-consolide\scripts\recette\lancer-ddl-neon-b.ps1"
```

Après autorisation explicite des deux DDL et de leurs matrices en lecture seule, lancer une seule commande avec les deux options. Pour une autorisation individuelle, conserver exclusivement l'option correspondante.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-candidat-consolide\scripts\recette\lancer-ddl-neon-b.ps1" -AdminPlusApprouve -JournalApprouve
```

Saisir, dans l'ordre, les URI directes de `neondb_owner` puis de `fr_recette_migration` dans les invites masquées. Coller **par clic droit**. Les deux URI exigent `sslmode=verify-full&channel_binding=require`. La validation des URI précède toute connexion. Le pilote épinglé vérifie le certificat, le nom d'hôte et le refus du repli SCRAM. Le lanceur confirme PostgreSQL 18 et la matrice existante, exige l'absence des objets des blocs demandés puis exécute, pour chaque bloc, l'autorité, le DDL, le retrait du droit temporaire de prise de rôle et la matrice depuis une connexion fraîche. Résultat attendu `PASSAGE DDL_ET_MATRICES_OK`.

Un refus arrête les blocs suivants. Le dernier COMMIT confirmé est indiqué. Après erreur du DDL et rollback confirmé, le lanceur retire l'habilitation temporaire. Si le résultat d'une transaction est incertain, réconcilier l'état avant toute nouvelle mutation. Toute installation partielle bloque le rejeu. Aucun rôle fonctionnel n'est activé par ce lanceur et aucune fixture n'est créée. Le test réel PostgreSQL jetable a confirmé l'enchaînement, les deux matrices et le refus du rejeu. Le test local de panne a confirmé qu'aucun bloc suivant ne démarre.

### Fenêtre fonctionnelle subséquente

- **Admin+** : autoriser séparément l'activation temporaire de `fr_recette_operateur` et une fixture d'amorçage/secours. Vérifier les réglages effectifs du connecteur et l'expurgation des paramètres SQL avant toute transmission de matériel technique. En cas d'incertitude sur les traces, conserver le rôle fermé. Vérifier l'ancrage, la consommation unique, le refus de rejeu, la révocation de l'ancienne session et du TOTP, la réconciliation par référence et le nettoyage et le retrait autorisés. Le test local du DDL couvre déjà ses ACL, et le test réel des parcours applicatifs reste distinct.
- **Journal** : autoriser séparément l'activation temporaire du lecteur et les événements synthétiques bornés. Contrôler projection, borne UTC, refus de lecture du registre source, refus `INSERT`/`UPDATE`, lecture interdite au service et absence de résidus. Fermer puis vérifier le retrait des deux accès. Le lanceur d'installation ne crée aucun événement de journal de test.

Les deux périmètres fonctionnels peuvent faire l'objet d'une même fenêtre et d'une autorisation groupée qui les nomme. Leurs conditions propres restent applicables. La rotation en console et l'attestation de la politique de logs restent des gestes opérateur. Les lanceurs de cette seconde fenêtre restent à épingler après validation de la procédure d'activation et des accès utilisables.

Pour limiter les gestes et préserver la branche qualifiée, proposition de regrouper les essais sur la branche jetable dérivée destinée à la restauration. Le [prévol SQL](db/controles/neon-b-avant-parcours-admin-plus-journal.sql) vérifie que les quatre rôles sont fermés, que les délégations temporaires sont retirées et que les périmètres synthétiques sont vides. Une branche à identifier et à autoriser précède les scripts connectés. L’opératrice confirme séparément l’autorisation des deux parcours, de la restauration et du retrait. Le suivi vérifie l’exécution Admin+ sous l’opérateur seul, avec contrôle préalable des traces, puis la lecture du journal avec le seul lecteur. Le test négatif utilise le rôle service, pas un droit de substitution accordé à un autre compte.

La [fenêtre fonctionnelle regroupée](RECETTE-FONCTIONNELLE-NEON-B.md) reste préparée hors réseau. La création et l’attestation de l’endpoint de la branche jetable sont différées selon les consignes d’absence.

## 2. Neon B, restauration gérée

Autoriser la création d'une branche jetable dérivée de `qualification`, dans B seulement, en précisant la fenêtre et le retrait. Dans la console, relever l'ID de la branche créée, son hôte direct, le parent, le projet, l'heure UTC et la rétention. Épingler la cible avant la connexion et neutraliser les accès hérités sur la branche jetable. Réserver les mutations de fixtures, l'acte de restauration et le retrait des éventuelles branches de sauvegarde aux accords qui les couvrent. La branche source reste intacte.

La [preuve de restauration](scripts/recette/preuve-restauration-neon-b.mjs) compare T0, T1 après incrément unique du dossier et une lecture fraîche après retour à T0. Elle exige le retour du dossier à sa révision T0 tout en préservant la désactivation du compte synthétique, l'absence de sessions et de défis, et la remise fictive déjà traitée avec une seule tentative. À compléter par les matrices applicables et le relevé de l'état de la source. Il faut l'identité réelle de la branche jetable avant de figer la commande connectée. Conserver la qualification locale de restauration logique comme une preuve distincte. [Protocole Neon B](RECETTE-NEON-SOCLES.md#restauration-gérée-sur-une-cible-distincte)

## 3. Vercel, moteur PDF puis Blob volumineux

La [procédure PDF](RECETTE-PDF-VERCEL.md) fixe le périmètre synthétique, l'ABI, les notices, le budget et la méthode de retrait. Le point d'entrée de mesure est préparé hors du routage du site. Il exige l'alias exact, le SHA déployé, `fra1`, une fenêtre bornée, une requête de même origine et une fixture interne autorisée. Un seul calcul s'exécute à la fois sur une instance. Le plafond de cinq mesures reste une limite de la fenêtre opérateur. La protection HTTP Vercel et la vérification hors session sont obligatoires. Le manifeste Linux final, ses licences et le poids du bundle complet restent à figer avant de soumettre la publication. Le moteur doit être capable d'attester son confinement et le pic agrégé avec ses processus enfants. Un compteur indisponible ou hors budget suspend la qualification.

Pour Blob, le prévol du corpus est exécutable sans compte, sans réseau et sans secret depuis CMD.

```bat
node "D:\Marie\FamillesRurales-candidat-consolide\scripts\recette\verifier-corpus-blob.mjs" "D:\Marie\FamillesRurales-reprise-locale\fixtures-blob-pages-distinctes-1214"
```

Attendu `BLOB CORPUS OK_HORS_RESEAU objets=4 octets=5001838 ordre=4,1`. Une fenêtre Vercel peut regrouper les relevés de SHA, protection, alias, région, compteurs et portées, en gardant distinctes les autorisations PDF et Blob. Sur Blob, identifier indépendamment le store dans Storage et le comparer au registre livré avec le code avant toute mutation. La première campagne suppose le moteur qualifié pour les fonctionnalités qu'elle exerce. Autoriser séparément le dépôt de quatre objets au plus, la lecture à l'origine, la preuve de l'ordre visuel des pages, la révocation, la réconciliation et le nettoyage exact. Vérifier les ETag, les empreintes et l'absence des fixtures après suppression. Les callbacks, le planning réel et les qualifications au-delà de cette enveloppe gardent leurs propres passages. [Séquence Blob](RECETTE-BLOB-VOLUMINEUX.md#exécution-après-autorisation)

## 4. Candidat commun et portes restantes

Le worktree `D:/Marie/FamillesRurales-candidat-consolide` contient le code des trois profils. Le [candidat persistant](DEMARRER-RECETTE-LOCALE.md) est accessible sur la boucle locale avec un volume PostgreSQL dédié et des comptes fictifs communs. Il utilise Better Auth sur PostgreSQL 18 ainsi qu'un catalogue et des octets persistants dans le schéma synthétique `recette_locale`. Les trois sessions ont gardé leurs rôles au redémarrage de l'application et retrouvé un même document créé par la Direction. Le contrôle a imposé le TOTP Admin+, vérifié le filtrage de la restauration et les indicateurs techniques, comparé les neuf alias PDF octet pour octet et refusé une route API inconnue. Ce montage est une preuve d'intégration locale. Les octets de fixture en PostgreSQL ne qualifient pas le stockage Blob déployé ou sa révocation connectée. L'hôte doit rester sur la boucle locale avec des comptes fictifs.

La consolidation s'appuie sur le référentiel d'administration et les écrans déjà incorporés aux socles. Une nouvelle maquette exige une référence correspondant à la version validée. La base commune finale et la recette manuelle commenceront par Admin+, avant Direction et Responsable restauration. Le profil Bénévole reste hors périmètre.

Avant la production, solder aussi le traitement distinct de GitHub Pages et du dépôt public, le retrait des anciennes Previews de sondes, le choix ou report du transport d'alertes réel, les contrôles de sauvegarde et de retour arrière et la validation de chaque document migré avant suppression des anciens accès statiques. Les approbations de projet Vercel, de déploiement, de tests connectés, de retrait et de mise en production doivent citer précisément les cibles et les opérations concernées.


## Feuille de route opérationnelle après les recettes locales

La recette manuelle de l’administration et la qualification locale du retour arrière sont acceptées. L’ordre ci-dessous distingue les commandes exécutables hors réseau, les actions à préparer sur une cible attestée et les interventions opérateur. Les commandes historiques des campagnes clôturées restent des relevés. Elles ne font pas partie de cette séquence.

### 0. Prévol hors réseau

Depuis `D:\Marie\FamillesRurales-candidat-consolide` dans PowerShell, exécuter chaque commande séparément et lire son résultat avant la suivante.

```powershell
git status --short --branch
```

Attendu avant une fenêtre distante. SHA du candidat et du secours identifiés, modifications hors périmètre recensées et branche de qualification à nommer dans l’autorisation. `main` et `develop` sont exclus.

```powershell
node scripts/recette/verifier-corpus-blob.mjs 'D:/Marie/FamillesRurales-reprise-locale/fixtures-blob-pages-distinctes-1214'
```

Attendu `objets=4 octets=5001838 ordre=4,1`.

```powershell
node scripts/recette/verifier-corpus-blob.mjs 'D:/Marie/FamillesRurales-reprise-locale/fixtures-blob-pages-distinctes-1214' --multipage
```

Attendu `objets=6 octets=5001956 ordre=4,1,3,2`. Ce contrôle ne réserve ni ne publie aucun document. Le second passage Blob conserve son autorisation propre.

```powershell
Get-FileHash -LiteralPath 'D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/paquet-webp160.tar.gz' -Algorithm SHA256
```

Attendu `AB569E7A8F07D117CF78F2572CDE0577E07239FE95E0F686D0E5A0C6ABA7C30E`. Les vérifications locales de l’archive et des PDF synthétiques ne démontrent ni le chargement natif ni les notices du bundle final Vercel.

```powershell
node --test tests/integration/mesure-pdf-preview.test.mjs tests/integration/artefact-pdf-vercel.test.mjs tests/integration/restauration-preuve.test.mjs tests/documents/inventaire-migration.test.mjs tests/documents/cible-blob.test.mjs tests/documents/adaptateur-blob.test.mjs
```

Attendu 16 tests réussis. Ils exercent notamment les mauvaises cibles, le refus des plages et ETag inattendus, les refus de manifeste et des preuves de restauration incohérentes.

```powershell
node scripts/documents/inventaire-migration.mjs --simulation .
```

Attendu `publicationPossible: false`, `integrite: true`, 17 sources et neuf alias. Aucun transfert.

### 1. Attester les cibles au cours d’une seule intervention

La responsable technique relève depuis les tableaux de bord autorisés, sans secret dans les captures ou le compte rendu.

- **Vercel.** Projet isolé ou explicitement dédié, protection Preview observable hors session, branche de qualification, région `fra1`, alias, SHA, règles de domaines, quotas et marge. L’autorisation de créer ou publier une Preview est distincte de celle d’exécuter des mutations.
- **Blob.** Identifiant de store **privé**, indépendant du jeton et confirmé dans Storage. Préfixes réservés aux fixtures, plafond d’objets et budget d’opérations. Aucune valeur d’accès de production dans la Preview.
- **Neon.** Endpoint autorisé pour la Preview si elle nécessite l’authentification. Ce point reste distinct de l’enfant jetable de B destiné aux validations opérateur et à la restauration. Pour cet enfant, relever projet, ID enfant, parent, hôte direct, rétention, date UTC, budget et politique de traces. Les accès hérités doivent être neutralisés sur l’enfant. Les rotations et le retrait ne s’étendent à aucune autre branche.
- **Autorisations à grouper dans le même message si souhaité.** Nommer chaque cible et chaque opération. Publication des Previews, essais de lecture, écritures de fixtures, activation fonctionnelle Admin+ et journal, restauration gérée, nettoyage des objets, retrait de la Preview et de la branche jetable ont des critères d’arrêt propres.

### 2. Monter les Functions de la Preview et tester la coupure

**Bloquant à ce jour.** Le candidat livre un `vercel.json` de SPA, sans répertoire `api/` déployable. `server/auth/configuration.js` épingle la Preview historique de `develop`, l’origine, la région et un hôte Neon. Le registre `server/documents/stores-blob-approuves.js` est vide. Ces gardes ne peuvent être remplacées par un réglage générique pour accepter une cible inconnue. Après attestation, préparer sur la seule branche de qualification l’assemblage candidat et secours avec les valeurs attestées, puis vérifier leur refus sur une autre cible avec des doubles. Fixer la stratégie de coupure des accès fournisseur avant d’ouvrir les écritures. L’inaccessibilité des anciens accès doit être démontrée depuis des instances réellement actives.

Monter les fonctions Node en réutilisant `creerPointEntreeAuth`, `monterDocuments`, la garde de cible et l’adaptateur Blob. Le port public reçoit seulement le stockage et sert les alias documentaires contrôlés. La récupération d’un document public reste indépendante de l’authentification. Conserver les protections d’origine sur les routes privées et de compte. Prévoir un point d’entrée pour `/docs/*` qui respecte le contrôle de publication et exclut le repli statique sur un contenu retiré. Exclure les routes API du repli SPA. Maintenir fermés le Cron, les callbacks, les émissions de jetons et les écritures jusqu’à leurs étapes autorisées. Le module de mesure PDF tourne sur sa fenêtre et son périmètre synthétiques.

1. Relever deux déploiements distincts et les preuves de protection sur l’alias **et** les URL propres aux déploiements. Vérifier depuis un navigateur sans session la protection, les ressources et le refus d’accès aux routes privées. Avec la protection ouverte à l’opératrice, relever les SHA, régions, versions de runtime et neuf alias.
2. En présence du compte de recette autorisé, préparer une mutation idempotente synthétique depuis la version A, relever les révisions d’origine, les sessions et l’état des traitements. Laisser une instance A joignable par son URL de déploiement pour vérifier le contrôle après la bascule. Conserver des preuves expurgées.
3. Fermer les mutations de l’authentification et des documents au runtime et **aux ressources**. Vérifier l’arrêt des tâches et l’absence de clés d’écriture encore valides. Une variable Vercel changée sur la version B ne modifie pas la version A. Le fournisseur doit empêcher l’usage d’identifiants d’écriture obsolètes, y compris les connexions SQL déjà ouvertes. Pour les dépôts directs, attendre l’expiration de toutes les autorisations existantes ou attester leur révocation. Réconcilier la dernière intention déjà acceptée et vérifier la stabilité de la révision.
4. Appeler les chemins d’écriture en A et en B après le gel. Attendre des refus contrôlés et aucun changement des révisions, des comptes ou des objets. Vérifier de nouveau la lecture publique et l’inaccessibilité des ressources privées. Si une ancienne URL peut encore écrire ou si la lecture publique nécessite une permission d’écriture résiduelle, arrêter la qualification. Toute interruption de lecture doit être relevée lors de la bascule.
5. Conserver cet état comme base de la répétition de secours de l’étape 6. Il faut une permission distincte avant tout élargissement de la fenêtre.

### 3. Mesurer le runtime PDF avant les transferts Blob dépendants

Choisir l’artefact avec la provenance approuvée. Contrôler le manifeste, les bibliothèques et leur chargement, l’architecture, l’ABI, les notices de redistribution de QPDF et des composants distribués, l’avis Poppler suivi, les polices et le poids non compressé du bundle réellement construit. Le paquet de travail `paquet-webp160.tar.gz` ne vaut pas artefact approuvé. Les limites existantes du banc restent 50 s, 512 Mio agrégés, 4 pages, 16 000 000 octets en entrée, 32 000 000 par flux et 128 000 000 cumulés. Avant l’ouverture, relever les limites réelles de la configuration Vercel approuvée et fermer la fenêtre si elles empêchent la mesure ou le confinement.

Après autorisation et ouverture de la Preview de mesure, lancer les requêtes une par une dans la console du navigateur de l’opératrice **sur l’alias attesté et protégé**. Faire vérifier la réponse avant la suivante.

```javascript
await fetch('/api/mesurer-pdf/court', { method: 'POST' }).then(async r => [r.status, await r.json()])
```

```javascript
await fetch('/api/mesurer-pdf/distinct', { method: 'POST' }).then(async r => [r.status, await r.json()])
```

```javascript
await fetch('/api/mesurer-pdf/volume', { method: 'POST' }).then(async r => [r.status, await r.json()])
```

```javascript
await fetch('/api/mesurer-pdf/duree', { method: 'POST' }).then(async r => [r.status, await r.json()])
```

Attendu pour les trois mesures nominales. `200 MESURE_OK`, nombre de pages, dimensions, empreintes et pic agrégé attestés. Pour la dernière, `422 BUDGET_DUREE` et preuve de l’arrêt de l’enfant et du retrait de ses temporaires. La cinquième requête éventuelle vérifie soit un rejeu à chaud, soit l’admission concurrente selon l’accord et la configuration. Le verrou du module est local à l’instance. Qualifier les sorties de tableaux d’allergènes dans un passage distinct avec fixture approuvée, contrôle des pixels et vérification humaine de la lisibilité sans données personnelles. Le corpus synthétique initial ne prouve pas cette lisibilité métier. Fermer la fenêtre et retirer la route de mesure après accord. [Procédure PDF complète](RECETTE-PDF-VERCEL.md).

### 4. Blob privé, opérations bornées et retrait vérifié

Prérequis. L’étape 2 exécutée, runtime de l’étape 3 qualifié pour les fichiers exercés, store privé attesté et registre épinglé, compte et chemins de fixture autorisés, manifestes et budgets fixés. Garder les callbacks, rejouages et la purge automatique fermés au premier passage. La responsable peut regrouper les accès Preview et les décisions de nettoyage dans une même fenêtre sans fusionner les autorisations.

1. Relever à l’origine les références existantes et la révision. Réserver un préfixe et les quatre objets de la campagne minimale. Utiliser l’interface de test protégée, réserver et déposer directement le PDF de 5 001 362 octets et les trois fichiers dérivés ou annexes. Conserver les seules preuves de chemin, taille, ETag et empreinte. Les URL signées et autorisations restent hors des traces.
2. Avant rattachement, demander un original et un dérivé par le chemin public, attendre le refus. Finaliser une fois et vérifier les octets à l’origine, l’ordre 4 puis 1 et l’accès contrôlé au document autorisé. Vérifier `206`, `Content-Range` et `416` sur des plages approuvées. Après retrait ou révocation, la même URL applicative doit être refusée.
3. En cas de confirmation perdue, relire la réservation et le catalogue à l’origine et rejouer la même intention uniquement lorsque le protocole le permet. Exiger une seule version rattachée. Configurer séparément la deuxième campagne multipage et les refus négatifs créant une réservation. Les callbacks suivent leur propre autorisation.
4. Retirer les publications synthétiques. Après expiration des autorisations, supprimer conditionnellement les seuls objets de l’inventaire par chemin et ETag. Une référence ailleurs, un résultat inconnu ou un ETag différent impose l’arrêt et la relecture. Confirmer l’absence des fixtures et l’intégrité des références antérieures depuis une lecture fraîche. [Matrice, budget et garde-fous Blob](RECETTE-BLOB-VOLUMINEUX.md).

### 5. Neon, droits restants et restauration gérée dans la même fenêtre

L’amorçage, les migrations 001 à 007, le pooler, le parcours Better Auth et les préparations et alertes de B ont déjà été qualifiés. Les installations DDL Admin+ et journal sont closes. Les lancer de nouveau est exclu. Seuls les parcours fonctionnels de ces deux rôles et la restauration gérée restent dans cette fenêtre. Toute nouvelle intégration Preview sur un autre endpoint a ses propres contrôles de configuration.

1. Après accord, créer et attester l’enfant de B, comparer les matrices et garantir TLS `verify-full` avec `channel_binding=require`. Réutiliser `db/controles/neon-b-avant-parcours-admin-plus-journal.sql` avec `fr_recette_migration` en lecture seule sur le direct de l’enfant épinglé. Attendre `admin_plus_disponible` et `journal_vide` vrais. L’URI doit rester dans un canal masqué. Aucun lancement du script d’installation.
2. Sur autorisations fonctionnelles distinctes, vérifier la politique d’expurgation des paramètres SQL avant activation de `fr_recette_operateur`. Exécuter le parcours synthétique de secours. Vérifier consommation unique, ancien facteur, sessions révoquées et rapprochement d’une réponse incertaine par référence. Activer ensuite le seul lecteur journal autorisé et mesurer la borne UTC de trois mois. Vérifier que le service n’accède ni à la vue ni au registre source, et que le lecteur ne peut pas écrire. Garder les UUID de fixtures exacts et retirer les accès temporaires.
3. Préparer le compte synthétique désactivé, la remise fictive et le marqueur de préparation de `lectureRestauration`. Saisir les cinq paramètres via `parametresFixtureRestauration` dans le lanceur scellé destiné à l’enfant. Relever T0 après les révocations et la remise, puis T1 après incrément unique du dossier. Un seul geste supplémentaire est réservé à la responsable. Restaurer **l’enfant** à T0 depuis Neon, sur autorisation explicite. Le lanceur connecté ne peut être scellé qu’après attestation de l’hôte et ne doit jamais accepter le direct source ou un pooler.
4. Relire dans une connexion fraîche. Conserver dans un JSON expurgé `{ attestation, hote, t0, t1, apres }`. L’attestation contient `projet`, `brancheId`, `brancheSource`, `hoteSource` et `hoteDirect`. Les états contiennent seulement `desactivation`, `sessions_absentes`, `defis_absents`, `alerte_remise` et `revision_dossier`. Utiliser le contrôle hors réseau ci-dessous. Il valide les formes et assertions, tandis que le registre de l’opératrice atteste l’origine réelle de ces lectures.
5. Contrôler la matrice et la branche source. Sur nouvel accord, retirer l’enfant et les sauvegardes fournisseur spécifiquement identifiées. Vérifier la fermeture des accès et conserver uniquement les preuves expurgées. [Parcours Neon groupés](RECETTE-FONCTIONNELLE-NEON-B.md).

```powershell
node scripts/recette/preuve-restauration-neon-b.mjs --preuves-locales 'D:/chemin-atteste/preuves-restauration-expurgees.json'
```

Attendu `NEON RESTAURATION PREUVES_COHERENTES_HORS_RESEAU`. Arrêt si l’enfant, la fenêtre T0, le marqueur ou l’une des quatre preuves de sécurité divergent.

### 6. Répéter le retour de code puis contrôler le catalogue cible

Préserver la paire Neon/Blob dédiée et les deux artefacts contrôlés. Suivre la [procédure de retour arrière](QUALIFICATION-RETOUR-BACKEND.md). Bloquer les mutations et traitements, relever et sauvegarder le dernier état, basculer le code, puis contrôler la visibilité aux échéances, les retraits, les brouillons, les objets, les espaces masqués et supprimés, les droits et les révocations. En secours, la publication déjà en ligne et les échéances doivent rester cohérentes. Tester la reprise d’une écriture idempotente de fixture sur l’état courant. Une perte de modification, une clé d’écriture résiduelle ou un contenu retiré qui redevient public bloque toute reprise. Surveiller le Cron et son rattrapage uniquement après une autorisation propre.

Ensuite, sur la cible identifiée et en lecture autorisée, vérifier `restauration.menus` et `restauration.allergenes`. Les empreintes de `6a76baa` sont dans le [rapport technique](QUALIFICATION-RETOUR-BACKEND.md). Relever titre, révision, date, visibilité et SHA-256 du document effectivement servi. Attendus sur trois cas de fixture.

| État du catalogue | Comportement attendu |
| --- | --- |
| Catégorie sans publication dynamique et jamais remplacée | Visuel historique de janvier issu de `6a76baa`. |
| Publication dynamique visible | La version dynamique prime, y compris si elle est différente du visuel embarqué. Vérifier ses octets et sa période. |
| Contenu retiré et remplacement connu du catalogue | Masquage maintenu, sans retour au visuel historique. |

Si une publication dynamique active sur la cible ne correspond pas au visuel métier attendu, demander une décision avant tout remplacement. Publier la version voulue depuis le parcours normal seulement avec autorisation. Toute réinitialisation du catalogue ou restauration ancienne avec perte de changements est exclue.

### État et risques

Le candidat Administration est commité localement. Le lot technique comprend le banc de secours éprouvé, les prévols Blob et Neon renforcés et le déroulé opérationnel. Les cibles et les autorisations restent nécessaires pour le montage réel, l’assemblage PDF publié, le recueil de mesures fournisseur, les transferts, l’activation des rôles et la restauration gérée. Le risque principal reste une écriture rémanente depuis une ancienne instance ou un ancien jeton. L’intégration Preview doit apporter une preuve de fermeture avant la répétition du secours. Aucune politique de purge nouvelle, aucun accès distant et aucune opération sur une branche de déploiement ne sont impliqués par ce prévol.


### Montage et gel préparés localement

La Function Node et l’overlay Preview sont dans le candidat local. Voir [le rapport de préparation](PREPARATION-PREVIEW-VERCEL.md) pour le raccordement encore nécessaire des ports Auth et Blob, les validations avant publication et la séquence SQL de gel et de drainage. La lecture locale a montré qu’un autre déploiement du même SHA reste bloqué à la reprise. La qualification distante doit encore montrer la fermeture des anciennes sessions et des jetons déjà délivrés côté fournisseur.


### Prévol renforcé du 20 décembre

L’ordre opérateur, les vérifications, l’enveloppe Auth stricte, la validation hors réseau d’un relevé de reprise et les critères d’arrêt actualisés figurent dans [l’audit de déploiement](AUDIT-PREVIEW-20-DECEMBRE.md#séquence-opérateur). Préparer `FR_PREVIEW_SHA` après sélection du commit et avant publication. Le package strict du pilote et l’attestation des deux hôtes restent à valider. Les anciennes sessions et les jetons Blob doivent être fermés par des preuves fournisseur avant réouverture.


### Attestation des cibles et package de déploiement

Le [guide opérateur](GUIDE-ATTESTATION-PREVIEW.md) détaille les écrans, informations à relever et critères d’arrêt de la première intervention en lecture seule. L’absence de l’archive `postgres@4.3.0` était un constat antérieur. Les archives officielles ont ensuite été retrouvées et rapprochées du verrou dans le [rapport de reprise isolée](RAPPORT-REPRISE-TECHNIQUE-ISOLEE.md). L’état reproductible sur le poste et la qualification de la Function déployée sont suivis dans le [rapport directeur](FINALISATION.md). Le point 0 requiert un npm ci hors réseau sur une copie propre, le contrôle du package et la vérification des artefacts avant toute activation de la cible.
