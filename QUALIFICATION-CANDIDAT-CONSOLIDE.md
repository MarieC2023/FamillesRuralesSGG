# Consolidation générale — qualification locale et basculement

## Périmètre et état

Le candidat source est `D:/Marie/FamillesRurales-reprise-technique-isolee`, détaché à `30a9b7a`. Son historique comprend `ab417ab` (socle documentaire et restauration), `c4cc8a2` (loisirs), `f98b9f7` (administration), `009ae1e` (retour arrière), `02ca4ed` (Functions et gel) et `4c9e592` (Auth stricte et reprise). Les travaux locaux ajoutent Équipe, Maintenance, Permissions, Bénévoles et les corrections transversales. Aucun commit ni modification de l’index. Le candidat manuel `feature/candidat-consolide-local` au même SHA est séparé. Aucun compte, session ou service de ce candidat n’a servi aux tests. Aucun redémarrage, aucune requête HTTP sur 4188 et aucune connexion à 59002 pendant cette intervention.

## Matrice individuelle

Les résultats désignent les validations automatiques locales. Les contrôles de présentation restent réservés à la responsable technique.

| Point | Statut | Correction | Preuve | Réserve | Recette manuelle |
| --- | --- | --- | --- | --- | --- |
| ANO-001 | Corrigé localement | Le catalogue public est relu au retour dans l’onglet et toutes les 30 s tant qu’il est visible, sans chevauchement. | Parcours Chrome/Firefox sur PostgreSQL. Fiche synthétique et portrait visibles, huit fiches historiques conservées. | État de la fiche du premier essai inconnu. | Créer une fiche visible et contrôler la page déjà ouverte. |
| ANO-002 | Corrigé localement | La version précédente et son portrait sont conservés dans le versionnement commun. Confirmation, autorisation et journal à la récupération. | PostgreSQL et tests documentaires. Récupération masquée, portrait historique préservé. | Lecteur de secours compatible requis avant des écritures réelles. | Modifier texte et portrait, confirmer la récupération, revoir la fiche et décider de la publier. |
| ANO-003 | Corrigé localement | Messages distincts après confirmation du serveur pour création, modification, portrait, ordre, visibilité, retrait et récupération. L’erreur reste dans le formulaire. | Parcours Équipe et assertions de statut ; les réponses serveur restent la source de vérité. | Recette visuelle ouverte. | Vérifier tous les retours, dont un refus sur un objet synthétique. |
| ANO-004 | Corrigé localement | Fermeture de la cloche par clic extérieur, Échap et bouton ; retour du focus et protection des formulaires. | Scénarios clavier et clic dans les deux navigateurs ; maintien de la confirmation de saisie. | Recette visuelle ouverte. | Tester les trois modes et un dialogue avec saisie en cours. |
| ANO-005 | Corrigé localement | Cartes mobiles et filtres empilés ; actions, permissions et dialogues conservés. | Contrôles de navigation et de débordement sous Chrome et Firefox. | Vérification ergonomique par profil ouverte. | À 320 et 390 px, filtrer, modifier les droits et préparer une réinitialisation synthétique. |
| ANO-006 | Corrigé localement | Prompt replié, consultation et copie séparées. Cible, preuve, inconnues, contrôles et restrictions contextualisés. | Tests Maintenance et ouverture réelle dans les deux navigateurs. | Qualité des preuves distantes tributaire des fournisseurs configurés. | Comparer le prompt d’une anomalie à une recommandation préventive. Contrôler la copie. |
| ANO-007 | Explication livrée. Fournisseur en attente | L’interface distingue destinataire, transport et autorisation. L’envoi reste indisponible sans transport attesté. | Contrôles Maintenance, route de test et file fictive. Aucun envoi réel. | Aucun fournisseur choisi ou attesté ; conditions tarifaires et identité d’expéditeur à valider. | Vérifier le libellé et le bouton indisponible. Livraison réelle à qualifier séparément. |
| ANO-008 | Corrigé localement | Une réussite retire sa seule réservation. Les échecs et les demandes en cours restent comptés. Seuils et verrou conservés. | 22 cycles avec deux comptes jetables ; mot de passe, TOTP, plafonds compte et IP, concurrence PostgreSQL. | Impossible d’attribuer le blocage signalé à des requêtes précises. | Alterner les profils synthétiques par connexion et déconnexion, sans provoquer de blocage sur les comptes habituels. |
| ANO-009 | Corrigé localement | Le formulaire suit Retry-After, bloque les soumissions et se réactive à échéance sans requête automatique. | Réponse 429 et attente vérifiées dans les deux navigateurs ; nouvelles demandes refusées sans prolongation côté serveur. | Échéance réelle contrôlée côté serveur. | Observer le décompte sur un compte synthétique isolé ou à partir d’un 429 existant. |
| ANO-010 | Corrigé localement | Retrait public immédiat ; restauration masquée ; remise en ligne volontaire. | Parcours PostgreSQL : création, affichage, ordre et visibilité, retrait d’URL, restauration et republication. | Les anciennes URL déjà téléchargées ne sont pas révocables chez le visiteur. | Effectuer le cycle complet et tester les URL de la fiche et du portrait. |
| Budget Mo/Go | Corrigé localement | Saisie décimale, conversion vers l’octet, reprise des valeurs existantes. | Tests Maintenance et formulaire navigateur. | Le budget reste une référence interne. | Enregistrer la même valeur dans les deux unités et vérifier après reconnexion. |
| Progression du stockage | Corrigé localement | Ratio seulement avec volume et référence connus. Source de la référence visible. | Tests du rapport et de l’interface. | Quota ou mesure physique distante à attester. | Contrôler le libellé de la référence et l’absence de pourcentage quand elle manque. |
| Seuils d’occupation | Corrigé localement | Vigilance, attention et criticité affichées. | Tests de paramètres et rendu Maintenance. | Consommation distante non mesurée. | Comparer les seuils à la configuration enregistrée. |
| Largeur du champ e-mail | Corrigé localement | Le champ prend la largeur disponible. | Assertions de rendu Maintenance. | Recette visuelle ouverte. | Vérifier à 320 et 390 px avec une adresse de test longue. |
| Configuration des alertes | Corrigé localement | Disposition responsive, destinataires et catégories conservés. | Chrome et Firefox, enregistrement et relecture sur PostgreSQL. | Transport réel en attente. | Ajouter des destinataires synthétiques, modifier les catégories et se reconnecter. |
| Dépendances et mises à jour | Corrigé localement | Nature, version installée, version attestée et actions. Les informations inconnues sont indiquées. | Tests du rapport, de l’inventaire et de l’interface ; dernier relevé npm historique documenté. | Aucun nouveau contrôle fournisseur réseau ni mise à jour appliquée. | Lire les niveaux de criticité et ouvrir le détail des éléments non vérifiés. |
| Règles d’archives | Corrigé localement | Règle, motif, durée et échéance affichés quand connus. Simulation explicite. | Tests de conservation et dialogue Maintenance dans les deux navigateurs. | Politique définitive et éventuelle purge non autorisées. | Examiner une archive admissible et une archive à règle encore indéterminée. |
| Cohérence des volumes | Corrigé localement | Périmètres distingués. Références partagées dédupliquées, dont portraits et ressources Bénévoles ; archives et octets du catalogue identifiés. | Tests de ventilation, des archives, de l’équipe, de l’éditorial et de l’export. | Les anciens relevés n’étaient pas simultanés ; impossible de recalculer leur écart exact. | Comparer les vues sur un même relevé, sans mutation entre les lectures. |
| API locale et Vercel | Corrigé localement | Périmètres explicites et contrôles distants non attestés signalés. | Tests de génération Markdown et interface Maintenance. | Preview distante à qualifier. | Sur le candidat local, vérifier que l’export n’atteste pas les Functions distantes. |
| Unités Markdown | Corrigé localement | Unités lisibles et valeurs techniques indiquées selon la mesure. | Tests d’export et de présentation du stockage. | Mesures inconnues conservées comme telles. | Exporter le rapport et comparer les volumes aux vues correspondantes. |
| Tentative et réussite | Corrigé localement | Dates séparées pour la tentative et le dernier succès confirmé. | Tests de rapport et de contrôles simulés. | La date réelle dépend des fournisseurs autorisés. | Simuler un contrôle indisponible et vérifier que la date du précédent succès reste stable. |
| Espaces vides et Camps | Corrigé localement | État vide explicite, sans zone WebP réservée en l’absence de publication. | Chrome, cinq largeurs, y compris avec brouillon. Quatre espaces standards nommés. | Recette visuelle ouverte. | Comparer Camps sans publication aux cartes avec visuel, sur desktop et mobile. |
| Pied de page | Corrigé localement | Le composant prend la largeur du conteneur, sans masquage global. | Largeurs 320, 390, 768, 1024 et 1440 px, liens publics sous Firefox. | Recette visuelle ouverte. | Contrôler les logos, liens et absence de défilement horizontal. |

