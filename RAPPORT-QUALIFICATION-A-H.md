# Qualification distante A à H — 22 décembre 2026

> Ce rapport décrit la première fenêtre. Pour la décision actualisée sur Hobby, la préparation de la branche et les contrôles Neon B réalisés depuis, voir le [rapport de reprise A à H](RAPPORT-REPRISE-QUALIFICATION-A-H.md).

Base locale initiale `a978e4a`, candidat fonctionnel qualifié précédemment `16e8c8d`, politique d’alertes `e226f54`. Les autorisations de l’opératrice couvrent les lots avec leurs prérequis. Les preuves locales ne valent pas déploiement ou qualification distante.

| Lot | Résultat et décision |
| --- | --- |
| A | **NO GO.** Hobby à confirmer, ID API `dpl_…` et périmètre des exceptions à attester. Aucun push ni déploiement. Nom réservé `feature/qualification-distante-20261222`. Les deux déploiements autorisés doivent rester disponibles pour deux générations connectées compatibles. Si l’ouverture de la branche impose un A0 consommant un déploiement, replanifier ou solliciter un troisième avant de lancer A0. |
| B | **Partiel.** Branche enfant et calcul créés, inventaire SQL effectué. Calcul suspendu. DDL, fixtures, connexion directe stricte et pooler en attente. |
| C | **NO GO dépendant de A et D.** Build, contrôle de région et preuves locales disponibles. La trace d’assemblage Vercel, le PDF Linux exécuté sur une Function et les parcours distants restent à qualifier. |
| D | **Attestation opératrice.** Store privé `store_PpgYWWnfndaCSxew`, FRA1, vide. Valeur de `BLOB_RECETTE_STORE_ID` concordante sur `develop`. Provenance et correspondance effective du jeton à contrôler sur la future branche seulement. Aucune opération Blob. |
| E | **NO GO.** Deux générations réellement connectées, compatibles et attestées requises. L’ancienne Preview historique est un repère de protection uniquement. |
| F | **Test préparé.** Expéditeur de test et destinataire unique compatibles dans le périmètre du compte. Transport qualifié sur double. La saisie dans Vercel et la confirmation finale d’un unique envoi restent nécessaires. |
| G | **Local uniquement.** Les contrôles de politique et de concurrence restent couverts sur PostgreSQL jetable. Le test distant simulé dépend de 011 et de la Preview. Transport et déclencheurs réels restent fermés. |
| H | **Partiel.** Relevés officiels npm effectués. Restauration portable synthétique précédemment prouvée sur le même Windows et protocole prêt pour un second ordinateur. La restauration fournisseur, le relevé de santé Preview et la seconde branche restent dépendants de B, A et D. |

## Vercel et prévol

Le tableau de bord identifie `prj_1fuMWBH2MJysfVdZtFdDhAan09B9`, le redéploiement historique `4SnZotC6krtN4qSXuFj5tLJuH5a6` et son commit `cf759be00979f2ca6c229957c4c76c95c4f01f8f`. Deux HEAD anonymes sur l’URL de génération relevée ont rendu HTTP 302. Le second contrôle confirme un renvoi vers `vercel.com` sans suivre la redirection. Cela complète le contrôle manuel de l’alias. La référence du tableau de bord ne suffit pas à confirmer l’ID API complet. Relever l’ID dans les métadonnées affichées et confirmer dans Deployment Protection le périmètre, les exceptions et éventuels contournements existants. L’onglet Shared est vide selon l’opératrice. Les cinq variables de `develop` n’ont pas été modifiées et la nouvelle branche exigera `FR_BLOB_STORE_ID`.

Dans `%LOCALAPPDATA%/FamillesRurales-Sauvegardes/prevol-20261222-c6ac74a9`, deux brouillons indépendants séparent autorisation future et observation historique. Les valeurs inconnues sont nulles pour forcer le refus. Le prévol a rendu `FENETRE_OPERATEUR_REFUSEE` comme attendu. Pour une ressource de production réellement absente, le contrôle local exige désormais une déclaration explicite avec deux références indépendantes. Cette règle ne permet pas de déclarer Neon Production absent. L’exclusion Vercel reste obligatoire. Aucune donnée fictive n’a été utilisée pour compléter l’attestation réelle.

