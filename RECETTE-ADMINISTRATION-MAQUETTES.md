# Recette des maquettes d’administration

Candidat local uniquement. Les comptes, menus, dates et chiffres dessinés sont des exemples. La charte exploite le logo du site, le crème, le bleu, le corail, Quicksand et Lato. Le footer existant est réutilisé. Les captures Chrome sont produites avec des comptes et des données de qualification dans `D:/Marie/FamillesRurales-reprise-locale/maquettes-candidat-1214`.

| Référence | Correspondance et preuve actuelle | À valider vue par vue |
| --- | --- | --- |
| 1 — Tableau de bord | Sections d’état Admin+, publications et actions rapides. Les contrôles disponibles sont affichés, aucune disponibilité fournisseur n’est simulée. Capture `admin-plus-tableau-de-bord-1440.png`. | Densité au clavier, mobile, zoom et lisibilité des états. |
| 2 — Restauration | Cadre graphique commun autour des cartes à visuels réels, calendrier et actions actuelles. Captures Direction et Responsable restauration. | Comparer en recette le rendu centré provisoire aux attentes de la maquette 3. Le panneau latéral de la référence 2 reste une variante de repli. |
| 3 — Modification d’un visuel | Le parcours existant garde brouillon, aperçu, programmation et historique. | La modale centrée de la référence 3 est montée provisoirement. Vérifier la fermeture clavier et le blocage pendant une mutation ou une réponse incertaine. |
| 4 et 4.1 — Centre de loisirs | Panneaux horizontaux repliables de la variante 4.1. | Valider leur densité et l’accès aux actions pour un espace avec plusieurs visuels. L’intégration du récapitulatif latéral reste à décider. |
| 5 — Visuels multiples | Préparations persistantes, ordre clavier et séparation des annexes suivent le flux existant. | Préparer la disposition à deux colonnes après décision sur le Centre de loisirs et contrôler la fermeture pendant une opération en cours. |
| 6 — Nouvel espace | Le raccourci de création ouvre une modale utilisant les champs de rubrique déjà autorisés, avec ordre initial, dates et visibilité. | Vérifier l’aperçu d’un espace vide et le parcours d’association des visuels. L’import en une seule opération avec la création reste à arbitrer. |
| 7 — Documents administratifs | Quatre blocs, source partagée, titre effectivement publié et alias conservés. Une modification de brouillon laisse le titre public intact. Capture `admin-documents-admin-1440.png`. | Comparer la modale d’édition au parcours actuel avec aperçu, historique et règles d’emplacement, sans ajouter de tri. |
| 8 — Corbeille | Recherche, filtres document/visuel, durée de sept jours et actions ciblées selon les droits. | Tester un état renseigné, la restauration et l’échéance. Les actions par lot et leurs règles d’échec partiel restent à définir avant implémentation. |
| 9 — Utilisateurs | Tableau filtrable par identifiant, nom et statut, rôle lorsque pertinent, avec actions contrôlées par l’API. Capture `direction-utilisateurs-1440.png`. | Vérifier le nombre de comptes réels et les libellés, sur Admin+ puis Direction. Aucune dernière connexion fictive affichée. |
| 10 — Création d’utilisateur | Modale native accessible, champs existants, choix de rôles selon les droits, activation à usage unique et 48 h. Chrome a rejoué l’erreur de réauthentification puis la reprise avec le formulaire intact. Capture `direction-ajouter-utilisateur-1440.png`. | Tester sortie clavier et confirmer les textes d’aide et l’ergonomie de remise séparée du lien et du code. |
| 10.1 — Modification | Modale de modification du profil dans le contrat actuel. Le serveur protège la révision, le rôle et la révocation. | La modification du nom ou de l’identifiant et la réactivation ne sont pas des mutations proposées par l’API actuelle. Définir leur contrat d’audit et de sécurité avant d’ajouter ces contrôles. |
| Planche complémentaire — Comptes | Mesures distinctes pour le renouvellement d’une activation et la récupération d’un compte actif, qui a son propre délai. Désactivation confirmée. | Capturer les variantes avec une fixture réelle de chaque état et valider leurs textes. |

