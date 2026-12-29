
# Livraison intégrée de Péri

## Candidat et décision

Le 29 décembre, Marie a validé une seule Preview intégrée et les limites PDF par processus. La sonde de capacité, les fenêtres A et B, le secours spécialisé, la saisie par le canal opérateur historique et l’inspection exhaustive des sourcemaps internes sortent du chemin de livraison. Les preuves datées sont conservées. Les mails, les alertes automatiques et les purges automatiques restent désactivés pour la première livraison. Les notifications internes et la récupération sans SMTP restent dans le périmètre.

Branche de préparation et de Preview : feature/finalisation-integree-20261229. Aucun push automatique sur cette branche. Le SHA exact est celui du relevé de qualification. Ne jamais modifier main ou produire un déploiement sans accord distinct.

## Profils et prévol unique

| Paramètre | Preview intégrée | Production après GO |
| --- | --- | --- |
| APP_ENV | recette | production |
| FR_LIVRAISON_MODE | integree | integree |
| FR_LIVRAISON_SHA | SHA contrôlé de la branche dédiée | SHA exact qui sera construit depuis main |
| FR_BLOB_STORE_ID | Identifiant du store privé de recette déjà attesté | Identifiant du store privé de production, distinct de recette |
| FR_PRODUCTION_BLOB_STORE_ID | absent | même identifiant de production, attesté dans le tableau de bord |
| FR_PRODUCTION_NEON_DIRECT | absent | endpoint direct de production en UE, attesté. Connexion applicative au pooler correspondant uniquement |
| VERCEL_BLOB_RETRIES | 0 | 0 |
| BETTER_AUTH_URL | alias Preview attendu ou absent pour la dérivation restreinte | https://familles-rurales-sgg.vercel.app |
| DATABASE_URL | rôle fr_recette_service du Neon isolé | rôle de service dédié dans le projet de production. Nom de rôle historique conservé dans les migrations, identifiants distincts |
| FR_PREPARATION_DATABASE_URL | rôle fr_recette_preparation distinct dans la même base de recette | rôle de préparation de production, distinct du rôle de service |
| BLOB_RECETTE_READ_WRITE_TOKEN | secret du store privé de recette, uniquement pour cette branche | absent |
| BLOB_PRODUCTION_READ_WRITE_TOKEN | absent | secret du seul store de production |
| BETTER_AUTH_SECRET, AUTH_RATE_LIMIT_SECRET | deux valeurs distinctes de 32 octets minimum | nouvelles valeurs distinctes de recette |
| AUTH_ACTIVATION_KEY, FR_DOCUMENT_SESSION_KEY | deux secrets distincts, 64 caractères hexadécimaux minuscules | valeurs distinctes de recette |
| FR_PREVIEW_QUALIFICATION_PUBLIC_KEY | clé publique du seul ticket court, si cette frappe est autorisée | absent |

Appliquer les huit bornes Auth déjà qualifiées en recette : AUTH_MAX_COMPTEURS, AUTH_FRAICHEUR_SECONDES, AUTH_TOTP_IP_MAX, AUTH_TOTP_IP_FENETRE_SECONDES, AUTH_TOTP_COMPTE_MAX, AUTH_TOTP_COMPTE_FENETRE_SECONDES, AUTH_RECUPERATION_IP_MAX, AUTH_RECUPERATION_IP_FENETRE_SECONDES. Rapprocher leurs valeurs de la configuration de recette validée dans le kit. Exclure les anciens modes FR_PREVIEW_*, Resend et CRON_SECRET. L’exception ci-dessus concerne uniquement la clé publique du ticket de recette. Les URI Neon sont des secrets et comportent sslmode=verify-full et channel_binding=require. Vérifier la délimitation des secrets avant le premier build.

Contrôler une fois le projet et le dépôt, la branche, le SHA, les origines protégées, les identifiants et régions Neon/Blob, les quotas et l’absence de création automatique. La Preview utilise la clé de catalogue qualification/livraison-20261229/catalogue/v1.json et le même préfixe pour tous ses objets. La production utilise catalogue/v1.json dans son propre store. Le code rend les cibles incompatibles si elles partagent l’endpoint de recette connu ou le même store. La vérification manuelle reste nécessaire pour garantir qu’un autre endpoint saisi appartient bien au projet de production autorisé.

## Préparer puis créer la Preview

