# Lot 02 — Maquettes et plan de recette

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