La maintenance Admin+ réunit l’état technique, les mises à jour, les sauvegardes, le stockage, les alertes et les actions recommandées. Elle utilise des données expurgées d’une route lisible par Admin+ uniquement après le TOTP. L’actualisation relit l’API et le catalogue et l’export JSON contient seulement les mesures et recommandations définies. Les disponibilités Neon, Blob et du site restent non vérifiées en l’absence de contrôle dédié. Capture `admin-plus-maintenance-1440.png`.

Les parcours Chrome ont contrôlé la présentation et la navigation aux largeurs de 1440, 820 et 390 px. Le scénario de composition vérifie le menu, un PDF de deux pages distinctes, une image et une annexe DOCX, avec aperçu privé puis publication et retrait. Firefox a contrôlé les quatre pages publiques et les seize liens sur la base persistante. Le zoom natif à 200 % reste dans la recette manuelle.

Ordre de recette. Commencer avec Admin+, une vue à la fois, puis vérifier Direction et Responsable restauration sur la même base. Pour chaque évolution, reprendre la capture réelle, tester les actions autorisées, les refus, le clavier et le mobile, puis contrôler le site public. Les interfaces complémentaires Connexion, Activation, Récupération, Notifications et Paramètres gardent leur fonctionnement et seront validées dans le même ordre. Le rôle Bénévole reste hors périmètre.

## Finalisation Admin+ — passage ciblé du 15 décembre 2026

| Profil et page | Action de reprise | Attendu |
| --- | --- | --- |
| Admin+ · Restauration | Importer un vrai tableau d’allergènes ou un menu récent, vérifier le titre proposé, l’aperçu puis le visuel public agrandi | Le titre fixe, les bordures et les proportions restent historiques. Examiner les petits caractères, les cases, les couleurs et les symboles sur ordinateur et téléphone. |
| Admin+ · Fermetures | Programmer un nouveau visuel, modifier la programmation, attendre la prise d’effet puis l’expiration et consulter la cloche | Un seul carrousel dans la section historique, une seule notification par événement, aucune rubrique publique vide après expiration. |
| Direction · Centre de loisirs | Publier un formulaire d’inscription PDF puis créer un espace temporaire avec une image et une annexe. Changer sa position puis le masquer | Le PDF prolonge la liste des liens d’inscription existante. L’image utilise le carrousel historique. Le coupon existant reste à sa place. L’espace masqué disparaît publiquement et conserve son document. |
| Direction · Documents administratifs | Depuis Périscolaire, remplacer un PDF partagé dans le banc de recette et télécharger le lien sur les trois pages concernées | Les libellés, emplacements et URL historiques restent identiques. Les trois liens servent le même nouveau fichier. La version antérieure reste récupérable selon la politique existante. |
| Admin+ puis Direction · Corbeille et comptes | Utiliser un document ordinaire unique et un compte restauration invité de test. Vérifier la confirmation de suppression et la réémission du code | Une confirmation suffit pour le document ordinaire. L’invitation reste à huit chiffres, 48 h et à usage unique. La récupération d’un compte actif garde la preuve renforcée. |
| Responsable restauration · Restauration | Ouvrir un menu existant par son crayon et vérifier la destination, le titre et les actions | La destination est fixée. Les accès au Centre de loisirs et à la suppression définitive sont refusés. |
| Admin+ · Tableau de bord et maintenance | Ouvrir un filtre court, lire les dernières activités, vérifier la cloche puis ouvrir Maintenance | Les blocs ne s’étirent pas, l’activité reste compréhensible, les quatre services sont identifiables et les valeurs non mesurées restent indiquées comme telles. |

Les contrôles locaux réussis ne remplacent pas la validation métier de ces parcours. La persistance des lectures de notifications et leur déduplication sont couvertes par les tests serveur. Le contrôle automatique à 30 secondes et l’ergonomie du panneau sont à observer sur votre propre séquence de programmation. Le zoom natif à 200 % est vérifié sous Chrome. Sous Firefox, les tailles ordinateur, tablette et mobile ont été éprouvées, avec les liens historiques et le retour du focus.