1. Vérifier le SHA, les tests, ESLint, diff --check, le build statique et le build connecté. Vérifier la présence de l’entrée de traitement dans la configuration Vercel. Préparer les migrations sur le Neon dédié à la Preview, installer les propositions gel-preview.sql et admission-pdf-livraison.sql sous le propriétaire de la base, après accord. Si le registre de gel existe déjà, vérifier son schéma et son état. Aucun rôle nouveau pour la réservation PDF, le service ne reçoit que le droit d’exécuter deux routines.
2. Préparer un premier Admin+ fictif sur PostgreSQL jetable. Le module scripts/recette/amorcer-admin-fixture-livraison.mjs appelle Better Auth hors serveur HTTP, impose la base jetable vide et vérifie l’absence de session. Préparer puis contrôler un export limité aux lignes synthétiques de app_auth.user, app_auth.account et app_auth.profil_securite. À l’import, contrôler la cible vide, l’unicité du titulaire et l’enrôlement requis. Ne copier aucune session, facteur TOTP, donnée du poste persistant ou clé de production. Les autres profils sont invités par l’application après enrôlement TOTP de l’Admin+ fictif. Le guichet historique reste fermé.
3. Amorcer la clé de catalogue isolée à partir d’un jeu vérifié. Réutiliser les objets historiques dont les empreintes sont attendues et les fixtures synthétiques du projet. Les formulaires publics restent vierges. Si le catalogue de production contient déjà des données, l’amorçage vierge est refusé. Ne jamais importer un catalogue de recette dans le store de production. En production, la préparation initiale doit vérifier les neuf PDF, les visuels de menus et leur priorité, les fiches initiales et la non-réapparition des retraits avant toute bascule.
4. Après autorisation, publier une fois le SHA exact sur la branche dédiée. Dans Vercel, viser la configuration Preview isolée, avec l’authentification Vercel active et le montage des deux archives privées au build. Créer par SHA via l’interface si la branche et le build sans cache sont garantis. Le tableau de bord n’affiche pas toujours cette option à la création. Utiliser alors la variable de cache documentée au seul périmètre autorisé ou la méthode API Git native précédemment qualifiée, selon l’autorisation. Le garde contre un montage déjà présent reste actif.
5. Contrôler l’identité de la génération et le refus anonyme sur les deux URL. Vérifier la sortie statique connectée, l’absence de sourcemaps publiques et de secrets, et la résolution de l’API sans fallback SPA. Autoriser les écritures uniquement pour le couple SHA et identifiant de déploiement approuvés dans le registre. Tester connexion, enrôlement, invitations, refus interrôles, révocation, récupération, documents et publications, corbeille et restauration, Équipe, Bénévoles, public et maintenance. Garder les anciennes Preview hors intervention.
6. Sous l’autorisation dédiée, émettre un ticket court. Une seule réservation par génération dans PostgreSQL, y compris si plusieurs instances sont ouvertes. Le moteur vérifie l’ABI, le paquet, les limites Linux et l’arrêt de ses processus. La réponse donne le résultat, la durée et éventuellement un pic cgroup observé. Ce pic est une mesure de diagnostic, indépendante de l’ancienne exigence agrégée. Demander les quotas d’essai du Blob et les volumes exacts avec la fenêtre intégrée. Un fichier PDF au-delà de 4 Mo utilise une réservation privée avant composition, avec lecture serveur liée au document, à la session, à la version et à l’empreinte. Tenir compte de l’original temporaire et du document final dans le pic de stockage. Sans accord supplémentaire, rester sous 30 Advanced, 60 Simple, 30 MB de transfert et 10 MB additionnels au pic. Les données de test et les archives techniques ne sont pas supprimées dans cette fenêtre.

