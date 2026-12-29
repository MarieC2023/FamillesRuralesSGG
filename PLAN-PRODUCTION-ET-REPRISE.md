# Production, retour arrière et sauvegardes

> Mise à jour du 29 décembre. Appliquer [la procédure de livraison intégrée](LIVRAISON-INTEGREE.md). Les exigences ci-dessous de deux Preview spécialisées et d’une restauration répétée sur second poste sont historiques. Le GO reste explicite après Preview intégrée, copie externe, coffre, preuve de reprise et contrôle des cibles.

## Installation et exploitation sans Codex

Le frontend React/Vite, les Functions, Better Auth et PostgreSQL, le catalogue JSON et les objets privés sont versionnés ou sauvegardés séparément. Neon porte l’authentification et ses protections. Le lecteur public dépend du catalogue et du stockage uniquement. Le poste qualifié utilise Node 22.23.5 et npm 11.1.0, Docker Desktop Linux, QPDF 12.4.3 et Sharp 0.35.6. Réinstaller depuis le verrou dans une copie propre. En environnement hors réseau, utiliser uniquement un cache local complet et vérifié. Le paquet PDF Windows sert au développement. Le binaire PDF et ses dépendances Linux exigent des contrôles séparés sur l’artefact destiné à Vercel.

Exécuter séparément, depuis une archive Git du SHA qualifié extraite dans un nouveau dossier pour obtenir l’artefact de référence. Les fins de ligne matérialisées par un checkout Windows ont changé une empreinte de bundle JavaScript lors de la répétition. La procédure documentée permet de reproduire la normalisation sans modifier les sources. Vérifier les codes de retour dans chaque étape :

1. `node --version`
2. `npm.cmd --version`
3. `npm.cmd ci --offline --ignore-scripts --no-audit --no-fund` avec un cache préparé et intègre. Le package final requiert aussi la vérification des dépendances natives ou optionnelles effectivement tracées.
4. `node node_modules/vite/bin/vite.js build --configLoader runner`
5. `node scripts/recette/verifier-build.mjs`
6. `node --test --test-concurrency=2 'tests/**/*.test.mjs'`
7. `npm.cmd run lint`
   Pour conserver une preuve d’artefact, exécuter `node scripts/recette/empreinte-livraison.mjs dist SHA_GIT_COMPLET` depuis la racine. Conserver le manifeste JSON à côté de l’artefact. Il identifie la révision, Node, le verrou et l’empreinte de chaque fichier. Rapprocher les versions npm, Vite et le système avant de comparer deux manifestes. Le SHA indiqué doit être celui de l’archive réellement extraite.
8. `git diff --check`
9. Pour un banc local PostgreSQL jetable, après attestation du contexte Docker : `powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur`.

Le candidat local en service reste accessible à http://127.0.0.1:4188/. Pour un redémarrage autorisé sur le même poste, reprendre la commande CMD exacte et le prévol du [rapport de basculement](RAPPORT-BASCULE-EQUIPE-ERGONOMIE.md). Conserver le volume `fr-candidat-commun-pg18` et le budget de 800 Mo. Le lanceur n’applique aucune migration.

Les noms de variables et conditions de réglage sont dans le [guide Preview](GUIDE-ATTESTATION-PREVIEW.md) et le [guide Resend](GUIDE-QUALIFICATION-RESEND.md). Gérer séparément identités et secrets Auth, migration et service Neon, store Blob et gel, tâche planifiée et fournisseur de mail. Mettre les valeurs dans l’environnement serveur le plus étroit. Aucune valeur secrète dans une variable `VITE_*`, Git, contenu public, journal, ticket ou export. Garder les procédures de rotation au coffre.

## Prévol production et décision GO / NO GO

1. Relever en lecture seule le commit, le déploiement, le domaine, la branche suivie et l’association des ressources réellement en production. `6a76baa` est le repère Git local des menus et allergènes. Attester le déploiement présent le jour du passage.
2. Choisir le SHA du commit de livraison et l’empreinte de l’artefact qualifié. Attester les protections Preview, l’identité et les rôles Neon/Blob, les emplacements et toutes les limites de l’offre. Comparer les schémas et droits réels de production. Constituer un manifeste des migrations nécessaires à partir de cette observation. Les migrations locales 008–010 ne déterminent aucun état distant.
3. Vérifier l’existence des copies indépendantes de Git, PostgreSQL, catalogue, objets et configuration. Restaurer au préalable une copie sur cibles isolées. Comparer les rôles, délégations, comptes, TOTP, révocations, empreintes des relations, pointeurs du catalogue et empreintes des objets. Consigner ce qui a changé entre sauvegarde et gel.
4. Qualifier sur Preview deux artefacts compatibles, la lecture publique sous gel, l’arrêt des écritures des anciennes instances et la reprise. Vérifier le traitement des requêtes en vol, écritures déjà ouvertes, traitements planifiés et jetons d’envoi délivrés. Un réglage d’environnement seul laisse les anciennes instances en service. Exiger une preuve de verrou partagé, de drainage, de refus de l’ancienne génération et de maîtrise des jetons encore valides. Une absence de preuve impose l’arrêt.
5. Le GO exige l’accord explicite de la responsable, les seuils et quotas maîtrisés, les sauvegardes restaurables, le passage local et distant des contrôles obligatoires, un repli démontré et chaque autorisation de migration, bascule et mise en service. Un écart de cible, un secret exposé, un rapport périmé, une écriture résiduelle ou un contenu public manquant déclenche NO GO.