Les fichiers de référence publique sont issus d’une archive jetable de `main` à `e81cfd7`. Chrome a comparé huit routes, leurs textes principaux et leur footer, leurs titres, liens, images et dimensions naturelles, puis contrôlé les agrandissements publics, téléchargé les seize liens historiques et comparé les neuf fichiers. Le remplacement d’un document partagé a été téléchargé sous la même URL depuis les trois pages du banc. Les preuves visuelles locales se trouvent dans `%TEMP%\fr-recette-admin-finalisation`.


### Relevé technique de la finalisation

- Suite de référence préservée avec deux ajouts sur le titre et sur la reprogrammation avec conservation privée du nom original. Bilan de la suite générale, 222 réussites et zéro échec. La corbeille vérifie la confirmation et la répétition de la même demande. La vérification locale des empreintes reste bloquante en cas d’écart.
- Les quatre scénarios PostgreSQL 18 jetables réussissent. Les parcours activent et réémettent une invitation restauration avec une session valide, refusent la récupération d’un compte actif lorsque la preuve n’est plus assez récente, puis l’autorisent avec preuve valide. Les deux dialectes passent. Le parcours de composition Chrome réussit avec deux PDF, une image, une annexe PDF et une annexe DOCX.
- La fermeture synthétique reste lisible et agrandissable à partir d’un WebP de 960 × 694, 2 280 octets, pour un PDF original de 595 octets. Sur un quadrillage synthétique de 640 × 360, le JPEG passe de 15 398 à 10 084 octets et le PNG de 6 709 à 124 octets, dimensions préservées. Ces tailles ne préjugent pas du résultat sur un vrai tableau d’allergènes.
- Commandes de base rejouées avec `npm.cmd run lint`, `npm.cmd run build`, `node scripts/recette/verifier-build.mjs` et `node --test --test-reporter=spec`. Les fichiers `verification-corrections-1-navigateurs.mjs`, `verification-reference-publique.mjs`, `verification-composition-reelle-chrome.mjs` et `verification-activation-postgres.mjs` sont exécutés explicitement dans leurs bancs isolés.

Fichiers intervenus dans cette passe, en plus du travail local précédent conservé.

| Zone | Fichiers |
| --- | --- |
| Suivi et règle permanente | `AGENTS.md`, `ROADMAP.md`, `RECETTE-ADMINISTRATION-MAQUETTES.md` |
| Session, comptes et qualification | `server/auth/comptes.js`, `server/auth/documentaire.js`, `scripts/recette/lancer-auth-neon-b.ps1` |
| Catalogue et publication | Dans `server/documents` · `actions-http.js`, `catalogue.js`, `composer-dossier.js`, `depot.js`, `montage.js`, `operations.js`, `referentiel.js` |
| Administration | `Administration.jsx`, `GestionDocumentaire.jsx`, `MaintenanceAdmin.jsx`, `maquettes-administration.css`. Dans `src/admin/documents` · `Corbeille.jsx`, `ContenusPage.jsx`, `EditeurDocuments.jsx`, `LignesDocuments.jsx`, `clientDocuments.js`, `titreImport.js` |
| Projection publique | `CardDocument.jsx`, `ProjectionsCatalogue.jsx`, `imagesPublication.js`. Pages `AccueilDeLoisirs.jsx`, `RestaurantScolaire.jsx`, `index.jsx` |
| Qualification locale | Dans `tests/integration` · `depot-pdf-local.mjs`, `liaison-session.test.mjs`, `suppression-ordinaire-http.test.mjs`, `recette-corrections-1.test.mjs`, `navigateur-local.mjs`, `verification-activation-postgres.mjs`, `verification-corrections-1-navigateurs.mjs`, `verification-reference-publique.mjs` |


Les largeurs et hauteurs affichées des images publiques correspondent aussi à la référence dans le passage Chrome. La touche Tab maintient le focus dans la modale sous Chrome et Firefox. Dans le parcours du Centre, un nouveau PDF d’inscription complétant la carte historique a été téléchargé en `application/pdf` et comparé à l’octet près à l’envoi. Le visuel temporaire et l’espace personnalisé restent affichés par leurs carrousels distincts.


## Correctif obligatoire — comptes ordinaires