La section 4 des conditions Vercel réserve Hobby aux usages personnels ou non commerciaux. Le caractère associatif, le bénévolat et l’absence de vente directe appuient la demande. Les services tarifés hors site et l’usage professionnel par des salariés laissent une incertitude sur ce cas précis. Les quotas affichés ne résolvent pas cette incertitude. Aucun nouveau déploiement tant qu’elle reste ouverte. [Conditions Vercel](https://vercel.com/legal/terms)

### Message à Vercel, prêt à transmettre par l’opératrice

> Bonjour, pouvez-vous confirmer par écrit l’éligibilité de notre projet à Hobby ? Le site, maintenu bénévolement, appartient à une petite association française sans but lucratif. Il diffuse des informations, des formulaires et des tarifs pour des services rendus aux familles. Il n’y a ni publicité, ni inscription, ni encaissement en ligne. Des salariés utilisent l’administration pour publier les documents dans le cadre de leurs fonctions. Nous souhaitons également qualifier une Preview protégée du même projet. Ces usages relèvent-ils de l’usage non commercial admis par le plan Hobby ?

Aucun message envoyé.

## Neon B et consommation réelle

Méta Neon B avant création `odd-king-71032936` : une branche, 33 423 360 octets logiques sur le parent, 739 secondes de calcul déclarées (environ 0,205 CU-h si converties selon l’unité de calcul du champ), 2 912 secondes actives et 86 491 octets transférés sur la période. Les métriques ne doivent pas être confondues.

1. `create_branch` sur `br-wispy-frost-bg5mim4l` avec 0,25 CU fixe et `suspend_timeout_seconds=300` a été refusé par Neon (HTTP 412, intervalle non modifiable). La recherche exacte du nom a confirmé l’absence de création lors de cet essai.
2. Relance sans paramètre d’intervalle. Enfant `qualification-livraison-20261222`, `br-lingering-star-bgdcqejo`, endpoint fixe 0,25 CU `ep-floral-fog-bg5mrbs4`, `ep-floral-fog-bg5mrbs4.c-9.eu-central-1.aws.neon.tech`. Parent et projet de production préservés.
3. Deux requêtes SQL en lecture seule ont confirmé la présence de structures héritées des campagnes 001–007 et Admin+/Journal, les rôles et les propriétaires. La table de 008, la colonne de 009, les tables de politique 011 et l’admission de gel sont absentes. Le contrôle 010 reste à faire après rapprochement de la structure 009. Aucune migration rejouée ou appliquée.
4. Le connecteur a bien ouvert une session `fr_recette_migration` sur l’enfant. `pg_stat_ssl` a renvoyé `ssl=false` sur cette session. Cette observation ne permet pas d’attester la connexion cliente directe ni le channel binding. Aucun DDL via ce canal. Le calcul a été suspendu à 17 h 39 min 48 s (Paris), moins d’une minute après la création. Budget B conservé et aucun calcul laissé actif pendant l’attente.
5. Pour reprendre, préparer côté opératrice les deux accès de l’enfant, rôle migration en direct et rôle service via le pooler, par les canaux privés. En liaison stricte `sslmode=verify-full` et `channel_binding=require`, prouver la cible et l’identité avant d’appliquer le delta 008 à 011 et le gel. Garder la branche pour C à H, sans créer la seconde tant que la restauration fournisseur n’est pas utile et autorisée par les prérequis.

Consommation engagée : une branche, un calcul pendant moins d’une minute à 0,25 CU, estimation inférieure à 0,005 CU-h. Aucun déploiement, invocations Function, transfert applicatif Blob ou email réel. Deux HEAD Preview. Aucun objet synthétique créé et aucun nettoyage nécessaire à ce stade. Ne pas prendre l’estimation de calcul pour un compteur fournisseur.

## Resend sans domaine propre

L’expéditeur `onboarding@resend.dev` ne délivre qu’à l’adresse du **compte Resend**. Vérifier l’adresse exacte sous le compte utilisé avec GitHub, sans la transmettre. Le code accepte déjà cet expéditeur dans le transport de test uniquement en Preview de recette, pour l’adresse explicitement configurée. Le test simulé vérifie l’unicité du destinataire et le refus hors Preview. [Restriction officielle Resend](https://resend.com/docs/guides/neon-integration)

Lors de la fenêtre F, saisir uniquement sur la branche dédiée :
- `FR_MAINTENANCE_RESEND_KEY` avec la clé conservée par l’opératrice.
- `FR_MAINTENANCE_MAIL_EXPEDITEUR=onboarding@resend.dev`.
- `FR_MAINTENANCE_MAIL_DESTINATAIRE` avec l’adresse du compte, saisie en privé.
- `FR_MAINTENANCE_MAIL_TEST=autorise` uniquement après décision de test.

La variable d’activation est embarquée par déploiement. Retirer une variable du tableau de bord ne ferme pas rétroactivement une ancienne génération. Avant d’ouvrir F, prévoir soit l’invalidation de la clé dédiée par l’opératrice après preuve, soit un mécanisme d’arrêt qualifié et compatible avec la limite de déploiements. L’actuelle clé Sending access couvre tous les domaines disponibles du compte. Elle reste dédiée et confinée à la recette. Aucune clé lue ou utilisée, aucune confirmation de réception simulée comme réelle.

Pour une solution sans domaine plus durable, une boîte dédiée contrôlée par l’association avec notifications internes reste l’option la moins risquée tant que la délégation et la réconciliation ne sont pas définies. Apps Script MailApp peut envoyer sous un compte consommateur avec quota de 100 destinataires par jour selon la documentation. Cela impose un script lié à ce compte, un contrôle des déclencheurs et un suivi des erreurs distinct. Microsoft Graph peut envoyer depuis un compte Outlook personnel au moyen de la permission déléguée `Mail.Send`. Il faut administrer une application, le consentement, le jeton et sa révocation. Dans les deux cas, vérifier les quotas effectifs, la reprise et la preuve de réception avant tout choix. Aucun service supplémentaire retenu. [Quotas Apps Script](https://developers.google.com/apps-script/guides/services/quotas) · [Permissions Microsoft Graph](https://learn.microsoft.com/graph/permissions-reference#mail-send)

## H — Relevé npm et sauvegarde

Relevé npm du 22 décembre à 17 h 41 Paris, verrou SHA-256 `B3A59FCD9CAA356D31E34FC4D93856418617398267D91806A2D64435FB9B6138`. Copie limitée à `package.json` et `package-lock.json`, installation des 297 paquets hors réseau, scripts d’installation désactivés. Le premier essai npm a échoué avant résolution, faute de pouvoir utiliser le même fichier vide comme configuration utilisateur et globale. Relance réussie avec deux fichiers vides. `npm outdated --json` a retourné 1 et 19 dépendances directes en retard (8 d’exécution, 11 de développement). `npm audit --json` a retourné 0 et zéro avis signalé de toutes sévérités pour ce verrou. Relevés bruts hors dépôt dans `%TEMP%/fr-audit-npm-9a0c9c1fb18c4c3d84d6f12850cc6786`.

Aucune mise à jour appliquée. Prioriser un arbitrage ciblé des correctifs compatibles pour Better Auth et React Router. Qualifier séparément les mises à niveau majeures de Blob, EmailJS, Vite ou ESLint. Aucun code privé transmis au registre. L’inventaire d’avis est daté et ne vaut pas garantie d’absence de vulnérabilité.

Le moteur et WSL répondent. La recette locale demeure arrêtée avec le code 255 et le volume conservé. Six fichiers de sauvegarde et preuve sont présents et la fixture GnuPG concorde avec son manifeste. Pas de relance ou restauration. Le test sur un second ordinateur suit le [guide](GUIDE-SAUVEGARDE-PORTABLE.md).

## Compteurs cumulés et qualification locale

| Poste | Engagement de cette fenêtre |
| --- | --- |
| Neon B | 1 enfant et 1 endpoint. Moins d’une minute écoulée du provisionnement à la suspension. Le relevé par branche renvoie encore 0 seconde de calcul et 0 octet écrit/transféré à la clôture. L’estimation active reste inférieure à 0,005 CU-h. |
| Vercel | 2 HEAD anonymes sur la même génération historique. 0 build Vercel, 0 déploiement, 0 appel applicatif de Function demandé. |
| Blob | 0 opération distante, 0 octet stocké ou transféré par un essai. |
| Resend | 0 envoi et 0 appel à l’API du compte. |
| H | 0 seconde branche, 0 restauration distante. Relevés npm réalisés depuis les manifestes. |

Le code qualifié est `19b515c5247292f89db8617e2329a754c7bbcf4d`. Le prévol rejette une absence non confirmée ou une Preview non attestée. Le contrôle distinct de région au build et au runtime est couvert. La configuration de sortie connectée et les identifiants de branche restent à intégrer après A.

- **291 tests automatisés réussis**, aucun ignoré, après contrôle du verrou historique. Le premier passage a obtenu 290/291, un prévol Windows ayant échoué sans la copie historique du verrou. Recopie sans écrasement depuis `D:/Marie/FamillesRurales-reprise-locale/scram/package-lock.json` après validation de son SHA-256 `87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2`.
- **20 contrôles PostgreSQL de référence et le scénario 011 réussis**, sur `fr-retour-backend-dd830b13f219` jetable conservé. Les preuves de restauration et de secours HTTP restent valides dans le périmètre local.
- **Chrome et Firefox réussis**, sans capture. Le premier lancement Firefox n’a pas ouvert le débogage local dans le délai. La relance isolée a réussi sans modification des délais ni des scénarios.
- **Deux builds publics reproductibles**, 65 fichiers et neuf PDF historiques identiques dans chacun. Empreinte `abdf27963bfb112a69aaf7b5332ff766799ab20b8bb92f6b15f3568d8fda9ece` dans les conditions du worktree Windows. Les deux sorties ont été contrôlées par signatures de secrets et noms de fichiers sensibles. Aucun signal. Cette preuve ne qualifie pas le bundle de la Function réellement produit par Vercel. ESLint et `git diff --check` réussis.

## Relevé des opérations

- Lecture des consignes et plans et état Git avec `git status --short --branch`. Consultation des documentations officielles référencées. Vérification anonyme par `curl.exe --head --silent --show-error --max-time 12` sur `https://familles-rurales-48i1jsu2s-maries-projects-c8af82d2.vercel.app/`, sans suivi ni cookie. Relevé limité au statut et à l’hôte de redirection.
- Neon MCP : `describe_project`, `list_branches`, `list_postgres_endpoints` avec `project_id=odd-king-71032936`. `create_branch` avec le parent `br-wispy-frost-bg5mim4l` et le nom indiqué plus haut, deux essais et lecture de non-création intercalée. `run_sql` sur les identifiants de l’enfant, base `neondb`, rôles `neondb_owner` puis `fr_recette_migration`. `suspend_postgres_endpoint` sur `ep-floral-fog-bg5mrbs4`. Pas d’appel au projet de production.
- Requêtes de l’inventaire en lecture seule, dans l’ordre des rôles :

```sql
SELECT current_database() AS base,current_user AS role,
(SELECT jsonb_object_agg(n,tt) FROM (SELECT table_schema AS n,jsonb_agg(table_name ORDER BY table_name) AS tt FROM information_schema.tables WHERE table_schema IN ('app_auth','app_preparation','app_alertes','app_operateur','app_journal','app_gel') GROUP BY table_schema) s) AS tables,
(SELECT jsonb_agg(jsonb_build_object('role',rolname,'login',rolcanlogin) ORDER BY rolname) FROM pg_roles WHERE rolname IN ('fr_recette_service','fr_recette_migration','fr_recette_alertes','fr_recette_preparation','neondb_owner')) AS roles;

SELECT current_user,session_user,current_database(),(SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS ssl,
(SELECT version FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls,
(SELECT jsonb_object_agg(nspname,pg_get_userbyid(nspowner)) FROM pg_namespace WHERE nspname IN ('app_auth','app_alertes','app_preview')) AS proprietaires,
EXISTS (SELECT FROM information_schema.columns WHERE table_schema='app_auth' AND table_name='profil_securite' AND column_name='espaces_gestion') AS colonne_009,
to_regclass('app_auth.parametres_maintenance') IS NOT NULL AS table_008,
to_regclass('app_alertes.politique') IS NOT NULL AS table_011,
to_regclass('app_preview.admission') IS NOT NULL AS table_gel;
```

- Audit npm avec les options `--registry=https://registry.npmjs.org/`, `--userconfig=<fichier vide>`, `--globalconfig=<autre fichier vide>`. Appels `npm ci --offline --ignore-scripts --no-audit --no-fund`, `npm outdated --json`, `npm audit --json`. Aucune autre transmission de données.
- Qualification locale avec `node --test --test-concurrency=2 'tests/**/*.test.mjs'`, le lanceur `powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur`, `node --test --test-concurrency=1 --test-name-pattern 'cartes historiques' tests/integration/verification-equipe-navigateurs.mjs` puis `--test-name-pattern 'firefox.*cartes historiques'` pour la relance. Builds dans deux dossiers temporaires neufs avec `node node_modules/vite/bin/vite.js build --configLoader runner --outDir <dossier neuf>`, `node scripts/recette/verifier-build.mjs <sortie>`, `node scripts/recette/empreinte-livraison.mjs <sortie> <SHA de base>` et `npm.cmd run lint`. Les manifests et signatures ont été comparés en local.
- Diagnostic local via `wsl.exe --list --quiet`, `docker context inspect`, `docker inspect --format … fr-candidat-commun-local`, `netstat -ano -p TCP`, `Get-ChildItem` et `Get-FileHash -Algorithm SHA256`. Aucun secret exposé.