## Réconciliation des worktrees

À l’inventaire initial, sur 72 chemins modifiés ou nouveaux dans le candidat manuel, 37 avaient les mêmes octets dans le candidat isolé et 35 s’y prolongeaient par des changements de code, d’interface, de test ou de documentation. Aucun chemin n’était propre au candidat manuel. Le candidat isolé comptait alors 39 chemins supplémentaires. Les recouvrements portent sur les modules Équipe, Maintenance, permissions, catalogue et bancs communs. Les deux états de travail sont conservés individuellement dans le point de sauvegarde source. Les worktrees historiques restent indépendants ; aucune de leurs modifications n’est importée en bloc.

| Worktree | Référence | Observations de Git à l’inventaire initial |
| --- | --- | --- |
| FamillesRurales | f0af271 | 4 entrées suivies, 2 entrées non suivies |
| candidat-consolide | 30a9b7a | 45 entrées suivies, 25 non suivies, certains répertoires regroupés par Git |
| reprise-technique-isolee | 30a9b7a | HEAD détaché ; 64 entrées suivies et 45 non suivies avant la présente documentation et les ajouts de qualification |
| lot04 / lot05 | 26117ee / 26117ee | Respectivement 2 et 5 entrées suivies, 17 et 11 non suivies |
| composition-locale / documents-locaux / finalisation-pdf / integration-locale | d504631 / 55acb97 / d6fd6dc / 28210cc | Propres à l’inventaire |
| maintenance-main / qualification-technique / retrait-sondes | 6a76baa / a7106f4 / 976ab0d | Propres à l’inventaire |
| Ancien worktree temporaire develop | cf759be | Entrée Git orpheline, préservée |

