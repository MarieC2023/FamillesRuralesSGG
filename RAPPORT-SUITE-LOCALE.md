# Consolidation des derniers travaux hors réseau

Base de départ `fdeb27c` sur `feature/livraison-locale`. La recette fonctionnelle locale est acquise. Le serveur de référence est resté à l’écoute sur 4188 avec le même PID observé au prévol. Aucun test de cette campagne n’a utilisé les comptes, sessions ou compteurs de recette. Les nouvelles vérifications sont des opérations locales, avec des fixtures distinctes.

## Sauvegarde indépendante et exploitation

GnuPG 2.4.9, déjà présent dans Git for Windows, a chiffré une archive réelle de données synthétiques avec l’outil standard. Le déchiffrement à l’aide d’un second répertoire GnuPG vierge sur le même poste produit les mêmes octets. Une phrase incorrecte et une altération de l’archive ont été refusées. Le manifeste, le document et la base restaurée ont été rapprochés. Une table et sa vue ont été vérifiées sur PostgreSQL jetable, isolé du réseau. Les sauvegardes DPAPI existantes sont conservées.

Le premier essai s’est arrêté sur `docker cp`. La relance en flux binaire direct a franchi ce transfert et s’est arrêtée sur le chemin de GnuPG. La troisième tentative a utilisé la syntaxe des chemins MSYS et réussi. Le conteneur réussi `fr-portabilite-a8ab8cb9285b` est arrêté et conservé avec les autres fixtures. Le test ne démontre ni l’accès au coffre de secours ni la restauration sur un poste physiquement indépendant. Voir le [guide de sauvegarde portable](GUIDE-SAUVEGARDE-PORTABLE.md).

La reproduction depuis une archive propre de `fdeb27c` a installé 297 paquets depuis le cache npm local, vérifié l’import du pilote strict sous Node 22.23.5, construit le site public, vérifié ses neuf PDF et exécuté ESLint. Le banc PostgreSQL a réussi 20 contrôles, dont les migrations sur fixture, la restauration logique, le gel partagé entre deux instances et la file d’alertes. Il a constaté les sept comparaisons avant migration. Les autres preuves de secours HTTP sur 21 relations, avec l’archive locale existante, restent celles de la campagne précédente. Sur 217 entrées de build comparées, 54 différaient uniquement par des fins de ligne. Transformer uniquement ces fins de ligne dans une troisième copie reproduit le nom du bundle JavaScript du worktree Windows. Les trois builds retrouvent les neuf PDF. Utiliser une archive Git du SHA cible pour la référence d’artefact, avec la version de Node et le verrou consignés.

La procédure de reprise exige encore un cache npm intégral pour une installation sans Internet, un accès aux outils portables et à leurs licences, une image PostgreSQL disponible localement, et les éléments du coffre. Le lanceur PostgreSQL existant vérifie un chemin de worktree Windows connu. Pour la relève, récupérer l’ensemble du dépôt et le chemin documenté ou faire qualifier une adaptation au nouveau poste. Toute hypothèse sur le poste, le runtime PDF Linux ou le compte opérateur est à vérifier sur place.

## Sécurité Git et protections

`git cat-file --batch-all-objects` a inventorié 3 342 objets locaux : 1 749 blobs, 271 commits, 1 tag et 1 321 arbres. Les 1 822 objets textuels ont été analysés, y compris les objets conservés hors des références actuelles. Les 199 blobs binaires sont comptés séparément. Parmi les chemins attribués, 29 versions PDF et 167 versions WebP ont été relevées. Aucun nom de fichier d’environnement, de clé privée, d’archive de base ou de dump n’a été relevé dans ce parcours des références et reflogs. Le parcours des références et reflogs a servi à attribuer les chemins quand c’était possible. Les versions distantes ou absentes de la copie locale restent hors preuve. Git signale déjà une entrée annexe de worktree à examiner lors du nettoyage.

Les règles ont cherché clés privées, jetons de fournisseurs, URI de base avec mot de passe, affectations sensibles et adresses dans les fichiers. Aucune signature de clé privée, de jeton fournisseur reconnu ou d’URI authentifiée non synthétique n’a été identifiée dans les objets textuels. Les 20 objets signalés pour une affectation ont été rapprochés de fixtures et de tests. Sept blobs reprennent le même littéral de test Blob dans un contexte simulé, y compris dans des blobs sans chemin attribué. Aucun secret n’a été tenté contre un service.

Quatre adresses hors domaines de test ont été relevées dans 17 blobs de l’interface de contact et du README historique. Deux adresses directes apparaissent aussi dans les métadonnées des auteurs ou committers, en dehors du domaine d’anonymisation GitHub. Les valeurs sont masquées. La responsable doit confirmer la finalité et la conservation des coordonnées, notamment les anciennes. L’analyse par signatures ne couvre pas toutes les formes de secrets. L’examen des personnes représentées, des métadonnées et du texte dans les PDF, images ou archives n’a pas été exhaustif. Aucune réécriture ni révocation.

Les contrôles locaux couvrent le refus de cibles non attestées, la configuration Auth et Blob, les droits serveur, le gel de la génération ancienne, le drainage, la concurrence et la reprise. Ils ne constituent pas une preuve du comportement des anciennes instances Vercel ni des jetons Blob préexistants sur un fournisseur. Le [prévol opérateur](PREVOL-FENETRES-DISTANTES.md) ajoute des refus de cible et de fenêtre sur dossier, et n’a aucun transport distant.