| Opération | Parcours attendu avec une session valide dont la preuve n’est plus récente |
| --- | --- |
| Créer un compte Direction ou Responsable restauration | Formulaire d’invitation, puis remise du lien et du code. La création Direction reste réservée à Admin+. |
| Modifier le nom | Saisir et enregistrer le nouveau nom. La session du titulaire reste valide. |
| Changer le profil autorisé | Confirmer le profil proposé. Les anciennes sessions du titulaire sont révoquées. |
| Réinitialiser les accès d’un compte actif | Confirmer la réinitialisation. Le compte attend l’activation et le nouveau code est valable 48 heures. L’ancien mot de passe et les anciennes sessions sont inutilisables. |
| Réémettre un code | Confirmer et utiliser la nouvelle remise. Le précédent code cesse d’être valable. |
| Désactiver puis réactiver | Confirmer chaque action. La désactivation révoque les sessions. La réactivation donne un nouveau code et demande au titulaire de choisir un mot de passe. |
| Supprimer définitivement un document ordinaire | Confirmer l’action dans la corbeille et vérifier le retrait. Une session expirée est refusée. |

Le scénario local couvre les formulaires et confirmations Chrome et Firefox sur PostgreSQL 18 jetable. Les tests de preuve renforcée indépendants conservent le refus d’un code manquant, le refus du rejeu et les refus sur session révoquée ou expirée. Les tests d’intégration qui attendaient une preuve fraîche pour les invitations vérifient désormais la décision métier autorisée. [Démarrer le candidat](DEMARRER-RECETTE-LOCALE.md)

Résultat local du correctif. La suite de référence compte 222 réussites et zéro échec. Les deux parcours navigateur passent sur PostgreSQL 18 jetable. Ils vieillissent la preuve TOTP Admin+ à 19 minutes puis vérifient les modales, les comptes Direction et restauration, le nom, les refus de droits, l’expiration, les révocations et la réactivation. Les quatre contrôles PostgreSQL d’activation passent, y compris les deux dialectes, le rejeu, la rotation et le plafond des tentatives. Le lint, le build et le contrôle CMD des empreintes réussissent. Les captures `chrome-confirmation-reset-direction.png` et `firefox-confirmation-reset-direction.png` se trouvent dans `%TEMP%\fr-comptes-ordinaires` et présentent la confirmation avant émission du code.

## Finalisation des autres espaces — compte rendu de recette locale

### Objectif et périmètre

Finaliser les retouches des documents administratifs, utilisateurs, tableau de bord, corbeille et notifications à partir de `c4cc8a2`. La recette manuelle antérieure a validé la présentation générale, la création et l’activation d’un utilisateur et la suppression définitive dans la corbeille. Les contrôles ci-dessous sont automatisés et la recette manuelle de la version corrigée reste à effectuer.

### Actions et décisions

1. Vérification du dépôt et des changements déjà présents, puis lecture des composants, projections serveur et tests existants.
2. Mutualisation du champ de mot de passe à visibilité indépendante dans la connexion, l’activation ou réinitialisation par invitation, le changement de mot de passe et la confirmation d’identité. Retour du focus après fermeture. Les contrats d’authentification, les politiques et la journalisation restent tels qu’ils existaient.
3. Affichage des seules notifications non lues avec retrait après confirmation serveur. La lecture en masse procède par lots de 32, conforme à l’API existante, et applique les lots déjà confirmés si un lot ultérieur échoue. Une réponse de rafraîchissement antérieure au dernier acquittement est ignorée. La notification d’un document indisponible peut être acquittée en restant dans le panneau. Le lien vers les incidents de Maintenance reste indépendant.
4. Passage de la corbeille à la confirmation commune, bouton définitif corail, bouton de restauration bleu et formulations selon l’échéance calculée par le serveur. Le changement de présentation utilise les règles existantes de droits, de restauration et de purge.
5. Rafraîchissement de la liste des documents du tableau de bord à la réactivation de l’onglet et toutes les 30 secondes tant qu’il est visible. Cette actualisation n’ajoute aucune lecture périodique du journal ou de l’espace de stockage. Le statut principal reste unique et les regroupements et actions rapides utilisent les droits existants.
6. Rejeu des vérifications sur fixtures en mémoire et bases PostgreSQL jetables. Report des observations de Maintenance et maintien des qualifications préproduction dans la feuille de route.