Les fins de ligne ont été contrôlées avec `git diff --ignore-cr-at-eol --numstat HEAD --` (aucune modification suivie uniquement due au CRLF). `core.autocrlf=true` explique les avertissements de conversion. Les réglages Git existants sont conservés.

## Plan de migration et de sauvegarde

1. **Avant toute écriture**, identifier Docker Desktop local, le conteneur `fr-candidat-commun-local`, son image PostgreSQL 18, le port SQL 59002 sur boucle locale et le seul volume `fr-candidat-commun-pg18`. Le serveur manuel reste candidat actif jusque-là. Après autorisation, arrêter le serveur HTTP avec Ctrl+C dans son terminal et vérifier que 4188 est libre. Laisser PostgreSQL actif et suspendre toute autre connexion applicative ou tâche susceptible d’écrire. Attester la base `neondb`, le propriétaire `fr_recette_migration`, les migrations 001 à 008 et le nombre attendu de tables de Maintenance. Si 008 est absente ou partielle, ou si 009 paraît déjà appliquée, arrêter et rendre compte.
2. **Sauvegarder avant migration** dans un répertoire privé nouveau, situé hors Git et accessible à l’opératrice seule. Depuis CMD, après avoir défini `FR_SAUVEGARDE_PRIVEE` vers ce répertoire, exécuter `docker.exe exec fr-candidat-commun-local pg_dump -U postgres -d neondb -Fc > "%FR_SAUVEGARDE_PRIVEE%\neondb-avant-009.dump"`. Conserver également les rôles et privilèges globaux dans le même répertoire avec `docker.exe exec fr-candidat-commun-local pg_dumpall -U postgres --globals-only > "%FR_SAUVEGARDE_PRIVEE%\roles-avant-009.sql"`. Ces fichiers contiennent des données de sécurité. Les conserver avec protection d’accès et chiffrement au repos. Vérifier la sortie de chaque commande, la taille et relever SHA-256 avec `certutil -hashfile` sur chaque fichier avant et après copie. Contrôler la table des matières PostgreSQL avec `pg_restore --list`, puis restaurer réellement sur une instance isolée et vérifier les inventaires et habilitations. Sur une instance neuve, restaurer d’abord les rôles selon l’inventaire prévu, sans remplacer le rôle d’administration de secours. La qualification de cette intervention a restauré des bases neuves dans le même conteneur jetable, avec rôles déjà présents.
3. **Appliquer 009 puis 010, séparément** en tant que `fr_recette_migration`, avec `psql -X -v ON_ERROR_STOP=1 -At -U fr_recette_migration -d neondb` via `docker.exe exec -i fr-candidat-commun-local` et la redirection CMD depuis les fichiers exacts du candidat isolé. Vérifier le succès de 009 avant 010. Les deux fichiers sont transactionnels séparément. 009 initialise le périmètre historique Restauration des MANAGER, renomme `role` en `role_metier` et incrémente la révision des accès. Les anciennes preuves ne correspondent plus. Les lignes de session, comptes et facteurs TOTP sont conservées ; une authentification ou une preuve récente peut être nécessaire. 010 autorise le périmètre Bénévoles sans l’attribuer. Aucune migration supplémentaire pour le correctif transversal. Les permissions Bénévoles doivent être attribuées par un rôle autorisé après la bascule.
4. **Attester le schéma avant démarrage.** Exécuter le SQL en lecture seule `db/controles/recette-compatible-consolidee.sql` avec `docker.exe exec -i fr-candidat-commun-local psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb` et la redirection CMD. Attendre `t`. Comparer les inventaires de profils, facteurs, documents, objets, paramètres de maintenance et droits effectifs. Les migrations sont un geste explicite. Le lanceur persistant existant ne déclenche pas 009 et 010.

   Commandes CMD préparées, à exécuter séparément après autorisation, contrôle de 008 et restauration jetable de la sauvegarde :

   ```bat
   docker.exe exec -i fr-candidat-commun-local psql -X -v ON_ERROR_STOP=1 -At -U fr_recette_migration -d neondb < "D:\Marie\FamillesRurales-reprise-technique-isolee\db\migrations\009_espaces_gestion.sql"
   ```

   ```bat
   docker.exe exec -i fr-candidat-commun-local psql -X -v ON_ERROR_STOP=1 -At -U fr_recette_migration -d neondb < "D:\Marie\FamillesRurales-reprise-technique-isolee\db\migrations\010_permission_benevoles.sql"
   ```

   ```bat
   docker.exe exec -i fr-candidat-commun-local psql -X -v ON_ERROR_STOP=1 -At -U postgres -d neondb < "D:\Marie\FamillesRurales-reprise-technique-isolee\db\controles\recette-compatible-consolidee.sql"
   ```
