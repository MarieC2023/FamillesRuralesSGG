# Lot 03 — Plan de mise en place des environnements de recette

État des lieux du 06/12/2026, sur `feature/preparation-environnements` à partir de `256d68f`. L'inventaire et le plan sont validés. Les deux ressources de recette sont créées. La configuration des accès et des communications fera l'objet d'une validation distincte. La mise en place vise une Preview capable d'éprouver les communications et l'isolation du backend. Le site en production continue de fonctionner avec sa configuration actuelle. Les accès `psql` ont été vérifiés le 07/12/2026. Le 08/12, les connexions locales `pg` des rôles de migration et de service ont été validées après correction de la sonde. Le nettoyage du terminal interactif est vérifié. La séparation des rôles, la matrice des droits et le SQL hors ligne comme base de migration sont validés. L’amorçage du schéma vide et la génération sur le catalogue réel sont vérifiés. Le 09/12, la migration a été appliquée et vérifiée en recette. Les contrôles locaux du service et du pooler sont validés. Les communications depuis Vercel restent à éprouver.

Le plan s'appuie sur les références validées du projet. [Feuille de route](ROADMAP.md) · [Règles du projet](AGENTS.md) · [Conception validée](CONCEPTION-TECHNIQUE.md) · [Plan de recette](RECETTE-LOT-02.md)

## 1. État des lieux

| Élément | Vérifié le 06/12/2026 | État cible |
|---|---|---|
| GitHub | `develop` et la branche de conception publiées sur `256d68f`. `main` sur `3a82bfa`. | Développer sur une branche de travail. Utiliser la Preview de la branche de travail pour les contrôles sans secrets de recette. Réserver les essais avec accès Blob ou Neon à la Preview de `develop` après intégration et déploiement autorisés. |
| Vercel public | Le site public répond. GitHub signale une Preview réussie sur `256d68f` et un déploiement Production réussi sur `3a82bfa`. La vue d'ensemble Vercel confirme le domaine `familles-rurales-sgg.vercel.app`, le statut `Ready` et `main` comme branche source et branche de mise à jour de la production. | Garder le domaine public et la branche de production. Vérifier l'accès à une URL stable et protégée de recette pour les essais. |
| Vercel privé | Les réglages généraux et la vue d'équipe confirment le projet `familles-rurales-sgg` dans l'équipe **Marie's projects**, avec le badge **Hobby**. Vercel Authentication est activée en mode `(Legacy) Standard Protection`. Le build est configuré pour Vite et Node.js 22.x. Fluid Compute est activé, la région des fonctions est `iad1` et le profil CPU est Standard. La durée maximale par défaut des fonctions est de 300 secondes et le basculement régional est désactivé. Le pare-feu est actif. La page Rules ne montre aucune règle personnalisée, aucun blocage IP et aucune exception aux protections système. Les compteurs visibles sur la page Usage ont été relevés. Certaines rubriques affichent « No Data ». L'accès MCP a été refusé et sa déclaration locale retirée. | Inventaire manuel en lecture seule via le tableau de bord. Consigner les noms, types, régions, portées et compteurs après lecture des captures. |
| Neon future production | L'organisation consultée est Free. **Familles Rurales**, PostgreSQL 18 sur AWS à Francfort, était son seul projet avant la création de la recette. `production` est sa seule branche, par défaut et non protégée. Le compute lecture/écriture est au repos. Son champ `pooler_enabled` est à `false`. L'historique configuré vaut 6 h. | Réserver le projet à la production future. La disponibilité d'une URL mutualisée se vérifie en recette. Aucun test de connexion ou requête SQL n'a été exécuté sur la future production. |
| Neon recette | Projet indépendant `familles-rurales-recette` créé sur l'organisation Free, PostgreSQL 18 sur AWS Francfort. Sa branche initiale `recette` est prête, par défaut et sans branche parente. Les deux rôles SQL de recette sont créés. | Réserver la recette aux données synthétiques. Les essais locaux avec `psql` et `pg` sont validés pour les deux rôles. La migration `001_app_auth.sql` est appliquée et vérifiée. Les droits effectifs et la résolution locale du schéma via le pooler sont validés. |
| Vercel Blob | `familles-rurales-sgg-recette` créé dans l'équipe **Marie's projects** sur Hobby. Mode **Private**, région Francfort (`fra1`). Le projet Vercel contient le secret `BLOB_RECETTE_READ_WRITE_TOKEN` limité à **Preview / develop**, ajouté manuellement avec le jeton du store. | Conserver le store sans liaison automatique et vérifier son accès sur un futur déploiement de recette autorisé. |
| Dépôt et environnement local | `vercel.json` contient uniquement la réécriture générale vers la SPA. Aucun dossier `api/`, fichier d'environnement ou lien `.vercel/` trouvé dans le dépôt. React 19.1.0, React Router DOM 7.18.7 et Vite 6.4.6 sont verrouillés. Le verrou contient `pg@8.23.1`, `better-auth@1.7.29` et `@vercel/blob@2.4.0`, ainsi que `auth@1.7.29` en développement. `@vercel/functions` est absent. | Configuration serveur et entrées d'API minimales pour la recette après validation. Les fichiers d'environnement locaux doivent être explicitement protégés avant de recevoir une valeur réelle. |

Les statuts GitHub attestent la réussite du déploiement à l'instant enregistré. Les constats du tableau de bord privé et leurs limites figurent ci-dessous. [Site public](https://familles-rurales-sgg.vercel.app/) · [Historique GitHub](https://api.github.com/repos/MarieC2023/FamillesRuralesSGG/deployments?per_page=10) · [Statut Preview](https://api.github.com/repos/MarieC2023/FamillesRuralesSGG/deployments/8323023986/statuses) · [Statut Production](https://api.github.com/repos/MarieC2023/FamillesRuralesSGG/deployments/8307888755/statuses)

### Réglages généraux Vercel observés

