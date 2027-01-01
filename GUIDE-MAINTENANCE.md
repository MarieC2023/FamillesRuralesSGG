# Guide de maintenance autonome

La recette locale de Maintenance Admin+ est validée. Les chapitres consacrés aux anciens ateliers et campagnes gardent leur portée historique. La fonction de test e-mail exige une Preview attestée et un destinataire fixé côté serveur. Les notifications réelles et leurs tâches planifiées restent à qualifier. Voir le [plan d’exploitation et de reprise](PLAN-PRODUCTION-ET-REPRISE.md).

## Reprendre le projet

1. Obtenir un accès nominatif au dépôt et les coordonnées de la responsable de la maintenance. Lire [AGENTS.md](AGENTS.md), la [feuille de route](ROADMAP.md) et la [conception technique](CONCEPTION-TECHNIQUE.md). Inventorier les worktrees et les changements avec `git worktree list`, `git status --short --branch` et `git log -8 --oneline` avant tout déplacement. Vérifier la branche et le SHA du déploiement dans la console compétente.
2. Préparer Node.js et npm. Sur le poste audité, Node 22.23.5 et npm 11.1.0. Cloner le dépôt depuis l’adresse du [README](README.md) dans un emplacement séparé et utiliser le fichier de verrouillage du commit choisi. Installer avec `npm ci` après validation de l’environnement local. Démarrer avec `npm run dev`. Le build public n’exige aucun accès privé à Neon ou Blob.
3. Récupérer les valeurs autorisées auprès du responsable des consoles ou du coffre approuvé. Les secrets serveur n’entrent jamais dans Git, une commande conservée, le navigateur, une capture ou un préfixe `VITE_`. Séparer local, Preview et production. Ne jamais copier les accès de production dans un test. Le registre indépendant des stores reste contrôlé lors des changements de cible.
4. Exécuter ESLint (`npm run lint`), le build (`npm run build`) et `node scripts/recette/verifier-build.mjs`. Pour les tests intégrés sous PowerShell, exécuter `$f = rg --files tests -g '*test.mjs'` puis `node --test $f` après le build. Les preuves et les fixtures synthétiques sont décrites dans le [plan de recette](RECETTE-LOT-02.md#consolidation-des-écrans-et-recette). Les tests fournisseur exigent la campagne et l’autorisation correspondantes.

## Architecture et accès

React/Vite sert les pages statiques. Les clients `src/admin` consomment les contrats serveur. `server/auth` gère les accès Better Auth et PostgreSQL dans Neon. `server/documents` gère le catalogue JSON, le cycle de vie et le stockage Blob privé. La projection publique ne dépend pas de Neon ; les publications contrôlées requièrent un catalogue et un store disponibles. Les routes et Cron locaux ne démontrent pas un déploiement Vercel. [Architecture et reprise](CONCEPTION-TECHNIQUE.md)

`main` est la branche de production, `develop` la branche d’intégration de recette, les branches de travail et démonstrations restent isolées. Les consoles GitHub, Vercel et Neon sont accessibles à la personne habilitée. Le bilan d’exploitation doit citer le SHA déployé. Les quotas, le candidat de notification et les conditions d’usage datées sont conservés dans la [conception technique](CONCEPTION-TECHNIQUE.md#services-et-coûts-vérifiés-sur-la-documentation-officielle). Aucune entrée dans un plan ou un service payant sans autorisation.

## Recette locale consolidée Windows

Depuis `D:/Marie/FamillesRurales-composition-locale`, construire le site avec `npm.cmd run build`. En cas de redémarrage, utiliser un terminal séparé pour chaque profil.

| Profil | Commande de relance | Port |
| --- | --- | --- |
| Direction | `node scripts/recette/lancer-fichiers-personnels.mjs ADMIN --rendu` | 5197 |
| Responsable restauration | `node scripts/recette/lancer-fichiers-personnels.mjs MANAGER --rendu` | 5198 |
| Admin+ | `node scripts/recette/lancer-fichiers-personnels.mjs SUPER_ADMIN --rendu` | 5199 |

Les trois hôtes écoutent uniquement sur `127.0.0.1`. Utiliser le compte fictif déjà fourni pour la recette. Le profil Admin+ demande l’enrôlement TOTP de démonstration au premier passage. Autoriser les cookies par profil de navigateur et conserver les codes de secours fictifs uniquement le temps de la recette. Un redémarrage réinitialise comptes, brouillons, publications et lectures d’alertes. Les anciens candidats restent sur les ports 5193 à 5196.

### Vérification globale

1. Vérifier Accueil, Restauration et Loisirs, les carrousels et un PDF historique partagé.
2. En Direction, préparer deux PDF, ajouter une image et une annexe, déplacer une page, la retirer puis la restaurer. Ouvrir la page d’aperçu à une date choisie. Vérifier l’aperçu privé, puis publier et comparer l’ordre du carrousel et le téléchargement de l’annexe.
3. Programmer une publication avec une échéance, puis contrôler la visibilité aux deux bornes. Ouvrir la cloche après génération des notifications et marquer une notification comme lue.
4. Mettre un document ordinaire en corbeille, le restaurer, puis le supprimer définitivement depuis une session Direction valide. En Admin+, vérifier le compteur de nettoyage physique.
5. Contrôler que Responsable restauration n’accède ni aux comptes, ni aux loisirs, ni aux indicateurs techniques Admin+. Tester une invitation fictive et la désactivation d’un compte en Direction.

Ce candidat en mémoire conserve ses anciens budgets et son ancien validateur DOCX. La branche de qualification séparée a depuis éprouvé le planning de quatre pages sous AL2023, le coupon réel contenant ses deux logos PNG, le code d’activation de 48 heures et la réauthentification ciblée en local. La qualification [PDF sous Vercel](RECETTE-PDF-VERCEL.md) et les essais [Blob volumineux](RECETTE-BLOB-VOLUMINEUX.md) conservent leurs propres autorisations.

Pour établir de nouvelles mesures sans modifier les règles du candidat, utiliser `node scripts/documents/mesurer-variantes-webp.mjs <PDF> <dossier neuf>`. Pour vérifier l’environnement d’exécution, contrôler dans Maintenance la date du dernier passage, la dernière réussite et les objets restant à nettoyer. Si le nettoyage échoue, examiner les journaux de la tâche et la disponibilité du stockage avant d’envisager une reprise. La consommation réelle et la surveillance des mises à jour restent à raccorder.

## Maintenance courante

1. Contrôler les alertes ouvertes et leur date de dernière observation. Comparer les dépendances signalées avec le verrou de la version déployée. Une alerte acquittée reste ouverte jusqu’à confirmation de résolution. Consigner le contrôle de délivrabilité et la fraîcheur du bilan mensuel.
2. Préparer les mises à jour dans une branche dédiée. Examiner le correctif, les versions compatibles, l’audit des dépendances de production et de développement, puis exécuter les contrôles ci-dessus et les parcours utilisateur concernés. Demander l’autorisation avant une mise à jour majeure, un déploiement, une migration ou une fusion de production.
3. Relever les compteurs en console (stockage, opérations, transfert, calcul et invocations). Vérifier que les purges Blob et Neon ont chacune un résultat et une date de succès. Mesurer la marge, les échecs partiels et l’espace libéré. Un indicateur indisponible se note comme tel. La relance ADMIN+ prévue exige une réauthentification récente et le même périmètre de purge que le Cron.
4. Enregistrer un rapport texte ou Markdown expurgé avec environnement, SHA, symptômes, impact, prochaine action et lien de procédure. Le rapport et sa lecture restent possibles sans assistant IA.

## Incidents et reprise

| Symptôme | Diagnostic et première action sûre |
| --- | --- |
| Site inaccessible ou mauvaise version | Confirmer depuis une autre connexion et vérifier le déploiement et ses logs. Contrôler la navigation publique, les neuf PDF et le moniteur externe quand configuré. Préserver la version publique stable. |
| Authentification bloquée, Neon inaccessible | Distinguer panne, plafond de tentatives, compte désactivé et défaut du pilote. Vérifier en console le projet/branche et l’état du service, sans afficher de chaînes. Consulter le [dossier Neon](RECETTE-NEON-SOCLES.md). Pour une perte d’accès, appliquer la hiérarchie. ADMIN+ relève de la procédure technique hors HTTP, avec accès opérateur autorisé. |
| Blob, quota ou document public indisponible | Relever état du store, quotas et état de publication. Vérifier horaire, catégorie, retrait, références, ETag et version. Laisser fermé un document dont la visibilité ne peut être attestée. Éviter les accès statiques anciens après migration. [Dossier Blob](RECETTE-BLOB-VOLUMINEUX.md) |
| Dépôt ou publication incertaine | Conserver le brouillon, l’intention et la clé. Relire le reçu et la révision à l’origine. En cas de conflit, relire la version et confirmer la nouvelle intention. Ne pas répéter le PUT ni effacer manuellement les marqueurs. |
| Purge en retard ou panne partielle | Comparer les deux derniers succès indépendants. Après 48 h ouvrir une alerte ; reprendre avec le même curseur, verrou et étendue autorisée. Garder les marqueurs et les ETag des objets non résolus. |
| Mise à jour défaillante | Relever le dernier SHA compatible, geler les mutations et tester la version de secours sur une cible isolée. Autoriser la promotion séparément. |
| Envoi d’alerte absent | Vérifier le dernier envoi, le compte expéditeur, l’acceptation du message et la boîte de réception. Consigner l’échec sans reproduire les secrets. Confirmer l’indisponibilité du site avec le moniteur indépendant. |

Pour revenir en lecture seule après une écriture V2, suspendre les mutations et purges, attendre les opérations déjà lancées et l’expiration des jetons, puis servir la dernière révision vérifiée avec un lecteur compatible V2. Le secours actuellement qualifié en local utilise un lecteur compatible V3. Suivre le [guide de secours](GUIDE-SECOURS-RECETTE-LOCALE.md) pour le candidat consolidé. Préserver les publications et les références. Exclure la rétroconversion par changement d’étiquette. Les anciennes Preview, GitHub Pages et fichiers statiques doivent être traités à la bascule avec les autorisations requises. [Retour arrière](ROADMAP.md#retour-arrière-du-catalogue-documentaire)

Une restauration complète s’exerce hors interface sur une cible isolée. Vérifier l’empreinte et la date de la copie, les retraits, les purges et les révocations depuis la copie. Si l’état éditorial est inconnu, reprendre en brouillons. Les copies techniques chiffrées ont une durée maximale prévue de 30 jours. L’existence, la cadence et l’efficacité des copies doivent être démontrées en recette. Conserver soigneusement les originaux détenus par l’association.

## Qualification locale de la surveillance

- **Inventaire des dépendances.** Lancer `node scripts/recette/inventorier-dependances.mjs` depuis le worktree isolé. Le relevé du 13 décembre liste 21 dépendances directes et 343 entrées de paquets verrouillées. Si un relevé de registre a été autorisé et conservé, fournir un fichier JSON avec `date`, `empreinteVerrou`, `outdated` et `audit`. L’empreinte est celle affichée par la commande pour ce verrou. L’absence de relevé compatible affiche « non vérifiées ». Examiner les avis de production et le niveau des changements avant de décider d’une mise à jour.
- **Rendu interrompu ou hors budget.** Vérifier d’abord le fichier original et l’étape qui a refusé le document. Sur le banc Linux isolé, `node /qualification/qualifier-pdf-linux.mjs /entree.pdf` retourne les mesures ou un statut de budget expurgé. Garder l’original, relancer uniquement dans le banc borné et conserver les résultats. Un résultat nominal du banc ne qualifie pas le moteur pour la publication.
- **Préparation absente ou expirée.** Vérifier que le compte, la session et la version du brouillon sont les mêmes. Une modification concurrente exige de rouvrir le dossier à jour. Si l’expiration est indiquée, le bouton « Recommencer la préparation » permet une nouvelle sélection. Le lanceur de recette accepte `node scripts/recette/lancer-fichiers-personnels.mjs ADMIN --rendu --persistant` avec `FR_PREPARATIONS_PG_PORT` et `FR_PREPARATIONS_PG_FIXTURE` destinés au seul PostgreSQL jetable de la boucle locale. Il choisit un port HTTP libre.
- **Alerte technique différée.** Sur la cible de test, vérifier `prochaine_le`, `tentative`, `bail_expire_le` et `remis_le` dans la file privée. Un résultat incertain doit être recherché par l’identifiant stable auprès du transport avant toute relance, pour éviter un doublon. Le code finit après cinq résultats enregistrés. Examiner le dernier état avant d’autoriser une reprise manuelle. Seul un transport fictif est qualifié.
- **Publication, stockage et purges.** Conserver la version et la clé d’opération en cas de réponse perdue. Relire le catalogue à l’origine et comparer les derniers succès de PostgreSQL et du stockage avant d’intervenir. Une panne de l’un ne justifie aucune suppression manuelle dans l’autre.

### Comparaison des transports d’alerte

Relevé documentaire du 13 décembre 2026. Vérifier les conditions du compte et les quotas au moment d’une décision. Le candidat conserve son transport fictif. La délivrabilité et la disponibilité des fournisseurs restent à qualifier.

| Fournisseur | Gratuité annoncée | Effet sur une remise incertaine |
| --- | --- | --- |
| Resend | 3 000 messages par mois, avec un plafond de 100 par jour | Clé d’idempotence documentée pendant 24 h. Une reprise au passage suivant du Cron peut dépasser cette fenêtre. [Tarifs](https://resend.com/pricing) · [Idempotence](https://resend.com/docs/dashboard/emails/idempotency-keys) |
| Brevo | 300 messages par jour. Au-delà, les transactionnels sont mis en attente jusqu’à la limite annoncée de la file | Fenêtre de 30 minutes pour la clé du mécanisme batch documenté. La file fournisseur complique le diagnostic entre accepté, remis et en attente. [Limites](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) · [Idempotence batch](https://developers.brevo.com/docs/heterogenous-versions-batch-emails) |
| Mailjet | 6 000 messages par mois, avec un plafond de 200 par jour | API et webhooks disponibles. Le scénario de réponse perdue doit faire l’objet d’une preuve avant activation du rejeu. [Tarifs et fonctionnalités](https://www.mailjet.com/pricing/) |

Resend est le premier candidat à examiner pour une reprise dans la fenêtre documentée. Au-delà de la fenêtre d’idempotence, conserver l’état incertain et réconcilier la remise avant toute nouvelle émission. Vérifier la gestion du domaine d’envoi, les droits sur les clés, la rétention des états, les conditions de gratuité et les destinataires avant une recette autorisée.

### Exercice PostgreSQL de secours

Sur la cible PostgreSQL 18 jetable du 13 décembre, les schémas issus des migrations 001 à 007 ont été sauvegardés avec `pg_dump -Fc`, puis restaurés avec `pg_restore --exit-on-error` dans une base de secours distincte. Un contrôle en lecture seule a retrouvé la désactivation, la révision d’accès, le manifeste de préparation, l’état d’alerte remise et les droits attendus. La sauvegarde était limitée aux données fictives. Les alias et retraits sont exercés séparément avec un catalogue V3 et un hôte en lecture seule.

Pour une restauration réelle, vérifier la cible et l’empreinte de la sauvegarde, garder les mutations fermées, sélectionner un lecteur compatible avec tous les événements V3 présents, puis contrôler les retraits, révocations et publications depuis la date de sauvegarde. Fermer les anciennes sessions et écarter les préparations dont l’autorisation n’est plus démontrable. Une copie de contrôle n’autorise pas une bascule.

### Connexion Neon qualifiée

Le palier A a réussi le 13 décembre 2026 en direct et via le pooler, sur le schéma 001 et avec le rôle service de recette. Les contrôles TLS et SCRAM-PLUS, de permissions, d’annulation et d’absence des fixtures sont consignés. Le passage est clos. Pour un incident applicatif de connexion, conserver le transport et le diagnostic expurgé, puis distinguer droits, pilote et état du service. Le palier B s’effectue sur une cible jetable séparée après les autorisations prévues. [Dossier Neon](RECETTE-NEON-SOCLES.md#clôture-du-palier-a--13-décembre-2026)

## Transmettre la maintenance

Transférer les accès nominatifs aux consoles, au coffre, au moniteur et au domaine si présent, selon le processus de l’association. Inventorier titulaires, responsables et destinataires d’alertes. Transmettre séparément les procédures et les facteurs de secours. Vérifier le nouvel accès avant de révoquer celui du titulaire sortant ; vérifier ensuite lecture du dépôt, alertes, publication de test et restauration isolée. Consigner la date et les preuves, sans jamais archiver les secrets dans ce guide.

## Atelier des écrans de référence

Dans le worktree d’intégration, lancer `npm.cmd run dev -- --host 127.0.0.1 --port 5187 --strictPort` puis ouvrir `http://127.0.0.1:5187/ateliers/administration/`. Utiliser l’identifiant fictif `direction-demo` et le mot de passe fictif `Demo-Familles-2026`. La modale et le tableau utilisent des données synthétiques. Vérifier la connexion refusée, le retour du focus, les états de filtrage et les menus à 1440, 820 et 390 px.

## Reprise avec un catalogue V3

Avant la première écriture V3, conserver la possibilité de reprendre en lecture seule sur le schéma effectivement présent. Après persistance V3, le point de retour doit être un lecteur V3 compatible. Le lecteur précédent V2 refuse le schéma V3. Les premières constructions locales V3 antérieures à la prise en charge des rubriques refusent le contrat V3 enrichi. Toujours vérifier la compatibilité avec un instantané représentatif de la cible. Garder les écritures suspendues et vérifier publications, alias, retraits, versions encore récupérables et marqueurs avant toute réouverture. Une recopie depuis une ancienne sauvegarde exige un contrôle des retraits et des révocations postérieurs. Les recettes réellement connectées sont consignées séparément.

## Lancement de l’administration connectée au double local

Depuis le worktree d’intégration, exécuter `npm.cmd run build`. Ensuite, lancer l’hôte synthétique et conserver son terminal ouvert.

```powershell
node --input-type=module -e "import {lancerRecetteLocale} from './tests/integration/lancer-recette-locale.mjs'; const {origine} = await lancerRecetteLocale({port: 5188, modeCatalogue:'v3'}); console.log(origine)"
```

Ouvrir `http://127.0.0.1:5188/`, puis « Connexion » après « Contact ». L’identifiant de la fixture est `test_compte` et son mot de passe fictif est `Mot de passe fictif du lot 04`. Les documents, comptes et changements du double sont en mémoire. Pour essayer les restrictions restauration, démarrer une autre instance sur un autre port en ajoutant `role:'MANAGER'` dans les options. L’atelier isolé sur le port 5187 conserve ses identifiants de démonstration distincts. Pour les preuves multi-navigateurs et zoom, suivre [la procédure de recette des écrans](RECETTE-LOT-02.md#firefox-et-zoom-réel).

## Vérifier la diffusion et le secours V3 en local

Pour exposer les projections lors de la recette locale, ajouter `cataloguePublic: true` aux options de l’hôte synthétique. Le build ordinaire conserve le site statique. L’option `modeCatalogue: 'lecture-seule'` empêche les mutations, les notifications de dépôt et les purges. Le test `tests/integration/recette-secours-v3.test.mjs` reprend un instantané V3 et vérifie le build, les neuf alias, une rubrique et les refus. La réouverture distante reste soumise à une preuve sur la cible réelle et à l’expiration des autorisations de dépôt déjà délivrées.

## Recette avec vos fichiers

Depuis le worktree d’intégration, exécutez d’abord `npm.cmd run build`, puis `node scripts/recette/lancer-fichiers-personnels.mjs`. Ouvrez `http://127.0.0.1:5193/`. Utilisez `test_compte` et le mot de passe fictif `Mot de passe fictif du lot 04`. Pour le profil restauration seul, transmettez `MANAGER` au script et ouvrez le port 5194. Le lanceur dépend de QPDF, sharp et Python déjà installés dans le banc Windows. Il échoue au démarrage si leur résolution échoue.

Ce candidat traite un PDF, JPEG, PNG ou WebP par dépôt jusqu’à 4 000 000 octets, quatre pages pour un PDF et un plafond de 24 mégapixels pour une image. Il utilise l’horloge actuelle et le double local en mémoire. Les octets de recette ne quittent pas la boucle locale et les documents de l’instance sont perdus à l’arrêt. Les titres métier ne concernent que les jeux synthétiques. Le contrat des tests historiques continue d’injecter son horloge.

Après la clôture de Neon A, les sept candidats répondent sur les ports 5193 à 5199. Le processus du port 5193 était arrêté. Il a été relancé depuis le build historique du worktree d’intégration, sur son état synthétique initial. L’ancien état en mémoire n’a pas été récupéré. Les six autres candidats ont continué à répondre.

Le dépôt volumineux, les compositions de plusieurs fichiers et les annexes DOCX ne sont pas raccordés à ce formulaire. Les aperçus de compositions existantes relisent les pages et annexes par un accès privé borné au document et à sa version. La qualification Vercel et les campagnes connectées demeurent séparées.
