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