- La barre d'outils Vercel hérite du réglage d'équipe pour les déploiements de préproduction et de production. L'état effectif à l'échelle de l'équipe reste à vérifier si nécessaire.
- Aucun suffixe personnalisé de Preview n'est visible. Le champ affiche le suffixe par défaut `.vercel.app` et l'écran indique que la personnalisation relève d'une option payante.
- Dans **Data Preferences**, l'option d'amélioration des modèles avec les données du projet est activée sur la capture. Selon Vercel, la participation peut couvrir le code, les conversations avec ses agents, la télémétrie de build et de déploiement, les erreurs de build et le trafic agrégé. Vercel déclare anonymiser les données et masquer les éléments sensibles avant usage ou partage.
- Le retrait est possible au niveau du projet dans **Project Settings → General → Data Preferences** lorsque le partage est autorisé au niveau de l'équipe. Il s'applique immédiatement aux futures utilisations et transmissions pour l'entraînement des modèles. Les données déjà transmises ne peuvent pas être rappelées. Les usages d'amélioration des services hors entraînement prévus sur Hobby restent applicables.
- Désactivation proposée pour `familles-rurales-sgg` uniquement, en attente d'autorisation explicite. La documentation présente ce réglage comme une préférence d'entraînement et de partage. Aucun effet sur le site en service ni besoin de redéploiement n'est attendu. Si le changement est validé, vérifier la persistance du réglage et l'accès au site public. [FAQ officielle Vercel sur les préférences de données](https://vercel.com/changelog/updates-to-terms-of-service-march-2026)

### Vue d'ensemble du projet Vercel

- **Production** — Déploiement `Ready` depuis `main`, commit `3a82bfa`, sur le domaine `familles-rurales-sgg.vercel.app`.
- **Firewall** — Carte active, état normal et aucun événement récent affiché sur la vue de 24 heures. Le détail des règles figure dans la section Pare-feu.
- **Observability** — Sur les 6 heures affichées, 11 requêtes CDN, aucune invocation de fonction et un taux d'erreur de 0 %. Ces mesures ponctuelles ne renseignent pas la consommation de la période de quota.

### Vue d'ensemble de l'équipe Vercel

- **Équipe et offre** — **Marie's projects**, **Hobby**. La carte `familles-rurales-sgg` affiche le dépôt GitHub `MarieC2023/FamillesRuralesSGG`. Les Previews récentes visibles incluent `develop`, `feature/conception-technique` et `feature/validation-vercel-hobby`.
- **Usage d'équipe, 30 derniers jours** — Stockage des déploiements : **528,76 Mo sur 10 Go**. Requêtes CDN : **2,4 k sur 1 million**, valeur arrondie par le tableau de bord. Fast Data Transfer : **235,24 Mo sur 100 Go**. Les trois compteurs affichés sont sous le seuil de 70 % du plan. Le stockage des déploiements est un compteur distinct du stockage Blob. Les relevés détaillés figurent dans la section Usage ci-dessous.

### Environnements Vercel observés

| Environnement | Suivi des branches et domaines affichés |
| --- | --- |
| Production | Branche `main`. Domaine `familles-rurales-sgg.vercel.app` et deux adresses supplémentaires détaillées ci-dessous. |
| Preview | Toutes les branches Git non affectées à un autre environnement. Aucun domaine personnalisé affiché. |
| Development | Accès indiqué via la CLI. Aucun domaine personnalisé affiché. |

La page **Domains** du projet affiche uniquement `familles-rurales-sgg.vercel.app`, affecté à Production. L'infobulle du badge « +2 » de la ligne Production dans **Environments** affiche ces deux adresses `vercel.app`.

- `familles-rurales-sgg-maries-projects-c8af82d2.vercel.app`
- `familles-rurales-sgg-git-main-maries-projects-c8af82d2.vercel.app`

Leur présence dans cette vue est confirmée. Leur accessibilité anonyme reste non testée.

Aucun environnement personnalisé n'est configuré. Le tableau de bord réserve cette fonctionnalité à l'offre Pro.

Le plan conserve la recette sur Preview. Vercel permet de limiter chaque variable Preview à une branche Git. Réserver les variables de recette à **Preview / develop**. Les essais sur la Preview de la branche de travail se font sans secrets de recette. Vérifier qu'une autre branche Preview ne reçoit aucun secret de recette et que les liaisons automatiques de stockage n'élargissent pas ces portées. [Variables Preview par branche](https://vercel.com/docs/environment-variables#preview-environment-variables)

### Adresse de recette observée

La page du dernier déploiement Preview de `develop` indique le statut **Ready / Latest** et le commit `256d68f`. Le bloc **Domains** affiche l'alias de branche `familles-rurales-sgg-git-develop-maries-projects-c8af82d2.vercel.app` et une URL propre à ce déploiement.

L'alias de branche est l'origine HTTPS prévue pour la recette sur `develop`. Lors du contrôle manuel, le site ne s'affiche pas sans connexion Vercel. La responsable confirme ensuite l'affichage du site avec son compte Vercel. Le maintien de l'alias reste à vérifier lors d'un futur déploiement autorisé avant de l'utiliser pour Better Auth.

### Stockage Vercel observé

- Avant la création du store de recette, la vue **Storage / All Projects** de l'équipe Hobby n'affichait aucun store provisionné. Blob et Neon étaient présentés comme des options de création. Le projet Neon réservé à la future production, vérifié séparément dans Neon, ne figure pas comme ressource Storage dans cette vue Vercel.
- Après création, la fiche du store confirme le mode **Private**, la région `fra1` et le badge d'équipe **Hobby**. L'écran affiche 3 opérations avancées sur 2 000 et 0 octet transféré sur 10 Go. Vercel décompte la création comme une opération avancée. [Tarifs Blob sur Hobby](https://vercel.com/docs/vercel-blob/usage-and-pricing#hobby)

### Variables d'environnement Vercel observées

- Lors de l'inventaire initial, la vue **Environment Variables → Projects** ne listait aucune variable. Après configuration Blob, la liste du projet avec **All Environments** affiche uniquement `BLOB_RECETTE_READ_WRITE_TOKEN` avec un cadenas, et la cible **Preview / develop**. L'accès aux variables système est activé. Ces constats portent sur les vues consultées.
- Le 09/12/2026, la responsable a vérifié après enregistrement quatre variables de projet limitées à **Preview / develop**. `APP_ENV=recette` et `BLOB_RECETTE_STORE_ID` sont de type **Config**. `DATABASE_URL` et `BLOB_RECETTE_READ_WRITE_TOKEN` sont de type **Secret**. L'identifiant du store privé de recette a été relevé dans **Settings → Store Information → Unique Store ID**. Les valeurs des secrets sont restées masquées et aucun redéploiement n'a été déclenché.
- L'onglet **Shared** ne contient aucune variable partagée d'équipe, d'après le relevé de la responsable technique. L'onglet **CI** n'a pas été vérifié.

### Protection des déploiements Vercel observée

- **Vercel Authentication** — `Require Log In` est activé en mode `(Legacy) Standard Protection`. Vercel indique que ce mode protège les URL de Preview et de déploiement, avec exemption pour les URL de production à jour. La portée effective des URL historiques reste à vérifier lors de la recette. [Protection des déploiements](https://vercel.com/docs/deployment-protection#legacy-standard-protection)
- **Trusted Sources** — La seule entrée affichée est le projet lui-même. Les jetons OIDC atteignent les déploiements protégés de l'environnement correspondant. Le réglage autorise aussi `development` vers `preview`. Cette configuration concerne l'accès HTTP aux déploiements. L'autorisation des stores Blob et l'isolation des projets Neon sont des contrôles distincts. [Portée de Trusted Sources](https://vercel.com/docs/errors/trusted_sources_environment_mismatch)
- **Autres réglages** — Protection par mot de passe, Trusted IPs, OPTIONS Allowlist et Protected Sourcemaps désactivés. Aucun secret de contournement pour l'automatisation, lien de partage actif ou domaine d'exception n'apparaît dans les captures.

### Configuration de build et de déploiement observée

- **Framework Settings** — Preset Vite. Les surcharges explicites sont `npm run build` pour la commande de build et `dist` pour la sortie. Les commandes d'installation et de développement utilisent les réglages par défaut. La racine affichée est `./`. L'inclusion des fichiers hors racine est activée et l'option d'ignorance des déploiements sans changement de la racine est désactivée. **Ignored Build Step** est réglé sur **Automatic**.
- **Exécution** — Node.js **22.x** pour les builds et les fonctions Node.js. Machine de build **Basic**, avec 2 vCPU et 8 Go de mémoire. Les builds concurrents à la demande sont désactivés et les builds de production sont prioritaires.
- **Promotion et rétention** — Aucun **Deployment Check** configuré et **Rolling Releases** désactivé. La politique de rétention affichée est de **30 jours** pour les déploiements annulés, en erreur, de préproduction et de production. Il s'agit de la rétention des déploiements Vercel, distincte de celle des copies techniques.
- **OIDC Policies** — Aucune politique entrante pour Vercel CLI ou VCR dans cet écran. Ce relevé est distinct des réglages **Trusted Sources** et des futures liaisons Blob.

### Configuration Vercel Functions observée

- **Fluid Compute** — Activé au niveau du projet. Les changements sur cet écran nécessitent un nouveau déploiement pour prendre effet, d'après le tableau de bord.
- **Function Region** — `iad1`, affichée sous **North America**. Le tableau de bord indique une seule région possible sur Hobby. Pour la recette, prévoir une région européenne proche du projet Neon à Francfort, si elle est disponible. Préférer un réglage limité au déploiement de recette et vérifier la région effective dans les détails de la Preview avant toute utilisation du backend. Toute modification du réglage partagé du projet nécessite une validation distincte. [Régions des Vercel Functions](https://vercel.com/docs/functions/configuring-functions/region)
- **Function CPU** — Profil **Standard** du forfait Hobby, 1 vCPU et 2 Go de mémoire.
- **Advanced Settings** — Durée maximale par défaut de **300 secondes** au niveau du projet. Une éventuelle surcharge par fonction reste à vérifier lorsque les fonctions de recette seront déployées. **Function Failover** est désactivé et l'écran indique que cette option est réservée à Enterprise.

### Pare-feu Vercel observé

- **Firewall → Overview** — Pare-feu et protections système actifs, état normal, **0 règle personnalisée** et aucune règle appliquée affichée. **Bot Protection** est inactive. Le jeu de règles **OWASP** est présenté avec une option de mise à niveau.
- Sur la période **Past Day**, la vue affiche **60 requêtes autorisées** et aucune alerte active. Les autres catégories de trafic sont affichées avec un tiret. Ces indicateurs décrivent la période affichée.
- **Firewall → Rules** — Aucun **System Bypass**, aucune règle **IP Blocking** et aucune **Custom Rule**. Aucune limitation de débit personnalisée n'est configurée. **Traffic Sources** et **OWASP Core Ruleset** affichent une option de mise à niveau. Le bouton **Enable Attack Mode** indique que ce mode est inactif.
- La fenêtre de mise à niveau affichée concerne **Priority Projects**. Pour la future limitation prévue par la conception, vérifier les options WAF disponibles sur Hobby avant toute configuration. [Règles WAF](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules) · [Limitation WAF](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

### Usage de l'équipe Vercel

Relevé de la page **Usage** pour les 30 jours du 6 novembre au 6 décembre 2026, selon la période affichée.

| Compteur | Consommation et quota affichés |
| --- | --- |
| Fast Data Transfer | 239,01 Mo sur 100 Go |
| Fast Origin Transfer | 0 o sur 10 Go |
| Private Data Transfer et PrivateLink Data Transfer | 0 o chacun, sans quota affiché |
| Requêtes CDN | 2 422 sur 1 000 000 |
| Temps CPU des requêtes CDN | 1 s sur 1 h |
| Durée des builds | 4 min sur 100 h, valeur arrondie affichée |
| Nombre de builds | 20 terminés, 0 en erreur |
| Temps CPU des builds | 40 min incluses, sans quota affiché |
| Stockage des déploiements | 528,76 Mo sur 10 Go |
| Stockage des fonctions | 0 o sur 10 Go |
| Stockage Blob, tous stores de l'équipe | 0 o sur 1 Go |
| Opérations simples Blob, tous stores de l'équipe | 0 sur 10 000 |

Les rubriques restantes signalées « No Data » ne fournissent aucune mesure exploitable pour la période. Le stockage des fonctions et le temps CPU des requêtes CDN ne renseignent pas la consommation d'exécution des fonctions. Les opérations avancées et le transfert propres à Blob restent à suivre en recette.

### Inventaire manuel depuis le tableau de bord

Le 06/12/2026, la responsable technique a refusé le consentement et révoqué l'accès depuis Vercel. Selon l'écran qu'elle a vérifié, la demande `openid` présentait 30 permissions de lecture et d'écriture et 5 de lecture seule. La restriction au projet `familles-rurales-sgg` était possible, mais les écrans ne permettaient pas de sélectionner les permissions individuellement. Les droits proposés couvraient notamment les déploiements, les variables, Blob, les protections, les domaines, le DNS et les achats. La déclaration Vercel a été retirée du profil local Codex. L'authentification Neon et la lecture du projet Familles Rurales ont été vérifiées après le retrait.

La responsable relève une page du tableau de bord à la fois et transmet une capture recadrée. L'inventaire consigne les réglages observés et laisse les autres à vérifier. Les valeurs d'environnement, les clés, les jetons et les liens de contournement n'entrent pas dans les captures ou le compte rendu. Le connecteur, les jetons d'accès et la CLI Vercel sont exclus de ce jalon.

| Contrôle d'inventaire | Informations à relever sur les captures |
|---|---|
| Offre, équipe, projet, GitHub, branche de production, Previews et fonctions | Relever l'équipe, le nom du projet, le forfait, le dépôt lié, les branches, les réglages de Preview et de build, la majeure Node.js, Fluid compute, les régions et les durées. |
| Protection et pare-feu | Lire le réglage de protection effectif et la version active du pare-feu. Consigner les modes, la portée et les types de règles, sans copier de données personnelles ou d'identifiants de contournement. |
| Variables | Relever uniquement les noms, environnements cibles et branches éventuelles. Garder les valeurs masquées. |
| Stores Blob, régions et liaisons | Relever dans Storage les stores de l'équipe, leur mode d'accès, leur région et leurs liaisons aux projets ou environnements. |
| Consommation et quotas | Relever Usage au périmètre approprié, avec période et valeurs agrégées. Comparer à l'enveloppe Hobby et à la marge de 30 %. |
| Isolation | Contrôler les portées effectives du projet et des variables, les liaisons Blob et la protection des anciens déploiements. Les essais cloud sur ressources synthétiques restent conditionnés à l'autorisation de création. |

[Variables d'environnement](https://vercel.com/docs/environment-variables/managing-environment-variables) · [Stores Blob](https://vercel.com/docs/vercel-blob) · [Consommation Vercel](https://vercel.com/docs/pricing/manage-and-optimize-usage)

## 2. Séparation des environnements et configuration Vercel

| Environnement | Vercel | Neon et Blob |
|---|---|---|
| Local | Vite et doubles de test par défaut. Les essais cloud locaux sont un choix explicite réservé à la recette. | Données synthétiques. Tout identifiant local autorisé appartient aux ressources de recette et reste hors Git. |
| Recette | Preview de la branche de travail pour les contrôles sans secrets, puis **Preview / develop** pour les essais connectés et les Secrets de recette. Origine HTTPS canonique explicite pour Better Auth, sans joker de domaine. Accès confirmé avec le compte Vercel de la responsable et site inaccessible sans connexion lors du contrôle de l'alias de `develop`. | Projet Neon et store privé distincts, dans des régions UE disponibles et proches des fonctions. Compte technique et secrets propres à la recette. |
| Production | `main`, domaine public et paramètres en service. Les identifiants de recette sont interdits dans l'environnement Production. | Projet Neon existant réservé. Les secrets, la liaison au futur store et la connexion de l'application seront soumis à une autorisation séparée. |

Le lien Git, la branche de production, le preset Vite, la commande `npm run build`, la sortie `dist` et Node.js 22.x ont été relevés. Conserver cette configuration pour la recette. Fluid Compute est déjà activé et la région par défaut est `iad1`. La durée maximale par défaut est de 300 secondes. Valider un réglage de région propre à la Preview européenne avant le raccordement des fonctions à Neon. Privilégier une configuration déployée avec la branche autorisée. Les routes `/api` et les futurs alias documentaires priment sur la réécriture SPA. Les routes publiques restent utilisables lorsque Neon ou sa configuration sont indisponibles. L'accès aux déploiements techniques doit être maîtrisé. Si la protection Vercel nécessite un accès technique, distinguer cet accès des comptes applicatifs synthétiques. [Vite sur Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Node.js](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) · [Variables par environnement](https://vercel.com/docs/environment-variables) · [Protection des déploiements](https://vercel.com/docs/deployment-protection)

Pour Blob, choisir **Private** dès la création, et une région UE, Francfort si le tableau de bord la propose pour le store et les fonctions. La région et le mode d'accès ne sont pas modifiables après création. Commencer par vérifier si OIDC peut limiter au niveau du store les déploiements effectivement autorisés. Un attribut d'environnement dans le jeton ne prouve pas cette restriction. Si elle ne peut pas être démontrée, utiliser des jetons distincts par store, explicites côté serveur et injectés exclusivement dans **Preview / develop**, sans liaison OIDC croisée. Éviter les variables partagées à l’échelle de l’équipe, les injections implicites sur tous les environnements et l'activation d'un store de production. Deux projets Vercel séparés restent un arbitrage si la frontière ne peut être démontrée sur le projet existant. Ils ne constituent pas une garantie de quotas supplémentaires. [Stores Blob](https://vercel.com/docs/vercel-blob) · [Configuration SDK et liaison du store](https://vercel.com/docs/vercel-blob/using-blob-sdk) · [Authentification OIDC](https://vercel.com/changelog/vercel-private-blob-is-now-generally-available) · [Attributs OIDC](https://vercel.com/docs/oidc/reference)

Sur la Preview, tester la route de maintenance avec une invocation contrôlée. La véritable exécution Cron nécessite un déploiement de type Production **dans un projet de test isolé**, sans données ou secrets du site réel, et une autorisation distincte. Prévoir cette preuve lorsque le traitement de purge sera disponible. Le lot 03 initialise et valide les fondations nécessaires à ce test. [Cron Jobs et environnements](https://vercel.com/docs/schedules/cron-jobs/quickstart)

## 3. Variables et permissions techniques

Les noms ci-dessous décrivent des contrats de configuration. Les noms applicatifs proposés pourront être arrêtés avec l'implémentation. Les valeurs sont conservées dans le coffre de la responsable et les Secrets Vercel limités à **Preview / develop**. Aucune valeur n'apparaît dans les journaux, les captures, le frontend, les fichiers suivis ou le compte rendu. Vérifier les réglages par nom, cible et présence. Les modifications d'environnement s'appliquent aux nouveaux déploiements, d'où le contrôle des anciennes Previews et la révocation des accès d'essai devenus inutiles. [Variables sensibles Vercel](https://vercel.com/docs/environment-variables/sensitive-environment-variables) · [Variables publiques de Vite](https://vite.dev/guide/env-and-mode) · [Configuration Better Auth](https://better-auth.com/docs/reference/options)

| Nom ou réglage | Portée et usage |
|---|---|
| `APP_ENV`, origine canonique et références attendues du projet et du store | Contrôle d'environnement côté serveur. Les paramètres du navigateur ne choisissent pas les cibles. Valider chaque dépendance au démarrage de son groupe de fonctions. |
| `DATABASE_URL` | Secret serveur réservé à **Preview / develop**, avec le rôle SQL de service et la connexion mutualisée vérifiée en TLS. |
| Connexion directe, nom proposé `DATABASE_URL_UNPOOLED` | Migrations contrôlées et copies techniques via un rôle distinct. Dans l'outil d'administration autorisé uniquement, hors des variables du runtime. |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Secret aléatoire distinct et origine HTTPS stable de recette, réservés à **Preview / develop**. Définir les origines autorisées et limiter les routes utilisées lors des essais. |
| `BLOB_RECETTE_READ_WRITE_TOKEN` | Secret de projet limité à **Preview / develop**, alimenté manuellement avec le jeton du seul store privé de recette après validation de la procédure. Utilisé uniquement côté serveur et transmis explicitement au SDK. |
| `CRON_SECRET` | Secret technique distinct pour les essais Preview de la maintenance, limité à **Preview / develop** quand la route existe. Tout futur projet isolé de test Cron requiert une autorisation et un secret distincts. |
| Clé HMAC de limitation, nom proposé `AUTH_RATE_LIMIT_SECRET` | Prévoir en recette un Secret limité à **Preview / develop** lorsque les compteurs d'authentification seront implémentés. |

Sur Neon, distinguer le rôle propriétaire réservé à la responsable, le rôle de migration qui possède ou modifie le schéma et le rôle de service. Accorder au service les permissions précises sur les tables et séquences réellement utilisées. Retirer au rôle de service `CREATE`, les privilèges d'administration de rôles et les accès de gestion de branche. Sur Blob, limiter les membres pouvant gérer les stores ou générer les jetons. Une séparation des modules dans un même projet Vercel ne constitue pas un cloisonnement de secrets entre fonctions du même déploiement. Tester les refus au niveau des fournisseurs. Avant toute future production, tenir compte du fait que les branches Neon protégées sont réservées aux offres payantes et valider les mesures prévues dans la conception. [Pool Neon](https://neon.com/docs/connect/connection-pooling) · [Branches Neon](https://neon.com/docs/manage/branches) · [Adaptateur PostgreSQL de Better Auth](https://better-auth.com/docs/adapters/postgresql)

### Préparation PostgreSQL et variables restantes

Les opérations proposées ciblent uniquement `familles-rurales-recette` et sa branche `recette`. Après autorisation, identifier la base effective avant toute opération SQL. Le compte propriétaire sert à la configuration initiale. Le schéma dédié `app_auth` est retenu. Sa création et la vérification de sa résolution via la connexion mutualisée suivent les étapes autorisées en section 4. [Schémas PostgreSQL 18](https://www.postgresql.org/docs/18/ddl-schemas.html) · [Adaptateur PostgreSQL Better Auth](https://better-auth.com/docs/adapters/postgresql)

| Rôle proposé | Droits à valider |
| --- | --- |
| `fr_recette_migration` | `LOGIN`, connexion directe TLS et propriété du seul schéma applicatif. Crée et modifie les objets de ce schéma via les migrations relues. Aucun droit d'administration des rôles, de création de base ou de réplication. |
| `fr_recette_service` | `LOGIN`, connexion mutualisée TLS, `CONNECT` sur la base de recette, `USAGE` sur le schéma, droits de lecture et de mutation accordés table par table selon les requêtes réellement utilisées. Accorder `USAGE` sur les séquences nécessaires. Aucun droit de création d'objet, de modification de schéma ou d'administration de rôles. |

Les deux rôles de recette ont été créés via SQL. Les définitifs sont dans le coffre et les connexions `psql` directe pour la migration et mutualisée pour le service sont vérifiées depuis le 07/12. Le relevé de catalogue exclut `neon_superuser` et tout droit de création permanente ou temporaire. Le test `psql` du service a confirmé les deux refus DDL. Les contrôles locaux `pg@8.23.1` ont confirmé le 08/12 les deux connexions et les refus DDL des deux rôles. Les opérations administratives et les migrations utilisent l'endpoint direct. [Rôles Neon](https://neon.com/docs/manage/roles) · [Pool Neon](https://neon.com/docs/connect/connection-pooling) · [Privilèges PostgreSQL 18](https://www.postgresql.org/docs/18/ddl-priv.html)

Portées des variables à soumettre à validation. `DATABASE_URL` et, lorsque le schéma d'authentification est utilisé, `BETTER_AUTH_SECRET` sont des **Secrets** de serveur réservés à **Preview / develop**. `APP_ENV` et `BETTER_AUTH_URL` sont de type **Config**, de même portée, avec l'alias HTTPS de recette comme origine Better Auth. `DATABASE_URL_UNPOOLED` reste dans l'outil d'administration autorisé. `AUTH_RATE_LIMIT_SECRET` et `CRON_SECRET` attendent les fonctions correspondantes et leur périmètre d'essai autorisé. Les modules Blob et Neon valident chacun les seules variables dont ils dépendent. Aucune de ces variables serveur n'utilise le préfixe `VITE_`.

### Région des fonctions de recette

Vercel Hobby permet une seule région par configuration de déploiement. Vercel documente `regions: ["fra1"]` dans `vercel.json` et les surcharges par fonction. Prévoir un premier essai sur une configuration réservée à un déploiement Preview autorisé. Conserver `iad1` comme réglage actuel du tableau de bord et empêcher l'intégration de la surcharge de recette sur `main` sans revue. Si la surcharge doit rester dans une configuration commune aux branches, soumettre une configuration conditionnelle `vercel.ts` à arbitrage. Elle doit conserver le comportement de la SPA et conditionner la surcharge à **Preview / develop** via `VERCEL_ENV` et `VERCEL_GIT_COMMIT_REF`. Ne pas déduire la région d'exécution de la région du store ou du CDN. Vérifier `VERCEL_REGION=fra1` à l'exécution dans la future Preview, sans exposer de secrets. [Région des fonctions](https://vercel.com/docs/functions/configuring-functions/region) · [Configuration Vercel par déploiement](https://vercel.com/docs/project-configuration/vercel-json#regions) · [Configuration conditionnelle](https://vercel.com/docs/project-configuration/vercel-ts) · [Variables système Vercel](https://vercel.com/docs/environment-variables/system-environment-variables)

### Sondes Vercel préparées le 09/12/2026

Les deux fonctions Node sont temporaires. Elles acceptent une requête `POST` de même origine sur l'alias de branche protégé par Vercel Authentication. Elles exigent `VERCEL_ENV=preview`, `VERCEL_GIT_COMMIT_REF=develop`, `APP_ENV=recette` et `VERCEL_REGION=fra1` avant tout appel à un fournisseur. La surcharge de région vise uniquement les deux fonctions. Seuls leurs chemins sont exclus de la réécriture vers la SPA. Les fonctions ne partagent aucun client de service avec les routes publiques.

| Sonde | Entrées et résultat attendu |
| --- | --- |
| `/api/recette-neon` | `DATABASE_URL` de type **Secret**, exclusivement **Preview / develop**. URL mutualisée de `fr_recette_service` vers `neondb`, avec `sslmode=verify-full` et `channel_binding=require`. La sonde compare l'empreinte de l'hôte direct dérivé, vérifie le certificat et son nom d'hôte et exige SCRAM-SHA-256-PLUS. Elle rapporte la version TLS et quatre transactions en lecture seule sur deux connexions, avec deux backends distincts par série et résolution non qualifiée de `app_auth`. Le pool local à l'invocation est fermé. |
| `/api/recette-blob` | `BLOB_RECETTE_READ_WRITE_TOKEN` existant et `BLOB_RECETTE_STORE_ID` de type **Config** avec l'identifiant relevé dans le tableau de bord du seul store de recette. Portée identique **Preview / develop**. La sonde vérifie la correspondance avec le jeton avant le premier appel SDK. Elle attend un refus anonyme, un conflit avec l'ETag périmé, la version récente en lecture à l'origine et l'absence de l'objet synthétique après suppression. |

La responsable a enregistré `APP_ENV=recette`, `DATABASE_URL` et `BLOB_RECETTE_STORE_ID` manuellement au niveau du projet, puis vérifié le type et la portée **Preview / develop** des quatre variables. Cette vérification du tableau de bord précède les essais d'isolation sur les futurs déploiements. L'identifiant de migration reste hors de Vercel. Les variables Better Auth restent prévues pour un appel qui requiert ce composant dans le runtime. Les sondes Vercel utilisent seulement les paramètres nécessaires à leurs propres appels.

Après autorisation de déploiement, ouvrir l'alias de branche avec le compte Vercel autorisé, puis déclencher séparément les deux POST depuis la même origine. Sur une Preview de la branche de travail, vérifier qu'une requête reçue par la sonde renvoie `404` avant tout appel au fournisseur. Vérifier aussi l'accès anonyme refusé par la protection Vercel, et le comportement de la SPA, des liens PDF et de la page 404. Après les essais, retirer les fonctions et la surcharge associée dans un changement autorisé.

**Contrôles locaux.** `npm.cmd run lint` a d'abord relevé un `throw` dans le `finally` Blob. Le nettoyage a été isolé dans une fonction avec remontée du résultat et le second lint a réussi. `npm.cmd run build` a réussi avec Vite 6.4.6. Une simulation sans réseau a vérifié les refus de configuration, de provenance et de méthode, la réécriture des routes usuelles et le cycle Blob avec un SDK simulé. Le routage Vercel, les portées effectives, la région et les appels réels restent à vérifier en Preview.

## 4. Dépendances et accès PostgreSQL de recette

- `pg` pour la connexion Node.js mutualisée à Neon, dans le serveur.
- `@vercel/blob` pour le store privé, la lecture à l'origine et les écritures conditionnelles par ETag. Vérifier le support des méthodes et du mode d'authentification choisis dans la même version.
- `better-auth` pour l'adaptateur PostgreSQL et la génération du schéma de base. Confirmer l'outil officiel de migration associé et sa version, générer puis relire le SQL avant application en recette. L'écran de connexion, les parcours utilisateurs, les sessions métier et le TOTP restent au lot 04.
- `@vercel/functions` seulement si la gestion du pool avec Fluid compute en a besoin. Vérifier d'abord le bénéfice et la configuration en recette. Aucun besoin d'ORM ou de service géré d'authentification supplémentaire identifié.

Versions proposées le 06/12/2026 et état constaté le 07/12/2026 dans le manifeste, le verrou et les paquets présents sur disque.

| Paquet | Version proposée et placement | Version effective |
| --- | --- | --- |
| `pg` | `8.23.1`, serveur. Déclare Node.js ≥ 16. Better Auth accepte `pg` 8. | `8.23.1` |
| `@vercel/blob` | `2.9.0`, serveur. Déclare Node.js ≥ 20. Le SDK documente le stockage privé, le jeton explicite et les écritures conditionnelles. | `2.4.0`, après le correctif d'audit |
| `better-auth` | `1.7.29`, serveur. Le registre confirme la compatibilité déclarée avec `pg` 8 et React 19. Tester l'adaptateur et le SQL avec PostgreSQL 18. | `1.7.29` |
| `auth` | `1.7.29`, CLI officielle Better Auth proposée comme outil de développement uniquement. Déclare Node.js ≥ 22.12. Générer et relire le SQL avant application. | `1.7.29`, en développement |
| `zod` | Dépendance transitive. Le correctif a résolu `4.6.7` dans les plages déjà déclarées. | `4.6.7`, transitive |
| `@vercel/functions` | `3.12.1` si `attachDatabasePool` est retenu pour Fluid Compute. Déclare Node.js ≥ 20. Soumettre séparément son ajout et vérifier la fermeture des connexions inactives. | Absent |

Ces exigences déclarées sont compatibles avec Node.js 22.23.5 local. Vérifier le patch effectif du runtime Vercel, le fonctionnement avec PostgreSQL 18, les changements du verrou, ESLint, le build et les audits npm global et production lors des essais autorisés. Les installations et leurs contrôles figurent ci-dessous. Le SQL de base Better Auth a été généré hors ligne et validé pour préparer la migration. La génération sur le catalogue réel reste à effectuer. [CLI Better Auth](https://better-auth.com/docs/concepts/cli#generate) · [Pool avec Fluid Compute](https://vercel.com/kb/guide/connection-pooling-with-functions) [SDK Blob](https://vercel.com/docs/vercel-blob/using-blob-sdk) · [Fluid compute](https://vercel.com/docs/fluid-compute) · [Schéma Better Auth](https://better-auth.com/docs/concepts/database)

### Installation initiale du 06/12/2026, avant correctif du verrou

Sur `feature/preparation-environnements`, les quatre versions validées ont été confirmées comme stables et non dépréciées dans le registre npm. Leurs dépôts déclarés correspondent aux projets Node-Postgres, Vercel Storage et Better Auth. Les métadonnées des quatre archives publient une signature de registre et une intégrité SHA-512. Elles publient aussi une attestation pour Blob, Better Auth et sa CLI. Cette vérification porte sur les métadonnées de provenance. Les commandes npm ont désactivé les scripts de cycle de vie à l'installation.

```powershell
npm.cmd install --save-exact --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org pg@8.23.1 @vercel/blob@2.9.0 better-auth@1.7.29
npm.cmd install --save-dev --save-exact --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org auth@1.7.29
npm.cmd run lint
npm.cmd run build
npm.cmd audit --json --registry=https://registry.npmjs.org
npm.cmd audit --omit=dev --json --registry=https://registry.npmjs.org
git diff --check -- package.json package-lock.json
```

Le verrou contient les versions exactes attendues et place `auth` en développement. La comparaison détecte 123 nouvelles entrées avec URL npm et intégrité, ainsi que quatre mises à jour transitives existantes. `@babel/helper-plugin-utils` passe de 7.27.1 à 7.29.17, `confbox` de 0.2.2 à 0.3.2, `exsolve` de 1.0.5 à 1.2.0 et `pkg-types` de 2.1.0 à 2.4.0. `@vercel/functions` est absent. ESLint, Vite et le contrôle de diff ont réussi.

Les audits global et production signalent chacun quatre entrées de sévérité élevée issues du même avis. Le verrou résout `@vercel/blob@2.9.0` vers `@vercel/oidc@3.8.10`, puis `@vercel/cli-config@0.3.1`, qui impose `zod@4.1.11`. [Avis GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)

Le SDK Blob `2.4.0` est le candidat proposé par l'audit. Son archive officielle déclare Node.js ≥ 20 et ses signatures TypeScript contiennent le mode privé, le jeton explicite, `get`, `useCache` et `ifMatch`. Sur une copie temporaire du manifeste et du verrou, `npm install --package-lock-only` avec Blob 2.4.0 laisse une entrée élevée sur Zod. Après `npm update zod --package-lock-only`, la copie résout Zod 4.6.7 et les deux audits remontent zéro vulnérabilité. La simulation n'a installé aucun paquet et n'a modifié aucun fichier du dépôt. La simulation a été suivie du changement validé dans le dépôt. Les résultats du verrou définitif et les essais fonctionnels à mener figurent ci-dessous.

### Historique du contrôle avant création des rôles

Les lectures MCP `list_projects`, `list_branches` et `list_postgres_databases` ont confirmé le projet indépendant de recette, la branche `recette` sans parent et la seule base `neondb`. Une requête de métadonnées en lecture seule sur cette cible a confirmé PostgreSQL 18.7, l'absence des deux rôles et du schéma `app_auth`, l'absence de `CREATE` accordé à `PUBLIC` sur les schémas et la présence de `TEMPORARY` accordé à `PUBLIC` sur `neondb`. Le droit `TEMPORARY` doit être traité pour que le rôle de service ne puisse pas créer de table temporaire. [Privilèges PostgreSQL 18](https://www.postgresql.org/docs/18/ddl-priv.html)

Brouillon SQL historique, préalablement relu puis exécuté sur la seule recette lors de la création des rôles. Les mots de passe étaient hors de ce brouillon.

```sql
CREATE ROLE fr_recette_migration LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE fr_recette_service LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
```

Le plan prévoyait aussi `REVOKE TEMPORARY ON DATABASE neondb FROM PUBLIC` sur la seule recette. L'impact sur `PUBLIC`, les vérifications de catalogue et les refus DDL obtenus avec `psql` sont consignés ci-dessous. Les droits d'accès aux tables attendent le SQL généré et relu. Le générateur PostgreSQL intégré de la CLI officielle consulte la base pour produire son plan de migration. À cette étape historique, aucune génération n’avait été exécutée. Le brouillon hors ligne du 08/12 est documenté plus bas.

`git check-ignore -v --no-index` confirme la protection des variantes en `.local`. Le contrôle ne trouve aucune protection pour `.env`, `.env.test`, `.pgpass` et `pgpass.conf`. À l'issue de ce relevé initial, aucun secret local n'avait été manipulé. `Get-Command psql` et le contrôle des répertoires standard PostgreSQL sur Windows n'ont pas trouvé de client `psql`. La requête préalable a ciblé uniquement la recette. Les contrôles après correction figurent ci-dessous.

### Correctif du verrou et protection des fichiers

L'installation de `@vercel/blob@2.4.0` retire la chaîne signalée via `@vercel/oidc` et `@vercel/cli-config`. La mise à jour de Zod dans les plages déjà déclarées résout naturellement `4.6.7` sous Better Auth et sa CLI. Aucun ajout direct de Zod, override ou audit forcé. Le contrôle final du manifeste confirme les quatre dépendances directes autorisées. Le verrou final contient 104 nouvelles entrées avec URL officielle et intégrité SHA-512 par rapport à HEAD. Les quatre mises à jour transitives de l'installation initiale figurent plus haut. La réinstallation propre depuis le verrou a installé 294 paquets. Les empreintes SHA-256 du manifeste et du verrou sont identiques avant et après.

```powershell
npm.cmd install --save-exact --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org @vercel/blob@2.4.0
npm.cmd update zod --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org
npm.cmd ls @vercel/blob zod @vercel/functions --all
npm.cmd ci --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org
npm.cmd run lint
npm.cmd run build
npm.cmd audit --registry=https://registry.npmjs.org
npm.cmd audit --omit=dev --registry=https://registry.npmjs.org
git diff --check -- .gitignore package.json package-lock.json
```

ESLint, Vite et le contrôle d'espacement réussissent. Git affiche un avertissement de normalisation des fins de ligne de `.gitignore`. Les audits global et production signalent **zéro vulnérabilité** sur le verrou installé. Les règles Git couvrent les fichiers `.env` et leurs variantes, les fichiers de connexion PostgreSQL locaux et le dossier `.vercel`. Les exemples nommés `.env.example` et `.env.*.example` peuvent être suivis. La vérification avec `git check-ignore` et `git ls-files` ne trouve aucun chemin sensible déjà suivi parmi les motifs contrôlés. Aucun secret n'a été manipulé lors de cette vérification.

### Essais Blob 2.4.0 à exécuter en recette

| Contrôle | Résultat attendu |
| --- | --- |
| Store privé et jeton explicite | Lire et écrire un objet synthétique depuis la Preview de `develop` avec le jeton du store passé dans l'option `token`. L'accès direct anonyme à l'objet est refusé. |
| Absence de repli | Une valeur absente ou vide bloque l'appel au SDK, même si d'autres identifiants Blob sont disponibles. Si le fournisseur refuse le jeton explicite, l'opération s'interrompt sans réessai avec une autre identité. |
| Lecture à l'origine | Lire avec `useCache: false`, écrire une nouvelle version synthétique puis vérifier que la lecture suivante retourne le nouveau contenu et un ETag actualisé. |
| Concurrence et ETag | Une écriture utilisant l'ETag courant réussit. Une écriture concurrente utilisant l'ancien ETag échoue avec `412` ou l'erreur SDK correspondante. Le contenu écrit par la première opération reste intact. |

Réévaluer la version Blob lors des mises à jour de sécurité. Retester ces quatre scénarios et les deux audits avant toute mise à niveau. [SDK Blob](https://vercel.com/docs/vercel-blob/using-blob-sdk) · [Avis Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)

### Création et vérification des rôles de recette

Après les deux audits favorables, la cible MCP a été revalidée par nom, région, version, branche sans parent et base `neondb`. Une première requête de catalogue a échoué avec une référence `oid` ambiguë. La correction qualifiant les colonnes a identifié le propriétaire `neondb_owner`, `neon_service` et `cloud_admin` comme seuls rôles de connexion existants. Les trois pouvaient créer des tables temporaires avant intervention. La seule session observée sur la base était celle du propriétaire utilisée pour le contrôle.

Un appel `run_sql_transaction` sur la recette a exécuté les deux `CREATE ROLE` relus, puis `REVOKE TEMPORARY ON DATABASE neondb FROM PUBLIC`. Le bloc de contrôle transactionnel vérifiait la conservation de `TEMPORARY` pour les trois rôles existants et interdisait la validation de la transaction si un rôle applicatif héritait de `neon_superuser` ou si le service pouvait créer une table temporaire ou écrire dans un schéma. L'alternative conditionnelle qui aurait conservé ce droit par un octroi explicite à `neon_service` n'a pas été utilisée. La lecture finale des ACL a confirmé qu'il conserve ce droit par son appartenance à `neon_superuser`. `PUBLIC` conserve le droit `CONNECT` et a perdu `TEMPORARY` sur cette seule base.

Les lectures postérieures de `pg_roles`, `pg_auth_members`, `pg_shdepend` et des privilèges effectifs confirment que les deux rôles n'ont aucune appartenance directe ou transitive, aucun objet possédé, aucun droit `CREATE` sur la base ou les schémas et aucun droit `TEMPORARY`. L'opérateur ne peut pas faire `SET ROLE` vers ces rôles. Le refus de création sous le rôle de service a ensuite été vérifié avec `psql` sur la connexion mutualisée. Les rôles ont été créés sans mot de passe. Aucun identifiant n'a été demandé ou transporté par MCP.

Le client `psql` 18.7 est disponible localement. La procédure initiale avec `\password` a été abandonnée pour l'initialisation des rôles de recette sans mot de passe. La dérogation ci-dessous encadre désormais cette opération. Les connexions locales et la matrice de principe sont désormais validées. Le SQL produit sur le catalogue réel sera soumis à validation avant l’application des tables et index. La version installée inspecte PostgreSQL à la génération. La résolution du schéma via le pooler reste à tester. [Rôles Neon](https://neon.com/docs/manage/roles) · [Commande psql](https://www.postgresql.org/docs/18/app-psql.html) · [Adaptateur PostgreSQL Better Auth](https://better-auth.com/docs/adapters/postgresql)

### Installation du client PostgreSQL et contrôle de la cible

La responsable a autorisé l'installation des outils clients. PostgreSQL 18.7 est la dernière révision stable de la branche 18 au 06/12/2026. Pour éviter l'installation d'un serveur local ou d'outils graphiques, utiliser les binaires Windows x64 officiels d'EDB en installation portable. L'architecture Windows x64 a été vérifiée. Le téléchargement HTTPS a récupéré `postgresql-18.7-3-windows-x64-binaries.zip`. La comparaison avec le fichier de contrôle EDB confirme l'intégrité SHA-256 `94467cc84fef454fd38706fe22596065bf3deab6e45e3514e8aeae5111db6523`. [Versions PostgreSQL](https://www.postgresql.org/support/versioning/) · [Archive binaire EDB](https://www.enterprisedb.com/download-postgresql-binaries) · [SHA-256 EDB](https://get.enterprisedb.com/postgresql/postgresql-18.7-3-windows-x64-binaries.zip.sha256)

L'extraction sélective a placé `psql.exe`, `libpq.dll`, `libssl-3-x64.dll`, `libcrypto-3-x64.dll`, `libintl-9.dll` et `libiconv-2.dll` dans `%LOCALAPPDATA%\FamillesRurales\PostgreSQL\18.7`. Les commandes utilisées sont `curl.exe` pour le téléchargement, `Get-FileHash -Algorithm SHA256` pour le contrôle, `tar.exe -tf` pour l'inventaire de l'archive et l'extraction ciblée via `System.IO.Compression.ZipFile`. L'appel par chemin complet avec `--version` retourne `psql (PostgreSQL) 18.7`. Aucun serveur, service local, pgAdmin ou Stack Builder n'a été installé et le PATH global n'a pas été modifié.

Les lectures MCP `list_projects`, `list_branches` et `list_postgres_endpoints` ont identifié la cible de recette. Avant chaque essai direct de migration, comparer le SHA-256 du nom d'hôte seul, sans slash ni paramètres, à celui de l'endpoint de recette. Employer `sslmode=verify-full` avec le PEM approuvé et `channel_binding=require`. Saisir le mot de passe de connexion à l'invite native de `psql`. Aucun mot de passe ni chaîne de connexion complète dans les arguments, dans Git ou dans le compte rendu. L'ouverture de la session administrative a été confirmée après correction TLS. [Connexion libpq](https://www.postgresql.org/docs/18/libpq-connect.html) · [Commande psql](https://www.postgresql.org/docs/18/app-psql.html)

### Incident TLS du client psql portable

La responsable a confirmé dans Neon le projet et la branche de recette, la base `neondb`, le rôle propriétaire et la connexion directe. La première saisie du nom d'hôte contenait un slash final. Après correction, le contrôle d'empreinte SHA-256 du nom d'hôte a réussi. Le client a ensuite refusé la connexion avec `SSL error: certificate verify failed` en utilisant `sslmode=verify-full`, `sslrootcert=system` et `channel_binding=require`. La session administrative n'a pas été ouverte.

Les propriétés des fichiers clients confirment libpq 18.7 et OpenSSL 3.5.10. La lecture des chemins intégrés à `libcrypto-3-x64.dll` via `X509_get_default_cert_file` et `X509_get_default_cert_dir` montre que le fichier `C:\Program Files\Common Files\SSL\cert.pem` et le répertoire `C:\Program Files\Common Files\SSL\certs` sont absents. Aucune variable `SSL_CERT_FILE` ou `SSL_CERT_DIR` n'est définie dans le contexte contrôlé. Le client portable ne contenait aucun fichier de CA. La première lecture PowerShell des métadonnées via un objet personnalisé a échoué en mode de langage contraint. La même lecture via une table associative a réussi sans changer ce mode. PostgreSQL définit `sslrootcert=system` par les chemins de l'implémentation TLS, ici OpenSSL. Neon indique que Windows ne fournit pas de fichier PEM global utilisable par tous les clients. [Paramètres libpq](https://www.postgresql.org/docs/18/libpq-connect.html) · [Chargement des CA OpenSSL](https://docs.openssl.org/3.5/man3/SSL_CTX_load_verify_locations/) · [Connexion sécurisée à Neon](https://neon.com/docs/connect/connect-securely)

Neon documente la racine publique **ISRG Root X1**. Le magasin Windows la contient déjà. Une copie de ce certificat public a été exportée vers `%LOCALAPPDATA%\FamillesRurales\PostgreSQL\18.7\isrg-root-x1.pem` après validation de la période de validité et de l'empreinte SHA-256 DER publiée par ISRG. La relecture du PEM confirme qu'il contient le même certificat. Aucun magasin Windows ni réglage global n'a été modifié. Pour la nouvelle tentative, spécifier uniquement ce fichier dans `sslrootcert` et conserver `sslmode=verify-full` et `channel_binding=require`. La responsable confirme l'ouverture de l'invite `neondb=>` dans sa session locale après le contrôle d'empreinte de l'hôte et l'utilisation du PEM avec `sslmode=verify-full` et `channel_binding=require`. L'incident TLS est résolu pour cette connexion administrative. L'initialisation du premier mot de passe a ensuite été refusée par Neon. Le diagnostic et la procédure de remplacement figurent dans la section suivante. [Racine documentée par Neon](https://neon.com/docs/connect/connect-securely) · [Certificats Let’s Encrypt](https://letsencrypt.org/certificates/) · [Empreinte publiée par ISRG](https://letsencrypt.org/audits/ISRG-2025-WTBR.pdf)

### Historique du refus de `\password`, procédure abandonnée

Dans la session administrative directe de recette, `\password fr_recette_migration` a été refusé par le plan de contrôle Neon avec HTTP 400 et le message `Neon only supports being given plaintext passwords`. `psql` saisit la valeur sans l'afficher et envoie un vérificateur de mot de passe déjà calculé dans une commande `ALTER ROLE`. Neon exige que le premier mot de passe d'un rôle créé par SQL sans mot de passe lui soit fourni en clair dans la commande SQL. La vérification TLS a déjà réussi. Le refus concerne le format du mot de passe dans la commande, indépendamment du chiffrement de la connexion. Le second rôle n'a pas fait l'objet d'une tentative. [Commande psql](https://www.postgresql.org/docs/18/app-psql.html) · [Premier mot de passe d'un rôle Neon créé avec SQL](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql)

Après le refus, les lectures MCP `list_projects`, `list_branches` et `run_sql` ont ciblé uniquement la recette. La requête de catalogue a vérifié `pg_roles` (sans sélectionner de champ de mot de passe), `pg_auth_members`, `pg_shdepend`, `pg_has_role`, `has_database_privilege` et `has_schema_privilege`. Les deux rôles existent avec `LOGIN` et `CONNECT`, sans attribut d'administration, appartenance directe, appartenance effective à `neon_superuser`, objet possédé, droit `CREATE` ou droit `TEMPORARY`. Aucun mot de passe ni vérificateur n'a été lu. À ce stade historique, aucune connexion des deux rôles n'avait été validée. Les essais `psql` ont abouti le 07/12.

Neon documente un premier mot de passe provisoire via `ALTER ROLE … PASSWORD`, suivi d'une rotation dans la Console. Cette opération conserve les attributs, appartenances et permissions du rôle existant. La Console, la CLI et l'API ne peuvent pas réinitialiser un rôle qui n'a encore aucun mot de passe. Selon Neon, la première commande peut rendre la valeur provisoire visible dans `pg_stat_statements`. La rotation permet de garder le mot de passe définitif hors du texte SQL mais ne retire pas rétroactivement la valeur provisoire des historiques éventuels. Une invite masquée côté client ne règle donc pas la journalisation côté fournisseur. [Gestion des rôles et rotation Neon](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql)

**Proposition historique remplacée par la dérogation ci-dessous.** Il était envisagé de demander un mécanisme d'initialisation sans secret dans le texte SQL. La responsable a ensuite autorisé le provisoire SQL dans le cadre strict décrit ci-dessous. Les contrôles de connexion conservent `sslmode=verify-full` et `channel_binding=require`, en direct pour la migration et via le pooler pour le service. Les deux refus DDL du service ont été vérifiés avec `psql` le 07/12.

### Dérogation validée pour les deux rôles de recette

Le 06/12/2026, la responsable a autorisé exceptionnellement l'initialisation des deux rôles existants de recette avec un mot de passe provisoire par SQL, suivie immédiatement d'une rotation depuis la Console Neon. Cette dérogation ne couvre que la journalisation interne Neon potentiellement inévitable du provisoire. La valeur définitive est créée par la Console et reste hors des requêtes SQL, de MCP, de Codex et des historiques de commandes. Les connexions PostgreSQL conservent `sslmode=verify-full` avec le PEM approuvé et `channel_binding=require`. [Gestion des mots de passe Neon](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql)

Ordre retenu, en traitant d'abord `fr_recette_migration` et en terminant tous ses contrôles avant `fr_recette_service`.

1. Préparer la page Roles de la branche `recette`, puis placer temporairement le seul rôle traité en `NOLOGIN` et vérifier qu'aucune session de ce rôle n'est ouverte.
2. Initialiser un provisoire fort, aléatoire, distinct et utilisé uniquement pour cette opération, dans la session locale sécurisée avec une saisie masquée et sans l'inscrire dans une ligne de commande. Laisser le rôle en `NOLOGIN` et effectuer immédiatement la rotation dans la Console. Le fournisseur documente que la rotation conserve l'attribut `NOLOGIN` ainsi que les appartenances et les droits.
3. Vérifier encore les sessions et les droits avant de rétablir l'attribut `LOGIN` initial. Vérifier sur de nouvelles connexions que le définitif fonctionne et que le provisoire est refusé avec une erreur d'authentification. Après le contrôle, supprimer la copie locale du provisoire.
4. Comparer les attributs, appartenances, droits effectifs et objets possédés à l'état initial. Relever les sessions ouvertes via le catalogue sans consulter le texte des requêtes. Le catalogue des sessions est un instantané. Le maintien de `NOLOGIN` pendant la fenêtre réduit le risque de sessions fugitives qu'un instantané ne verrait pas. Arrêter si une session inattendue est observée, si la Console ne peut pas faire la rotation ou si un attribut ou un droit inattendu change.

Contrôle initial après la validation de la dérogation. La lecture MCP de `pg_roles`, `pg_auth_members` et `pg_stat_activity` sur la seule recette montre pour chacun des deux rôles `LOGIN` actif, zéro appartenance directe, aucune appartenance à `neon_superuser` et zéro session cliente ouverte. La responsable a confirmé que **Reset password** est disponible dans la Console, puis a exécuté `ALTER ROLE fr_recette_migration NOLOGIN` dans sa session administrative TLS de recette. Une nouvelle lecture de catalogue confirme `NOLOGIN` et zéro session cliente pour le rôle de migration. Le rôle de service conserve `LOGIN`. Les deux rôles restent sans appartenance directe ni appartenance à `neon_superuser`. Aucun provisoire n'a été initialisé à ce stade. [Attributs de connexion PostgreSQL](https://www.postgresql.org/docs/18/sql-alterrole.html) · [Vue des sessions PostgreSQL](https://www.postgresql.org/docs/18/monitoring-stats.html#MONITORING-PG-STAT-ACTIVITY-VIEW)

Tentatives d'initialisation du rôle de migration. Deux essais ont été arrêtés par le filtre alphanumérique local avant tout appel à `psql`. Un troisième a reçu une saisie trop courte à l'invite masquée et s'est également arrêté avant l'appel. La tentative suivante a généré 32 octets aléatoires dans la session PowerShell locale. Elle a préparé un `ALTER ROLE … PASSWORD` destiné à `psql` sur l'entrée standard, avec `-X -W -q -v ON_ERROR_STOP=1 -f -`, la cible contrôlée par empreinte et la validation TLS complète. La sortie pouvant exposer la commande a été écartée. `psql` a retourné 2, ce qui indique un échec de connexion en mode non interactif. Le résultat de cette première initialisation reste indéterminé. La procédure réussie du 07/12 a utilisé un nouveau provisoire. [Codes de sortie de psql](https://www.postgresql.org/docs/18/app-psql.html#APP-PSQL-EXIT-STATUS)

La lecture de catalogue après ce code confirme `NOLOGIN`, zéro session cliente et aucune appartenance à `neon_superuser` pour `fr_recette_migration`. Le rôle de service conserve `LOGIN`. Le 06/12, la responsable a signalé un succès apparent de **Reset password** dans la Console Neon. Ce signalement a été interprété à tort comme une rotation vérifiée. Le catalogue confirmait `NOLOGIN` et zéro session cliente. Le même jour, après autorisation explicite, une transaction MCP ciblée sur `recette` / `neondb` a vérifié les attributs, les appartenances et les sessions du rôle de migration avant d'exécuter `ALTER ROLE fr_recette_migration LOGIN;`. La relecture dans la transaction confirme `LOGIN`, le droit `CONNECT`, zéro session cliente, zéro objet possédé, aucune appartenance directe ou héritée, dont `neon_superuser`, et aucun droit de création dans la base ou les schémas ni de création d'objet temporaire. Le rôle de service conserve son état initial. L'authentification a ensuite échoué et, le 07/12, la Console a signalé que le rôle n'avait aucun mot de passe à réinitialiser. Le code `psql` 2 laisse incertain l'enregistrement du premier provisoire. [Rotation Neon](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql)

### Reprise et validation psql du 07/12/2026

Le dernier essai du 06/12 avec le mot de passe définitif de `fr_recette_migration` a été refusé avec `password authentication failed`. Ce refus indique que l'authentification n'a pas abouti. La cause exacte reste à déterminer. Le code de sortie `2` concernait l'essai antérieur d'initialisation. Si la valeur provisoire est encore disponible, son éventuel refus indiquera seulement qu'elle échoue au moment du test.

Le 07/12, les lectures MCP ont ciblé uniquement `familles-rurales-recette` / `recette` / `neondb`. PostgreSQL est en version 18.7. L'endpoint lecture-écriture est disponible. La lecture de catalogue confirme pour les deux rôles `LOGIN`, `CONNECT`, aucune expiration de mot de passe configurée, aucune appartenance effective, aucun attribut d'administration, aucun objet possédé, aucun droit `CREATE` sur la base ou les schémas, aucun droit `TEMPORARY` et aucune session cliente à l'instant du contrôle. Ces lectures ne vérifient pas les secrets des rôles. Le rôle de service a été traité après la validation du rôle de migration, comme décrit ci-dessous.

**Essai direct du 07/12.** Le contrôle SHA-256 du nom d'hôte direct a renvoyé `True`. Dans le même terminal, la responsable a lancé `psql` portable avec `-X -W`, le rôle `fr_recette_migration`, la base `neondb`, le PEM approuvé, `sslmode=verify-full` et `channel_binding=require`. La réponse expurgée est `ERROR: password authentication failed for user 'fr_recette_migration'`. La connexion a atteint l'étape d'authentification. Aucun contrôle SQL ou `\conninfo` n'a été exécuté dans cette session. La cause exacte du refus et l'état du provisoire restent indéterminés.

**Contrôle dans la Console le 07/12.** La comparaison locale avec le mot de passe courant n'a pas été possible. Après autorisation d'une réinitialisation ciblée de `fr_recette_migration` sur Neon recette, la Console a affiché `cannot update password for role without password`. Selon Neon, ce message correspond à un rôle sans mot de passe à réinitialiser. La réinitialisation du 07/12 a échoué et aucun nouveau mot de passe n'a été généré. La réussite signalée le 06/12 ne vaut donc pas validation d'un mot de passe en service. Ce résultat concorde avec le code de sortie `2` lors de la tentative d'initialisation et les refus d'authentification.

**Connexion administrative de recette vérifiée le 07/12.** Après contrôle de l'empreinte de l'hôte direct, la connexion du client portable a réussi avec le PEM approuvé, `sslmode=verify-full` et `channel_binding=require`. `\conninfo` a confirmé TLS 1.3 avec OpenSSL. `SELECT current_user, current_database();` a retourné `neondb_owner` et `neondb`. Le mot de passe administratif a été saisi à l'invite masquée. Aucune opération sur les rôles n'a été exécutée pendant cet essai.

**Initialisation et rotation du 07/12.** Dans `familles-rurales-recette` / `recette` / `neondb`, la commande administrative a vérifié l'absence de session cliente avant de remettre `fr_recette_migration` en `NOLOGIN`. Une lecture MCP a confirmé `NOLOGIN`, zéro session et des droits identiques au relevé initial. Dans une session `psql` interactive sans historique, le provisoire a été généré localement en mémoire, puis PostgreSQL a répondu `ALTER ROLE` à la commande d'initialisation. La responsable a effectué la rotation dans la Console, confirmé l'affichage du nouveau mot de passe et son enregistrement dans le coffre. Le contrôle MCP après rotation confirme que le rôle conserve `NOLOGIN`, `CONNECT`, zéro session, zéro objet possédé, aucune appartenance ni droit de création permanent ou temporaire. Le rôle de service conserve son état précédent.

**Connexion du rôle de migration vérifiée le 07/12.** Après rétablissement de `LOGIN` sur la seule recette, le relevé MCP des deux rôles est identique au relevé initial. Dans la même session `psql`, `\connect -reuse-previous=on neondb fr_recette_migration` a ouvert une nouvelle connexion directe avec le nouveau mot de passe saisi à l'invite masquée, en reprenant les paramètres TLS validés. `psql` a confirmé le rôle `fr_recette_migration`, la base `neondb` et TLS 1.3. Le refus du nouveau provisoire a ensuite été vérifié sur une seconde connexion au même endpoint direct, en `verify-full` avec le PEM approuvé et `channel_binding=require`. Le test local a contrôlé l'empreinte de l'hôte et transmis la valeur par un canal anonyme au seul processus `psql` de test, dans son environnement temporaire. Son verdict `PROVISOIRE_REFUSE` exigeait le code de sortie `2` et le message `password authentication failed` pour `fr_recette_migration`. La variable du processus de test a été supprimée, la variable `psql` interactive a été retirée et la session a été fermée. Le contrôle final MCP retrouve `LOGIN`, les mêmes permissions et zéro session cliente. [Rôle SQL sans mot de passe dans Neon](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql)

**Initialisation et connexion du rôle de service le 07/12.** Le contrôle initial a confirmé `LOGIN`, `CONNECT`, zéro session cliente, zéro objet possédé, aucune appartenance et aucun droit de création permanent ou temporaire. Dans la session administrative interactive sans historique, une commande a vérifié la cible et l'absence de session cliente avant le passage en `NOLOGIN`. Le provisoire du service a été généré localement en mémoire, puis PostgreSQL a répondu `ALTER ROLE` à l'initialisation. La Console a affiché le définitif après rotation et la responsable a confirmé son enregistrement dans le coffre. Les lectures MCP ont confirmé `NOLOGIN` après rotation, puis `LOGIN` après rétablissement, avec des permissions identiques au relevé initial. Une nouvelle connexion avec `psql` a réussi sur l'hôte mutualisé dérivé de l'hôte direct vérifié, avec le rôle `fr_recette_service`, la base `neondb`, TLS 1.3, `sslmode=verify-full` et `channel_binding=require`.

**Droits effectifs du rôle de service.** Sur la connexion mutualisée, le contrôle en lecture a retourné `fr_recette_service | neondb | t | f | f | {}`. Dans un bloc SQL qui annule toute création inattendue, les essais de création d'une table dans `public` et d'une table temporaire ont chacun été refusés avec le code `42501`. Le bloc s'est terminé avec `DO`.

**Refus du provisoire de service et fin de session.** Sur l'hôte mutualisé de recette vérifié, le test local a transmis le provisoire au seul processus `psql` de test, dans son environnement temporaire. Le test conservait le PEM approuvé, `sslmode=verify-full` et `channel_binding=require`. La fermeture de la session interactive via `\q` a produit `PROVISOIRE_REFUSE`. Ce verdict exigeait le code de sortie `2` et le message `password authentication failed` pour `fr_recette_service`. La variable d'environnement du test a été supprimée en fin de processus.

**Historique du point de reprise du 08/12.** Les contrôles `psql` des deux rôles sont terminés. `git status --short --branch` confirme `feature/preparation-environnements` avec les changements locaux du lot. La résolution locale et le verrou confirment `pg@8.23.1` sous Node.js 22.23.5. La sonde locale `node (Join-Path $env:TEMP 'fr-pg-recette-1208.cjs')` est préparée hors du dépôt. Elle utilise des invites masquées, contrôle l'empreinte du point d'accès de recette et du PEM ISRG Root X1, exige la validation du certificat par Node.js et vérifie le nom d'hôte avec un cas négatif local. Elle instrumente la négociation du `pg` installé pour exiger `SCRAM-SHA-256-PLUS` et observer la finalisation SASL, puis contrôle identités, permissions et refus DDL dans des transactions annulées.

La responsable a lancé la sonde depuis **CMD** et a obtenu `CIBLE_RECETTE_NON_CONFORME`. La relecture confirme que ce code signifie que le SHA-256 du texte saisi après retrait des espaces de bord diffère de l'empreinte attendue de l'hôte direct de recette. Ce contrôle s'exécute avant l'invite de mot de passe, avant l'ouverture de toute connexion et avant la dérivation de l'hôte mutualisé. Aucun essai applicatif, TLS, SCRAM ou SQL n'a eu lieu. Le lancement depuis CMD est un fait observé. La comparaison d'empreinte est effectuée dans Node.js et le rôle du terminal dans l'écart de saisie n'est pas établi. La valeur réellement saisie n'a pas été conservée, ce qui empêche d'en déterminer l'écart précis. Un hôte mutualisé, une URL complète, un slash ou une erreur de copie suffiraient à provoquer le rejet.

La sonde temporaire a été comparée au contenu préparé, supprimée du dossier TEMP et son absence vérifiée. Aucune variable de mot de passe n'a été créée par la sonde.

**Première manipulation à la reprise.** Dans le PowerShell local où `$frNeonHost` avait été validé avec `psql`, vérifier hors réseau l'empreinte de cette variable en la transmettant sur l'entrée standard. Afficher uniquement le verdict.

```powershell
$frNeonHost | node -e "const h=require('node:fs').readFileSync(0,'utf8').trim(); console.log(!h?'HOTE_NON_DISPONIBLE':require('node:crypto').createHash('sha256').update(h,'utf8').digest('hex')==='315e2287f265000e2134159013fd410e1289caab1c427324f5d26a25404afd55'?'CIBLE_RECETTE_CONFORME':'CIBLE_RECETTE_NON_CONFORME')"
```

Résultat attendu `CIBLE_RECETTE_CONFORME`. Si la variable a disparu ou que l'empreinte diffère, vérifier de nouveau dans la Console Neon la branche `recette` et le point d'accès **direct**, sans recopier l'URL de connexion. Après ce contrôle, recréer la sonde temporaire et tester les rôles dans l'ordre prévu, en conservant la validation TLS et l'exigence `SCRAM-SHA-256-PLUS`. Les permissions `app_auth` et le SQL Better Auth demeurent soumis à validation préalable. [TLS et liaison de canal dans node-postgres](https://node-postgres.com/features/ssl)

**Reprise du 08/12/2026 — contrôle local du dépôt.** Les lectures de `AGENTS.md`, `ROADMAP.md` et `PLAN-LOT-03.md` ont été effectuées avec `Get-Content -LiteralPath .\ROADMAP.md -Raw -Encoding UTF8` pour la feuille de route et `Get-Content -LiteralPath .\AGENTS.md -Encoding UTF8` puis `Get-Content -LiteralPath .\PLAN-LOT-03.md -Encoding UTF8` pour les deux autres fichiers.

- `git --no-optional-locks status --short --branch` et `git --no-optional-locks log -1 --format=%h` confirment la branche `feature/preparation-environnements` sur `256d68f`, avec `.gitignore`, `AGENTS.md`, `package.json` et `package-lock.json` modifiés et `PLAN-LOT-03.md` non suivi au moment du contrôle.
- `node -p "JSON.stringify({node:process.version,pg:require('pg/package.json').version,verrou:require('./package-lock.json').packages['node_modules/pg'].version})"` confirme Node.js `v22.23.5` et `pg` `8.23.1` dans l'installation locale et le verrou. `rg -n 'enableChannelBinding|_handleAuthSASL|finalizeSession|SCRAM-SHA-256-PLUS|checkServerIdentity|servername' node_modules/pg/lib` a repéré les points de contrôle TLS et SASL dans la version installée.
- La vérification préalable `Get-Variable -Name frNeonHost -ErrorAction SilentlyContinue` dans le PowerShell de Codex a donné `HOTE_NON_DISPONIBLE` après contrôle de disponibilité. L'empreinte reste à vérifier dans le PowerShell interactif qui a servi aux essais `psql`. Aucun essai de connexion `pg` n'a été lancé lors de cette reprise.

- Le PowerShell interactif a renvoyé `HOTE_NON_DISPONIBLE` avec le bloc de reprise. Le test de disponibilité a arrêté le bloc avant le calcul SHA-256. Récupération en cours dans le projet `familles-rurales-recette` et la branche `recette`, via la fenêtre **Connect** avec **Connection pooling** désactivé. La documentation Neon confirme que ce bouton sélectionne la chaîne affichée. Seul le nom d'hôte sera saisi localement et comparé hors réseau à l'empreinte documentée. [Documentation Neon sur le mode de connexion](https://neon.com/docs/connect/connection-pooling#how-to-use-connection-pooling)

- La responsable a confirmé l'affichage du mode direct sur `recette`. La première variante de calcul native .NET a échoué dans le PowerShell restreint de Codex (`MethodInvocationNotSupportedInConstrainedLanguage`). La variante ci-dessous utilise Node.js via l'entrée standard, comme le contrôle d'origine. Deux essais locaux synthétiques, avec l'empreinte SHA-256 de `abc`, ont confirmé `CIBLE_RECETTE_CONFORME` et la conservation de la valeur pour `abc`, puis `CIBLE_RECETTE_NON_CONFORME` et l'absence de valeur conservée pour `abcd`. Ces essais n'ont utilisé aucun hôte réel.

Bloc PowerShell de récupération proposé le 08/12/2026. La saisie réelle et son verdict restent à relever.

```powershell
$frNeonHost = & {
    $frMasked = Read-Host "Nom d'hote direct de recette uniquement" -AsSecureString
    try {
        $frCandidate = ([PSCredential]::new('recette', $frMasked)).GetNetworkCredential().Password.Trim()
        $frVerdict = $frCandidate | node -e "const h=require('node:fs').readFileSync(0,'utf8').trim(); console.log(require('node:crypto').createHash('sha256').update(h,'utf8').digest('hex')==='315e2287f265000e2134159013fd410e1289caab1c427324f5d26a25404afd55'?'CIBLE_RECETTE_CONFORME':'CIBLE_RECETTE_NON_CONFORME')"
        if ($LASTEXITCODE -ne 0) {
            Write-Host 'CONTROLE_EMPREINTE_EN_ECHEC'
        } elseif ($frVerdict -ceq 'CIBLE_RECETTE_CONFORME') {
            Write-Host 'CIBLE_RECETTE_CONFORME'
            $frCandidate
        } else {
            Write-Host 'CIBLE_RECETTE_NON_CONFORME'
        }
    } finally {
        $frMasked.Dispose()
    }
}
```

**Diagnostic après le second verdict du 08/12/2026.** La responsable a obtenu `CIBLE_RECETTE_NON_CONFORME` après l'invite masquée PowerShell et a confirmé le nom d'hôte affiché dans la Console Neon. Le calcul local avec affectation directe de ce nom a retourné `CIBLE_RECETTE_CONFORME`, avec l'empreinte déjà documentée. La valeur réellement reçue par l'invite masquée n'a pas été conservée. Le comportement du presse-papiers dans cette session et la cause de l'écart restent indéterminés.

- Essai de contrôle hors réseau avec `ConvertTo-SecureString $frReference -AsPlainText -Force`, extraction par `([PSCredential]::new('recette', $frMasked)).GetNetworkCredential().Password.Trim()` et transmission par `$frCandidate | node -e ...`. La comparaison avec la référence réussit. Node.js reçoit 55 octets ASCII avant retrait des espaces de bord, et 53 octets pour le nom d'hôte après retrait. Le SHA-256 correspond. L'essai couvre la conversion et le pipe dans le PowerShell de Codex. L'invite et le collage interactifs restent hors de ce contrôle.
- Le bloc suivant affecte directement le nom d'hôte à `$frNeonHost`, exécute le même contrôle SHA-256 hors réseau et supprime la variable si le contrôle échoue. Il est vérifié dans le PowerShell de Codex et reste à exécuter dans le terminal interactif. Les mots de passe seront toujours saisis via des invites masquées. Aucun essai Neon avec `pg` n'a encore été lancé lors de la reprise.

```powershell
. {
    $frNeonHost = '<HOTE_DIRECT_DE_RECETTE>'
    if (($frNeonHost | node -e "const h=require('node:fs').readFileSync(0,'utf8').trim(); console.log(require('node:crypto').createHash('sha256').update(h,'utf8').digest('hex')==='315e2287f265000e2134159013fd410e1289caab1c427324f5d26a25404afd55'?'CIBLE_RECETTE_CONFORME':'CIBLE_RECETTE_NON_CONFORME')") -ceq 'CIBLE_RECETTE_CONFORME' -and $LASTEXITCODE -eq 0) {
        'CIBLE_RECETTE_CONFORME'
    } else {
        Remove-Variable -Name frNeonHost -ErrorAction SilentlyContinue
        'CIBLE_RECETTE_NON_CONFORME'
    }
}
```

**Cible confirmée et sonde `pg` recréée le 08/12/2026.** L’affectation directe a donné `CIBLE_RECETTE_CONFORME` dans le PowerShell interactif. La sonde `fr-pg-recette-1208-v2.cjs` a été créée sous `$env:TEMP`, puis relue après écriture et après ajustement pour que le délai réseau commence après la saisie masquée. Le nom d’hôte est transmis dans une variable d’environnement temporaire et revérifié par son SHA-256 avant la saisie. Le mot de passe est lu dans le terminal, sans écho ni enregistrement, et le pilote ne le reçoit qu’après validation TLS et proposition de `SCRAM-SHA-256-PLUS`. Les contrôles exigent la finalisation SASL, l’identité et les droits des rôles, puis le refus `42501` des deux DDL exécutés dans des transactions annulées.

- `node --check (Join-Path $env:TEMP 'fr-pg-recette-1208-v2.cjs')` a réussi. Le bloc ci-dessous avec `migration --preflight`, puis `service --preflight`, a donné respectivement `PREFLIGHT_OK_MIGRATION` et `PREFLIGHT_OK_SERVICE`. Le même contrôle avec `recette.invalid` a donné `SONDE_ECHEC PREFLIGHT CIBLE_RECETTE_NON_CONFORME`.
- Un terminal simulé avec `node:vm` et `node:events` a vérifié la saisie d’un mot de passe fictif contenant des espaces et un caractère accentué, son absence à l’affichage, l’annulation par Ctrl+C et le rétablissement du mode du terminal dans les deux cas. Verdict `SAISIE_MASQUEE_ET_ANNULATION_SIMULEES_OK`.
- Ces vérifications n’ont ouvert aucune connexion. La manipulation suivante lance uniquement l’essai du rôle de migration sur la recette.

```powershell
& {
    if (-not (Get-Variable -Name frNeonHost -ErrorAction SilentlyContinue) -or [string]::IsNullOrWhiteSpace($frNeonHost)) {
        'HOTE_NON_DISPONIBLE'
        return
    }
    if (Test-Path Env:FR_LOT03_PG_TEST_HOST) {
        'VARIABLE_DE_SONDE_DEJA_PRESENTE'
        return
    }
    try {
        $env:FR_LOT03_PG_TEST_HOST = $frNeonHost
        node (Join-Path $env:TEMP 'fr-pg-recette-1208-v2.cjs') migration
    } finally {
        Remove-Item -LiteralPath Env:FR_LOT03_PG_TEST_HOST -ErrorAction SilentlyContinue
    }
}
```

**Premier essai `pg` en direct.** Le bloc ci-dessus a donné `PREFLIGHT_OK_MIGRATION`, puis `CONNEXION_FERMEE` et `SONDE_ECHEC TLS_SCRAM SCRAM_PLUS_NON_FINALISE`. `client.connect()` avait abouti et le contrôle TLS précédant ce verdict avait réussi. Le protocole TLS n’a pas été affiché par cette version. Les requêtes d’identité, de permissions et de DDL n’ont pas été exécutées.

La lecture de `node_modules/pg/lib/client.js` et de `node_modules/pg/lib/crypto/sasl.js` a identifié une erreur d’ordre dans la sonde. Son écouteur `authenticationSASLFinal` était enregistré avant celui installé par `pg` à la connexion. Il lisait `saslSession` avant que `pg` ait contrôlé la signature finale. La sonde observe maintenant l’état de la session après le gestionnaire natif et exige que le mécanisme envoyé soit `SCRAM-SHA-256-PLUS`. Le contrôle TLS s’affiche avant le verdict SCRAM. `node --check` a réussi. Le test hors réseau avec le vrai `Client` et des signatures synthétiques a reproduit l’ordre initial, puis donné `ORDRE_ANCIEN_REPRODUIT_ET_SIGNATURE_PLUS_VALIDEE`, `SIGNATURE_INCORRECTE_REFUSEE` et `SCRAM_SANS_PLUS_REFUSE`. Le même bloc PowerShell relance la sonde corrigée sur le rôle de migration. La négociation en recette reste à confirmer.

**Migration directe validée avec `pg@8.23.1`.** La responsable a obtenu `SONDE_OK_MIGRATION` en relançant la sonde corrigée sur le rôle `fr_recette_migration`. Ce verdict exige la validation du certificat et du nom d’hôte, la finalisation de `SCRAM-SHA-256-PLUS`, l’identité de session et les privilèges attendus, deux refus DDL `42501` dans des transactions annulées et la fermeture du client. La version TLS exacte n’a pas été transmise dans le relevé. La sonde de service via le pooler reste à exécuter.

```powershell
& {
    if (-not (Get-Variable -Name frNeonHost -ErrorAction SilentlyContinue) -or [string]::IsNullOrWhiteSpace($frNeonHost)) {
        'HOTE_NON_DISPONIBLE'
        return
    }
    if (Test-Path Env:FR_LOT03_PG_TEST_HOST) {
        'VARIABLE_DE_SONDE_DEJA_PRESENTE'
        return
    }
    try {
        $env:FR_LOT03_PG_TEST_HOST = $frNeonHost
        node (Join-Path $env:TEMP 'fr-pg-recette-1208-v2.cjs') service
    } finally {
        Remove-Item -LiteralPath Env:FR_LOT03_PG_TEST_HOST -ErrorAction SilentlyContinue
    }
}
```

**Service via le pooler validé avec `pg@8.23.1`.** La responsable a obtenu `PREFLIGHT_OK_SERVICE` puis `SONDE_OK_SERVICE` avec `fr_recette_service`. Comme en migration directe, le verdict certifie la validation TLS du pair et de son nom d’hôte, la finalisation `SCRAM-SHA-256-PLUS`, les identités et permissions attendues, les deux refus DDL `42501`, l’annulation de chaque transaction et la fermeture du client. La version TLS précise n’a pas été transmise pour les deux essais `pg`. Le runtime Vercel reste à éprouver.

Requête d’identité et de permissions exécutée par la sonde pour les deux rôles.

```sql
SELECT current_user AS role, session_user AS session_role, current_database() AS database,
       has_database_privilege(current_user, current_database(), 'CONNECT') AS can_connect,
       has_database_privilege(current_user, current_database(), 'CREATE') AS can_create,
       has_database_privilege(current_user, current_database(), 'TEMPORARY') AS can_temp,
       has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_public,
       rolcanlogin AND NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls) AS role_limited,
       NOT EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members WHERE member = pg_roles.oid) AS no_membership,
       NOT EXISTS (SELECT 1 FROM pg_catalog.pg_shdepend WHERE refclassid = 'pg_catalog.pg_authid'::regclass
         AND refobjid = pg_roles.oid AND deptype = 'o'
         AND dbid IN (0, (SELECT oid FROM pg_catalog.pg_database WHERE datname = current_database()))) AS no_owned_objects
FROM pg_catalog.pg_roles WHERE rolname = current_user
```

Les deux essais DDL ont exécuté `BEGIN`, `CREATE TABLE public.<nom_de_sonde> (id integer)`, `ROLLBACK`, puis `BEGIN`, `CREATE TEMP TABLE <nom_de_sonde> (id integer) ON COMMIT DROP`, `ROLLBACK`. Le nom était généré pour chaque exécution avec le préfixe `fr_lot03_probe_`. Les deux `CREATE` ont retourné `42501` sur chacun des rôles.

**Nettoyage.** Codex a comparé le contenu exact du fichier à la sonde corrigée, exécuté `Remove-Item -LiteralPath $frProbePath -ErrorAction Stop` sur le seul `fr-pg-recette-1208-v2.cjs` sous `$env:TEMP`, puis vérifié son absence avec `Test-Path -LiteralPath $frProbePath`. Verdict `SONDE_TEMPORAIRE_SUPPRIMEE_ET_ABSENCE_VERIFIEE`. Le contrôle du terminal interactif a retourné `NETTOYAGE_SONDE_OK`.

```powershell
& {
    Remove-Variable -Name frNeonHost -Scope 1 -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath Env:FR_LOT03_PG_TEST_HOST -ErrorAction SilentlyContinue
    if ((Get-Variable -Name frNeonHost -Scope 1 -ErrorAction SilentlyContinue) -or
        (Test-Path Env:FR_LOT03_PG_TEST_HOST) -or
        (Test-Path -LiteralPath (Join-Path $env:TEMP 'fr-pg-recette-1208-v2.cjs'))) {
        'NETTOYAGE_A_VERIFIER'
    } else {
        'NETTOYAGE_SONDE_OK'
    }
}
```

### Maintenance TLS par client

- **psql portable sous Windows.** La copie publique ISRG Root X1 a été relue le 07/12. Son empreinte DER SHA-256 est `96:BC:EC:06:26:49:76:F3:74:60:77:9A:CF:28:C5:A7:CF:E8:A3:C0:AA:E1:1A:8F:FC:EE:05:C0:BD:DF:08:C6` et sa validité se termine le 04/06/2035. Contrôler sa validité, son empreinte et la racine recommandée par Neon après changement de client ou de chaîne fournisseur et avant l'échéance. En cas de changement, vérifier le certificat de remplacement auprès des sources officielles, puis retester en recette avec vérification de la chaîne et du nom d'hôte. `\conninfo` permet de constater TLS après connexion. [TLS Neon](https://neon.com/docs/connect/connect-securely) · [Racines Let’s Encrypt](https://letsencrypt.org/certificates/)
- **Node.js avec `pg`, CLI Better Auth et runtime Vercel.** Contrôler séparément la source des CA, la vérification de la chaîne et du nom d'hôte, ainsi que le comportement de la liaison de canal sur les versions et connexions réellement utilisées. Le PEM du psql portable ne configure pas automatiquement Node.js ou Vercel. Avec `pg@8.23.1`, `enableChannelBinding` est une option d'activation côté client. Ne pas déduire d'un paramètre libpq dans une URL que le client JavaScript exige la liaison de canal. Les essais locaux avec `pg` ont réussi sur la connexion directe de migration et sur la connexion mutualisée de service le 08/12. Les essais de la CLI et du runtime Vercel restent à faire. Si le client ne satisfait pas aux protections prévues, soumettre le choix du client ou de sa configuration à validation. [SSL avec node-postgres](https://node-postgres.com/features/ssl)
- **MCP Neon.** Les lectures de catalogue via MCP valident la cible et les droits observés. La validation TLS et l'authentification des rôles dans les clients applicatifs font l'objet d'essais distincts.

### Proposition `app_auth` à valider avant application

**Statut au 08/12/2026.** La responsable a obtenu `NETTOYAGE_SONDE_OK`. L’absence de `$frNeonHost`, de `FR_LOT03_PG_TEST_HOST` et du script temporaire a été vérifiée dans son PowerShell. Les deux clients `pg` sont fermés. Aucun SQL `app_auth` n’a été exécuté.

#### Périmètre et responsabilités

- `fr_recette_migration` possède `app_auth` et les objets de migration. La création initiale du schéma relève du compte administratif sur la connexion directe de recette. PostgreSQL exige `CREATE` sur `neondb` et la capacité effective de `SET ROLE` vers `fr_recette_migration` pour utiliser `AUTHORIZATION`. L’ancienne inspection indiquait que l’opérateur ne pouvait pas faire ce `SET ROLE`. Revalider ces deux prérequis, l’absence du schéma et les ACL par une lecture ciblée de recette avant de proposer le mécanisme de création. La commande de création reste bloquée si la capacité manque. Aucun droit `CREATE` sur la base ne fait partie des droits permanents du rôle de migration.
- `fr_recette_service` garde `CONNECT` à `neondb` et reçoit `USAGE` sur `app_auth` avec les seuls droits DML ci-dessous. Les droits `CREATE`, `TEMPORARY`, `TRUNCATE`, les options de transmission des droits et les droits sur des séquences restent exclus. Les UUID sont générés par `pg_catalog.gen_random_uuid()` et n’utilisent aucune séquence.
- La configuration retenue pour le brouillon active le moteur de mots de passe, désactive l’auto-inscription et charge `username()` et `twoFactor()`. Elle demande des UUID. La configuration des routes et les règles de profils, de récupération et de vérification TOTP restent à implémenter dans leur lot. Le SQL impose `email` et son unicité. Utiliser une valeur interne de recette selon la conception, sans collecte d’adresse réelle. Le SQL rend `username` unique mais nullable et ne garantit ni un seul compte credential ni une seule ligne TOTP par utilisateur. Ces invariants applicatifs restent à contrôler. Les colonnes `ipAddress` et `userAgent` de session sont présentes dans le modèle généré. La collecte effective reste à vérifier.
- Les requêtes d’exécution doivent viser `app_auth` sur le pooler. Pour conserver le contrat `pg.Pool` sans dépendance directe supplémentaire, la piste à tester est `ALTER ROLE fr_recette_service IN DATABASE neondb SET search_path TO app_auth` lors d’une opération administrative autorisée. L’effet doit être vérifié sur de nouvelles connexions côté serveur, puis sur plusieurs transactions via le pooler avec `current_schema()` et `to_regclass('"user"')` comparé à `to_regclass('app_auth."user"')`. Aucune instruction de session `SET search_path` dans l’application. Une configuration de dialecte avec schéma explicite est prise en charge par Better Auth et reste une alternative à arbitrer si la piste `pg.Pool` échoue. [Schéma PostgreSQL dans Better Auth](https://better-auth.com/docs/adapters/postgresql#use-a-non-default-schema) · [Pool Neon](https://neon.com/docs/connect/connection-pooling#common-issues-with-set-statements) · [Propriété de schéma PostgreSQL 18](https://www.postgresql.org/docs/18/sql-createschema.html)

#### Droits SQL proposés

Amorçage administratif envisagé après confirmation des prérequis et autorisation. La création volontairement sans `IF NOT EXISTS` signale un schéma préexistant à contrôler avant de poursuivre.

```sql
CREATE SCHEMA app_auth AUTHORIZATION fr_recette_migration;
```

Après contrôle du propriétaire et des ACL, la migration directe crée les tables et les index. Elle applique les droits explicites ci-dessous dans la même transaction que ces objets. L’instruction `CREATE SCHEMA` du générateur est réservée à l’amorçage administratif et doit être écartée du script exécuté par le rôle de migration.

```sql
REVOKE ALL ON SCHEMA app_auth FROM PUBLIC;
GRANT USAGE ON SCHEMA app_auth TO fr_recette_service;
GRANT SELECT, INSERT, UPDATE ON app_auth."user", app_auth."account" TO fr_recette_service;
GRANT SELECT, INSERT, UPDATE, DELETE ON app_auth."session", app_auth."twoFactor" TO fr_recette_service;
GRANT SELECT, INSERT, DELETE ON app_auth."verification" TO fr_recette_service;
```

La proposition couvre les futures opérations autorisées sur les comptes et les mots de passe, le renouvellement et la révocation des sessions, l’enrôlement TOTP et la consommation des vérifications. Vérifier les droits par privilège et par table, les options de transmission et l’absence de droits via `PUBLIC` ou des ACL par défaut. En recette, vérifier les opérations prévues sur données synthétiques, puis annuler ou nettoyer ces données. Le rôle de service doit recevoir `42501` pour une création dans `app_auth`, dans `public`, une création temporaire, la suppression d’un utilisateur ou d’un compte et la modification directe d’une vérification. Examiner les parcours fonctionnels de la version épinglée avant tout élargissement.

#### SQL Better Auth produit hors ligne pour la revue

`node -p` a confirmé `better-auth@1.7.29`, `auth@1.7.29` et Kysely `0.29.9`, déjà installé transitivement. La commande ci-dessous appelle `getMigrations()` et `compileMigrations()`, le moteur employé par la CLI. Les trois lectures d’introspection des schémas, tables et index retournent un catalogue fictif vide. Le premier essai a identifié la lecture des index, puis deux exécutions ont produit un SQL identique, avec cinq tables et cinq index tous dans `app_auth`. Le brouillon ne reflète pas un état observé de Neon. Après validation, refaire l’introspection officielle sur la connexion directe de recette vérifiée, comparer le SQL et soumettre tout écart avant application. [Génération par la CLI Better Auth](https://better-auth.com/docs/concepts/cli#generate)

```powershell
@'
import { getMigrations } from "better-auth/db/migration";
import { username } from "better-auth/plugins/username";
import { twoFactor } from "better-auth/plugins/two-factor";
import { PostgresDialect } from "kysely";

const inspected = new Set();
const mock = {
  async query(statement, parameters) {
    const sql = typeof statement === "string" ? statement : statement.text;
    if (/^select\b/i.test(sql.trim()) && /pg_namespace/i.test(sql) && !/pg_attribute|pg_index/i.test(sql)) {
      inspected.add("schemas");
      return { rows: [] };
    }
    if (/^select\b/i.test(sql.trim()) && /pg_catalog\.pg_attribute/i.test(sql) && parameters?.includes("app_auth")) {
      inspected.add("tables");
      return { rows: [] };
    }
    if (/^select\b/i.test(sql.trim()) && /pg_index/i.test(sql) && parameters?.includes("app_auth")) {
      inspected.add("indexes");
      return { rows: [] };
    }
    throw new Error("Introspection inattendue : " + sql);
  },
  release() {},
};
const dialect = new PostgresDialect({ pool: { connect: async () => mock, end: async () => {} } });
const migration = await getMigrations({
  database: { dialect, type: "postgres", schemaName: "app_auth" },
  advanced: { database: { generateId: "uuid" } },
  emailAndPassword: { enabled: true, disableSignUp: true },
  plugins: [username(), twoFactor()],
});
if (inspected.size !== 3) throw Error("Introspection incomplete");
const sql = await migration.compileMigrations();
if (!sql.includes('"app_auth"."user"') || !sql.includes('"app_auth"."twoFactor"')) throw Error("Schema inattendu");
console.log(sql);
'@ | node --input-type=module
```

```sql
create schema if not exists "app_auth";

create table "app_auth"."user" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null, "username" text unique, "displayUsername" text, "twoFactorEnabled" boolean);

create table "app_auth"."session" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" uuid not null references "app_auth"."user" ("id") on delete cascade);

create table "app_auth"."account" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "accountId" text not null, "providerId" text not null, "userId" uuid not null references "app_auth"."user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

create table "app_auth"."verification" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create table "app_auth"."twoFactor" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "secret" text not null, "backupCodes" text not null, "userId" uuid not null references "app_auth"."user" ("id") on delete cascade, "verified" boolean, "failedVerificationCount" integer, "lockedUntil" timestamptz);

create index "session_userId_idx" on "app_auth"."session" ("userId");

create index "account_userId_idx" on "app_auth"."account" ("userId");

create index "verification_identifier_idx" on "app_auth"."verification" ("identifier");

create index "twoFactor_secret_idx" on "app_auth"."twoFactor" ("secret");

create index "twoFactor_userId_idx" on "app_auth"."twoFactor" ("userId");
```

#### Vérifications de catalogue et proposition d’amorçage

Après revue, la responsable valide les résultats `pg`, la séparation migration/service, le brouillon Better Auth 1.7.29 comme base de migration, la matrice des droits, l’amorçage transactionnel et `search_path` comme piste initiale. Elle autorise l’amorçage sous conditions sur `familles-rurales-recette / recette / neondb` et la génération réelle. La migration définitive et ses permissions restent à soumettre avant application des tables et index.

Le MCP Neon a localisé `familles-rurales-recette` avec `list_projects(search: « familles-rurales-recette »)`, puis a vérifié la branche `recette` avec `list_branches(search: « recette »)` sur ce seul projet. Les deux requêtes `run_sql` ci-dessous ont ciblé explicitement cette branche et `neondb`, sous le rôle propriétaire fourni par le MCP. PostgreSQL est en version 18.7. `app_auth` est absent, `pg_catalog.gen_random_uuid()` existe et aucune des cinq relations attendues ne porte le même nom dans `public`. Les deux rôles de recette conservent `LOGIN` et `CONNECT`. Les lectures confirment l’absence de droit `CREATE` sur `neondb` et `public`, de `TEMPORARY`, d’attribut administratif, d’appartenance directe et d’ACL personnalisées globales par défaut pour ces rôles. Aucun réglage `search_path` spécifique au rôle ou à la base n’a été trouvé parmi les réglages recherchés.

Le compte propriétaire a `CREATE` sur `neondb` et `pg_has_role(..., 'SET')` retourne `false` pour `fr_recette_migration`. Une seule ligne d’appartenance le relie à ce rôle. Elle a `ADMIN TRUE`, `INHERIT FALSE`, `SET FALSE`, et son grantor est un autre rôle. Sur la connexion directe administrative autorisée, vérifier de nouveau ces préconditions et refuser l’exécution si le rôle ou les options diffèrent. Sous réserve de validation, le bloc ci-dessous ajoute un octroi temporaire attribué au compte courant, crée le schéma sous le rôle de migration, révoque l’octroi temporaire par son grantor et vérifie l’état avant le `COMMIT`. En cas d’erreur, annuler toute la transaction. Aucun droit `CREATE` global n’est octroyé au rôle de migration. Si Neon refuse cette opération, utiliser uniquement un compte administratif déjà habilité à la réaliser ou soumettre une autre stratégie de propriété à validation. Le bloc reste non exécuté. [GRANT PostgreSQL 18](https://www.postgresql.org/docs/18/sql-grant.html) · [REVOKE PostgreSQL 18](https://www.postgresql.org/docs/18/sql-revoke.html)

```sql
BEGIN;
GRANT fr_recette_migration TO CURRENT_USER
  WITH SET TRUE, INHERIT FALSE, ADMIN FALSE
  GRANTED BY CURRENT_USER;

CREATE SCHEMA app_auth AUTHORIZATION fr_recette_migration;

REVOKE fr_recette_migration FROM CURRENT_USER
  GRANTED BY CURRENT_USER RESTRICT;

DO $check$
BEGIN
  IF pg_has_role(current_user, 'fr_recette_migration', 'SET')
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_namespace
       WHERE nspname = 'app_auth'
         AND nspowner = 'fr_recette_migration'::regrole
     )
     OR (SELECT count(*) FROM pg_catalog.pg_auth_members
         WHERE roleid = 'fr_recette_migration'::regrole
           AND member = current_user::regrole) <> 1
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_auth_members
       WHERE roleid = 'fr_recette_migration'::regrole
         AND member = current_user::regrole
         AND grantor <> current_user::regrole
         AND admin_option AND NOT inherit_option AND NOT set_option
     )
  THEN
    RAISE EXCEPTION 'Etat attendu du schema ou du role non verifie';
  END IF;
END;
$check$;
COMMIT;
```

Requêtes de catalogue exécutées en lecture seule.

```sql
WITH roles AS (
  SELECT oid, rolname, rolcanlogin,
         rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls AS admin_attribute
  FROM pg_catalog.pg_roles
  WHERE rolname IN ('fr_recette_migration', 'fr_recette_service')
), db AS (
  SELECT oid, datdba FROM pg_catalog.pg_database WHERE datname = current_database()
)
SELECT current_database() AS database, current_setting('server_version') AS pg_version,
       pg_get_userbyid(db.datdba) = current_user AS connected_as_database_owner,
       has_database_privilege(current_user, db.oid, 'CREATE') AS current_role_can_create_schema,
       pg_has_role(current_user, 'fr_recette_migration', 'SET') AS current_role_can_set_migration,
       EXISTS (
         SELECT 1 FROM pg_catalog.pg_auth_members m
         WHERE m.roleid = 'fr_recette_migration'::regrole AND m.member = current_user::regrole
           AND m.admin_option
       ) AS current_role_direct_admin_option_on_migration,
       EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'app_auth') AS app_auth_exists,
       EXISTS (SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
               WHERE n.nspname = 'pg_catalog' AND p.proname = 'gen_random_uuid' AND p.pronargs = 0) AS uuid_function_present,
       (SELECT count(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname IN ('user','session','account','verification','twoFactor')) AS conflicting_relations_in_public,
       (SELECT jsonb_agg(jsonb_build_object(
           'role', r.rolname, 'login', r.rolcanlogin, 'admin_attribute', r.admin_attribute,
           'connect', has_database_privilege(r.oid, db.oid, 'CONNECT'),
           'create_database_objects', has_database_privilege(r.oid, db.oid, 'CREATE'),
           'temporary', has_database_privilege(r.oid, db.oid, 'TEMPORARY'),
           'create_in_public', has_schema_privilege(r.oid, 'public', 'CREATE'),
           'memberships', (SELECT count(*) FROM pg_catalog.pg_auth_members WHERE member = r.oid),
           'default_acl_entries_global', (SELECT count(*) FROM pg_catalog.pg_default_acl
                                          WHERE defaclrole = r.oid AND defaclnamespace = 0),
           'search_path_override', EXISTS (
              SELECT 1 FROM pg_catalog.pg_db_role_setting s,
                            LATERAL unnest(s.setconfig) AS cfg(setting)
              WHERE s.setdatabase IN (0, db.oid) AND s.setrole IN (0, r.oid)
                AND cfg.setting LIKE 'search_path=%'
           )
       ) ORDER BY r.rolname) FROM roles r) AS roles
FROM db;

SELECT m.admin_option, m.inherit_option, m.set_option,
       m.grantor = current_user::regrole AS granted_by_current_role
FROM pg_catalog.pg_auth_members AS m
WHERE m.roleid = 'fr_recette_migration'::regrole
  AND m.member = current_user::regrole
ORDER BY m.admin_option DESC, m.set_option DESC;
```

#### Préparation de la session administrative directe

La sonde `fr-lot03-amorcage-recette.cjs` a été créée sous `$env:TEMP` et relue sans secret. Vérification statique avec `node --check (Join-Path $env:TEMP 'fr-lot03-amorcage-recette.cjs')`. Le mode `--preflight` a donné `CIBLE_DIRECTE_ET_RACINE_TLS_OK` avec la référence de recette, puis `AMORCAGE_ECHEC PREFLIGHT CIBLE_RECETTE_NON_CONFORME` avec `recette.invalid`. Le test de transactions simulées avec `node:vm` a donné `AMORCAGE_TRANSACTIONNEL_SIMULE_OK` et couvre le `ROLLBACK` de l’essai, celui du réglage `search_path`, le `COMMIT` conditionnel et le refus de valider des ACL inattendues. Ces vérifications sont hors réseau.

La sonde réexécute les préconditions dans la session directement authentifiée, avec contrôle du certificat, du nom d’hôte et finalisation `SCRAM-SHA-256-PLUS`. Elle photographie les lignes d’habilitation des deux rôles avant l’essai, vérifie le propriétaire et les ACL durant la transaction, puis annule et compare de nouveau les habilitations exactes. Le réglage `ALTER ROLE fr_recette_service IN DATABASE neondb SET search_path TO app_auth` est essayé dans une transaction distincte, contrôlée dans `pg_db_role_setting` puis annulée. La sonde passe à l’amorçage définitif si les contrôles aboutissent. Les tables, index et droits du service font l’objet de la validation suivante. La version TLS des deux essais `pg` antérieurs reste non relevée, avec une exigence minimale TLS 1.2. Les essais dans le runtime Vercel restent à effectuer et la préférence de partage des données Vercel attend une décision distincte.

#### Amorçage vérifié et préparation de l’introspection réelle

La responsable a transmis `AMORCAGE_OK`. Ce verdict couvre le `ROLLBACK` de l’essai de création, la confirmation du retour à l’état initial, l’essai `search_path` annulé, le `COMMIT` de l’amorçage définitif, ses contrôles après transaction et la fermeture du client. L’affichage de la version TLS administrative n’a pas été transmis. Une lecture indépendante du catalogue MCP, ciblée sur `familles-rurales-recette / recette / neondb`, a confirmé `app_auth` et son propriétaire `fr_recette_migration`, zéro relation et des ACL effectives limitées à `USAGE` et `CREATE` pour le propriétaire. Le propriétaire de la base ne dispose plus de `SET` vers le rôle de migration. La ligne initiale d’administration seule est présente. Aucune appartenance des deux rôles, ACL par défaut applicable ou surcharge `search_path` du service n’est relevée. Le rôle de service n’a encore ni `USAGE` ni `CREATE` dans `app_auth`. Le script administratif a été comparé au contenu préparé, supprimé par chemin littéral et son absence vérifiée.

```sql
SELECT current_database() AS database,
       n.nspowner = 'fr_recette_migration'::regrole AS owner_migration,
       (SELECT count(*) FROM pg_catalog.pg_class WHERE relnamespace = n.oid) AS relations,
       (SELECT jsonb_agg(jsonb_build_object('owner', a.grantee = n.nspowner,
                    'owner_grantor', a.grantor = n.nspowner, 'privilege', a.privilege_type,
                    'grantable', a.is_grantable) ORDER BY a.privilege_type)
        FROM aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) AS a) AS schema_acl,
       pg_has_role(current_user, 'fr_recette_migration', 'SET') AS owner_can_set,
       has_database_privilege('fr_recette_migration', current_database(), 'CREATE') AS migration_database_create,
       has_schema_privilege('fr_recette_service', n.oid, 'USAGE') AS service_schema_usage,
       has_schema_privilege('fr_recette_service', n.oid, 'CREATE') AS service_schema_create,
       (SELECT count(*) FROM pg_catalog.pg_default_acl a WHERE
          a.defaclrole IN ('fr_recette_migration'::regrole, 'fr_recette_service'::regrole)
          AND a.defaclnamespace IN (0,n.oid)) AS default_acl_rows,
       (SELECT count(*) FROM pg_catalog.pg_auth_members m
        WHERE m.member IN ('fr_recette_migration'::regrole,'fr_recette_service'::regrole)) AS inherited_memberships,
       (SELECT count(*) FROM pg_catalog.pg_auth_members m
        WHERE m.roleid = 'fr_recette_migration'::regrole AND m.member = current_user::regrole
          AND m.admin_option AND NOT m.inherit_option AND NOT m.set_option
          AND m.grantor <> current_user::regrole) AS original_owner_grant_rows,
       EXISTS (SELECT 1 FROM pg_catalog.pg_db_role_setting s,
                        LATERAL unnest(s.setconfig) AS cfg(setting)
               WHERE s.setdatabase IN (0,(SELECT oid FROM pg_database WHERE datname=current_database()))
                 AND s.setrole IN (0,'fr_recette_service'::regrole)
                 AND cfg.setting LIKE 'search_path=%') AS service_search_path_override
FROM pg_catalog.pg_namespace n
WHERE n.nspname = 'app_auth';
```

La sonde temporaire `fr-lot03-generation-recette.cjs` utilise le rôle de migration, l’empreinte de l’hôte direct, la validation TLS et `SCRAM-SHA-256-PLUS`. Elle exécute `BEGIN READ ONLY`, vérifie le propriétaire, le schéma vide et l’absence de `CREATE` sur la base, limite les requêtes du générateur aux lectures de catalogue puis termine par `ROLLBACK`. Elle compile sans exécuter le SQL et écrit la sortie brute sous `$env:TEMP` dans `fr-lot03-better-auth-catalogue-reel.sql`. Le premier contrôle `--preflight` a donné `ERR_PACKAGE_PATH_NOT_EXPORTED` lors de la lecture des manifests. La sonde a été corrigée pour lire les manifests directement sur disque. `node --check` et le nouveau contrôle `--preflight` ont réussi. L’essai simulé sur schéma existant et vide a donné `GENERATION_SCHEMA_EXISTANT_SIMULE_IDENTIQUE`. La génération réelle est consignée ci-dessous.

Les contrôles après migration restent soumis à l’autorisation d’application. Via le pooler, vérifier l’identité du service, `current_schema()` et la résolution de `user` sur plusieurs transactions, puis refaire le contrôle via Better Auth. Sur des données synthétiques, tester insertion, lecture et mise à jour utilisateur/credential, création, renouvellement et révocation d’une session, création, lecture et consommation d’une vérification, puis création, mise à jour et retrait d’un facteur. Encadrer les essais SQL de mutations et de refus par des transactions annulées. Attendre `42501` pour la suppression utilisateur/credential, la modification directe d’une vérification, `TRUNCATE`, la création dans `app_auth` ou `public`, et la création temporaire. Vérifier également les ACL effectives et l’absence d’option de transmission. Les tests fonctionnels du lot 04 restent à effectuer ultérieurement.

**Génération réelle réussie le 08/12/2026.** La responsable a obtenu `GENERATION_REELLE_OK` avec la sonde `fr-lot03-generation-recette.cjs` sur la connexion directe de `fr_recette_migration`. Ce verdict couvre le certificat, le nom d’hôte, `SCRAM-SHA-256-PLUS`, l’identité attendue, le contrôle du schéma vide et son propriétaire, la lecture du catalogue sous `BEGIN READ ONLY`, la compilation, le `ROLLBACK` et la fermeture du client. La version TLS affichée par la sonde n’a pas été transmise.

`Get-Content -LiteralPath (Join-Path $env:TEMP 'fr-lot03-better-auth-catalogue-reel.sql') -Raw` a relu la sortie. Comparaison exacte après normalisation des fins de ligne et retrait des blancs extérieurs. Le SQL réel est identique au brouillon, y compris les cinq tables, les cinq index explicites, les contraintes, valeurs par défaut et références. Le générateur émet encore `CREATE SCHEMA IF NOT EXISTS` malgré le schéma présent. Cette instruction est retirée de la migration, dont le précontrôle exige le rôle de migration connecté directement, la base attendue et `app_auth` vide et correctement possédé.

La migration proposée [001_app_auth.sql](db/migrations/001_app_auth.sql) conserve à l’identique le DDL des tables et index et ajoute la matrice validée dans la même transaction. Aucun changement permanent de `search_path` n’est inclus dans ce fichier. Le script de génération et le SQL temporaire ont été comparés à leur contenu attendu puis supprimés par `Remove-Item -LiteralPath` et contrôlés avec `Test-Path`. Verdict `SONDE_ET_SQL_TEMPORAIRES_SUPPRIMES_ET_ABSENCE_VERIFIEE`. L’application et les tests sur les objets créés attendent la validation explicite du fichier.

#### Fin de session du 08/12/2026

- **Amorçage.** `AMORCAGE_OK` couvre l’essai annulé, la restauration exacte des habilitations, l’essai `search_path` annulé et la création définitive du seul schéma. La lecture indépendante déjà réalisée a confirmé `app_auth` vide, propriétaire `fr_recette_migration`, ACL limitées au propriétaire, octroi temporaire supprimé et réglage `search_path` du service absent.
- **Génération.** `GENERATION_REELLE_OK` couvre l’introspection réelle sur la connexion directe du rôle de migration, en lecture seule. La comparaison normalisée a donné une égalité avec le brouillon Better Auth 1.7.29, y compris les cinq tables, les cinq index explicites, les types, valeurs par défaut, contraintes et références. Le fichier `db/migrations/001_app_auth.sql` reprend ces objets et les permissions convenues dans une transaction. Il omet la création du schéma, déjà réalisée. **Migration non appliquée.**
- **Connexions et sondes.** `netstat -ano -p tcp` n’a trouvé aucune connexion TCP locale vers le port PostgreSQL distant `5432`. `Get-Process -Name psql` a recensé zéro processus. La première lecture CIM des processus Node.js a été refusée (`0x80041003`). La même lecture en mode autorisé a donné `SONDES_NODE_ACTIVES=0` et n’a affiché aucun argument de processus. L’inventaire du dossier temporaire Windows n’a trouvé aucun des fichiers de sonde ni le SQL brut du lot. Les verdicts des sondes précédentes et les vérifications locales concordent. Les sessions côté serveur n’ont pas été interrogées lors de la clôture.
- **Variables et secrets.** Aucun nom de variable ciblé de connexion ou de secret n’a été trouvé dans le processus de contrôle ou dans les variables Windows persistantes de l’utilisateur et de la machine. `$frNeonHost` est absent dans la session de contrôle. Les terminaux interactifs distincts ne sont pas inspectables directement. La sonde ne plaçait pas les mots de passe dans des variables d’environnement et son lanceur supprimait sa variable d’hôte temporaire dans `finally`. Le balayage des motifs de secrets sur les fichiers suivis et non ignorés a vérifié 57 fichiers texte parmi 100 chemins, sans correspondance ni erreur de lecture. Il couvrait notamment URL PostgreSQL avec mot de passe, clés privées, jetons de fournisseurs et affectations de variables de secrets. La recherche de fichiers `.env*`, `.pgpass`, `pgpass.conf`, `.pem` et `.key`, y compris ignorés, n’a donné aucun résultat dans le dépôt hors dépendances et sorties. Le balayage est ciblé par motifs.
- **Git.** `git --no-optional-locks status --porcelain=v1 --branch --untracked-files=all`, `git --no-optional-locks diff --cached --name-only` et `git --no-optional-locks log -1 --format=%h` ont relevé `feature/preparation-environnements` à `256d68f` et un index vide. `.gitignore`, `AGENTS.md`, `ROADMAP.md`, `package.json` et `package-lock.json` sont modifiés localement. `PLAN-LOT-03.md` et `db/migrations/001_app_auth.sql` sont non suivis. Aucun Git d’écriture, déploiement, ni nouvel accès Neon ou Vercel pendant la clôture. Le contrôle final `git --no-optional-locks diff --check` est sorti avec le code 0 et a signalé la conversion LF vers CRLF prévue pour .gitignore lors d’une future opération Git.
- **Limites et reprise.** La version TLS négociée lors des essais `pg` n’a pas été remontée. Les essais exigeaient au minimum TLS 1.2 et ont confirmé le certificat, le nom d’hôte et `SCRAM-SHA-256-PLUS`. Les écarts de saisie d’empreinte restent sans cause précise établie. La préférence de partage des données Vercel attend une décision distincte. Le lot 04 reste à faire.

**Première action à la reprise.** La responsable relit [001_app_auth.sql](db/migrations/001_app_auth.sql) et donne, si elle l’accepte, son autorisation explicite de l’appliquer uniquement à `familles-rurales-recette / recette / neondb`, en connexion directe avec `fr_recette_migration`. Après accord, revérifier la cible, le propriétaire et le schéma vide, puis appliquer avec arrêt à la première erreur. Vérifier ensuite les cinq tables, les cinq index explicites et les droits effectifs, puis éprouver la résolution du schéma et les autorisations du service via le pooler. Les essais Blob, Preview et du runtime Vercel restent à faire.

#### Validation locale du 09/12/2026

- **Précontrôles.** Git correspond au bilan du 08/12 sur `feature/preparation-environnements` à `256d68f`. Les lectures MCP du projet, de la branche et du compute de recette ont confirmé l'empreinte de l'hôte direct. Le catalogue a confirmé le schéma vide, le propriétaire attendu, l'absence d'appartenance des deux rôles et d'ACL par défaut applicables. `PUBLIC` conserve le droit `CONNECT` attendu sur `neondb`.
- **Migration.** Appliquée sur `familles-rurales-recette / recette / neondb` via la connexion directe de `fr_recette_migration` et `psql -X -W -v ON_ERROR_STOP=1`, avec `sslmode=verify-full`, la racine ISRG Root X1 vérifiée et `channel_binding=require`. Dans le fichier, les ajouts contrôlent les rôles et les ACL par défaut avant le DDL, puis les objets, propriétaires, contraintes, ACL explicites et droits effectifs avant le `COMMIT`. Le SQL approuvé a été conservé octet pour octet. La responsable a obtenu `MIGRATION_ET_CONTROLE_APRES_COMMIT_OK`. Une transaction MCP indépendante en lecture seule a confirmé cinq tables, cinq index explicites, huit index de contraintes, 28 contraintes `NOT NULL`, cinq clés primaires, trois contraintes `UNIQUE` et trois clés étrangères.
- **Permissions et réglage.** `PERMISSIONS_SERVICE_OK_DONNEES_ANNULEES_SEARCH_PATH_ENREGISTRE` confirme les lectures, insertions, mises à jour et suppressions conformes à la matrice. L'essai a vérifié les refus de suppression des utilisateurs et comptes, de mise à jour des vérifications, de création dans `app_auth` et `public`, de création temporaire, de `TRUNCATE` et l'absence de droits de transmission. Les données synthétiques ont été annulées et l'absence de lignes a été vérifiée avant l'enregistrement de `ALTER ROLE fr_recette_service IN DATABASE neondb SET search_path TO app_auth`. Une lecture indépendante a confirmé cette seule entrée applicable et zéro backend de service au moment du relevé. Les versions TLS des deux commandes directes du 09/12 n'ont pas été remontées.
- **Pooler et adaptateur.** La responsable a validé `POOLER_BETTER_AUTH_OK transactions=6 backends=3 TLS=TLSv1.3`. La sonde locale `pg@8.23.1` a confirmé **TLS 1.3** avec validation du certificat, du nom d'hôte et de la finalisation SCRAM-SHA-256-PLUS. Trois connexions simultanées ont vérifié la résolution non qualifiée des cinq tables pendant deux séries de transactions. L'adaptateur Better Auth a ensuite exécuté une lecture non qualifiée sur une nouvelle connexion cliente. Cette lecture valide uniquement l'accès à la base. Les parcours, comptes, sessions et protections d'authentification relèvent du lot 04. L'instrumentation des méthodes internes de `pg` est réservée aux sondes temporaires. Le pool local a été fermé et aucun fichier de sonde n'a été créé pour cet essai.

**Point de reprise.** Les variables de **Preview / develop** sont configurées et les sondes Neon et Blob sont prêtes localement. Après les autorisations Git et Vercel, vérifier d'abord la Preview de la branche de travail sans les variables de recette, puis éprouver la région, le TLS, SCRAM-SHA-256-PLUS, le pooler et le stockage privé sur la Preview de `develop`. Vérifier l'isolation effective et l'indépendance des routes publiques.

### Publication de la branche de travail le 09/12/2026

La responsable a validé les cinq commits locaux et autorisé la publication de la seule branche de travail avec sa Preview automatique. Avant publication, `git --no-optional-locks status --porcelain=v2 --branch --untracked-files=all` a confirmé un arbre propre et la tête `26117ee`. `git --no-optional-locks log --reverse --format='%H %s' --name-status 256d68fa0e14399e1acca5a3842f21ca4a5aabb7..HEAD` a confirmé les cinq contenus validés. L'origine GitHub et l'ascendance de la branche depuis `256d68f` ont été vérifiées. `git --no-optional-locks ls-remote --heads origin refs/heads/feature/preparation-environnements refs/heads/develop refs/heads/main` a montré que la branche de travail était absente de GitHub, avec `develop` à `256d68f` et `main` à `3a82bfa`.

Les simulations hors réseau ont été relancées avec succès. Le contrôle d'environnement précède l'appel aux fournisseurs et renvoie `404` sur la branche de travail, même avec une configuration applicative présente. Les fonctions exigent un POST de même origine sur l'alias de branche et dépendent aussi de Vercel Authentication. La vérification d'origine limite les appels du navigateur et l'authentification est assurée par la protection de déploiement.

La publication a utilisé une seule référence explicite.

```powershell
git -c push.followTags=false -c push.recurseSubmodules=no -c remote.origin.mirror=false push origin refs/heads/feature/preparation-environnements:refs/heads/feature/preparation-environnements
```

- **GitHub.** La même commande `ls-remote` a ensuite confirmé `26117ee136a38cd2fbf580fdc690e9554792a7ed` sur la branche de travail et les mêmes références pour `develop` et `main`.
- **Preview.** Les lectures publiques GitHub `GET /repos/MarieC2023/FamillesRuralesSGG/commits/26117ee136a38cd2fbf580fdc690e9554792a7ed/status`, `GET /repos/MarieC2023/FamillesRuralesSGG/commits/26117ee136a38cd2fbf580fdc690e9554792a7ed/check-runs`, `GET /repos/MarieC2023/FamillesRuralesSGG/deployments?sha=26117ee136a38cd2fbf580fdc690e9554792a7ed&per_page=10` et `GET /repos/MarieC2023/FamillesRuralesSGG/deployments/8418819068/statuses?per_page=3` ont répondu `200`. Le statut Vercel, le contrôle **Vercel Preview Comments** et le déploiement GitHub **Preview** `8418819068` indiquent le succès. La responsable a confirmé dans le tableau de bord le statut **Ready** et l’absence d’avertissement dans les **Build Logs**. [Déploiement Vercel](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/BN4ukz1G7Zb37qY22q9wmtzot8t8)
- **Protection anonyme.** Sur l'URL de ce déploiement, sans cookie ni jeton et sans suivre les redirections, `GET /`, `POST /api/recette-neon` et `POST /api/recette-blob` ont renvoyé `302` vers `https://vercel.com/sso-api`. Les deux POST avaient l'origine de la Preview. Le test anonyme a constaté le refus en amont des deux fonctions. [Preview du commit](https://familles-rurales-lfjo51ro2-maries-projects-c8af82d2.vercel.app/)
- **Production.** Avant et après le push, le domaine public a renvoyé `200` pour la page d'accueil, son JavaScript d'entrée, son CSS et son icône. Les quatre empreintes SHA-256 sont identiques avant et après. La référence Git `main` est restée à `3a82bfa`. Aucun changement de configuration distante Vercel n'a été exécuté.

**Contrôles manuels de la Preview de travail.** La responsable a ouvert la Preview avec son compte Vercel, puis lancé deux POST de même origine. Le résultat attendu était un JSON `404` avec `statut: INTROUVABLE` pour chaque sonde. Ce résultat, associé à l'ordre des contrôles dans le code, confirme un retour avant l'initialisation du client Neon ou l'appel au SDK Blob. Les mesures globales des fournisseurs à elles seules ne prouvent pas ce comportement. Depuis la Preview authentifiée, la responsable a obtenu `404 INTROUVABLE` sur chacun des deux POST, `/api/recette-neon` et `/api/recette-blob`. Ces réponses correspondent au contrôle de branche avant tout accès à Neon ou Blob. La navigation depuis l’accueil vers Contact et le rechargement par F5 affichent correctement la page, sans anomalie constatée par la responsable. Le PDF public DossierInscription.pdf est accessible depuis la Preview et son contenu s’affiche sans anomalie. La responsable a confirmé l’affichage de la page 404 du site et de son lien de retour à l’accueil sur une route inconnue.

**Portée des variables après publication.** Dans la vue **All Environments**, la responsable a confirmé que `APP_ENV`, `DATABASE_URL`, `BLOB_RECETTE_READ_WRITE_TOKEN` et `BLOB_RECETTE_STORE_ID` restent exclusivement sur **Preview / develop**, avec leurs types **Config** ou **Secret** attendus. Aucune entrée du même nom applicable à la branche de travail, à **Production** ou à **Development** n'a été relevée. Les valeurs sont restées masquées et aucune configuration n'a été modifiée.

**Bilan de la Preview de travail.** Les contrôles prévus pour cette Preview sont validés. Les tests de communication réelle avec Neon et Blob restent à réaliser sur la Preview de `develop` après autorisations d'intégration et de déploiement. Le lot 03 reste en cours.

### Intégration dans develop et recette connectée

Le 09/12/2026, la responsable a autorisé l'intégration et la Preview automatique de `develop`. Avant intégration, `git --no-optional-locks status --porcelain=v2 --branch --untracked-files=all` montrait uniquement les modifications locales de suivi de `PLAN-LOT-03.md` et `ROADMAP.md` sur la branche de travail. `git --no-optional-locks ls-remote --heads origin refs/heads/feature/preparation-environnements refs/heads/develop refs/heads/main` et les références locales concordaient. `git --no-optional-locks log --reverse --format='%H %s' --name-status develop..feature/preparation-environnements` a confirmé exclusivement les cinq commits validés du lot.

Le répertoire Git temporaire a isolé l'intégration des fichiers de suivi locaux. La première lecture de son statut depuis le bac à sable a été refusée par la vérification de propriété Git. La lecture exécutée sous le compte qui avait créé ce répertoire a confirmé un arbre propre et `develop` à `256d68f`. La protection de propriété Git est restée en vigueur.

```powershell
git worktree add (Join-Path $env:TEMP 'familles-rurales-lot03-develop-26117ee') develop
git -C (Join-Path $env:TEMP 'familles-rurales-lot03-develop-26117ee') merge --ff-only 26117ee136a38cd2fbf580fdc690e9554792a7ed
git -C (Join-Path $env:TEMP 'familles-rurales-lot03-develop-26117ee') -c push.followTags=false -c push.recurseSubmodules=no -c remote.origin.mirror=false push origin refs/heads/develop:refs/heads/develop
```

Le contrôle après fusion a montré un arbre propre et cinq commits d'avance. GitHub a confirmé `develop` et la branche de travail à `26117ee`, ainsi que `main` à `3a82bfa`. Les réponses HTTP du domaine de production et de ses trois ressources principales étaient en `200` avec des empreintes SHA-256 identiques avant et après le push.

**Preview de develop.** Le statut public GitHub du commit est passé de pending à success pour le nouveau déploiement develop DMCjtAqC1CBPMKDngxMJF834yWHy. GitHub a associé l’URL propre à ce déploiement dans les statuts du déploiement Preview 8418819068. Sans cookie ni jeton, GET / et les deux POST des sondes ont renvoyé 302 vers vercel.com/sso-api sur l’alias develop et sur l’URL du déploiement. La responsable a ensuite vérifié intégralement les Build Logs. La branche `develop` et le commit `26117ee` sont conformes. L’installation a réussi. Vite 6.4.6 a transformé 186 modules et terminé en 4,15 s. Le build Vercel a réussi en 10 s et le déploiement s’est terminé sans erreur ni avertissement. Le cache a été créé et téléversé. La machine de compilation était en `iad1`. L’exécution des fonctions en `fra1` reste à vérifier pendant la campagne connectée. La liste publique GitHub relevée lors de la publication indiquait 8307888755 sur 3a82bfa, créé le 05/12/2026. [Déploiement Vercel develop](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/DMCjtAqC1CBPMKDngxMJF834yWHy)

| Contrôle connecté prévu | Résultat attendu |
| --- | --- |
| Neon | `200`, `statut: OK`, région `fra1`, TLS vérifié avec SCRAM-SHA-256-PLUS, quatre transactions en lecture seule et au moins deux backends. Le code confirme la résolution de `app_auth` pour les cinq tables et ferme le pool. |
| Blob | `200`, `statut: OK`, région `fra1`, refus anonyme `401`, `403` ou `404`, conflit ETag `412`, lecture à l'origine de la version récente et `objetSupprime: true` après nettoyage vérifié. |
| Protection et séparation | Les requêtes anonymes vers la Preview sont arrêtées par Vercel Authentication. Les requêtes distinctes Neon et Blob ne partagent aucun client fournisseur. Les portées du tableau de bord limitent les quatre variables à `Preview / develop`. |
| Site public dans la Preview | Navigation et rechargement sur Contact, ouverture du PDF public et page 404 d'une route inconnue. Les routes publiques restent indépendantes des sondes. |

#### Fin de session du 09/12/2026

**État Git.** Dans le répertoire principal, `feature/preparation-environnements` est à `26117ee`, comme sur GitHub, sans branche de suivi configurée. Seuls `PLAN-LOT-03.md` et `ROADMAP.md` sont modifiés localement. L'index est vide et aucun fichier n'est non suivi. Le répertoire Git temporaire `$env:TEMP\familles-rurales-lot03-develop-26117ee` est conservé. Son arbre est propre et `develop` est synchronisée avec `origin/develop` à `26117ee`. `main` est à `3a82bfa`. Les huit branches ayant un homonyme local et distant concordent. `sauvegarde-avant-reset` est locale uniquement et `gh-pages` existe uniquement sur GitHub et comme référence distante locale. Relevés par `git --no-optional-locks for-each-ref`, `git --no-optional-locks ls-remote --heads origin` et `git --no-optional-locks status --porcelain=v2 --branch --untracked-files=all`.

**Ancien point de reprise, réalisé.** La responsable a ouvert les **Build Logs** du déploiement Vercel `DMCjtAqC1CBPMKDngxMJF834yWHy` de `develop` à `26117ee`. Ses résultats figurent dans le relevé Preview de develop de cette section. [Déploiement de develop](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/DMCjtAqC1CBPMKDngxMJF834yWHy)

**Validations restantes avant clôture du lot 03**

1. Après autorisation, publier la révision des sondes étendues, puis vérifier les Build Logs de la nouvelle Preview de `develop` et ouvrir son alias avec le compte Vercel autorisé.
2. Exécuter séparément les sondes Neon et Blob. Pour Neon, confirmer `fra1`, TLS, SCRAM-SHA-256-PLUS, plusieurs transactions via le pooler et la résolution de `app_auth`. L'écriture transactionnelle annulée est validée en local. La version déployée à `26117ee` est en lecture seule. La sonde locale étendue est prête pour une Preview autorisée et reste à éprouver depuis Vercel.
3. Pour Blob, confirmer le store privé de recette, le jeton explicite, le refus anonyme sur l'objet synthétique, le rejet de l'ETag périmé, la lecture à l'origine de la version récente et la disparition de l'objet après nettoyage.
4. Vérifier l'isolation effective et l'indépendance des deux services sans cibler les ressources de production. Le refus anonyme des routes de sonde en amont et le refus applicatif sur la branche de travail sont déjà observés.
5. Contrôler les parcours publics, PDF, menus, liens profonds, page 404 et métadonnées sur la Preview de `develop`. Poursuivre l'essai React sur données synthétiques et la vérification d'indépendance des routes publiques vis-à-vis de Neon selon le plan.
6. Relever les compteurs d'usage et vérifier la marge de 30 %. Soumettre le bilan avant toute opération Git de clôture, suppression des sondes ou révocation d'accès d'essai.

#### Préparation locale autonome du 09/12/2026

L'échéance de mise en production est fixée au **27 décembre 2026**. Le commit `26117ee` reste la version déployée sur la Preview de `develop`. Ses Build Logs sont validés. Les modifications ci-dessous restent locales. Le prochain passage connecté vise une nouvelle Preview autorisée. Le plan préparatoire du lot 04 est conservé localement. [Campagne connectée ordonnée](RECETTE-LOT-03.md)

- **Neon.** `api/recette-neon.js` conserve les quatre transactions en lecture seule et ajoute une écriture bornée dans `app_auth.verification`. `server/recette/ecriture-neon.js` vérifie de nouveau le rôle, la base et le schéma dans la transaction qui écrit. Il insère un UUID et un identifiant synthétiques paramétrés, lit la ligne, annule, puis vérifie son absence sur une seconde connexion. Le pool ferme ses clients même quand le contrôle échoue. La version locale renvoie `ecritureAnnulee: true` après cette vérification.
- **Blob.** `api/recette-blob.js` refuse les variables qui redirigent l'API du SDK. La sonde met en concurrence deux écritures avec le même ETag, lit à l'origine le contenu gagnant et vérifie l'absence de l'objet après suppression. La réponse contient uniquement le document synthétique validé, en plus du relevé de sonde. Le chemin temporaire est remonté si le nettoyage reste à vérifier.
- **Tests.** `node --test scripts/recette/sondes.test.mjs` confirme huit scénarios avec un double PostgreSQL, le SDK Blob installé et le transport intercepté. Le premier essai avait laissé le transport interne `undici` sans double et deux cas Blob avaient échoué. Les seuls identifiants utilisés étaient fictifs. L'interception a été complétée et une garde bloque les connexions réseau des simulations. Les huit cas réussissent depuis cette correction. `npm.cmd run lint`, `npm.cmd run build` et `node scripts/recette/verifier-build.mjs` réussissent. Les neuf PDF sont identiques aux sources, les modules de sonde et l'interface d'essai sont absents du build public, et les deux seules exclusions SPA couvrent les sondes.
- **React et isolation.** `scripts/recette/interface.js` et `interface.html` préparent une interface d'essai locale avec une panne simulable pour chaque service. Le rendu React statique et les états des deux réponses ont été vérifiés. Le navigateur interactif et un raccordement réel de l'interface React à la Preview sont encore à éprouver. Les tests réseau simulés couvrent la bonne cible, les cibles incompatibles et le succès de chaque sonde en l'absence de configuration de l'autre. Aucun incident réel de fournisseur n'a été provoqué.
- **Better Auth.** Le diagnostic hors ligne `node scripts/recette/verifier-better-auth.cjs` vérifie les exports, le hachage d'essai et le rollback de l'adaptateur sur un double PostgreSQL. L'étude relève notamment le risque d'une durée de 24 heures en mode sans mémorisation. Les propositions d'intégrité et de sécurité sont conservées dans le plan préparatoire, sans migration exécutable ni code applicatif du lot 04.
- **Limites d'exécution.** Le dossier de recette regroupe la lecture des Build Logs, les autorisations Git et Vercel pour déployer cette révision, les appels connectés, la non-régression, l'isolation et les relevés d'usage. Les résultats des simulations ne prouvent pas le comportement des fournisseurs. Aucun test de disponibilité dans un navigateur local ni exécution SQL sur un serveur PostgreSQL local n'a été réalisé. Aucune dépendance n'a été ajoutée.

### Préparation de la publication des sondes étendues

Le diff par rapport à `26117ee` comprend quatre fichiers déjà suivis et huit nouveaux chemins. Les extensions portent sur l’insertion Neon annulée, la lecture indépendante après `ROLLBACK`, deux écritures Blob concurrentes sur le même ETag, la relecture à l’origine et le nettoyage du seul objet synthétique. Le routeur SPA, `vercel.json`, la migration 001 et les dépendances restent conformes à `26117ee`.

- Commit technique local `a1926ac`, huit chemins. `api/recette-neon.js`, `api/recette-blob.js`, `server/recette/ecriture-neon.js`, `scripts/recette/interface.html`, `scripts/recette/interface.js`, `scripts/recette/sondes.test.mjs`, `scripts/recette/verifier-better-auth.cjs` et `scripts/recette/verifier-build.mjs`. L’interface de test reste exclue du build public.
- Commit documentaire, trois chemins. `PLAN-LOT-03.md`, `RECETTE-LOT-03.md` et `ROADMAP.md`. `PLAN-LOT-04.md` est le douzième chemin local et reste hors publication. Les travaux des lots 04 et 05 sont préservés dans leurs répertoires distincts. Les 24 et 19 fichiers locaux de ces lots ont les mêmes empreintes SHA-256 avant et après le contrôle. L’index du lot 03 est vide. Le contrôle par motifs sur les 12 chemins ne relève que trois valeurs synthétiques du fichier de test.
- La responsable a autorisé les deux commits locaux le 10/12/2026, avec vérification de l’index et des secrets avant chacun, puis relevé de leur contenu. Avant une publication distinctement autorisée, vérifier les références distantes, puis publier la seule branche `feature/preparation-environnements`. Confirmer le commit de sa Preview protégée et le double refus 404 hors `develop`. L’intégration dans `develop` et sa Preview connectée demandent un nouvel accord.
- Les contrôles locaux exécutés sont `node --test scripts/recette/sondes.test.mjs` (8 réussis), `node scripts/recette/verifier-better-auth.cjs`, `npm.cmd run lint`, `npm.cmd run build` (Vite 6.4.6, 186 modules) et `node scripts/recette/verifier-build.mjs` (neuf PDF identiques, sondes absentes du build, règles SPA et déclaration `fra1` vérifiées). Les preuves connectées restent à produire.
- Pour chaque appel, la garde serveur vérifie Preview, branche `develop`, `APP_ENV`, méthode POST, origine exacte de l’alias, hôte et région. Vercel Authentication reste le contrôle d’accès de la Preview. Neon épingle l’hôte mutualisé, vérifie le certificat et son nom d’hôte et impose SCRAM-SHA-256-PLUS dans la sonde. Blob rejette les API alternatives et contrôle la concordance jeton/store avant le SDK. Une paire cohérente peut désigner la mauvaise ressource si le jeton et l’identifiant sont remplacés simultanément. La campagne impose, avant le premier POST Blob, une comparaison avec l’Unique Store ID issu de l’inventaire de recette et de la fiche du store validée séparément. Si la preuve manque ou révèle un écart, l’appel est suspendu. Le lot 05 reprend cette exigence dans une garde serveur à éprouver hors réseau. [Campagne de recette](RECETTE-LOT-03.md#contrôle-indépendant-du-store-avant-le-premier-post-blob) · [Critère d’intégration du lot 05](ROADMAP.md#critère-dintégration-blob-du-lot-05)

### Écarts inter-lots à conserver pour les prochains passages

| Sujet | Relevé et reprise |
| --- | --- |
| Routage Vercel et tests | La clôture du lot 03 touche les exceptions des sondes, tandis que le lot 04 ajoute `/api/auth` et `fra1`. Coordonner retrait, maintien de la SPA et adaptation des assertions. Le contrôle du lot 03 attend exactement les régions des sondes, celui du lot 04 attend encore l’exclusion de leurs URL, celui du lot 05 exclut dans son état isolé tout le code d’administration. Sur l’arbre commun, contrôler séparément le graphe public, l’authentification légitime et l’absence des doubles de recette. |
| Contrats et permissions | La conception prévoit `/api/admin/comptes` alors que le lot 04 expose localement `/api/auth/comptes`. Fixer le contrat et le registre de catégories commun avant raccordement, puis vérifier les autorisations PostgreSQL et documentaires réelles. Préserver les URL historiques des PDF sans repli vers des octets retirés. |
| Catalogue | L’exemple de conception emploie `recentOperations` en tableau et des identifiants d’acteur textuels. Le modèle du lot 05 attend une table par clé d’opération et des UUID. Harmoniser l’exemple, les DTO et les alias avant toute donnée réelle. |
| Authentification et migrations | La sonde Neon instrumente le pilote uniquement pour la preuve de recette. La version installée de `pg` 8.23.1 préfère PLUS sans imposer le refus d’un repli dans l’application. Revoir la garantie avant publication des accès. Les migrations 002/003 restent à relire et valider sur la cible directe autorisée. Le secours technique Admin+ sans route publique et les seuils TOTP restent à arbitrer. |
| PDF, images et alternatives | QPDF contrôle la structure et ne suffit pas à garantir l’innocuité d’un PDF. Prévoir une politique de contenu, un aperçu isolé et une validation réelle. `sharp` reste un candidat à instruire, avec vérification du binaire, des avis et des plafonds. Le modèle actuel exige une alternative pour toute image publiée, alors que la conception la demande pour les images informatives. Arbitrer avant ouverture des API. |
| Isolation Blob | Une paire jeton/store remplacée simultanément peut rester cohérente. Lot 03 : preuve indépendante avant le premier POST. Lot 05 : garde serveur avant tout appel Blob et test hors réseau d’une paire étrangère cohérente. [Critère d’intégration](ROADMAP.md#critère-dintégration-blob-du-lot-05) |
| Estimation | La Roadmap conserve l’historique de 110–174 h. Le dernier suivi du lot 05 retient 38–65 h actives, dont 16–27 h de Codex autonome, 8–14 h d’interventions de la responsable et 14–24 h de validation et recette. Ce contrôle du lot 03 ne modifie pas cette estimation. |


### Passage du 10/12/2026 — Publication des sondes étendues

La responsable a approuvé les deux commits locaux et la publication de la seule branche de travail. Avant le push, `git --no-optional-locks status --short --branch --untracked-files=all` a relevé uniquement `PLAN-LOT-04.md` non suivi. `git --no-pager log --reverse --format='%H %P %s' --name-status origin/feature/preparation-environnements..HEAD` a retrouvé exclusivement les huit chemins du commit `a1926ac` et les trois du commit documentaire `b5004df`. Les références ont été comparées localement puis par `git -c credential.helper= -c http.extraHeader= ls-remote --heads https://github.com/MarieC2023/FamillesRuralesSGG.git refs/heads/main refs/heads/develop refs/heads/feature/preparation-environnements`.

```powershell
git -c push.followTags=false -c push.recurseSubmodules=no -c remote.origin.mirror=false push origin refs/heads/feature/preparation-environnements:refs/heads/feature/preparation-environnements
```

La commande a avancé la branche de travail de `26117ee` à `b5004df`. La lecture postérieure a confirmé `main` à `3a82bfa`, `develop` à `26117ee` et la branche de travail à `b5004df`. `git merge-base --is-ancestor develop feature/preparation-environnements` a réussi. Le répertoire isolé de `develop` était propre.

Les ressources publiques GitHub `commits/{sha}/status`, `commits/{sha}/check-runs`, `deployments?sha={sha}&per_page=10` et `deployments/8448443232/statuses?per_page=3` ont d’abord indiqué `pending`, puis `success` pour la Preview du commit `b5004dfeea713f835607894ddaf56173dbe43f5b`. Trois GET sans cookie ni suivi des redirections, sur `/`, `/api/recette-neon` et `/api/recette-blob`, ont renvoyé `302` vers `https://vercel.com/sso-api`. Les GET n’exécutent aucune sonde. La fiche du déploiement répond en HTTP 200 anonymement sans journal de compilation dans la réponse exploitable. Les Build Logs sont à vérifier dans le tableau de bord authentifié. L’intégration est conditionnée au contrôle des Build Logs, des portées et aux deux POST authentifiés qui doivent retourner `404 INTROUVABLE`. [Déploiement Vercel](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/7p6CesjExm86b39biZ7ggF8zr8h7)


**Preuves observées sur la Preview feature.** La responsable a ouvert le déploiement protégé et confirmé `feature/preparation-environnements`, `b5004df`, environnement Preview et statut Ready. Les Build Logs n’affichent aucune erreur ni aucun avertissement. L’installation a porté sur 294 packages, Vite 6.4.6 a transformé 186 modules et compilé en 3,73 s. Le déploiement et la création du cache ont réussi. Dans All Environments, les quatre variables étaient affectées exclusivement à Preview / develop, sans doublon visible ni variable partagée liée au projet. Le store `familles-rurales-sgg-recette` est privé en FRA1 et aucune liaison automatique Blob n’était visible. Le relevé du store indiquait 0 B stocké, 0/10 000 opérations simples, 16/2 000 avancées et 0 B/10 GB de transfert. Sur la Preview feature authentifiée, la console a renvoyé `neon 404 INTROUVABLE` et `blob 404 INTROUVABLE`.

**Conclusions de la revue du code.** Le contrôle dans `server/recette/sonde.js` évalue environnement, branche et marqueur de recette avant l’appel du gestionnaire fournisseur. Dans les tests hors réseau, la trace des clients simulés est vide sur les branches refusées. Ces deux éléments étayent le refus avant appel au fournisseur. Les deux réponses HTTP et les compteurs agrégés ne mesurent pas directement les appels aux fournisseurs dans la Preview.

**Intégration dans develop.** L’arbre isolé de `develop` était propre et ses références locale et distante pointaient sur `26117ee`. La comparaison a retrouvé les deux commits approuvés et leurs onze chemins, sans écart. `git diff --check develop..feature/preparation-environnements` et le contrôle d’ascendance ont réussi.

```powershell
git merge --ff-only b5004dfeea713f835607894ddaf56173dbe43f5b
git -c push.followTags=false -c push.recurseSubmodules=no -c remote.origin.mirror=false push origin refs/heads/develop:refs/heads/develop
```

L’avance rapide n’a créé aucun commit de fusion. Après publication, la lecture GitHub et les références locales ont confirmé `develop` et la branche de travail à `b5004df`, ainsi que `main` à `3a82bfa`. Le répertoire isolé est propre et synchronisé. La recette connectée doit cibler le nouveau déploiement de `develop`.


**Preview de develop après publication.** Les statuts GitHub du commit `b5004df` ont confirmé le succès Vercel à 18 h 31, heure de Paris. L’identifiant Vercel `cUHQwbHSVzUnc5VDtLQVrBvuZjZr` et l’hôte unique `familles-rurales-ebj5oyg6g-maries-projects-c8af82d2.vercel.app` diffèrent de ceux de la Preview feature. GitHub a réutilisé l’identifiant Preview `8448443232` et ajouté un statut pour ce nouvel hôte. Sur l’[alias develop](https://familles-rurales-sgg-git-develop-maries-projects-c8af82d2.vercel.app) et l’URL unique, les GET anonymes vers l’accueil et les deux routes ont tous renvoyé `302` vers Vercel Authentication. Les Build Logs de develop et la recette connectée restent à relever avec le compte autorisé. Aucun POST connecté Neon ou Blob n’a été exécuté par Codex. [Déploiement Vercel de develop](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/cUHQwbHSVzUnc5VDtLQVrBvuZjZr)

**Relevé groupé pour la Preview de develop.** Utiliser la [campagne publiée](RECETTE-LOT-03.md) avec le commit et l’identifiant du déploiement `develop` effectivement testés. Consigner, dans cet ordre, les éléments suivants.

1. Statut du build, protection, libellé de la branche et portées des quatre variables. Confirmer côté tableau de bord la cible Neon de recette autorisée et l’absence de lien vers la production. Relever les compteurs avant les deux POST.
2. Sur l’alias authentifié, relever pour Neon `200 OK`, `fra1`, TLS, SCRAM-SHA-256-PLUS, quatre transactions, au moins deux backends et `ecritureAnnulee: true`. La sonde clôt le pool après avoir constaté l’absence de la ligne depuis l’autre connexion. Suspendre cette sonde si la cible ou la protection de la Preview est incertaine.
3. Avant le premier POST de recette Blob, documenter le verdict de la comparaison avec l’Unique Store ID relevé séparément, la provenance masquée du jeton et le rattachement au déploiement identifié. En cas d’écart ou de doute, suspendre Blob.
4. Appeler Blob séparément. Relever `200 OK`, `fra1`, refus anonyme, `conflitETag: 412`, version gagnante relue à l’origine et `objetSupprime: true`. Contrôler en lecture seule le préfixe temporaire. Si un résidu est signalé, suspendre le rejeu et relever le chemin expurgé avant toute décision de nettoyage.
5. Les deux appels séparés prouvent les parcours nominaux depuis Vercel. Les simulations hors réseau couvrent l’absence de configuration de l’autre service et les pannes simulées. La campagne connectée ne provoque aucune panne. Rejouer les parcours publics et les neuf PDF, puis relever les écarts d’usage Vercel, Neon et Blob. Pour chaque compteur, calculer la marge sur le quota applicable. Relever une marge d’au moins 30 % ou documenter l’écart, y compris si un compteur est différé ou agrégé.

#### Absence de résidu Blob et chronologie de configuration

La responsable a confirmé l’absence d’objet sous `sondes-lot-03/` dans le store de recette. Les deux variables Blob existaient avant le déploiement `b5004df`. Aucune modification de configuration ni nouvelle tentative. Le détail des horodatages et leur portée probante figurent dans [la recette connectée](RECETTE-LOT-03.md#retour-connecté-sur-lalias-canonique-develop-b5004df).

#### Premier POST connecté rapporté le 10/12/2026

Le POST Neon effectué dans Firefox sur l’URL unique de develop à `b5004df` a renvoyé `403 ORIGINE_REFUSEE` après 526 ms. La revue du commit confirme que seul l’alias de branche satisfait la garde partagée. Le 403 intervient avant le contrôle de région et l’appel fournisseur selon le code. Reprendre sur l’alias authentifié associé à ce commit. Blob attend la vérification indépendante de son Unique Store ID. L’authentification et l’administration du lot 04 utilisent elles aussi une origine de recette canonique. Tester l’alias et le refus explicite de l’URL unique dans leur campagne. [Détail et reprise](RECETTE-LOT-03.md#premier-retour-connecté-du-10122026)

## 5. Ressources et ordre d'exécution après autorisation

| Ressource de recette | Configuration proposée et contrôle avant de continuer |
|---|---|
| Projet Neon `familles-rurales-recette` | Projet indépendant sur Free, AWS Francfort, PostgreSQL 18 et branche initiale vide de données métier. Les connexions locales `psql` et `pg` des deux rôles sont validées. L’amorçage et la génération réelle sont vérifiés. La migration, les permissions et la résolution du schéma via le pooler sont vérifiées en local. |
| Store Vercel Blob `familles-rurales-sgg-recette` | Store **Private** créé sur Hobby à Francfort (`fra1`). Jeton de recette configuré en **Preview / develop**. Les essais applicatifs et d’isolation restent à effectuer après déploiement autorisé. |
| Preview sur le projet Vercel existant | Conserver la protection actuelle. Réserver les secrets de recette à **Preview / develop** et vérifier la région d'exécution effective en UE. Vérifier que Production, Development et toute autre branche Preview ne reçoivent aucun identifiant de recette. |

### Création Neon vérifiée

Avant création, le MCP Neon a confirmé l'organisation Free, la disponibilité de `aws-eu-central-1` et la présence du seul projet réservé à la future production. L'appel `create_project` a ciblé cette organisation avec le nom `familles-rurales-recette`, la région `aws-eu-central-1`, PostgreSQL 18 et la branche initiale `recette`. Les lectures `list_projects` et `list_branches` ont confirmé le nouveau projet distinct et la branche `recette` prête, par défaut et sans parent. Aucune écriture n'a ciblé le projet existant. À cette étape de création, aucun service Neon complémentaire, rôle applicatif ou secret n'avait été configuré et aucune chaîne de connexion n'a été demandée. [Offre Free Neon](https://neon.com/blog/neon-free-plan-1-gb-per-project)

### Création Blob vérifiée et accès à arbitrer

La responsable a créé `familles-rurales-sgg-recette` en mode **Private** à Francfort (`fra1`). Le formulaire de liaison propose **Production**, **Preview** et **Development**. La sélection directe de `develop` est absente. Avec la liaison proposée, le formulaire annonce `BLOB_STORE_ID` et `BLOB_WEBHOOK_PUBLIC_KEY`. **Sensitive** est activé et l'ajout du jeton de lecture/écriture est décoché. La responsable n'a pas confirmé la liaison.

**OIDC sur le projet existant.** Le sujet OIDC documenté identifie l'équipe, le projet et l'environnement. Les attributs documentés ne contiennent pas la branche Git et le formulaire Blob ne propose pas de filtre de branche. Une liaison à Preview ne fournit donc aucune garantie documentée de restriction à `develop`. L'indicateur **Sensitive** protège la consultation des valeurs. Il ne réduit pas la portée de l'autorisation Blob. [Attributs OIDC](https://vercel.com/docs/oidc/reference#oidc-token-anatomy) · [Authentification du SDK Blob](https://vercel.com/docs/vercel-blob/using-blob-sdk#authentication)

**Décision validée le 06/12/2026.** Garder le store sans liaison automatique OIDC et retenir un jeton spécifique au store si son obtention indépendante est vérifiée. Vérifier la disponibilité d'un jeton de lecture/écriture propre au store dans son tableau de bord sans valider une liaison. Si ce jeton peut être obtenu indépendamment, proposer `BLOB_RECETTE_READ_WRITE_TOKEN` de type **Secret**, créé manuellement au niveau du projet avec la cible unique **Preview / develop**. Le serveur lit cette variable et passe le jeton explicitement au SDK. Le futur code serveur doit vérifier que la valeur est présente et non vide avant chaque accès au SDK, puis transmettre explicitement l'option `token`. Le SDK donne la priorité à cette option. En cas de secret absent ou de refus du fournisseur, interrompre l'opération sans appel implicite ni nouvelle tentative avec OIDC ou un autre jeton. Le code et les tests restent à réaliser après validation. Le jeton est utilisable par quiconque le détient et ne s'expire pas automatiquement. Prévoir sa révocation en cas d'exposition et vérifier le comportement des déploiements précédents. Si le tableau de bord impose une liaison pour obtenir le jeton, arrêter et soumettre le choix d'un projet Vercel isolé à arbitrage. [Priorité des identifiants Blob](https://vercel.com/docs/vercel-blob/using-blob-sdk#resolution-order) · [Variables Secret par branche](https://vercel.com/changelog/environment-variables-now-use-config-and-secret-types) · [Révocation du jeton Blob](https://vercel.com/docs/vercel-blob/security#revoke-the-read-write-token)

**Vérification du tableau de bord.** La page Settings du store ne montre aucune rubrique autonome de consultation des jetons. Elle présente une action **Rotate Credentials** qui génère de nouveaux identifiants. Cette action n'a pas été utilisée. L'onglet Quickstart `.env.local` du store sans liaison affiche `BLOB_READ_WRITE_TOKEN` avec une valeur masquée. La capture confirme la présence du champ. La responsable confirme qu'elle peut consulter la valeur complète du jeton existant depuis cet onglet, sans liaison ni rotation. La valeur n'a pas été communiquée. Le contrôle porte sur l'accès au jeton dans le tableau de bord. Son fonctionnement dans un déploiement reste à tester.

**Procédure validée et exécutée le 06/12/2026.**

1. Ouvrir les [variables d'environnement du projet](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/settings/environment-variables) dans le tableau de bord. Préparer `BLOB_RECETTE_READ_WRITE_TOKEN` de type **Secret**.
2. Choisir **Preview**, puis uniquement la branche `develop`. Vérifier la cible avant de renseigner la valeur. Si la sélection de branche est indisponible, arrêter la configuration.
3. Après autorisation, transférer directement la valeur du jeton existant depuis l'onglet du store au champ de saisie Vercel. Éviter les fichiers locaux, les captures et les échanges de la valeur. Enregistrer seulement si la cible est **Preview / develop**.
4. Vérifier après enregistrement le nom, le type **Secret** et la cible, avec la valeur masquée. Les essais applicatifs nécessitent un nouveau déploiement Preview autorisé. [Variables Secret par branche](https://vercel.com/changelog/environment-variables-now-use-config-and-secret-types) · [Application aux nouveaux déploiements](https://vercel.com/docs/environment-variables/managing-environment-variables)

**Contrôle après enregistrement.** Le formulaire a montré le type **Secret** et `develop` comme seule cible avant la saisie du jeton. Vercel a confirmé l'enregistrement. La liste projet avec **All Environments** montre le nom exact, le cadenas et la portée **Preview / develop**. Le jeton est resté hors des captures et de la conversation. La procédure manuelle n'a comporté ni rotation, ni liaison OIDC, ni redéploiement.

**Critères pour les futurs essais.** Sur un futur déploiement autorisé de `develop`, contrôler lecture et écriture sur un objet synthétique. Sur une Preview d'une autre branche, vérifier l'absence du secret et le refus d'accès. Vérifier l'absence d'affectation en Production et Development depuis le tableau de bord. Tester le refus de lecture anonyme de l'objet synthétique.

| Étape | Action proposée | Critère de passage |
|---|---|---|
| 1. Inventaire privé et validation | Consulter les réglages et relever les compteurs de départ en lecture seule. Soumettre les noms, régions et modalités de liaison à validation avant d'intervenir. | Les constats et limites sont consignés. Le choix de liaison doit respecter la portée prévue. |
| 2. Ressources de recette | Créer le projet Neon Free indépendant et le store Blob privé de recette en UE. Adopter des noms et identifiants distincts. Restreindre les permissions de service. | Région et version vérifiées, absence de données réelles, mode Blob privé et refus d'une lecture anonyme d'un objet synthétique. |
| 3. Configuration des communications | Préparer les migrations versionnées et relues, le schéma d'authentification minimal validé pour le lot, les variables serveur de recette, les fonctions et leurs routes de sonde. Tester la lecture Neon via le rôle de service et la capacité d'un test isolé à écrire puis annuler/modifier un enregistrement synthétique. Tester l'accès Blob par ETag et la fraîcheur. | Migration directe avec rôle dédié. Connexion applicative mutualisée, permissions minimales et transactions vérifiées. Lecture privée, écriture concurrente refusée si ETag périmé, lecture à l'origine après mise à jour. Sondes privées ou temporaires, aucune route SQL générique exposée. |
| 4. Preview et React | Sur la Preview de la branche de travail, après autorisation, contrôler le routage, la SPA et l'absence de secrets de recette. Après intégration et déploiement autorisés, effectuer les sondes connectées, l'essai React sur fichiers synthétiques et le contrôle de disponibilité indépendante sur la seule Preview de `develop`. | React lit les données synthétiques de sa recette. Une indisponibilité Neon ne bloque pas la consultation Blob. Une indisponibilité Blob est signalée localement. Les liens publics existants, PDF, menus, 404 et métadonnées continuent de fonctionner. |
| 5. Isolation et quotas | Exécuter les vérifications ci-dessous et mesurer les opérations réelles. Enregistrer commit, environnement, états attendus et observés, mesures et anomalies expurgées. | Tous les refus attendus sont observés. La marge de 30 % reste disponible. Aucun accès aux données ou aux secrets de production. |
| 6. Bilan du lot | Retirer les sondes temporaires et révoquer les accès d'essai selon l'autorisation. Documenter les versions, portées, preuves, limites et point de reprise. Soumettre l'intégration et le bilan à validation. | Configuration reproductible, résultats attachés aux critères du lot et Preview de `develop` à vérifier après intégration autorisée. Le lot 04 attend sa propre ouverture. |

Pour la vérification d'isolation, appliquer `OPS-03` et `PURGE-08` du plan de recette. Vérifier d'abord les liaisons et portées déclarées chez les fournisseurs. Sur cibles synthétiques autorisées, contrôler le succès sur la recette et le refus explicite vers une autre cible avec le même droit de recette. Contrôler séparément Blob, Neon et la compatibilité des secrets entre environnements. Pour Neon, vérifier aussi le refus de DDL avec le rôle d'exécution. Pour Blob, contrôler l'accès direct anonyme et les permissions du jeton ou de l'identité OIDC. Relever uniquement les résultats et les codes d'erreur, sans identifiant de connexion. L'inspection des portées de production se limite à leurs métadonnées. Un essai réel ciblant la future production demanderait une autorisation séparée.

## 6. Quotas et critères d'arrêt

| Service | Enveloppe documentée | Seuil de consommation indicatif avec 30 % de marge |
|---|---|---|
| Vercel Functions Hobby | 1 million d'invocations, 4 h de CPU actif et 360 Go-heures mémoire. | 700 000 invocations, 2,8 h de CPU, 252 Go-heures. |
| Blob Hobby | 1 Go de stockage, 10 Go de transfert Blob, 10 000 opérations simples et 2 000 avancées. Compter aussi les enveloppes distinctes Fast Origin Transfer, Fast Data Transfer et requêtes CDN. | 0,7 Go de stockage, 7 Go de transfert Blob, 7 000 opérations simples, 1 400 avancées. Appliquer le même seuil de 70 % à chaque enveloppe supplémentaire. |
| Neon Free | 100 CU-heures et 5 Go de transfert public par projet et par mois. 1 Go de stockage par projet, avec 20 Go au total sur le périmètre de compte applicable. | 70 CU-heures, 3,5 Go par mois, 0,7 Go par projet et 14 Go sur le plafond agrégé. |

Les seuils sont des budgets prévisionnels, à confronter à l'usage déjà comptabilisé. Inclure les charges existantes et la recette, les lectures de catalogue sans cache, les écritures, l'origine des transferts et les futurs passages de purge, y compris le rattrapage. Éviter les sondages continus qui réveilleraient Neon. Un dépassement de quotas peut suspendre Blob ou Neon. Arrêter la mise en place si le fournisseur exige une facturation, si une portée de secret traverse les environnements, si les refus d'accès ne sont pas démontrés ou si la marge de 30 % ne peut être tenue selon les mesures. [Offre Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Limites Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing) · [Suivi de la consommation Vercel](https://vercel.com/docs/pricing/manage-and-optimize-usage) · [Offres et quotas Neon](https://neon.com/docs/introduction/plans)

L'inventaire manuel Vercel en lecture seule a commencé par les réglages généraux du projet. Le nom de l'équipe et l'offre Hobby sont confirmés. L'inventaire initial n'affichait aucun store ni variable de projet ou partagée. Les constats après création figurent dans les sections Stockage et Variables d'environnement. La protection des déploiements est relevée. Les réglages de build et la version Node.js sont relevés. Les réglages principaux et avancés des fonctions sont relevés. La vue d'ensemble et la liste des règles du pare-feu sont relevées. Les compteurs d'usage visibles et les rubriques sans données sont relevés. Le suivi des branches par environnement est relevé. La page Domains liste une seule affectation à Production et les deux adresses supplémentaires de la page Environments sont identifiées. L'alias de branche de la Preview de `develop` est relevé. Le contrôle manuel confirme que l'alias de `develop` affiche le site avec le compte Vercel de la responsable et que le site ne s'affiche pas sans connexion. Le comportement des URL historiques ou secondaires, les variables CI et les compteurs « No Data » restent hors des constats vérifiés. L'isolation des données et des secrets reste à éprouver sur les futures ressources synthétiques. Le projet Neon de recette est créé et vérifié. Le store Blob est créé. La liaison OIDC à Preview est écartée pour la recette sur le projet partagé tant qu'un contrôle par branche n'est pas démontré. La stratégie du jeton propre au store et injecté dans Preview / develop est validée. La responsable a confirmé l'accès au jeton existant sans liaison automatique ni rotation. L'enregistrement manuel du secret Blob et sa portée Preview / develop sont vérifiés. Les rôles PostgreSQL sont créés et leurs droits de catalogue sont contrôlés. Le client local `psql` 18.7 est installé et la cible Neon de recette est vérifiée. La session administrative TLS a été ouverte. La dérogation autorise l'initialisation suivie d'une rotation immédiate, un rôle à la fois. Le succès apparent du 06/12 a été signalé par la responsable. La rotation n'a été vérifiée que le 07/12, après une nouvelle initialisation. Les premiers essais du définitif les 06/12 et 07/12 ont échoué. La Console a ensuite refusé la rotation en signalant que le rôle n'avait pas de mot de passe. La connexion administrative de recette a ensuite réussi en TLS 1.3. Le nouveau passage de `fr_recette_migration` en `NOLOGIN`, l'initialisation du nouveau provisoire et la rotation en Console sont vérifiés. Le définitif est enregistré dans le coffre. Le rétablissement de `LOGIN`, la conservation des permissions et la connexion de `fr_recette_migration` en TLS 1.3 avec le définitif sont vérifiés. Le refus du nouveau provisoire est vérifié et la session de test est fermée. La validation du rôle de migration est terminée. L'ancien provisoire du 06/12 demeure non confirmé. Le définitif du rôle de service fonctionne sur la connexion mutualisée `psql`. Les contrôles de permissions et les deux refus DDL du service sont vérifiés. Le refus du provisoire du service est vérifié sur l'hôte mutualisé de recette. Les contrôles `psql` des deux rôles sont terminés. Le schéma Better Auth et les variables restantes font l'objet de leur validation propre. Le ciblage régional est préparé. Les essais locaux `pg` en direct et via le pooler sont validés le 08/12. La sonde a été supprimée et son absence vérifiée. Le nettoyage du terminal interactif est vérifié. Le brouillon Better Auth et la matrice sont validés. L’amorçage contrôlé et la génération sur catalogue réel sont vérifiés. La migration `001_app_auth.sql` a été appliquée et vérifiée le 09/12. Le pooler local et l'accès de l'adaptateur Better Auth sont validés. Le contrôle d'accès depuis Vercel reste à exécuter sur un futur déploiement autorisé. La préférence de données Vercel fait l'objet d'une décision séparée.