## Ordre du passage autorisé

Geler les écritures, attendre et attester le drainage. Capturer l’état cohérent final et le comparer aux preuves. Appliquer les seules migrations déclarées nécessaires, avec le rôle prévu et le contrôle de chaque état intermédiaire. Mettre en ligne l’artefact approuvé. Vérifier versions, HTTPS, CSP, routes SPA et API, catalogue public, neuf PDF historiques, absence de documents retirés et priorité des menus dynamiques sur les images de secours. Vérifier les refus anonymes et les droits des comptes synthétiques autorisés. Lever progressivement le gel après concordance et décision de la responsable. Observer erreurs, délais, quota, connexion, révocations et disponibilité publique. Déclencher le repli en cas de perte d’intégrité, accès indu, défaut de gel ou indisponibilité significative.

## Retour arrière

Conserver le gel partagé, les journaux et l’inventaire des écritures récentes. Le secours en lecture seule utilise un lecteur et un catalogue compatibles, conserve états, retraits, publications et masquages, et refuse les mutations. Les anciens lecteurs qui rejettent les champs récents du catalogue demandent une répétition qualifiée distincte. Un retour graphique ou un changement d’alias Vercel ne rétablit ni le schéma ni l’état des objets. Le site historique seul peut servir des liens ou images statiques qui ne reflètent plus les retraits récents. Vérifier la priorité des contenus dynamiques, les neuf PDF, chaque famille documentaire et le refus des écritures, ancienne instance incluse.

Une restauration de données est une décision séparée. Préserver d’abord l’état incident et les transactions, révocations et retraits postérieurs au point de sauvegarde. Restaurer isolément, rapprocher les modifications, choisir le point d’autorité et vérifier les empreintes, les accès et la projection publique avant reconnexion. La sortie de secours exige un schéma et un lecteur compatibles, la génération d’écriture correcte et un contrôle post-reprise.

## Sauvegarde et reprise indépendante

| Périmètre | Cadence proposée | Preuve et opératrice |
| --- | --- | --- |
| Code, migrations et documentation | À chaque livraison et avant migration | Responsable technique, SHA Git et réplique chiffrée hors poste, avec reconstruction depuis le verrou. |
| PostgreSQL et catalogue/objets privés | Quotidien lors des périodes actives, et juste avant chaque évolution à risque | Admin+ responsable de la copie. Manifeste du catalogue, révision, objets et empreintes. Vérifier les références sous gel ou entre deux relevés de révision identiques. |
| Configuration et secrets | À chaque évolution | Export non sensible et versions des secrets conservées dans un coffre distinct, accès d’urgence documenté. |
| Restauration d’exercice | Mensuelle et avant une bascule importante | Restauration jetable, contrôle des droits et des objets, preuve datée et résultat d’ouverture de l’artefact. |

Proposition à valider avant activation : sept points journaliers et quatre points hebdomadaires, modulables selon la politique de conservation et les mesures de capacité. Cela ne change aucune durée documentaire. Le dernier dump local avant chiffrement pèse 84 366 468 octets. Ce dump inclut dans la fixture locale les objets portés par PostgreSQL. En distant, additionner les volumes effectivement exportés de Neon et Blob. À 800 Mo par copie d’objets, onze copies pleines représentent jusqu’à 8,8 Go hors base, avant compression ou déduplication. Mesurer aussi la sortie réseau et le coût de chaque copie et restauration avant d’engager une offre.

Les sauvegardes locales DPAPI ont été relues sous l’identité Windows qui les a produites. Leur ouverture sur un autre poste et sous une autre identité n’a pas été démontrée. Une copie portable GnuPG a été testée sur des données synthétiques avec un profil GnuPG vierge sur le même poste. Voir [la procédure indépendante de DPAPI](GUIDE-SAUVEGARDE-PORTABLE.md). Traiter la perte du profil ou du poste comme un risque d’impossibilité de déchiffrement. Préparer une copie chiffrée indépendante du compte Windows, au moyen d’un outil maintenu approuvé, avec phrase de récupération conservée au coffre distinct par la responsable habilitée, support hors poste et test de restauration sur une autre machine avec une fixture. Confirmer l’emplacement, les habilitations et la rétention avant toute copie réelle.

En incident, consigner l’heure, l’environnement et le premier symptôme. En Maintenance, relever la date et le périmètre de la dernière restauration. Suspendre les écritures si l’intégrité est incertaine et prévenir la responsable. En l’absence de preuve ou lorsque la dernière restauration dépasse la cadence approuvée, ouvrir une action de vérification. Restaurer sur une cible isolée, comparer, puis décider explicitement de toute bascule. Conserver les contacts et le plan de reprise avec la copie hors poste.