### Fichiers de cette intervention

- `src/admin/ChampMotDePasse.jsx`, `src/admin/champ-mot-de-passe.css` et `src/components/partials/Icone.jsx` fournissent le champ commun et ses icônes SVG.
- `src/admin/Connexion.jsx`, `src/admin/connexion.css`, `src/admin/ActivationInvitation.jsx`, `src/admin/ConfirmationIdentite.jsx` et `src/admin/ModifierMotDePasse.jsx` intègrent le champ dans les formulaires. Le dernier fichier était déjà présent localement.
- `src/admin/GestionDocumentaire.jsx`, `src/admin/CadreAdministration.jsx` et `src/admin/AlertesMetier.jsx` gèrent les lectures, le tableau de bord actualisé et le focus à la fermeture.
- `src/admin/ConfirmationGestion.jsx`, `src/admin/documents/Corbeille.jsx`, `src/admin/documents/etatDocuments.js`, `src/admin/maquettes-administration.css` et `server/documents/montage.js` portent la confirmation et les délais de corbeille.
- `tests/integration/navigateur-local.mjs`, `tests/integration/recette-corrections-1.test.mjs`, `tests/integration/verification-annulation-postgres-navigateurs.mjs`, `tests/integration/verification-connexion-navigateurs.mjs` et `tests/integration/verification-finition-administration-navigateurs.mjs` couvrent les retouches.
- `ROADMAP.md` et le présent compte rendu assurent le suivi. Aucune suppression de fichier et aucun changement de dépendance.

### Vérifications automatisées

| Périmètre | Attendu | Résultat |
| --- | --- | --- |
| Référence Node | Conserver les 243 cas et ajouter les contrôles du délai de corbeille et du libellé de publication immédiate | 245 réussis, aucun saut ni échec |
| Documents administratifs | Un PDF partagé propagé sur trois pages, coupon indépendant, associations protégées, octets et liens historiques conformes | Réussis dans la référence Node et dans les scénarios documentaires de navigateur |
| Navigateurs et échéances du tableau de bord | Connexion/TOTP, visibilité indépendante, activation, reprise des lectures, état vide, affichage aux largeurs de 1440, 768 et 390 px, passage du menu programmé à publié puis expiré | 7 réussis dans le rejeu final |
| Corbeille dans Chrome et Firefox | Couleurs distinctes, moins d’une journée, confirmation commune et annulation par Échap | 2 réussis sur le build final |
| Parcours documentaires additionnels | Actions de cartes, restauration, prévisualisation, affichage Admin+ et liens historiques | 8 réussis dans la première suite navigateur. Les quatre cas d’authentification de cette suite ont été rejoués dans la suite finale |
| Deux scripts documentaires PostgreSQL | Annulation, programmation, expiration, lecture individuelle et lecture en masse, ordre, persistance, restauration et conservation des documents partagés | 5 scénarios réussis. Le scénario de comptes regroupé dans cette commande a nécessité une fixture dédiée |
| Comptes dans Chrome et Firefox sur PostgreSQL | Gestion ordinaire nom/rôle/accès avec une preuve ancienne, invitation, réactivation, révocation et refus hors droits | Les 2 navigateurs ont réussi dans la fixture dédiée |
| Activation PostgreSQL | Huit chiffres, 48 h, usage unique et concurrence, parcours par les deux adaptateurs de test | 4 réussis lors du rejeu avec le dialecte candidat activé |
| Site public dans Chrome et Firefox | Huit routes, seize liens historiques et neuf PDF de référence conformes au build local de `6a76baa` | Deux passages réussis sur le build final |
| Lint, build et `git diff --check` | Sortie zéro | Réussis |

### Échecs intermédiaires et corrections

