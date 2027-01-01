# Lot 02 — Maquettes et plan de recette

Les [spécifications consolidées des treize écrans](#consolidation-des-écrans-et-recette) et leur matrice de recette actualisent les maquettes historiques ci-dessous.

La conception a été validée le 06/12/2026. Les maquettes décrivent les parcours à vérifier en recette. Les scénarios ci-dessous sont des critères d'acceptation. Aucun essai applicatif, cloud ou de sécurité n'a été exécuté pendant la conception. Voir les [contrats et l'architecture](CONCEPTION-TECHNIQUE.md).

## 1. Maquettes fonctionnelles

Reprendre Quicksand, Lato, les couleurs de `src/variables.css` et les conventions Bootstrap du site. Les actions métier restent visibles sans modifier l'identité visuelle publique. Sur mobile, la navigation se replie et les tableaux deviennent des cartes. Les boutons conservent leurs libellés, les états sont annoncés aux technologies d'assistance et les rangs se modifient au clavier avec « Monter » et « Descendre ».

### Connexion et récupération

```text
Familles Rurales · Administration              Retour au site public

Identifiant          [                           ]
Mot de passe         [                           ] [Afficher]
[Se connecter]

Accès perdu ? [Afficher la procédure de récupération]
```

L'ADMIN+ voit ensuite le formulaire de code à six chiffres. Le parcours de récupération indique l'interlocuteur compétent et affiche la saisie du code reçu, du nouveau mot de passe et de sa confirmation. Un échec de connexion donne une erreur générique et une limite temporaire affiche le délai de reprise. Au réveil de l'administration, conserver un état de chargement annoncé.

### Tableau de bord et liste documentaire

```text
Familles Rurales · Administration       [Compte] [Se déconnecter]
Accueil | Documents | Corbeille | Journal | Comptes

Documents publiés            Publications à venir
[Voir les documents]        [Voir et modifier]

Documents                     [Ajouter des fichiers]
Catégorie [Restauration ▼]  État [Tous ▼]  Tri [Ordre du site ▼]

□ Menu semaine 50      Publié          [Modifier] [⋯]
□ Allergènes hiver     Programmé       [Modifier] [⋯]
[Actions sur la sélection]  [Modifier l’ordre]
```

La navigation et les actions correspondent au rôle. Le MANAGER voit uniquement les rubriques et filtres de la restauration et de sa corbeille. Le tableau de bord utilise les listes métier filtrées et les actions rapides. Les zones vides proposent une action compréhensible si elle est permise. Une opération échouée peut être relancée depuis sa ligne. Un 409 offre de recharger la dernière version en conservant la saisie locale tant que l'écran reste ouvert.

### Édition, prévisualisation et publication

```text
Modifier · Menu semaine 50               État public : Publié

Titre [                                            ]
Fichier [menu.pdf] [Remplacer]  [Prévisualiser]
Alternative textuelle [                         ] (selon le format)
[Enregistrer le brouillon]

Publication  (•) Maintenant  ( ) Programmer
Début [date] [heure]    Fin facultative [date] [heure]
Heures Europe/Paris
[Continuer] → [Vérifier le document et les dates] → [Confirmer]
```

Avec plusieurs fichiers, chaque ligne indique sa progression, ses erreurs et les actions disponibles. La révision publique courante et la suivante restent distinguables. Les confirmations de retrait, mise en corbeille et restauration montrent l'effet public, les dates et le nombre de documents concernés. Si le réseau se coupe après confirmation, afficher « Vérification de l'état » jusqu'à la confirmation de la révision.

### Comptes, corbeille et maintenance

| Écran | Éléments à valider |
|---|---|
| Comptes | Liste des comptes autorisés, état, rôle, création, désactivation avec effet sur les sessions et récupération avec remise ponctuelle du code. Réserver la gestion ADMIN+ à la procédure technique. |
| Corbeille | Titre, catégorie, date de mise en corbeille, échéance et effet de la restauration. Les éléments arrivés à échéance ne peuvent plus être restaurés. La suppression physique relève du passage automatique. |
| Journal | Date, acteur, action, cible, catégorie et filtres. Signalement visible d'une source indisponible. |
| Maintenance | Vue réservée à l’ADMIN+. Dernier succès Blob et Neon, état et avertissement de retard. Le bouton « Relancer exceptionnellement » demande une réauthentification et indique le résultat propre à chaque traitement. |

### Paramètres initiaux validés

| Paramètre | Valeur | Scénarios |
|---|---|---|
| Taille maximale par fichier | 4 000 000 octets | DOC-06 |
| Dimensions maximales | 24 mégapixels | DOC-06 |
| Durée absolue de session | 8 heures | AUTH-05 |
| Validité d'un code de récupération | 30 minutes | AUTH-03 |
| Envois simultanés | 2 au maximum | DOC-02 |
| Éligibilité au nettoyage des fichiers abandonnés | Après 24 heures | PURGE-01, PURGE-04 |
| Marge de sécurité | Au moins 30 % sur chaque enveloppe de quota | OPS-06 |
| Tentatives de connexion par identifiant | 5 en 15 minutes | AUTH-04 |
| Tentatives de connexion par IP | 20 en 5 minutes | AUTH-04 |
| Horaire quotidien de purge | 02 h UTC, fenêtre Hobby de 02 h 00 à 02 h 59 UTC | PURGE-01 |
| Avertissement de maintenance | Dès 48 heures sans succès par traitement | PURGE-06, PURGE-07 |
| Conservation des copies techniques | 30 jours au maximum à compter de leur création | REPRISE-03 |

Ces valeurs pourront être réévaluées à partir des résultats de recette.

## 2. Liens administratifs à préserver

Ces neuf fichiers ont été identifiés dans `public/docs`. Chaque URL actuelle doit pointer vers le même emplacement fonctionnel après la migration. Plusieurs pages peuvent utiliser le même lien.

| Emplacement | URL actuelle |
|---|---|
| Bulletin d'inscription cantine | `/docs/BulletinInscriptionCantine.pdf` |
| Coupon d'inscription | `/docs/CouponInscription.pdf` |
| Dossier d'inscription | `/docs/DossierInscription.pdf` |
| Droit à l'image | `/docs/DroitALimage.pdf` |
| Fiche sanitaire | `/docs/FicheSanitaire.pdf` |
| Formulaire d'adhésion | `/docs/FormulaireAdhesionFamillesRurales.pdf` |
| Règles de vie | `/docs/RegleDeVie.pdf` |
| Règlement de la restauration | `/docs/ReglementInterieur.pdf` |
| Règlement du centre de loisirs | `/docs/ReglementInterieurCentre.pdf` |

## 3. Scénarios de validation

Exécuter d'abord les tests unitaires avec une horloge contrôlée et des doubles de stockage. Ajouter des tests d'intégration sur les contrats HTTP et les transactions, puis refaire les scénarios sensibles avec les SDK et les ressources isolées de recette. Les contrôles de navigateur couvrent les parcours existants et les interactions humaines. Les scénarios utilisent des fichiers et comptes synthétiques. Collecter les statuts attendus et observés, le commit et l'environnement, la version du SDK, la référence de requête et les mesures agrégées anonymes.

| ID | Niveau | Scénario et résultat attendu |
|---|---|---|
| DOC-01 | Unitaire et intégration | Horloge juste avant, au début et à la fin. Début inclus, fin exclue. Vérifier horaires été/hiver, absence de fin et entrée invalide. Aucune publication par anticipation. |
| DOC-02 | Intégration et navigateur | Créer plusieurs fichiers dont un invalide. Vérifier qu'au plus deux fichiers sont envoyés en parallèle par session, y compris depuis deux onglets. Après un délai d'attente, un nouvel envoi peut commencer sans avancer la date de nettoyage du précédent. Prévisualiser les valides, publier ou programmer en lot, relancer le fichier en échec. Mettre à jour un document publié sans changer son URL. L'édition d'un brouillon ne change pas les octets publics. La version programmée remplace la courante sans réapparition de l'ancienne après sa fin. |
| DOC-03 | Unitaire et navigateur | Plusieurs documents par catégorie, mélange de rangs ou absence de rang. Tri déterministe après rechargement. Réordonnancement au clavier. Une catégorie vide n'affiche aucun bloc public superflu. |
| DOC-04 | Preview | Réchauffer la lecture, puis retirer ou mettre en corbeille. Une nouvelle liste exclut la pièce. Les requêtes directes GET, HEAD et avec Range, les alias et un appel conditionnel renvoient 404 sans octets ni 304. Les accès au Blob sans autorisation sont refusés. |
| DOC-05 | Intégration | Restaurer à 167 h 59 min et refuser dès 168 h même si l'objet n'est pas encore supprimé. Préserver les dates et le retrait antérieur. |
| DOC-06 | Intégration | Vérifier les bornes de 4 000 000 octets et 24 mégapixels et le refus juste au-dessus. Exercer un PDF mal formé, un contenu actif, une extension incohérente et une image trop grande. Confirmer JPEG, PNG, WebP et PDF conformes. Aucun brouillon invalidé ne devient public. |
| CAS-01 | Intégration et Preview | Deux clients modifient le même document ou le même tri. Un seul effet et un seul événement par mutation réussie. Conflit 409 pour l'autre. Deux modifications indépendantes se conservent après reprise. |
| CAS-02 | Intégration et Preview | Interrompre entre téléversement et mise à jour et simuler une réponse perdue après succès. La nouvelle lecture de l'opération permet de reprendre sans doublon. Le fichier non rattaché reste privé. |
| AUTH-01 | Intégration et Preview | Essayer chaque rôle sur chaque groupe privé avec ID valide, cible hors périmètre et lot mixte. Les permissions serveur correspondent à la matrice. Un MANAGER ne lit aucune catégorie hors restauration. Un ADMIN ne modifie pas ADMIN+. |
| AUTH-02 | Intégration et navigateur | Connexion username, déconnexion, désactivation, changement de rôle et révocation. Une session ancienne est rejetée après l'opération, y compris au retour navigateur. Aucune session métier ADMIN+ avant un code vérifié. |
| AUTH-03 | Intégration et Preview | Vérifier émission, réémission et validité jusqu'à 30 minutes exclues. Tester deux consommations concurrentes, une panne transactionnelle, les codes de secours et le réenrôlement ADMIN+. Un seul jeton peut aboutir. Le changement de mot de passe, la consommation et la révocation restent cohérents. |
| AUTH-04 | Intégration et Preview | Soumissions de même origine admises, refus inter-origines et des routes désactivées. Isoler les compteurs en test contrôlé. La sixième tentative par identifiant dans les 15 minutes et la 21e par IP dans les 5 minutes sont refusées avant hachage. Vérifier les limites aux bornes, la concurrence et les identifiants inconnus. Aucune opération Blob durant les tentatives. |
| AUTH-05 | Intégration et navigateur | Ouvrir une session avec une horloge contrôlée. Une session valide est acceptée juste avant 8 h si aucune autre cause de refus. À 8 h puis après, refuser le cookie et les appels privés, même si la ligne de session existe encore. L'activité, le renouvellement des cookies et le retour navigateur ne prolongent pas cette échéance. |
| OPS-01 | Preview | Rendre Neon et Better Auth indisponibles pour la recette. Les visiteurs sans session lisent les documents publiés, les états restent appliqués et l'authentification affiche une erreur contrôlée. Tester le retrait d'urgence de données synthétiques via le canal prévu et vérifier le lien dès la requête suivante. |
| OPS-02 | Preview | Simuler indisponibilité Blob ou catalogue invalide. Le site conserve sa navigation, une erreur locale s'affiche et les fichiers retirés ne reviennent pas. Confirmer la reprise quand la dépendance redevient disponible. |
| OPS-03 | Preview | Contrôler la portée des secrets, les origines et les accès. Une Preview peut lire sa ressource synthétique. Un test isolé avec les identifiants non secrets d'un autre store et d'une autre base rejette l'accès. Vérifier les liaisons et la portée côté fournisseur pour production, sans toucher de données réelles. Un essai réel ciblant la production demanderait une autorisation séparée. |
| OPS-04 | Intégration et recette isolée | Reprendre Neon à partir d'une source ancienne contenant un compte désactivé et des accès révoqués. Aucune ancienne session ni code récupérable ne redevient valide. Les comptes non réconciliés restent désactivés et l'ADMIN+ suit la procédure de réenrôlement avant reprise. |
| OPS-05 | Intégration | Journal visible au bon rôle, événements éditoriaux produits du même côté que la mutation et comptes audités dans leur transaction. Échéance de trois mois aux jours limites et aux fins de mois. Les entrées expirées disparaissent des lectures avant suppression physique. |
| OPS-06 | Preview et recette isolée | Mesurer scénarios de transfert du lot 01 avec données factices et trafic modéré autorisé, puis un passage quotidien et un rattrapage. Vérifier la marge validée de 30 % sur chaque enveloppe et les coûts d'invocations, CPU, accès Blob et calcul/transfert Neon. Mesurer appels bloqués au WAF, fonctions invoquées et latences de connexion à froid et à chaud. |
| NR-01 | Navigateur | Contrôler sur ordinateur et mobile l'accueil, la restauration, le centre, le périscolaire, les neuf PDF, menus et allergènes, la page 404, les liens directs, EmailJS, la console et les métadonnées. Suivre liens historiques et alias après migration et retour arrière. |
| NR-02 | Automatique et manuel | Lors des changements applicatifs, ESLint, build et audits npm global et production, puis clavier seul, focus visible, contrastes et lisibilité mobile. Vérifier les états vide, chargement, erreur, succès et conflit, sans modification de l'identité publique. |

### Purge et copies techniques

| ID | Niveau | Scénario et résultat attendu |
|---|---|---|
| PURGE-01 | Intégration et projet de recette isolé en mode Production | Horloge contrôlée pour les seuils de corbeille, journaux, fichiers abandonnés, versions sans référence, idempotence, sessions, codes, compteurs et vérifications. Aucune suppression avant échéance et suppression des données devenues éligibles dans les passages nécessaires. Observer un véritable appel automatique dans la fenêtre de 02 h 00 à 02 h 59 UTC et les deux états de passage. |
| PURGE-02 | Intégration et Preview | Sur la route cron, secret absent ou erroné, cookie seul, mauvaise méthode ou environnement incompatible. Aucun accès aux stores. Sur un appel admis avec une cible non conforme, bloquer ce traitement tout en préservant l'exécution de l'autre. Sur la relance manuelle, refuser ADMIN et MANAGER, session expirée, réauthentification absente et origine non autorisée. Un ADMIN+ réauthentifié peut relancer les mêmes traitements bornés. |
| PURGE-03 | Intégration et Preview | Interrompre Blob après le marquage puis après la suppression avant confirmation. Interrompre Neon entre deux lots et pendant une transaction. Au prochain passage, terminer les lots en attente, traiter un objet absent comme terminé, conserver les données valides et reprendre après expiration du verrou. |
| PURGE-04 | Intégration et Preview | Faire concourir une édition et un marquage. Préserver les brouillons, les pièces des publications encore conservées, les corbeilles restaurables et les dépôts actifs. Un chemin marqué ne peut plus être rattaché. Supprimer un dépôt orphelin après 24 h et une version remplacée seulement après la disparition de sa dernière référence. |
| PURGE-05 | Intégration et Preview | Exécuter deux appels simultanés ou livrer deux fois le même passage, y compris une relance manuelle face au cron. Les verrous sont indépendants par traitement, aucun effet métier n'est appliqué deux fois et les écritures concurrentes restent cohérentes. |
| PURGE-06 | Preview | Simuler successivement Neon puis Blob indisponible sur données synthétiques. Le traitement disponible termine et enregistre son succès. L'autre garde sa date précédente ou s'affiche indisponible. Le prochain passage rattrape le traitement retardé. |
| PURGE-07 | Intégration et Preview | Simuler plusieurs créneaux manqués et un volume supérieur à un lot. Détecter le retard dès 48 heures sans succès, conserver le curseur, reprendre les données anciennes par lots bornés et faire disparaître l'avertissement après succès. Aucun déclenchement manuel nécessaire au rattrapage. |
| PURGE-08 | Preview et projet isolé | Observer que la Preview ordinaire ne reçoit pas de cron automatique. Rejouer l'appel avec les seuls secrets de recette et vérifier la portée des deux traitements, le rejet d'un secret d'un autre environnement de test et l'impossibilité d'atteindre les ressources du site en production. La preuve du déclenchement réel est réservée au projet isolé autorisé. |
| REPRISE-01 | Intégration et recette isolée | Présenter un JSON tronqué, une empreinte incorrecte, un mauvais environnement et un export PostgreSQL incomplet. Les copies sont rejetées avant application, sans remplacer la dernière copie exploitable ni modifier la cible active. |
| REPRISE-02 | Intégration et recette isolée | Reprendre un catalogue avec un fichier absent, un objet supprimé, un chemin marqué, un retrait plus récent et un état éditorial incertain. Aucun de ces éléments ne redevient visible. Sans état récent fiable, retrouver uniquement des brouillons sans anciens fichiers rattachés. |
| REPRISE-03 | Intégration et recette isolée | Inspecter les jeux de sauvegarde et tester la rotation à échéance. Les pièces, corbeilles, journaux et données temporaires exclus restent absents. Au terme du délai applicable, au maximum 30 jours depuis la création, la copie est supprimée et n'est plus sélectionnable. Vérifier chiffrement, contrôle d'accès, séparation des clés et réapplication des échéances après une restauration fournisseur. |

## 4. Expérimentations et décisions à valider

| Sujet | Preuve attendue avant de lever la réserve |
|---|---|
| Versions SDK et exécution Vercel | Tester `get` sans cache et `put` par ETag, y compris accès alternés sur deux fonctions et plusieurs requêtes concurrentes. Vérifier la priorité des routes, le flux et les plafonds de charge utiles. |
| Authentification et transactions | Générer le schéma avec les plugins et versions choisis. Valider le rôle SQL minimal, les droits avec PgBouncer, les chemins Better Auth exacts et la transaction de récupération avec injection d'erreur. Valider la preuve de TOTP pour une session ADMIN+ et le blocage avant hachage. |
| Isolement Blob | Vérifier que les droits OIDC dépendent de l'environnement au niveau du store. Si ce contrôle échoue, tester l'alternative à jetons séparés et l'absence de liaison OIDC croisée. Une validation seulement côté code est insuffisante. |
| Fichiers | Éprouver les limites validées sur les pièces réelles, les contrôles de contenu PDF et l'isolement de la prévisualisation. |
| Fraîcheur et coûts | Vérifier que le catalogue sans cache applique le retrait dès la requête suivante. Mesurer les coûts en incluant la purge quotidienne et le rattrapage, avec la marge validée. |
| Purge et reprise | Observer le déclenchement réel sur le projet de recette isolé, vérifier le rattrapage et les limites en cas de retard. Valider le support, la durée de conservation et la cadence des copies chiffrées, la fenêtre de restauration Neon Free et la procédure de reprise exceptionnelle. |
| Parcours et migration | Faire valider les maquettes, les messages d'échéance, le reclassement et le traitement des anciennes URL avant toute bascule. |

La recette doit échouer si une Preview peut accéder à une ressource de production, si un retrait peut être contourné, si la récupération est partielle, si la connexion déclenche des opérations Blob si la purge n'est pas autonome et isolée, si une copie peut réactiver un état retiré ou désactivé, ou si les quotas ne laissent pas la marge convenue. La responsable technique valide les parcours et les mesures avant toute mise en service. Les critères de la [feuille de route](ROADMAP.md) restent applicables.

# Consolidation des écrans et recette

Actualisation du 12 décembre 2026 suite à la nouvelle conception. Les maquettes antérieures restent disponibles au-dessus. Les nouvelles dispositions ci-dessous font référence pour la préparation. Les chiffres, le comportement à choisir et les preuves en attente sont signalés dans la matrice. L’atelier local fournit deux écrans à soumettre à validation graphique. Les exigences en vigueur sont décrites dans le [référentiel de l’administration](REFERENTIEL-ADMINISTRATION.md).

## État audité

La copie principale est sur `feature/preparation-environnements` à `f0af271`, avec 4 chemins modifiés ou non suivis. Le worktree retenu est `FamillesRurales-integration-locale` sur `feature/integration-socles-locaux` à `7f1c07e`, initialement propre. Il est en avance de 15 commits sur `develop` à `cf759be`, via le retrait des sondes `976ab0d`, et de 31 commits sur `main` à `e81cfd7`. Les branches `feature/authentification-utilisateurs` et `feature/gestion-documentaire` pointent à `26117ee` et portent respectivement 55 et 51 chemins locaux, non suivis compris. Les index sont vides. Les références `origin/*` sont des références locales de suivi. `origin/gh-pages` pointe à `b7bd293`. Son exposition effective et la visibilité du dépôt restent à vérifier dans le cadre autorisé. Ces vérifications n’incluent aucune interrogation des comptes distants.

Le candidat de démonstration `simulation-synchronisation-1211/integration-journal` reste distinct, ainsi que l’atelier local React. La branche d’intégration contient les socles d’authentification `3902e30` et documentaire `cc8a3ed`, le correctif 409 `16b28c6`, les clients API, les opérations V2 et les ports de conversion. Les dernières preuves correspondent à `fb3cd31`, `64cb7dd` et `7f1c07e`. Le site public de l’arbre d’intégration est statique. Le routage Vercel exclut les API du repli SPA. Le montage HTTP local des routes privées et du Cron s’exerce avec des ports injectés. Il manque les points d’entrée de production, la configuration du Cron et les recettes des fournisseurs.

**Niveaux de preuve** : C = conçu ; D = présent dans l’arbre local ; T = test automatisé local ; M = validation manuelle locale sur un candidat distinct ; F = test avec double fournisseur ; R = fournisseur réel isolé ; P = Preview ; Prod = production. Le rapport TAP contient 132 réussites, dont les 126 précédentes. Les quatre tests de l’atelier React et leurs fixtures restent disponibles dans l’archive locale de couverture du 12 décembre. La connexion manuelle et les parcours Chrome appartiennent au candidat provisoire. Les preuves Neon/Blob réelles du lot 03 utilisent les sondes et concernent leur périmètre. La recette Neon A/B, la qualification Blob volumineux et le montage Vercel du backend restent ouverts.

Les contrôles locaux ont utilisé `git worktree list --porcelain`, `git status --short --branch`, `git log --oneline -20`, `git rev-list --left-right --count develop...HEAD`, `git rev-list --left-right --count main...HEAD` et les états d’index par worktree. `node scripts/recette/verifier-build.mjs` a confirmé neuf PDF identiques, absence de sondes et exclusion des API du repli SPA. Le build, ESLint et les 132 tests sont attestés par les preuves précédentes sur le même code. Cette édition documentaire ne modifie aucun fichier d’exécution.

## Référence visuelle et interaction

Réutiliser `src/variables.css`, `Header`, `Footer`, le logo `src/assets/logo.png`, `PlanningCarrousel`, `CardDocument` et les conventions Bootstrap. Les titres utilisent Quicksand et les textes Lato. Les valeurs observées sont crème `#FFF9F1` (variante transparente à 90 %), bleu pastel `#A0D2EB`, corail `#FF6B6B`, moutarde `#D4A600`, texte et fond du pied `#444444` et panneaux blancs. Rayon de bouton existant 12 px. Reprendre les espacements effectifs des composants existants selon leur rendu. Conserver les pages publiques de référence.

Contrastes calculés en sRGB sur des aplats opaques : `#444444` sur crème 9,31:1 et sur bleu 5,99:1 ; blanc sur corail 2,78:1 ; `#444444` sur corail 3,51:1 ; moutarde sur crème 2,17:1. Pour le texte courant, ces trois dernières combinaisons nécessitent un autre choix. Le noir sur corail atteint 7,57:1 et constitue une proposition de texte d’action préservant la couleur du fond. Vérifier les fonds transparents, le survol, le focus et tous les états au rendu. [WCAG 2.2, contraste minimal](https://www.w3.org/TR/WCAG22/#contrast-minimum)

Chaque écran prévoit états vide/chargement/erreur, focus visible et restauré, clavier, lecteur d’écran, zoom, ordinateur/tablette/mobile, icône ou texte en plus de la couleur, contrôle des doubles soumissions et avertissement avant abandon. Utiliser des commandes Monter/Descendre accessibles pour les ordres. Maintenir les messages génériques d’authentification et un état de réconciliation pour les réponses incertaines.

## Spécifications des écrans

| Écran | Comportement validé à préparer |
| --- | --- |
| 01 Connexion | Bouton après Contact et équivalent mobile. Modale avec logo, identifiant, mot de passe affichable, Connexion, Accès perdu ? et fermeture. Échap, restitution du focus, attente et limites de tentatives. Dashboard du rôle après succès. Bouton Administration si session ; site public après déconnexion. |
| 02 Récupération | Vue informative dans la modale. MANAGER contacte la direction, ADMIN la responsable technique, ADMIN+ utilise son secours distinct. Entrer le code, le nouveau mot de passe et sa confirmation ; gérer expiration, utilisation et refus ; revenir à la connexion avec révocation effective. |
| 03 TOTP | Champ unique à six chiffres, collage et validation explicite dans la modale. Enrôlement limité, QR temporaire, validation du premier code, éventuels codes autorisés présentés une fois, confirmation de conservation. Annulation sûre et verrouillage ; aucun appareil de confiance ajouté. |
| 04 Administration | En-tête pastel, logo, hamburger, notifications, Mon compte, barre latérale rétractable masquée sur mobile, fond crème, pied anthracite. MANAGER a tableau de bord/restauration/corbeille ; ADMIN ajoute loisirs/documents/utilisateurs ; ADMIN+ ajoute Maintenance. Retour site et déconnexion pour tous. Aucun item Journal au menu. |
| 05 Tableau de bord | Salutation neutre, compteurs cliquables en cours/programmées/expirées/brouillons, raccourcis par rôle. Liste des publications à suivre et seuil initial proposé de sept jours. Direction : cinq activités métier, dernier nettoyage, documents à nettoyer, estimation et indisponibilité explicite. ADMIN+ voit les anomalies techniques. |
| 06 Restauration | Menus, allergènes, fermetures. Liste filtrable, titre/statut/dates/poids/échéance/miniature. Réordonner, prévisualiser, republier, mettre en corbeille et restaurer selon les droits. Les dates filtrent avant l’ordre. Vérifier le format actuel des avis de fermeture. |
| 07 Loisirs | Conserver les textes, photos, boutons, fenêtres et le bloc indépendant d’inscription. Mercredis, ouvertures et vacances, camps seulement quand visibles. Rubriques supplémentaires avec dates/ordre/visibilité. Grille proposée de trois colonnes maximum, centrée si rang incomplet, et consultation verticale multipage. Aperçu avant publication. |
| 08 Administratif | Neuf alias conservés. Blocs autorisés, nouvelles pièces, choix des emplacements, ordre, aperçu et remplacement programmé. Afficher poids, statut, dernière modification et vérification. « Confirmer que le document est toujours valide » actualise uniquement la vérification. Rappel à douze mois. |
| 09 Publication | Catégorie, rubrique, titre, emplacement et accessibilité ; pièces/poids/progression/miniature ; dates Europe/Paris ; annuler, brouillon, aperçu, publier ou programmer. Prévisualisations fichier, composition, contexte et date future. Versions séparées brouillon/courante/suivante et état expiré. Garder l’ancienne version visible jusqu’à bascule. |
| 10 Corbeille | Filtrer, sélectionner par lot, restaurer, trier par échéance. Motif, poids, date, délai et impact. Suppression anticipée irréversible uniquement côté direction. Une restauration expirée ne republie pas automatiquement. |
| 11 Utilisateurs | Voir actifs, désactivés et invités ; créer, éditer le nom, désactiver/réactiver et récupérer dans le périmètre. Code d’activation hors application, mot de passe choisi par le titulaire. Mon compte : identifiant, nom, rôle, mot de passe, déconnexion et opérations TOTP autorisées. |
| 12 Historique | Tableau de bord limité à cinq activités métier et au résultat du nettoyage. Vue complète ADMIN+ dans Maintenance : recherche, filtres, pagination, détails et séparation métier/technique, trois mois. Aucun export bureautique prévu. |
| 13 Maintenance | Onglets À traiter, Services, Stockage et quotas, Historique, Alertes. Source et date de chaque mesure, environnement distinct, indisponibilité explicite. États détectée, prise en compte, en cours, résolue, à vérifier. Relance contrôlée, copies techniques, réglages d’alertes minimaux et rapport « Préparer une intervention ». |

## Matrice des écarts et des preuves

Les identifiants `EXIGENCE-*` concernent les exigences consolidées. Les identifiants historiques restent attribués aux tests précédents. Connexion et comptes s’appuient sur les scénarios `AUTH-*`, la diffusion et l’ordre sur `DOC-*`, et l’exploitation sur `OPS-*` selon le périmètre de chaque scénario.

| Fonctionnalité | État actuel | Décision validée | Écart | Impact frontend | Impact backend | Tests | Priorité |
| --- | --- | --- | --- | --- | --- | --- | --- |
| EXIGENCE-AUTH-01 Modale et session | D/T/M sur socle et candidat | Écrans 01–02, username, durée absolue | Nouvelle navigation et focus | Header, clients auth, mobile | Routes autorisées, cookies, limites | Connexion refusée/succès, expiration, double clic | 04 |
| EXIGENCE-AUTH-02 Activation/récupération | D/T F, SQL local selon scénario | Invitation hiérarchique, code 30 min | Flux complet et droits réels à qualifier | Écrans 02/11 | Transaction, session et journal | Code expiré/usagé, rollback, révocation, accès croisés | 04 A/B |
| EXIGENCE-AUTH-03 TOTP et secours | D/T local | Enrôlement limité et secours hors HTTP | Maquette QR/codes à aligner sur opérations permises | Écran 03 et Mon compte | Preuves de session, refus de routes génériques | Coller, verrouiller, défi obsolète, concurrence Admin+ | 04 B |
| EXIGENCE-AUTH-04 Personnel | D/T F | Rôles prédéfinis et documents indépendants du titulaire | Droits MANAGER actuellement plus larges en restauration | Écran 11, filtres par rôle | Resserrement, états/hiérarchie et protection du dernier accès | Changement de personnel, auto-action bloquée, accès direct | 04/06 |
| EXIGENCE-ADM-01 Structure, compteurs et activités | Clients D/T, UI provisoire M | Écrans 04/05, salutation neutre et rôle | Agrégats et états à créer | Modale, navigation et dashboard | Projections bornées, aperçu de purge, mesures datées | Clavier, mobile, filtre de compteur et panne | 05/09 |
| EXIGENCE-DOC-01 Restauration | Statique Prod selon preuve historique, migrations synthétiques T | Menus, allergènes, fermetures | Liaison réelle et formats de fermeture | `RestaurantScolaire`, listes/états | Permis par catégorie et diffusion | Horaires, filtres, retrait, non-régression | 06 |
| EXIGENCE-DOC-02 Loisirs et rubriques | Statique, référentiel fixe D | Rubriques saisonnières/temp., inscriptions préservées | CRUD, fenêtres/ordre à adapter | `AccueilDeLoisirs`, `PlanningCarrousel` | Règles dates/publication, ordre rubrique | Camp absent, temporaire vide, ordre et droits | 07 |
| EXIGENCE-DOC-03 Ordres et miniatures | Rang manuel/pages D/T | Trois ordres et première page pertinente | Ordre de rubrique à intégrer. L’ordre de rendu conserve le PDF original | Grille, monter/descendre, fenêtres | Rang sous ETag, ordre des références | 4-1-3-2, conflit, focus, aucune duplication | 05/07 |
| EXIGENCE-DOC-04 Emplacements administratifs | Neuf alias T/F, neuf PDF statiques vérifiés | Ajout dans blocs autorisés, liens préservés | Référence `slot` unique, gestion future multi-blocs | `CardDocument`, `LinkDoc`, écran 08 | Références, alias, bascule atomique | Chaque URL, placement interdit, partagé, panne | 08 |
| EXIGENCE-DOC-05 Validité annuelle | C | Douze mois et date distincte | Aucune action actuelle | Rappel et confirmation | Date/version, événement et rythme | Avant/à/après borne et pas de PUT fichier | 08 |
| EXIGENCE-DOC-06 Formulaire et dates | D/T opérations, UI M séparée | Écran 09 et quatre aperçus | Aperçus contexte/futur et abandons | Clients documents, conversion et composants publics | Route privée, projections et validation des horaires | Europe/Paris, échéance, brouillon, confirmation invalide | 05 |
| EXIGENCE-DOC-07 Catalogue V2 | D/T/F, lecteur historique refus confirmé localement | Préserver publications, originaux, 409 et gel | Extension de schéma à arbitrer | États d’écriture/read-only | Compatibilité, migration CAS, contrôle mode | Interruption avant/après CAS et réconciliation du reçu | 05/07/08 |
| EXIGENCE-DOC-08 Dépôt direct | D/T/F fermé par défaut | Autorisation temporaire, validation et rattachement atomique | Réelle preuve fournisseur et montage | Progrès par fichier, reprise du dépôt | Store approuvé, finalisation, quotas, purge | Réponse perdue, mauvais store, quarantaine, ETag et reste | 05 |
| EXIGENCE-DOC-09 Rendu et téléchargements | D/T F, preuve de format et d’image locale | Pages WebP et téléchargements explicites | Rendu PDF de confiance, DOCX large, Hobby et plages réelles | Dérivés, texte alternatif, état révocation | Décodeur fiable, preuve page/source et mémoire | 15,2 Mo, page étrangère, DOCX, expiration et cache | 05 |
| EXIGENCE-CON-01 Conservation automatique | Purge de marqueurs D/T/F | Corbeille à fin +30 jours calendaires Europe/Paris puis 7 jours effectifs | Bascule et restauration en brouillon testées localement | Échéance, notifications et estimations | Sélection sûre, idempotence, rattrapage | Expiré, permanent/programmé, partagé, heure d’été | 09 |
| EXIGENCE-CON-02 Suppression anticipée et restauration | Corbeille D/T, purge technique D/T | ADMIN et ADMIN+ seulement, restauration sans republication | Nouvelle action métier et prévention de boucle | Confirmation, sélection, résultat partiel | Version, droit, marqueur/ETag, audit | MANAGER interdit, course purge, restauration expirée | 09 |
| EXIGENCE-CON-03 Ancienne version et références | D/T rétention des références actives | Préserver les références partagées et conserver les versions sept jours | Historique V3 local à recetter | Avertissement de rétention | Agrégats atomiques et purge ref-aware | Pas de suppression du partagé, reprise et remplissage | 08/09 |
| EXIGENCE-OPS-01 Mesures et seuils | Poids fichier D/T, projet en recette limité | Scanner et agrégats par rôle avec 70/85/95/100 | Calcul et contrôle de saturation à créer | Barre, statut inconnu, espace récupérable | Dédoublonnage, relevés, blocages ciblés | Coexistence, indisponible, dépassement et confidentialité | 09 |
| EXIGENCE-OPS-02 Historique | Journal D/T/F, endpoint direction | Cinq activités ; historique complet ADMIN+ | Projection et droits distincts, recherche | Écrans 05/12/13 | Séparation, pagination et vue SQL du journal | Aucun secret/consultation, trois mois, ACL et journal indisponible | 09 |
| EXIGENCE-OPS-03 Maintenance et copies | Cron/indépendance D/T/F local ; copies C | 02 h UTC, 48 h, copies max 30 jours et secours isolé | Pas de planification active ni preuves de restauration | Onglets et rapport texte | Jobs durables, copie chiffrée, reprises | Pannes partielles, manqué, recopie et restauration sûre | 09 |
| EXIGENCE-OPS-04 Surveillance et e-mails | C, aucun workflow dans l’arbre intégré | Disponibilité externe, alertes et bilan avant livraison | Service/expéditeur et budget à valider | Alertes, résolution et rapport non IA | Déduplication, verdict de disponibilité, envoi séparé | Panne totale/rétablissement, échec et absence de bilan | 09 puis 10 |
| EXIGENCE-REC-01 Bascule et neuf PDF | T + sondes R/P lot 03 + site statique Prod sur preuve historique | Livraison après validation complète | paliers A/B, Preview backend et lots publics ouverts | Contrôles publics et guide | Montages, migration, quotas, rollback | Vérifier ancien déploiement, Pages, alias et rollback | 03/04/05/10 |

Contrôles communs de livraison. Vérifier l’isolation des cibles et des identifiants, les protections d’origine et CSRF, la limitation des abus et des tentatives, les permissions côté serveur et les protections du TOTP. Forcer les réponses incertaines, conflits et reprises sans doublon. Contrôler que les originaux privés et les brouillons restent inaccessibles après révocation et qu’aucun secret n’apparaît côté navigateur ou dans les journaux. Préserver tous les contrôles existants, notamment les accès directs et l’indépendance du graphe public vis-à-vis de Neon.

Avant clôture, comparer les tests par titre au TAP conservé, justifier chaque réorganisation et conserver les quatre anciens scénarios de l’atelier. Utiliser des fixtures synthétiques sur doubles puis sur cible isolée après autorisation. Vérifier la régression publique (ordinateur, tablette, mobile), la confidentialité des accès directs, les refus et les reprises. Les [recettes Neon](RECETTE-NEON-SOCLES.md) et [Blob](RECETTE-BLOB-VOLUMINEUX.md) détaillent les autorisations et preuves fournisseur.

## Recette du site et de l’administration raccordée

Le logo transparent existant est agrandi sans transformation. Le bandeau affiche « Espace de gestion ». Le menu latéral est permanent sur ordinateur et ouvrable ou fermable sur écran étroit. La modale appartient au vrai Header et préserve la page, le défilement et le focus à la fermeture. Le site public ne consulte pas l’authentification au chargement. La direction artistique est validée. Les routes de production du backend restent hors de cette validation. La simulation Chrome à 720 px CSS et densité 2 complète les trois largeurs de référence. Elle exerce la redistribution attendue à 200 % sur une fenêtre de 1440 px, avec un contrôle manuel du zoom réel à effectuer.

L’hôte de tests raccorde la session Better Auth et le catalogue synthétique. Le tableau de bord, les listes et l’éditeur de documents, la corbeille, les rubriques et les opérations disponibles de gestion des comptes utilisent les contrats existants. La démonstration isolée garde ses propres données. Les écrans techniques, notifications, téléchargements volumineux de bout en bout, alertes et scénarios complets de reprise nécessitent encore un raccordement ou une recette spécifique.

### Firefox et zoom réel

Avec l’hôte local, répéter sur Chrome et Firefox. Remettre le zoom à 100 % avec Ctrl+0 et relever la largeur effective affichée par le navigateur. Essayer à 390, 820 et 1440 px, puis à 200 % depuis un écran large. Depuis la restauration et le centre de loisirs, ouvrir la modale avec Tab puis Entrée. Vérifier qu’Échap rend le focus au bouton sans modifier la page ni son défilement. Essayer un mot de passe faux, la connexion, les filtres, l’ouverture du menu étroit, sa fermeture avec Échap, la création d’un brouillon ou d’une rubrique synthétique, puis la déconnexion. Fermer et rouvrir les panneaux au clavier. Vérifier le repli du contenu, les zones interactives, les états indisponibles, l’absence de défilement horizontal et le défilement interne de la modale uniquement si nécessaire. Sur un échec, relever navigateur, version, zoom, largeur effective et étape.

## Parcours de la refonte de l’administration

Dans la consultation documentaire, vérifier que le filtre « En cours » ne présente que des publications visibles. « Brouillons » peut inclure un document dont la version précédente est encore publiée. Vérifier la distinction entre documents hors corbeille et publications en cours. Tester Ajout, Édition et Ordre comme trois accès volontaires. Le titre fournit le libellé de secours des images. Les alternatives spécifiques restent dans le catalogue et les tableaux complexes nécessitent une restitution accessible dédiée.

La corbeille ne présente ni création, ni formulaire éditorial, ni classement. Vérifier les dates, les états récupérables et en attente de purge, puis restaurer un document expiré et vérifier son maintien en brouillon. Une suppression anticipée requiert une confirmation et une session récente côté serveur. Un profil de restauration n’obtient pas cette action.

L’écran Utilisateurs présente les comptes autorisés avant l’invitation. Le double inclut un compte restauration actif, une invitation en attente et un compte désactivé. Les profils et identifiants techniques restent hors du périmètre Direction. Tester chargement, erreur, états vides et ouverture du formulaire à la demande.

Sur l’hôte optant pour les projections, vérifier la publication et le retrait sur les pages publiques sans nouveau build, les annexes, le classement des rubriques et la conservation des liens historiques. Les styles natifs des fenêtres système et le zoom réel font partie des contrôles manuels Firefox et Chrome.

## Formulaire unique et recette de fichiers personnels

Depuis la restauration scolaire, choisissez « Ajouter un menu ». Saisissez un titre et sélectionnez un PDF ou une image avant tout enregistrement. Lancez « Prévisualiser » et vérifiez les octets affichés en privé. Lancez ensuite « Publier maintenant » et ouvrez la vraie page de restauration pour vérifier la publication. Revenez en édition pour remplacer le fichier sans créer un autre document. Pour une programmation, saisissez sa date de début en Europe/Paris. La date de fin est facultative. Vérifiez le retrait depuis la page publique et l’historique de version après remplacement.

Le candidat utilise l’horloge réelle. Vérifiez « Fermeture de la restauration » dans les publications expirées. Sur le tableau, exercez les quatre filtres, l’extension de la liste de résultats et chacun des quatre raccourcis. Sur le centre de loisirs, passez d’un espace à l’autre et vérifiez qu’une seule édition de rubrique est ouverte. Les vérifications de Firefox et du zoom réel restent distinctes des emulations de largeur.
