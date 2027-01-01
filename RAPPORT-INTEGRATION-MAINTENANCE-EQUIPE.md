# Intégration de la Maintenance Admin+ et de la gestion de l’équipe

## Périmètre

Qualifier la coexistence des deux lots dans le candidat consolidé. La Direction administre l’équipe sans accéder à la Maintenance Admin+. Le public ne dépend pas d’une session ou du service d’authentification pour consulter les membres visibles. Le test utilise PostgreSQL local jetable pour la persistance du catalogue et des objets, ainsi que l’artefact statique connecté du candidat.

## Procédure de qualification locale

Depuis la branche `feature/candidat-consolide-local`, exécuter une seule commande.

```powershell
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -IntegrationEquipe
```

Le lanceur vérifie le contexte Docker local, utilise exclusivement l’image PostgreSQL identifiée par son digest et interdit un téléchargement. Le conteneur utilise un tmpfs et un port loopback éphémère autre que 59002. La preuve du schéma réservé au test et la variable créée par le lanceur protègent l’accès au banc. La fermeture vérifie le label du conteneur avant de l’arrêter. Les mots de passe et identifiants de session générés pour les essais restent hors des sorties.

L’option assemble la variante statique connectée avec le filtre Preview et prépare le répertoire des captures sous le dossier temporaire du banc. Elle réutilise le montage HTTP, les comptes synthétiques et la fixture de stockage PostgreSQL. Chrome et Firefox sont pilotés localement. Le lanceur engage ensuite le test de gel, la sauvegarde et restauration logiques déjà outillées, puis le contrôle des alertes techniques.

| Contrôle | Critère de réussite |
| --- | --- |
| Administration | La Direction crée et modifie les fiches. Le Responsable restauration reçoit un refus sur la lecture administrative et la mutation. La Direction reste exclue de la Maintenance. Les appels provenant d’une autre origine sont refusés. |
| Initialisation | L’ordre, les textes et la visibilité initiaux correspondent aux sources. La fiche créée par le test apparaît une fois lors d’un rejeu de la même clé. |
| Transfert et stockage | L’image synthétique PNG est servie au public en WebP, seulement pour la fiche visible. Le relevé du stockage dédié aux portraits augmente, visible sous une session Admin+ protégée par TOTP. |
| Concurrence et retrait | Deux mises à jour concurrentes sur une version commune produisent un seul succès. Remplacement et masquage rendent les anciennes URL dynamiques inaccessibles. Le portrait historique statique n’est pas servi par l’artefact connecté. |
| Navigateurs | Page publique chargée à 1440 et 390 px dans Chrome et Firefox. Titre du composant conservé, portrait synthétique chargé et grille sans débordement. Les captures n’affichent que le portrait synthétique. |
| Secours | Le lecteur historique rejette le nouveau catalogue. Le montage connecté compatible bascule en lecture seule sur le même état, refuse les mutations, continue de servir les documents historiques et ne republie pas une fiche masquée. |
| Restauration logique | Catalogue, objets, comptes, profils, sessions, journal et cloisonnement des rôles identiques entre la base de test et sa restauration jetable. |

## Compatibilité du retour arrière

La preuve antérieure utilisait le montage archivé de `c4cc8a2`. Ce montage et sa SPA ne constituent plus une cible de retour complète après activation de la gestion de l’équipe. Le lecteur strict ne comprend pas les nouveaux champs du catalogue et le frontend historique peut afficher l’ancienne équipe. Maintenir les données les plus récentes et réutiliser un binaire compatible monté en lecture seule. La partie statique connectée doit conserver le marqueur de consultation dynamique et exclure les anciennes photographies publiques. Le scénario vérifie cette stratégie sur le banc jetable. Le déploiement effectif d’un artefact de secours compatible reste à qualifier.