- Une première application textuelle a échoué avant modification à cause des fins de ligne CRLF. Le rejeu a normalisé les fins de ligne des seuls fichiers concernés. L’écriture du test PostgreSQL a aussi échoué une fois à l’analyse de ses guillemets, corrigés avant la vérification de syntaxe.
- Le premier passage de la suite Node a donné 244 réussites sur 245. L’assertion recherchait une apostrophe droite alors que le texte choisi utilise l’apostrophe typographique. Après alignement de l’attendu, la suite a donné 245 sur 245.
- Firefox a transmis les événements clavier du champ de mot de passe sans produire de clic. Le composant traite explicitement Espace et Entrée et neutralise l’action native de ces touches, une seule bascule par pression. Le retour de focus dans la modale de changement de mot de passe est intervenu après fermeture du dialogue pour éviter le blocage par l’arrière-plan inerte.
- Le premier test d’expiration du tableau de bord supposait une seule échéance. Le catalogue synthétique en contenait deux à la même borne. L’inspection HTTP a confirmé le statut du menu de contrôle. Le nouveau contrôle vérifie que le compteur augmente et que le menu passe effectivement de la liste En cours à la liste Expirées.
- La première exécution groupée PostgreSQL a réussi les cinq cas documentaires. Le scénario comptes a échoué avec la relation `recette_locale.configuration` absente de la fixture. La table et ses valeurs exclusivement synthétiques ont été préparées dans un conteneur séparé. Le premier passage activation avait volontairement sauté le dialecte candidat par défaut. Un rejeu explicite avec `FR_DIALECTE_POSTGRES_JS_LOCAL=1` a couvert les quatre tests.

### Commandes de vérification

Commandes exécutées dans `D:\Marie\FamillesRurales-candidat-consolide` avec PowerShell. Les commandes de lecture et les diagnostics Git ont également vérifié les instructions locales, la branche, les différences existantes et l’index. Les requêtes des scripts navigateur sont des requêtes HTTP en boucle locale. Les scripts PostgreSQL utilisent une image Docker déjà locale en mode `--pull=never`, un montage en mémoire, des liaisons `127.0.0.1` et des valeurs de connexion générées. Aucun secret n’est reproduit.

**Contrôles de référence et build final**

```powershell
npm.cmd run lint
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-admin-final-validation-20261219'
git -c core.safecrlf=false diff --check
```

**Recette PostgreSQL documentaire**