[Création par SHA dans Vercel](https://vercel.com/changelog/manually-create-deployments-by-commit-or-branch-in-the-dashboard) · [Cache de build Vercel](https://vercel.com/docs/deployments/troubleshoot-a-build#managing-build-cache) · [Stockage Blob privé](https://vercel.com/docs/vercel-blob/private-storage)

## Production et premier Admin+ réel

Si un Admin+ réel existe dans les données à reprendre, contrôler son identité, son rôle et sa récupération TOTP à l’ouverture. Aucun réamorçage. Sur base neuve, préparer une intervention ponctuelle et autorisée par le connecteur direct de migration, avant exposition de la production et pendant gel. Vérifier le projet de production, le schéma issu des migrations, l’absence de comptes et la possibilité de produire un compte unique en enrôlement, avec audit et annulation transactionnelle. Le mot de passe doit être saisi de manière masquée, haché par Better Auth localement avant les paramètres SQL. Vérifier la confidentialité de la session privilégiée et ne transmettre aucun mot de passe ou code de secours en clair dans SQL. Effectuer un enrôlement TOTP puis tester la récupération et les refus. La voie réelle doit être qualifiée et autorisée sur la cible exacte. Le module de fixture refuse cette cible et les comptes fictifs sont interdits en production. L’ancien rôle opérateur reste NOLOGIN.

Les archives techniques de production sont les deux mêmes contenus épinglés, déposés après autorisation dans le store privé de production sous le préfixe technique et vérifiés avant extraction. Le jeton de recette ne quitte pas sa branche. Les sélecteurs de source et de destination sont à attester avant mutation. Le lancement dépend d’une Preview intégrée conforme, d’un jeu de sauvegarde cohérent et d’un GO distinct. Préparer le SHA de main et la configuration en amont. Vérifier le mécanisme de création de production dans le tableau de bord avant validation. Maintenir le gel jusqu’au contrôle des données, du téléchargement public et des accès.

## Maintenance et reprise compatible

Fermer le registre d’écritures sous la même clé de verrou (5098016) que la Function. Dans une transaction du canal d’autorité, prendre pg_advisory_xact_lock(5098016) avec un délai de verrou raisonnable, puis mettre app_preview.admission.ouvert à false pour son singleton. Committer et vérifier depuis une nouvelle transaction. Si le verrou n’est pas acquis, abandonner la transaction, attendre la fin de la mutation et contrôler à nouveau. Une génération auparavant admise ne peut plus écrire. Les lectures publiques consultent toujours l’état courant. Si le catalogue est indisponible ou incertain, afficher la maintenance plutôt que des documents statiques pouvant contredire un retrait.

Pour revenir à du code antérieur, comparer le schéma PostgreSQL, les droits et la version du catalogue avec le lecteur candidat. Requalifier en environnement jetable la lecture des retraits et des publications courantes et la fermeture du registre. Ne redéployer qu’un SHA compatible avec ces données, puis associer sa nouvelle identité de déploiement avant de rouvrir les écritures. En cas de perte, travailler sur des copies et réconcilier les changements intervenus depuis la sauvegarde. Un retour Vercel ne restaure aucune donnée. La preuve du gel et celle de la restauration de code mobile restent utiles, sans prévoir deux générations spécialisées à l’avance.

Un créneau PDF abandonné reste occupé. Si la fin du groupe de processus n’a pas été attestée, fermer la génération, vérifier le drainage et la fin effective du traitement avant une correction explicite de la réservation exacte. Aucun recyclage automatique par échéance. Un échec de libération ne doit pas déclencher une nouvelle frappe.

## Sauvegarde utile et indépendante

Conserver un ensemble daté composé du bundle Git et de son SHA, d’un dump PostgreSQL au format personnalisé sur connexion directe, des rôles et privilèges sans mots de passe, du catalogue V3 et des objets associés, du relevé des configurations et du coffre portable séparé. Copier l’ensemble chiffré sur un support indépendant et comparer les empreintes. Garder la phrase ailleurs. Adapter la fréquence aux changements réels et disposer d’un point récent avant un changement de schéma, un lot documentaire significatif ou une intervention risquée. Aucun mécanisme de sauvegarde quotidienne supplémentaire n’est imposé.

Quand l’export réel sera autorisé, figer les écritures ou comparer la révision du catalogue avant et après lecture. Préserver les objets de reprise et les archives techniques séparément. Le jeu documentaire contient catalogue.json et fichiers/<identifiant-document>/<identifiant-fichier>. Avec une copie accessible en environnement isolé, exécuter :

    node scripts/recette/restaurer-catalogue-livraison.mjs CHEMIN_DU_JEU

Cette commande contrôle les tailles et empreintes sans réseau. Le module de restauration charge les objets en lecture séquentielle, interdit l’écrasement du catalogue et conserve leur état métier. Toute restauration réelle utilise une destination séparée préalablement attestée. Vérifier les objets et le catalogue relus, les retraits, les brouillons, la publication et les droits. Pour PostgreSQL réel, utiliser l’environnement jetable dont l’absence de swap est attestée et le matériel portable du kit. Un second poste reste utile pour une répétition indépendante mais n’est pas obligatoire si le banc établit déjà portabilité, fonctionnement sans DPAPI ni secret du poste d’origine et absence d’écriture en clair.

La copie externe actualisée, le coffre réel, l’export Blob complet et l’exercice de restauration réelle restent à effectuer avant les interventions risquées qui en dépendent. L’essai 3 des archives PG353 reste la sauvegarde historique vérifiée. Aucune source n’est supprimée. Voir [sauvegarde portable](GUIDE-SAUVEGARDE-PORTABLE.md).