Avant bascule distante, démontrer que l’ancien déploiement et ses alias sont inaccessibles selon la procédure existante. Contrôler également le CDN et les éventuelles URL publiques précédentes. Un blocage du nouvel accès ne retire pas les octets déjà copiés ou téléchargés. Une ancienne copie du catalogue risque de réintroduire des fiches retirées et d’annuler les publications, les modifications et les révocations intervenues depuis sa création. [Qualification technique du retour](QUALIFICATION-RETOUR-BACKEND.md)

## États restant à qualifier avant production

- Montage de la Preview protégée, disponibilité et durée de rétention des sources fournisseur de la Maintenance, profils et isolation de l’environnement.
- Intégration du package de déploiement, disponibilité du pilote strict, taille et vérification de l’artefact serveur complet.
- Accès réels au Blob privé, stockage des originaux et dérivés, révocation, expulsion du CDN et comportement lors d’un transfert interrompu.
- Déploiement d’un secours compatible, gel des anciennes instances et preuve de restauration fournisseur conservant masquages, retraits, droits et sessions révoquées.
- Restitution du stockage et sauvegarde des portraits après connexion des fournisseurs. Validation des réserves réglementaires ou opérationnelles du lot Maintenance avant toute activation de purge ou envoi réel.

## Résultats

Le premier rejeu a construit et vérifié la variante statique connectée. Le scénario conjoint a échoué dès l’initialisation `INTENTION_INVALIDE`, avant les essais navigateur. Deux portraits historiques dépassaient le plafond de la route d’import courant. Le test du gel et du drainage sur la même fixture a réussi. Le lanceur a interrompu la campagne avant la copie logique, conformément à son critère d’arrêt.

Après correction du plafond réservé à l’initialisation locale, le deuxième rejeu a atteint la création du profil synthétique et la lecture du WebP contrôlé. Les huit fiches ont été reprises fidèlement. Le contrôle des permissions, le rejet CSRF et le rejeu de la clé de création ont réussi. L’assertion sur le compteur `photosEquipe` a interrompu ce rejeu, alors que le rapport Maintenance ne projetait pas encore ce champ.

Le troisième rejeu a exécuté les scénarios HTTP jusqu’au secours en lecture seule et produit les deux captures Chrome. Leur inspection confirme le titre, la carte et la forme ovale du portrait. Une barre de défilement horizontale apparaît à 390 px lorsque le pied de page commun dépasse la largeur utilisable. Le build public historique reproduit cet écart à la même largeur (viewport de 390 px, largeur utilisable de 375 px et pied de page de 390 px), tandis que la grille reste dans la zone utile. Firefox a refusé la commande BiDi de redimensionnement sur la page de démarrage. Régler la taille au lancement headless donnait 1280 et 500 px au lieu de 1440 et 390 px. Le redimensionnement après ouverture d’une page HTTP locale a confirmé les deux largeurs exactes. Le banc applique désormais cet ordre.

La projection Maintenance reprend désormais le volume réservé aux photographies d’équipe. Le lot B n’a ajouté aucune dépendance au site pour ce calcul et ne modifie pas les écrans Maintenance. Les six tests ciblés du service d’équipe, du rapport et de son accès Admin+ passent.

```powershell
node --test tests/integration/maintenance-admin-plus-http.test.mjs tests/integration/alertes-maintenance.test.mjs tests/documents/equipe.test.mjs
```

Le quatrième rejeu complet passe avec **7 tests réussis sur 7** pour le scénario d’intégration et le gel. Le montage réel HTTP associé à PostgreSQL démontre le delta exact des tailles des deux fichiers (original PNG et dérivé WebP) après connexion Admin+ avec TOTP. Les quatre contrôles Chrome et Firefox à 1440 et 390 px ont réussi. L’inspection visuelle confirme la lisibilité et la conservation de la grille, de la carte et du cadrage ovale. La lecture après bascule refuse les écritures et préserve le masquage, les neuf PDF octet pour octet et l’ensemble du catalogue. La comparaison de la restauration logique PostgreSQL passe pour le catalogue, les objets, les comptes, les profils, les sessions, le journal et les permissions contrôlées. Les **2 tests PostgreSQL d’alertes techniques et de notifications** passent ensuite avec le transport fictif existant.