```powershell
$frImage = 'sha256:b13c09fd6715320d084ad6f6f91373d07129f4678d3776b63291f1354a838be3'
if ($env:DOCKER_HOST -or (docker context inspect --format '{{.Endpoints.docker.Host}}') -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') { throw 'Contexte Docker non local' }
$frNom = 'fr-cloture-loisirs-' + [guid]::NewGuid().ToString('N').Substring(0,12)
$frAdmin = [guid]::NewGuid().ToString('N')
$env:POSTGRES_PASSWORD = $frAdmin
$frId = docker run --detach --rm --pull=never --name $frNom --label 'fr.fixture=cloture-loisirs-jetable' --publish '127.0.0.1::5432' --tmpfs '/var/lib/postgresql:rw,size=512m' --env POSTGRES_PASSWORD $frImage
if ($LASTEXITCODE -ne 0) { throw 'Échec de création de la fixture' }
$frInspect = @(docker inspect $frId | ConvertFrom-Json)[0]
if ($frInspect.Name.TrimStart('/') -cne $frNom -or $frInspect.Config.Labels.'fr.fixture' -cne 'cloture-loisirs-jetable' -or $frInspect.Image -cne $frImage -or $frInspect.HostConfig.Tmpfs.'/var/lib/postgresql' -cne 'rw,size=512m') { throw 'Identité inattendue' }
try {
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
$frService = [guid]::NewGuid().ToString('N')
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$frLien = docker port $frId 5432/tcp
if ($frLien -notmatch '^127\.0\.0\.1:(\d+)$' -or $Matches[1] -eq '59002') { throw 'Liaison PostgreSQL inattendue' }
$env:FR_PREPARATIONS_PG_PORT = $Matches[1]
$env:FR_PG_AUDIT_LOCAL_FIXTURE = $frAdmin
$env:FR_PREPARATIONS_PG_FIXTURE = $frService
$frPret = $false
for ($frEssai = 0; $frEssai -lt 30 -and -not $frPret; $frEssai++) {
  docker exec $frId pg_isready -q -h 127.0.0.1 -U postgres
  $frPret = $LASTEXITCODE -eq 0
  if (-not $frPret) { Start-Sleep -Seconds 1 }
}
if (-not $frPret) { throw 'PostgreSQL jetable indisponible' }
function SqlCloture([string]$frRole, [string]$frSql, [string]$frBase = 'neondb') {
  $frSql | docker exec -i $frId psql -X -v ON_ERROR_STOP=1 -At -U $frRole -d $frBase | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Échec SQL sur la fixture jetable' }
}
SqlCloture postgres 'CREATE ROLE neondb_owner LOGIN CREATEROLE;' postgres
docker exec $frId createdb -U postgres -O neondb_owner neondb
if ($LASTEXITCODE -ne 0) { throw 'Base jetable non créée' }
$frAttestation = "SET fr.neon_b_projet_atteste='odd-king-71032936';" + [Environment]::NewLine
SqlCloture neondb_owner ($frAttestation + (Get-Content -Raw -LiteralPath 'db/propositions/neon-b-amorcage.sql'))
$frMigrations = @('001_app_auth.sql','002_app_auth_integrite.sql','003_app_auth_securite.sql','004_preparations_documentaires.sql','005_codes_activation.sql','006_preuve_reauthentification.sql','007_alertes_techniques.sql')
foreach ($frMigration in $frMigrations) {
  if ($frMigration -eq '004_preparations_documentaires.sql') {
    SqlCloture neondb_owner ($frAttestation + (Get-Content -Raw -LiteralPath 'db/propositions/neon-b-schemas-qualification.sql'))
  }
  SqlCloture fr_recette_migration (Get-Content -Raw -LiteralPath ("db/migrations/" + $frMigration))
}
SqlCloture postgres "ALTER ROLE fr_recette_service PASSWORD '$frService'; ALTER ROLE fr_recette_preparation PASSWORD '$frService'; CREATE SCHEMA recette_locale AUTHORIZATION postgres; REVOKE ALL ON SCHEMA recette_locale FROM PUBLIC;"
$env:FR_CHROME_LOCAL = 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL = 'C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST = 'C:/Users/Elden/AppData/Local/Temp/fr-admin-final-7f37c7a1693d4e74bc88beb12936a895'
$env:FR_CAPTURES_AUTH = Join-Path $env:TEMP ('fr-cloture-loisirs-captures-' + $frNom)
New-Item -ItemType Directory -Force -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output "Conteneur jetable $frNom $frId, liaison $frLien, captures $env:FR_CAPTURES_AUTH"
  node --test --test-concurrency=1 tests/integration/verification-annulation-postgres-navigateurs.mjs tests/integration/verification-fin-recette-navigateurs.mjs tests/integration/verification-comptes-ordinaires-navigateurs.mjs
  $frCode = $LASTEXITCODE
} finally {
  if ((@(docker inspect $frId | ConvertFrom-Json)[0]).Config.Labels.'fr.fixture' -ceq 'cloture-loisirs-jetable') {
    docker stop --time 2 $frId | Out-Null
  }
}
exit $frCode
```

**Scénarios PostgreSQL dédiés**

La préparation des comptes reprend le bloc précédent avec le préfixe `fr-admin-comptes-`, le libellé `cloture-admin-comptes-jetable` et les commandes suivantes ajoutées après la création du schéma. L’activation utilise une fixture séparée avec le préfixe `fr-admin-activation-` et le libellé `cloture-admin-activation-jetable`.

```powershell
$frSyntheticSql = "CREATE TABLE recette_locale.configuration (singleton boolean PRIMARY KEY, auth text NOT NULL, limites text NOT NULL, activation text NOT NULL); INSERT INTO recette_locale.configuration SELECT true, encode(gen_random_bytes(32),'hex'), encode(gen_random_bytes(32),'hex'), encode(gen_random_bytes(32),'hex');"
$frSyntheticSql = $frSyntheticSql.Replace("gen_random_bytes(32)", "decode(md5(random()::text) || md5(random()::text), 'hex')")
SqlCloture postgres $frSyntheticSql
  node --test --test-concurrency=1 tests/integration/verification-comptes-ordinaires-navigateurs.mjs
$env:FR_DIALECTE_POSTGRES_JS_LOCAL = '1'
node --test --test-concurrency=1 tests/integration/verification-activation-postgres.mjs
```

**Rejeu navigateur final**