5. **Démarrer sur 4188** après autorisation et prévol, depuis CMD.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-reprise-technique-isolee\scripts\recette\lancer-candidat-persistant.ps1"
```

Attendre `CANDIDAT PRET http://127.0.0.1:4188`. Contrôler lecture publique, refus de diffusion, menus de `6a76baa`, neuf PDF et priorité du catalogue dynamique. Ouvrir les écritures de recette seulement après ces vérifications.

### Retour arrière

- **Échec avant démarrage du nouveau candidat** : arrêter la séquence et garder le serveur HTTP fermé. Si aucune écriture métier n’a eu lieu depuis la sauvegarde, vérifier la copie antérieure à 009 sur une cible séparée et demander validation avant toute restauration sur la recette. Le code antérieur doit être associé à ce schéma et à ce catalogue antérieurs. Si seule 009 a réussi, l’ancien code ne peut plus autoriser normalement avec `role` absent.
- **Échec après écritures métier** : conserver le dernier état. Suspendre les écritures et les activités de fond. Employer uniquement un secours en lecture seule qui lit réellement le dernier catalogue et le schéma effectivement présent. Le secours historique `c4cc8a2` ne couvre pas l’ensemble des nouvelles métadonnées et permissions. Le repli graphique statique laisse hors de son périmètre les retraits dynamiques et les révocations : il n’est pas une restauration de backend. Une restauration antérieure effacerait les modifications intervenues après le point de sauvegarde. Toute réconciliation exige l’inventaire des changements depuis la sauvegarde et une validation préalable.
- **Sauvegarde sensible** : aucun secret ni jeton dans le rapport. Ne jamais réémettre une session révoquée par restauration. Contrôler l’expiration, la révocation, la révision d’accès et les preuves fraîches. En cas de retour hors de la fenêtre sans écriture, traiter les sessions et révocations à partir d’un état attesté avant réouverture. Même exigence pour les retraits de documents, portraits et publications programmées.

## Parcours manuel après basculement autorisé