[Chrome 1440 px](</C:/Users/Elden/AppData/Local/Temp/fr-source-secours-eb60dad15b514756b27d3476cf540178/captures-integration/chrome-integration-equipe-1440.png>) · [Chrome 390 px](</C:/Users/Elden/AppData/Local/Temp/fr-source-secours-eb60dad15b514756b27d3476cf540178/captures-integration/chrome-integration-equipe-390.png>) · [Firefox 1440 px](</C:/Users/Elden/AppData/Local/Temp/fr-source-secours-eb60dad15b514756b27d3476cf540178/captures-integration/firefox-integration-equipe-1440.png>) · [Firefox 390 px](</C:/Users/Elden/AppData/Local/Temp/fr-source-secours-eb60dad15b514756b27d3476cf540178/captures-integration/firefox-integration-equipe-390.png>)

Cette campagne valide le lot Équipe avec le contrat de rapport Maintenance déjà présent. La finition graphique, les futures configurations d’alertes et les raccordements fournisseurs du lot Maintenance Admin+ sortent du périmètre démontré par ce rejeu. Il restera à rejouer les contrôles concernés sur les deux lots complets assemblés.

## Rejeu avec la Maintenance Admin+ et le retour de recette Équipe

Le même conteneur PostgreSQL jetable a reçu la migration additive 008 avant le scénario intégré. Le test ouvre un catalogue contenant les documents existants mais sans fiches Équipe, reproduit le 503, applique la même initialisation que celle prévue pour la recette persistante et contrôle un second lancement sans modification. Les comparaisons portent sur les documents existants, les huit fiches exactes, l’ordre, et les photos d’origine et WebP.

Le banc vérifie le refus d’accès Direction/Responsable aux paramètres Maintenance, la protection de l’origine, la mise à jour concurrente de la configuration, le relevé d’inventaire, la confirmation et la résolution d’incidents, et l’absence d’envoi de l’e-mail de test. Il vérifie la copie indépendante des fichiers référencés, y compris les portraits masqués. La copie logique PostgreSQL compare aussi les deux nouvelles tables de Maintenance, les états du catalogue et des objets, le journal et les sessions. Le secours connecté reste en lecture seule et les neuf PDF historiques sont comparés octet pour octet. La fenêtre distante obligatoire reste à qualifier.

Commande de rejeu depuis le worktree candidat, sur le seul PostgreSQL jetable créé par le lanceur.

```powershell
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -IntegrationEquipe
```

La qualification de la reprise du candidat persistant n’inclut aucune écriture sur le volume de Marie. La valeur de retour réelle observée sur son serveur local est `EQUIPE_NON_INITIALISEE`. L’activation sur ce volume et la recette manuelle restent à autoriser et à exécuter séparément.

Le dernier rejeu PostgreSQL rapporte **9 tests et sous-tests réussis sur 9** puis **2 contrôles d’alertes et de notifications réussis sur 2** avec transport fictif. La copie logique inclut les deux nouvelles tables de Maintenance et les permissions contrôlées. Les quatre captures Chrome et Firefox du parcours Équipe sur la pile réelle sont disponibles dans le [dossier du banc final](</C:/Users/Elden/AppData/Local/Temp/fr-source-secours-4bbdad854d56488db8b42a97a82ac930/captures-integration>).

## Rejeu après reprise locale

Les tests navigateur hors volume persistant passent 14/14. Le build public, les neuf PDF historiques, le lint et le contrôle de différences passent. La suite de 260 tests rapporte 253 succès et sept échecs au prévol historique des lanceurs Neon B. Les verrous et empreintes des lanceurs concordent. Les fichiers de qualification de l’outil strict dans le dossier temporaire, dont le manifeste et le module postgres@4.3.0, sont absents. Aucune connexion ni qualification distante n’a été tentée. Ces échecs empêchent de déclarer la suite entièrement verte sur cette session. Le blocage de l’artefact complet Preview reste ouvert.