## Maintenance et alertes automatiques

La file PostgreSQL a confirmé la déduplication en concurrence, la réconciliation après perte de réponse et la reprise avec un autre processus. Les doubles indépendants ont mesuré :

| État simulé | Résultat actuel | Tentatives d’envoi |
| --- | --- | ---: |
| Événement déjà remis dans le double | Remis après consultation | 0 |
| État de remise inconnu | Différé | 0 |
| Événement absent et panne temporaire | Différé | 1 |
| Événement absent et rejet définitif | Différé | 1 |
| Événement absent et signal de remise du double | Remis | 1 |

La protection actuelle borne le nombre de tentatives de chaque remise à cinq, avec un délai de quinze minutes avant reprise normale. Elle ne constitue pas un plafond global quotidien et ne déclare pas terminal le rejet définitif dans la simulation. La contrainte SQL actuelle n’accepte que les états remis et transport incertain. Un état terminal explicite implique un modèle et une migration à valider avant activation. Le déclencheur automatique, le plafond partagé, l’arrêt d’urgence persistant et la preuve de réception restent à qualifier avant d’activer des envois réels. Prévoir un interrupteur lu juste avant la prise de bail puis avant l’effet externe, un budget atomique par fenêtre, les états terminal, réessayable et incertain, ainsi qu’une réconciliation des envois déjà engagés. Un arrêt ne peut pas annuler une remise déjà acceptée. Protéger les preuves contre les accès non autorisés et distinguer acceptation applicative, fournisseur, remise SMTP et réception constatée.

Les tests du relevé de dépendances rejettent un verrou divergent et les contrôles d’état signalent une preuve de maintenance ancienne ou manquante. Aucun avis ni version fournisseur n’a été récupéré à distance. Un récapitulatif périodique reste faisable comme une remise unique par période et groupe autorisé, à partir de la file existante. Il suppose une cadence et un quota réellement disponibles, le même arrêt d’urgence, un contenu sans données sensibles et une décision sur les destinataires. Il n’a été ni câblé ni activé.

## Nettoyage préparé

Les 573 profils recensés précédemment sont toujours présents, à taille inchangée de 18 251 388 486 octets. Le banc d’outils contient 235 profils supplémentaires et 4 831 683 137 octets. Total mesuré de 23 083 071 623 octets de fichiers, sans erreur de lecture ni lien suivi pour ces profils. Vingt-deux processus navigateur ont été observés. Aucun ne référençait un profil nommé selon ce préfixe lors du relevé. Cela ne démontre pas qu’ils resteront inutilisés au moment du nettoyage. Ces valeurs sont des tailles logiques. La récupération physique dépend des liens durs, de l’allocation et du stockage NTFS. Le plafond de retrait à examiner commence par les 18,25 Go des profils principaux. Ne supprimer qu’après contrôle de la liste complète et attestation des processus, sans toucher aux profils habituels.

La comparaison contre la **livraison consolidée** a retrouvé 562 occurrences de fichiers déjà reproduites. Elle a classé 141 chemins divergents distincts : 32 variantes déjà conservées dans des blobs de l’historique de livraison, 24 preuves ou documents à archiver, 26 essais à préserver et 59 chemins potentiellement uniques à relire avant décision. Le fichier privé antérieur explicite 163 des 167 chemins, les quatre autres ne peuvent pas être rapprochés individuellement à partir de ce relevé. Des 163 chemins explicites, 133 figurent dans les 141 chemins de la nouvelle liste. Trente n’y figurent plus et huit sont nouveaux dans cette comparaison. La référence et les critères de comparaison ont changé. Une divergence seule ne justifie aucune fusion ni suppression.

La chaîne `node_modules` du candidat de recette et des candidats isolés pointe vers le worktree `FamillesRurales-reprise-technique-isolee`. Préserver sa cible, les archives npm et les outils PDF épinglés. Conserver le conteneur et le volume de recette ainsi que l’image PostgreSQL utilisée pour les contrôles. Les conteneurs arrêtés ne sont à proposer au retrait qu’après revue de leurs montages, preuve de sauvegarde et décision distincte. La liste individuelle et les détails de dépendance figurent dans `%LOCALAPPDATA%/FamillesRurales-Sauvegardes/inventaire-suite-locale-1797883208342.json`. Aucun fichier ou conteneur n’a été supprimé par les opérations d’inventaire.

## Décisions et prochaines fenêtres

1. Choisir le support hors poste et la personne habilitée, puis planifier une restauration synthétique sur un second ordinateur.
2. Confirmer quelles coordonnées historiques doivent être conservées. Toute suppression historique ou rotation d’accès mérite une autorisation séparée.
3. Autoriser la première fenêtre distante, limitée à l’attestation de Vercel Preview, Neon et Blob. Confirmer par la suite les autorisations distinctes de déploiement, écritures de fixtures et restaurations fournisseurs.
4. Arbitrer le plafond d’envoi et l’arrêt d’urgence avant le pilote d’alertes. Le récapitulatif peut attendre. Autoriser séparément l’interrogation des sources d’avis, les fournisseurs, le DNS et les envois si nécessaire.
5. Valider une première liste de nettoyage fondée sur le relevé privé et les preuves conservées. Maintenir les worktrees contenant des changements potentiellement uniques.

Voir le [relevé de cette campagne](RELEVE-SUITE-LOCALE.md) pour les commandes, les essais échoués et les vérifications. Aucune opération externe, modification persistante, suppression, fusion ou publication n’a été engagée.