1. Prévoir un profil Chrome ou Firefox par session. Utiliser les trois profils synthétiques existants Admin+, Direction, Responsable restauration, puis, sur autorisation et dans la recette uniquement, des comptes synthétiques dédiés aux droits Équipe et Bénévoles. Créer les comptes de lot par le parcours d’invitation, avec permissions minimales attribuées par Direction ou Admin+ selon la matrice. Les comptes d’automatisation vivent seulement dans les fixtures. Aucune nouvelle fiche de compte n’a été créée sur la recette persistante. Préparer `recette_equipe` (MANAGER, Équipe seulement), `recette_benevoles` (MANAGER, Bénévoles seulement) et une ressource synthétique par périmètre. Vérifier les refus croisés avec le compte Restauration existant. Les identifiants proposés ne sont utilisables qu’après création autorisée ; les mots de passe et codes d’invitation restent hors du rapport.
2. Alterner les connexions et déconnexions, saisir avec Entrée, vérifier le TOTP Admin+ et le refus normal des accès non autorisés. Observer le compteur seulement sur un compte synthétique isolé ou après un 429 déjà présent.
3. Fermer les modales et la cloche par bouton, clic extérieur et Échap. Vérifier le focus et la demande de confirmation quand une saisie serait perdue.
4. En Équipe, créer et publier une fiche synthétique, modifier texte et portrait, réordonner, masquer, réafficher, retirer, restaurer puis republier volontairement. En Bénévoles, vérifier le rendu historique, section, image, brouillon, aperçu et publication. Tester chaque parcours avec un compte habilité et un compte hors périmètre.
5. En Maintenance, comparer stockage, archives et export sur le même relevé. Vérifier les règles simulées, alertes, unités, prompt, état distant inconnu et absence de transport. Ne déclencher ni purge ni envoi réel. Après actualisation et reconnexion, vérifier la persistance des réglages autorisés.
6. À 320, 390, 768, 1024 et 1440 px, contrôler les filtres, cartes, actions, modales et pied de page. Reprendre les menus/allergènes, la restauration, les quatre espaces standards de loisirs, Camps vide, la réaffectation, le bloc administratif et le coupon historique. Vérifier les retraits, documents partagés, calendrier et corbeille.

## Qualifications distantes

| Périmètre | Attesté localement | Reste soumis à validation et autorisation |
| --- | --- | --- |
| Vercel Preview | Build connecté statique, marqueur et absence des documents historiques dans cet artefact. Package importable sous Node 22.23.5. | Projet et alias attestés, protection, isolation Preview, identité et gel de toutes les instances, exposition des Functions, contrôles temps réel. Voir [guide opérateur](GUIDE-ATTESTATION-PREVIEW.md). |
| Blob | Contrats du stockage, catalogue, contrôles et fichiers jetables locaux. | Store privé isolé, limites, dépôt direct et gros fichier, jetons déjà délivrés, révocation, nettoyage des seuls objets de test. Voir [protocole Blob](RECETTE-BLOB-VOLUMINEUX.md). |
| PDF | La qualification Windows et les qualifications précédentes restent référencées. Les vérifications statiques de ce passage concernent le candidat consolidé. | ABI, moteur et polices Linux, licences, mémoire, taille, délai et composition complète dans le runtime distant. Voir [protocole PDF](RECETTE-PDF-VERCEL.md). |
| Surveillance et mises à jour | API locale et contrôle de la présentation des données attestées ou simulées. | Identité, périmètres, droits, coûts, délais et cadence des contrôles réels. Aucun changement de dépendance. |
| Sauvegardes | Copie PostgreSQL logique testée avant et après les migrations sur le banc jetable. | Emplacement indépendant, protection, inventaire et preuve de restauration chez un fournisseur. La sauvegarde du volume de recette doit encore être faite après autorisation. |
| Courriel | Explication, file et transport fictif. | Choix du fournisseur, identité expéditeur, gratuité, limitation, secret isolé et un seul test de livraison explicitement autorisé. |

## Demande d’autorisation unique à soumettre

Autoriser, pour le seul candidat local et le seul volume `fr-candidat-commun-pg18`, l’arrêt temporaire du serveur 4188, la sauvegarde privée et la vérification d’une restauration jetable, l’application ordonnée de 009 et 010 après attestation de 008, puis le lancement du candidat isolé sur 4188. Autoriser les seuls contrôles de démarrage et le bilan. Arrêt immédiat si l’identité, la sauvegarde, le schéma ou la vérification publique échoue. Toute restauration du volume persistant, tout compte synthétique supplémentaire sur le volume et toute qualification distante feront l’objet d’un accord distinct. Les recettes manuelles restent ouvertes.