```powershell
node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-admin-final-validation-clavier-20261219'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$env:FR_CHROME_LOCAL='C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL='C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST='C:/Users/Elden/AppData/Local/Temp/fr-admin-final-validation-clavier-20261219'
$env:FR_CAPTURES_AUTH=Join-Path $env:TEMP ('fr-admin-captures-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output $env:FR_CAPTURES_AUTH
# Le lanceur testé utilise histoire() avec memoryAdapter et portMemoire ; il ne reçoit ni fixtureAuth ni ouvrirCatalogue.
# Exclure les variables héritées qui pourraient désigner PostgreSQL, Neon ou Blob.
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=1 tests/integration/verification-connexion-navigateurs.mjs tests/integration/verification-finition-administration-navigateurs.mjs
```

**Corbeille et référence publique**

```powershell
$env:FR_CHROME_LOCAL='C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL='C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST='C:/Users/Elden/AppData/Local/Temp/fr-admin-final-validation-clavier-20261219'
$env:FR_CAPTURES_AUTH=Join-Path $env:TEMP ('fr-admin-captures-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output $env:FR_CAPTURES_AUTH
# Le lanceur testé utilise histoire() avec memoryAdapter et portMemoire ; il ne reçoit ni fixtureAuth ni ouvrirCatalogue.
# Exclure les variables héritées qui pourraient désigner PostgreSQL, Neon ou Blob.
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-name-pattern 'distingue les actions de la corbeille' tests/integration/verification-finition-administration-navigateurs.mjs

$env:FR_CHROME_LOCAL='C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL='C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST='C:/Users/Elden/AppData/Local/Temp/fr-admin-final-validation-clavier-20261219'
$env:FR_CAPTURES_AUTH=Join-Path $env:TEMP ('fr-loisirs-cloture-visuel-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output $env:FR_CAPTURES_AUTH
$env:FR_REFERENCE_PUBLIQUE='C:/Users/Elden/AppData/Local/Temp/fr-reference-6a76baa-f9ef32bbc2be4c6ba3d55c42d8e57a23/source/dist'
$env:FR_TELECHARGEMENTS=Join-Path $env:TEMP ('fr-cloture-pdf-'+[guid]::NewGuid().ToString('N'))
foreach ($frMoteur in @('chrome','firefox')) {
  $env:FR_MOTEUR_PUBLIC=$frMoteur
  node --test tests/integration/verification-reference-publique.mjs
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
```

**Contrôles d’intégrité**

```powershell
git rev-parse HEAD main develop
git diff --name-only -- src/assets/menu src/admin/MaintenanceAdmin.jsx src/admin/maintenance.js
git diff --cached --name-only
git -c core.safecrlf=false diff --check
Get-FileHash -LiteralPath 'src/assets/menu/menu.webp','src/assets/menu/allergenes.webp' -Algorithm SHA256 | Select-Object -ExpandProperty Hash
docker context inspect --format '{{.Endpoints.docker.Host}}'
docker ps --filter 'name=^/fr-candidat-commun-local$' --format '{{.ID}} {{.Names}} {{.Status}} {{.Ports}}'
docker ps -a --filter 'label=fr.fixture=cloture-loisirs-jetable' --format '{{.ID}} {{.Names}} {{.Status}}'
docker ps -a --filter 'label=fr.fixture=cloture-admin-comptes-jetable' --format '{{.ID}} {{.Names}} {{.Status}}'
docker ps -a --filter 'label=fr.fixture=cloture-admin-activation-jetable' --format '{{.ID}} {{.Names}} {{.Status}}'
```
### État et validations restantes

Les comptes, le catalogue, les documents et les notifications de recette persistante n’ont reçu aucune écriture. Toutes les fixtures de ce lot étaient jetables et leur retrait a été contrôlé. La branche locale reste sur `c4cc8a2`, avec un index vide et les changements antérieurs toujours présents. Les deux visuels de restauration de `6a76baa` ont conservé leurs empreintes. Les contrôles de retour arrière complet, de menus du catalogue cible et les qualifications techniques ou distantes de la feuille de route restent ouverts. La refonte de Maintenance reste hors périmètre. La responsable technique a validé la recette manuelle et autorisé le commit local de clôture.