## Traces de qualification

Les SQL de migration et de restitution exécutés sont dans le lanceur jetable, les migrations et le prévol référencés. Les requêtes HTTP de tests sont dans les scénarios. Aucun appel de fournisseur, aucune requête à la recette manuelle et aucune génération de capture. Au premier rapprochement, Git lancé depuis Node avec un chemin de travail inadéquat a retourné « Not a git repository ». Le contrôle explicite du dossier a également relevé « dubious ownership » sous le compte restreint. Le rapprochement a réussi avec un `cwd` exact, une exception Git limitée au processus et au répertoire lu, et Git en lecture seule. La recherche d’un glob Windows directement passé à rg a échoué avec l’erreur 123 ; le filtre `-g` a été utilisé ensuite. La revue automatique a rejeté l’ajout de migrations au lanceur persistant, car un futur démarrage pourrait les appliquer sans accord. Cet ajout n’a pas été réalisé. Seuls le prévol en lecture et le banc jetable ont été étendus.

## Résultats et point de sauvegarde

| Contrôle | Attendu | Obtenu |
| --- | --- | --- |
| Suite locale | Au moins 270 tests, aucun échec | 270/270, aucun ignoré |
| Banc PostgreSQL | Au moins 19 tests et restauration cohérente | 20/20 (11 + 7 + 2). Sept comparaisons avant migrations, onze après. Le prévol vaut faux après 008 et après 009, puis vrai après 010. |
| Authentification concurrente | Plafond respecté, refus sans prolongation | Sept demandes simultanées sur identifiant synthétique : cinq échecs de connexion et deux 429 ; un nouveau refus après attente expose un délai décroissant. |
| Chrome et Firefox | Navigation, responsive, protections et preuves métier | 15 scénarios ont réussi dans le regroupement. Deux scénarios métier supplémentaires sont attestés dans les reprises, soit 17 réussis au total. |
| Build public | Neuf PDF strictement identiques, repli SPA hors API | Réussi. |
| Build Preview local | Marqueur connecté et artefact expurgé | Réussi par le banc PostgreSQL. `PACKAGE_PREVIEW_OK` sous Node 22.23.5 avec postgres 4.3.0, kysely 0.29.9 et kysely-postgres-js 5.1.0. |
| Lint, diff et dépendances | ESLint et contrôle Git réussis ; manifeste inchangé | Réussi. Aucune entrée dans l’index. Aucun changement de `package.json` ou `package-lock.json`. |
| Qualification distante et visuelle | En attente | Non exécutée. |

Le scénario métier Chrome a d’abord échoué car il dépendait de `FR_HARNAIS_CHROME`, absent. Il utilise maintenant l’aide Chrome du dépôt, sur origine jetable et sans capture. Les reprises ont ensuite relevé une attente de cinq espaces devenue obsolète, une ancienne référence au titre de Maintenance et un clic possible alors que la fermeture de l’éditeur était encore désactivée. Le contrôle final vérifie les quatre noms validés, le bouton d’export réellement opérationnel et la fermeture une fois le bouton disponible, avec confirmation si elle se présente. La suite de 270 ne contient pas les scénarios `.mjs` exécutés explicitement dans les qualifications navigateur et PostgreSQL.

Le point de sauvegarde source a été pris après les dernières modifications de code et après la création de la matrice. Il ne comprend aucun dump PostgreSQL. Les deux archives sont relatives à la base Git `30a9b7a`. Le manifeste donne le chemin, l’état et le SHA-256 de chaque fichier. Chaque archive a été réextraite dans un dossier distinct et comparée aux fichiers sources. Les compléments documentaires ajoutés ensuite au rapport, à la ROADMAP et au guide Preview ne font pas partie de cette photographie.

Dossier local : `C:\Users\Elden\AppData\Local\Temp\fr-point-consolidation-30a9b7a-adJ8mY`.

| Archive | Chemins | SHA-256 |
| --- | ---: | --- |
| `isole.tar.gz` | 113 | `dee2f0e7867283256d2d918b7699a04ee44a6cf4873607a8741948571de6ccdf` |
| `manuel.tar.gz` | 72 | `1930a83f8e66aa8f55fc21c302ba7352b4d4dc8f4c08d88f250b56e9e5d9e6fc` |

### Commandes de constat et contrôles

- `git worktree list --porcelain`, `git status --short --branch`, `git log -8 --oneline` et `git diff --cached --name-only` documentent les bases, modifications et index.
- `git config --get core.autocrlf` donne `true`. `rg -n 'autocrlf' .gitattributes` a constaté l’absence de ce fichier localement par une erreur d’ouverture.
- `npm.cmd run lint`, `git -c core.safecrlf=false diff --check`, `git diff --name-only -- package.json package-lock.json` et `node scripts/recette/verifier-package-preview.mjs` ont réussi.
- Les commandes PowerShell englobant les outils sont ci-dessous. Les seuls appels HTTP exécutés sont ceux des cas locaux dans les scripts de test. Aucune consultation externe ni accès à la recette persistante.

### Build public et suite

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 3
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-candidat-consolide-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

### Premier banc PostgreSQL

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions | Tee-Object -FilePath (Join-Path $frBanc 'postgres-candidat-consolide-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|isole'
exit $LASTEXITCODE
```

### Premier regroupement Chrome et Firefox

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=1 tests/integration/verification-connexion-navigateurs.mjs tests/integration/verification-fermeture-modales-navigateurs.mjs tests/integration/verification-maintenance-navigateurs.mjs tests/integration/verification-firefox-recette.mjs tests/integration/verification-contenus-metier-chrome.mjs | Tee-Object -FilePath (Join-Path $frBanc 'navigateurs-candidat-consolide-tap.log')
exit $LASTEXITCODE
```

### Reprise du scénario métier Chrome

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test tests/integration/verification-contenus-metier-chrome.mjs | Tee-Object -FilePath (Join-Path $frBanc 'metier-chrome-candidat-consolide-tap.log')
exit $LASTEXITCODE
```

### Reprise ciblée des visuels

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-name-pattern 'anciens visuels' tests/integration/verification-contenus-metier-chrome.mjs | Tee-Object -FilePath (Join-Path $frBanc 'metier-chrome-candidat-consolide-visuels-tap.log')
exit $LASTEXITCODE
```

### Banc avec double restauration

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions | Tee-Object -FilePath (Join-Path $frBanc 'postgres-candidat-consolide-restauration-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|isole|compatibilit'
exit $LASTEXITCODE
```

### Banc final avec concurrence

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions | Tee-Object -FilePath (Join-Path $frBanc 'postgres-candidat-consolide-final-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|isole|compatibilit'
exit $LASTEXITCODE
```

### Rapprochement Git

```powershell
@'
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const isole=process.cwd(),manuel='D:/Marie/FamillesRurales-candidat-consolide';
function git(w,...args){return execFileSync('C:/Program Files/Git/cmd/git.exe',['-c','safe.directory='+w.replaceAll('\\','/'),...args],{cwd:w,env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1'},maxBuffer:10*1024*1024}).toString()}
const changements=w=>new Set([...git(w,'diff','--name-only','-z','HEAD','--').split('\0'),...git(w,'ls-files','--others','--exclude-standard','-z').split('\0')].filter(Boolean));
const a=changements(manuel),b=changements(isole);
let memes=0,lignes=0; const diff=[];
for(const f of a){if(!b.has(f))continue;const x=fs.readFileSync(path.join(manuel,f)),y=fs.readFileSync(path.join(isole,f));if(x.equals(y))memes++;else if(!x.includes(0)&&!y.includes(0)&&x.toString().replaceAll('\r\n','\n')===y.toString().replaceAll('\r\n','\n'))lignes++;else diff.push(f)}
console.log(JSON.stringify({baseManuel:git(manuel,'rev-parse','--short','HEAD').trim(),baseIsole:git(isole,'rev-parse','--short','HEAD').trim(),manuelSeul:[...a].filter(v=>!b.has(v)),isoleSeul:[...b].filter(v=>!a.has(v)).length,memes,lignes,diff},null,2));
const milieu=git(isole,'worktree','list','--porcelain').split(/\r?\n\r?\n/).filter(Boolean);
for(const bloc of milieu){const w=bloc.split(/\r?\n/)[0].slice(9); const p=w.split('/').at(-1);if(!fs.existsSync(w)){console.log(p,'absent');continue}const lignes=git(w,'status','--porcelain','-z','--untracked-files=normal').split('\0').filter(Boolean); console.log(p, 'suivis=',lignes.filter(l=>!l.startsWith('??')).length,'non_suivis=',lignes.filter(l=>l.startsWith('??')).length);}
console.log('Modifications uniquement CRLF:',git(isole,'-c','core.safecrlf=false','diff','--ignore-cr-at-eol','--numstat','HEAD','--').split(/\r?\n/).filter(l=>l.startsWith('0\t0\t')));
'@ | node
```

### Point de sauvegarde source

```powershell
@'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const racine=fs.mkdtempSync(path.join(os.tmpdir(),'fr-point-consolidation-30a9b7a-'));
const bases={isole:'D:/Marie/FamillesRurales-reprise-technique-isolee',manuel:'D:/Marie/FamillesRurales-candidat-consolide'};
const sha=octets=>crypto.createHash('sha256').update(octets).digest('hex');
const env={...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1'};
const ex=(nom,args,options)=>execFileSync(nom,args,{env,windowsHide:true,maxBuffer:40*1024*1024,...options});
for(const [nom,source] of Object.entries(bases)){
  const git=(...args)=>ex('C:/Program Files/Git/cmd/git.exe',['-c','safe.directory='+source,'-c','core.safecrlf=false',...args],{cwd:source}).toString();
  const base=git('rev-parse','HEAD').trim();
  if(!base.startsWith('30a9b7a')||git('diff','--cached','--name-only','--'))throw Error('Base ou index inattendu');
  const suivis=new Set(git('diff','--name-only','-z','HEAD','--').split('\0').filter(Boolean));
  const ajouts=git('ls-files','--others','--exclude-standard','-z').split('\0').filter(Boolean);
  const copie=path.join(racine,nom);
  fs.mkdirSync(copie);
  const fichiers=[];
  for(const f of [...suivis,...ajouts].sort()){
    if(!/^[a-z0-9_./-]+\.(mjs|js|jsx|ps1|md|sql|css|json)$/i.test(f)||f.split('/').some(v=>v==='..'||v==='.git'||v==='node_modules'||v==='dist')||/(?:^|\/)\.env(?:$|\.)/i.test(f))throw Error('Chemin hors périmètre : '+f);
    const original=path.join(source,f),cible=path.join(copie,f);
    if(!fs.existsSync(original)){
      if(!suivis.has(f))throw Error('Ajout disparu');
      fichiers.push({fichier:f,statut:'supprime'});
      continue;
    }
    const meta=fs.lstatSync(original);
    if(!meta.isFile()||meta.isSymbolicLink()||meta.size>1024*1024)throw Error('Type ou poids inattendu : '+f);
    const octets=fs.readFileSync(original);
    if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/[^/\s'"]+:[^/\s'"]+@[^/\s'"]+\.neon\.tech|vercel_blob_rw_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{30,}/.test(octets.toString()))throw Error('Signature sensible possible : '+f);
    fs.mkdirSync(path.dirname(cible),{recursive:true});
    fs.writeFileSync(cible,octets,{flag:'wx'});
    fichiers.push({fichier:f,statut:suivis.has(f)?'modifie':'nouveau',octets:octets.length,sha256:sha(octets)});
  }
  const manifeste={source,base,fichiers};
  fs.writeFileSync(path.join(copie,'MANIFESTE-SOURCE.json'),JSON.stringify(manifeste,null,2),{flag:'wx'});
  const archive=path.join(racine,nom+'.tar.gz');
  ex('tar.exe',['-czf',archive,'-C',copie,'.']);
  const controle=path.join(racine,nom+'-verification');
  fs.mkdirSync(controle);
  ex('tar.exe',['-xzf',archive,'-C',controle]);
  const manifesteRelu=JSON.parse(fs.readFileSync(path.join(controle,'MANIFESTE-SOURCE.json'),'utf8'));
  if(JSON.stringify(manifesteRelu)!==JSON.stringify(manifeste))throw Error('Manifeste diffèrent');
  for(const f of fichiers.filter(v=>v.sha256)){
    if(sha(fs.readFileSync(path.join(controle,f.fichier)))!==f.sha256)throw Error('Archive divergente : '+f.fichier);
    if(sha(fs.readFileSync(path.join(source,f.fichier)))!==f.sha256)throw Error('Source modifiée pendant la copie : '+f.fichier);
  }
  console.log(JSON.stringify({nom,archive,fichiers:fichiers.length,sha256:sha(fs.readFileSync(archive))}));
}

'@ | node
```
