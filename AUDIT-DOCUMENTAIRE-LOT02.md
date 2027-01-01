# Audit documentaire du Centre de loisirs

## Objectif

Comparer les parcours à la restauration scolaire, corriger le socle documentaire et vérifier les différences métier. Le présent audit porte sur des données de test jetables. La recette fonctionnelle manuelle du Centre de loisirs reste ouverte.

## Diagnostic

- **Aperçu.** Les trois entrées ouvrent déjà `EditeurDocuments` dans `ModaleGestion`. Le dépôt local excluait explicitement Inscriptions de la conversion, puis `ApercuFichierDocument` ouvrait les PDF bruts dans un élément `object`. Le dépôt local applique la règle commune des catégories destinées à l’affichage. L’éditeur utilise le carrousel validé pour les visuels et un lien privé pour les fichiers destinés au téléchargement. Il vérifie la présence d’un visuel lors de la prévisualisation et avant de publier ou de programmer.
- **Nom et titre.** La sélection directe utilise `File.name` et `titreImport`. Le client transmet le nom original et le serveur le conserve. L’import avec accents et espaces, nouvelle sélection puis modification manuelle du titre a été reproduit dans les deux navigateurs. L’UUID affiché signalé en recette n’a pas été reproduit. Les métadonnées manquantes n’ont pas été reconstruites à partir d’un identifiant. La composition conserve son comportement antérieur, qui peut reprendre le nom du fichier principal comme titre.
- **Grille.** `ContenusPage` partageait déjà ses cartes entre les deux sections. `align-items: start` laissait chaque carte à sa hauteur naturelle. La grille étire désormais les cartes avec `grid-auto-rows: 1fr`, y compris entre des rangées différentes. La zone visuelle s’agrandit avec le contenu et les miniatures conservent leurs proportions.
- **Parcours métier.** `configurationEditeur` pilote les options de composition. `ActionsDocument`, `actionsEditeur`, `SuiviPublications` et la corbeille partagée portent la matrice des actions. `DocumentsAdministratifs` conserve le suivi par emplacement fixe et les liens historiques.

## Matrice de conformité

Dans Chrome et Firefox, le parcours commun a couvert deux sélections successives, l’initialisation et la modification du titre, le nom original, l’aperçu, le type servi et la publication dans le catalogue. Le premier PDF est remplacé avant préparation. Le scénario matriciel emploie des fixtures PDF et WebP représentatives. La conversion Windows est également exécutée par les scénarios dédiés. Le cycle avancé complet n’a pas été rejoué pour chaque catégorie.

| Catégorie | Composants communs réellement utilisés | Particularité et couverture |
|---|---|---|
| Menus | Éditeur, carrousel, grille | WebP. Remplacement du fichier préparé et récupération d’une version couverts séparément. |
| Allergènes | Éditeur, carrousel, grille | WebP. Import et publication dans la matrice. |
| Fermetures de la restauration | Éditeur, carrousel, grille | WebP. Conversion et rendu public testés dans le scénario de restauration. |
| Mercredis | Éditeur, carrousel, grille | WebP. Composition disponible. Le scénario matriciel couvre le dépôt simple. |
| Vacances scolaires | Éditeur, carrousel, grille | WebP et composition. La qualification de composition vérifie les pages et deux annexes, dont un DOCX. |
| Ouverture vacances scolaires | Éditeur, carrousel, grille | WebP. Composition disponible. Le scénario matriciel couvre le dépôt simple. |
| Camps | Éditeur, carrousel, grille | WebP. Plusieurs documents, réorganisation et orientations testés dans le scénario de grille. |
| Espace personnalisé | Éditeur, carrousel, grille | WebP. Destination explicite. Gestion des associations et des espaces dans les scénarios du lot 02. |
| Inscriptions existant | Éditeur, carrousel, grille et gestion des espaces | Modification, désactivation, suppression et redémarrage sur catalogue jetable. Création dans l’ancienne catégorie refusée. La suppression traite aussi les documents liés. |
| Documents administratifs | Éditeur, lien privé, liste par page | PDF original téléchargeable, sans conversion. Emplacements fixes et documents complémentaires. |

## Mesures et contrôles

Dimensions largeur × hauteur des cartes, en pixels CSS, arrondies. Toutes les hauteurs sont identiques dans chaque grille. Les écarts de largeur subpixel proviennent de la répartition des colonnes. La fixture comprend une carte vide, des cartes avec une et plusieurs publications, des titres longs, un brouillon, une programmation et les deux orientations.

| Largeur | Chrome loisirs | Firefox loisirs | Chrome restauration | Firefox restauration |
|---|---:|---:|---:|---:|
| 1440 | 363,33 × 667 | 362,67 × 667 | 363,33 × 396 | 362,67 × 396 |
| 768 | 347,47 × 664,98 | 346,47 × 665 | 347,47 × 382,11 | 346,47 × 382,17 |
| 390 | 351 × 678,38 | 349 × 678,40 | 351 × 398,91 | 349 × 398,97 |

- Référence Node, 237/237 réussis après relance. Un premier passage restreint a rencontré des refus de création temporaire et un passage parallèle a échoué sur un prévol Neon B. Ce prévol local a réussi ensuite en isolation. Les protections du lanceur sont conservées.
- Centre de loisirs, 7/7 scénarios sur la compilation finale, dont les deux parcours matriciels, les grilles, la gestion des espaces et le repli graphique Chrome.
- Compatibilité catalogue, 2/2 sur données jetables. Composition réelle Chrome réussie avec deux PDF et une annexe DOCX synthétiques. Le premier lancement de composition n’avait pas les trois variables de fixtures attendues.
- Les deux scénarios de récupération de version dans Chrome et Firefox ont réussi. La conversion réelle de la fermeture et la programmation avec activation et expiration ont réussi au rejeu Chrome.
- Contrôles publics de référence réussis dans Chrome et Firefox après mise à jour des assertions du lecteur PDF privé et des téléchargements Firefox. Les neuf empreintes SHA-256 comparées directement sur la compilation finale et la référence historique sont identiques.
- Lint, build et `git diff --check` réussis.

## Blocage et repli

Le contrôle automatique avait rejeté la première proposition parce que l’enregistrement de la configuration pouvait écrire un nouveau rattachement dans chaque document historique de la catégorie. L’approche suivante utilisait un nouvel identifiant virtuel et modifiait les règles de diffusion. Elle a également été rejetée. Les modifications partielles ont été retirées lors de l’audit précédent. La solution suivante conserve le rattachement implicite et l’identifiant d’origine. Le lecteur `ab417ab` reste incompatible lorsque `espacesLoisirs` a été enregistré. Retirer la propriété peut rouvrir l’accès à une publication masquée.

L’archive statique de repli qualifiée est conservée à la racine du worktree sous `REPLI-STATIQUE-LOT02.local`. Empreinte SHA-256 `9BE505137C961A5110F8E14421F1817058194986E3191AEA42BCFB6A862C6B00`. Extraire vers un nouveau dossier et servir cet artefact en conservant le backend compatible et le catalogue le plus récent, conformément à la feuille de route. La version de secours du backend, la conservation externe de l’artefact et la qualification du repli complet restent ouvertes.

## Fichiers et dépendances

- `shared/visuels-documentaires.js` et `tests/integration/depot-pdf-local.mjs` partagent les catégories qui demandent un visuel dans le candidat local.
- `src/admin/documents/EditeurDocuments.jsx` et `src/admin/documents/ApercuFichierDocument.jsx` vérifient la préparation et utilisent le rendu commun.
- `src/admin/maquettes-administration.css` harmonise les cartes de toutes les rangées.
- `tests/integration/verification-centre-loisirs-navigateurs.mjs`, `tests/integration/verification-corrections-1-navigateurs.mjs`, `tests/integration/verification-reference-publique.mjs` et `tests/integration/verification-programmation-chrome.mjs` couvrent les destinations, les cartes, le PDF téléchargeable et la non-régression.
- `ROADMAP.md`, le présent rapport et l’archive locale tracent l’avancement et le repli. Aucun fichier supprimé. Aucune dépendance changée.

## Commandes de contrôle et requêtes

Les principales commandes de travail ci-dessous sont reproductibles depuis `D:\Marie\FamillesRurales-candidat-consolide`. Le relevé n’énumère pas chaque lecture intermédiaire. Les lectures `Get-Content`, `rg` et `Select-String` ont porté sur la consigne jointe, la feuille de route, les fichiers de la matrice, le catalogue, les règles de diffusion et les tests. Deux recherches avec expansion de chemins ont échoué dans PowerShell et les fichiers ont ensuite été relus directement. Les essais navigateur utilisent exclusivement un hôte HTTP local. Les requêtes d’authentification synthétique, d’import, de consultation, de publication et de repli sont définies dans les scripts cités. Aucun SQL, accès à un fournisseur distant ou envoi réel.

```powershell
git status --short --branch
git rev-parse HEAD
git diff --cached --name-only
node --test --test-reporter=dot 'tests/**/*.test.mjs'
node --test --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
node scripts/recette/amorcer-neon-b.mjs --verifier-amorcage
node --test tests/integration/verification-amorcage-neon-b.test.mjs
npm.cmd run lint
node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-audit-transversal-dist'
node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-audit-transversal-final'
git diff --check
git -c core.safecrlf=false diff --check

$env:FR_CHROME_LOCAL = 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL = 'C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST = 'C:/Users/Elden/AppData/Local/Temp/fr-audit-transversal-final'
$env:FR_CAPTURES_AUTH = 'C:/Users/Elden/AppData/Local/Temp/fr-audit-transversal-dist-captures'
$env:FR_CANDIDAT_REPLI = 'C:/Users/Elden/AppData/Local/Temp/fr-lot02-loisirs-ab417ab-recette'
node --test tests/integration/verification-centre-loisirs-navigateurs.mjs
node --test --test-name-pattern 'vérifie le socle' tests/integration/verification-centre-loisirs-navigateurs.mjs
node --test tests/integration/verification-corrections-1-navigateurs.mjs
node --test --test-name-pattern 'convertit|firefox conserve' tests/integration/verification-corrections-1-navigateurs.mjs
node --test --test-concurrency=1 tests/integration/verification-corrections-1-navigateurs.mjs tests/integration/verification-actions-cartes-navigateurs.mjs tests/integration/verification-programmation-chrome.mjs tests/integration/verification-composition-reelle-chrome.mjs
node --test --test-concurrency=1 --test-name-pattern 'convertit|programme une publication' tests/integration/verification-corrections-1-navigateurs.mjs tests/integration/verification-programmation-chrome.mjs
node --test --test-name-pattern 'chrome partage la grille' tests/integration/verification-centre-loisirs-navigateurs.mjs
$env:FR_PDF_REEL = Join-Path $env:FR_CAPTURES_AUTH 'Programme de vacances.pdf'
$env:FR_PDF_SUPPLEMENT = Join-Path $env:FR_CAPTURES_AUTH 'Horaires de recette.pdf'
$env:FR_ANNEXE_DOCX = Join-Path $env:FR_CAPTURES_AUTH 'Annexe de recette.docx'
$env:FR_PAGES_IMPORT = '2'
node --test tests/integration/verification-composition-reelle-chrome.mjs

$env:FR_REFERENCE_PUBLIQUE = 'D:\Marie\FamillesRurales-reprise-locale\reference-publique-e81cfd7\dist'
$env:FR_TELECHARGEMENTS = Join-Path $env:TEMP ('fr-audit-transversal-pdf-' + [guid]::NewGuid().ToString('N'))
$env:FR_MOTEUR_PUBLIC = 'chrome'
node --test tests/integration/verification-reference-publique.mjs
$env:FR_MOTEUR_PUBLIC = 'firefox'
node --test tests/integration/verification-reference-publique.mjs

$env:FR_CATALOGUE_HISTORIQUE = 'C:/Users/Elden/AppData/Local/Temp/fr-lot02-compat-550c99c3176c48f1be6f1bc05807105f/ab417ab'
$env:FR_CATALOGUE_REPLI = 'C:/Users/Elden/AppData/Local/Temp/fr-lot02-compat-550c99c3176c48f1be6f1bc05807105f/avant-refonte'
node --test tests/documents/verification-retour-espaces-loisirs.mjs
```

Les échecs initiaux ont inclus les chemins navigateur sous `Program Files` au lieu de `Program Files (x86)`, le réglage de la taille Firefox avant navigation, une fixture retournant un type erroné, un identifiant de test déclaré deux fois et les assertions devenues trop précises sur le lecteur PDF intégré et les téléchargements Firefox. L’archive a été copiée après vérification de son empreinte et `git check-ignore -- REPLI-STATIQUE-LOT02.local` a confirmé son exclusion.

```powershell
@'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pagesAdministratives } from './shared/emplacements-administratifs.js'
const documents = new Set(pagesAdministratives.flatMap(page => page.liens.map(lien => lien.fichier)))
for (const fichier of [...documents].sort()) {
  const sources = ['D:/Marie/FamillesRurales-reprise-locale/reference-publique-e81cfd7/dist', 'C:/Users/Elden/AppData/Local/Temp/fr-audit-transversal-final']
  const empreintes = await Promise.all(sources.map(async base => createHash('sha256').update(await readFile(base + '/docs/' + fichier)).digest('hex')))
  if (empreintes[0] !== empreintes[1]) throw Error(fichier)
  console.log(fichier, empreintes[0])
}
'@ | node --input-type=module
```

## Recette fonctionnelle résiduelle

Sur un environnement de recette autorisé, vérifier le renommage, la désactivation, la confirmation graphique et la suppression d’un espace avec un brouillon. Vérifier que la restauration le remet à disposition dans l’administration et que les liens administratifs et le planning des vacances restent accessibles. Lors du rejeu de l’anomalie UUID, comparer le nom visible à la sélection, après préparation et après réouverture, avec une copie de recette dépourvue de données personnelles.

## Finalisation du reclassement

### Écriture et visibilité

Le lecteur reconnaît une ancienne occurrence à partir de l’ancienne configuration ou d’un document qui y appartient encore par son rattachement historique. Cette lecture ne réécrit aucune donnée. L’interface de création exclut l’ancienne catégorie et la route de création la refuse aussi.

L’enregistrement explicite d’une configuration qui comporte cette ancienne occurrence écrit ses paramètres dans `espacesLoisirs.inscriptions`. L’objet contient le titre, le rang, l’état et les deux bornes de visibilité. Une suppression réussie écrit `null`. Les documents, leurs versions, les fichiers et leurs identifiants demeurent identiques. Une réaffectation explicite utilise la commande existante et modifie uniquement le document sélectionné. Une ancienne inscription désactivée continue d’être masquée. Les nouvelles bornes s’appliquent aux listes publiques et aux accès directs. Le libellé public historique est conservé jusqu’à un renommage explicite. Les liens administratifs à emplacement fixe sont indépendants.

La première qualification du reclassement imposait une réaffectation préalable et refusait la suppression en présence d’éléments en corbeille. La recette manuelle a modifié cette règle. Voir la section « Suppression et confirmation intégrée » pour le comportement actuel et sa qualification.

### Compatibilité et réversibilité

- **Repli de présentation.** L’archive `REPLI-STATIQUE-LOT02.local` a été extraite après contrôle de son empreinte et jouée dans Chrome avec le backend courant, sur le même catalogue jetable avant et après changement de présentation.
- **Repli du backend.** Le lecteur du lot 02 antérieur accepte l’ancien catalogue. Après écriture du nouveau champ, il le refuse par `RUBRIQUES_INVALIDES`. Retirer le champ pourrait rétablir d’anciens comportements de diffusion et perdre le titre, la période ou la preuve de suppression. Les paramètres restent modifiables tant que l’espace existe. La suppression est définitive dans l’interface. Tout repli des données demanderait une procédure qualifiée à part, avec sauvegarde et prise en compte des écritures intervenues depuis.
- **Autorisation.** Aucun outil de migration n’a été exécuté. Toute utilisation du volume persistant pour écrire cette configuration relève d’une recette expressément autorisée. La sauvegarde du catalogue et un backend de secours compatible restent des prérequis du repli complet.

### Nom d’origine et UUID

Le moteur Windows utilise `original.pdf` comme fichier de travail dans un dossier temporaire et renvoie le rendu sans réutiliser ce chemin comme nom métier. Le dépôt transmet `File.name`. La reprise d’une composition persistante relit la métadonnée `nom` de la pièce préparée, et l’UUID sert à identifier la pièce. La relecture du catalogue prend `nomOriginal` dans les métadonnées du fichier.

Le dépôt local ancien utilisait `document.pdf` pour valider un PDF sans nom et renseignait également ce libellé comme nom original. Le candidat conserve ce libellé uniquement pour valider le type en interne. Quand le nom est absent, l’API garde une valeur indisponible et conserve le titre saisi. Le test HTTP rejoue une préparation sans nom avec la même clé, relit la version et l’aperçu et vérifie le fichier préparé. Chrome et Firefox rouvrent deux fois un document historique sans nom. L’UUID de recette n’a pas été reproduit. Un fichier réellement nommé comme un UUID ou des métadonnées anciennes portant déjà cette chaîne restent des cas à distinguer pendant la recette manuelle.

### Fichiers et dépendances

- Référentiel et backend. `shared/espaces-loisirs.js`, `server/documents/catalogue.js`, `server/documents/emplacements.js`, `server/documents/rubriques.js`, `server/documents/regles.js`, `server/documents/montage.js`.
- Interface. `src/admin/GestionDocumentaire.jsx`, `src/admin/documents/EcranRubriques.jsx`, `src/admin/documents/ContenusPage.jsx`, `src/pages/AccueilDeLoisirs.jsx`.
- Nom original. `server/documents/composer-dossier.js` et `tests/integration/depot-pdf-local.mjs`.
- Qualification. `tests/integration/fixtures-inscriptions.mjs`, `tests/integration/lancer-recette-locale.mjs`, `tests/integration/espaces-loisirs.test.mjs`, `tests/integration/verification-centre-loisirs-navigateurs.mjs`, `tests/integration/verification-corrections-1-navigateurs.mjs` et `tests/documents/verification-retour-espaces-loisirs.mjs`.
- Suivi. `ROADMAP.md` et ce rapport. Aucun ajout de dépendance ni suppression de fichier du projet.

### Contrôles et relevé du reclassement

Résultat final. **241/241 tests** dans la suite générale, dont les 237 de référence et 4 nouveaux. **3/3 tests** de compatibilité et **8/8 scénarios** du Centre de loisirs réussis sur les rejeux ciblés. Lint, build et `git diff --check` réussis. Les captures Chrome de l’édition, de la ligne personnalisée et de la liste à quatre espaces après redémarrage ont été ouvertes et inspectées.

Les contrôles ciblés portent sur les états publié, brouillon, programmé, expiré et désactivé, ainsi que l’archive et la corbeille. Ils vérifient les appels directs, l’ordre, la réaffectation explicite, le refus atomique de supprimer si la corbeille est encore liée et la non-recréation après redémarrage. Les trois scénarios de compatibilité couvrent le catalogue d’avant configuration, le repli graphique et l’incompatibilité du lecteur serveur antérieur avec le nouveau champ.

Les essais navigateur couvrent le renommage, la suppression et le redémarrage dans Chrome, et le comportement documentaire et graphique dans Chrome et Firefox. La composition PDF avec annexe DOCX, la récupération d’une version, la conversion d’une fermeture et la programmation ont été rejouées. Les contrôles publics ont comparé les huit routes et seize liens historiques dans les deux navigateurs. Les neuf empreintes SHA-256 de la compilation finale correspondent à la référence historique.

Les premiers essais ont détecté des fixtures image sans alternative, une assertion comptant encore deux espaces supprimables et un appel de test dont la fonction n’avait pas été importée. Les fixtures et attentes ont été corrigées. Le scénario de réactivation a aussi détecté une modification involontaire du libellé public par défaut. Le rendu conserve désormais ce libellé jusqu’au renommage explicite. Le test Chrome de programmation a dépassé son délai pendant un lancement parallèle et a réussi en isolation.

La lecture du code a porté sur les chemins des fichiers temporaires, la création, le chargement et la finalisation des préparations, les métadonnées du catalogue, les identifiants et les gardes de diffusion. La recherche `rg -n 'reprise|reprend|nom' tests/documents/preparations* tests/integration/verification-composition-reelle-chrome.mjs tests/integration/composition-locale-http.test.mjs` a retourné une erreur de motif PowerShell pour le premier chemin. Les modules propriétaires ont été consultés directement.

```powershell
git status --short --branch
git rev-parse HEAD main develop
git worktree list --porcelain
git diff --cached --name-only
node --test tests/integration/espaces-loisirs.test.mjs
node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-inscriptions-reclassement-dist'
npm.cmd run lint
git -c core.safecrlf=false diff --check

$env:FR_CHROME_LOCAL = 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL = 'C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST = 'C:/Users/Elden/AppData/Local/Temp/fr-inscriptions-reclassement-dist'
$env:FR_CAPTURES_AUTH = 'C:/Users/Elden/AppData/Local/Temp/fr-inscriptions-reclassement-captures'
New-Item -ItemType Directory -Force -Path $env:FR_CAPTURES_AUTH | Out-Null
node --test --test-name-pattern 'modifie puis supprime|vérifie le socle' tests/integration/verification-centre-loisirs-navigateurs.mjs
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
$env:FR_CANDIDAT_REPLI = 'C:/Users/Elden/AppData/Local/Temp/fr-lot02-loisirs-ab417ab-recette'
node --test --test-name-pattern 'partage la grille|gère les espaces|revient à la présentation' tests/integration/verification-centre-loisirs-navigateurs.mjs
node --test --test-name-pattern 'convertit|simplifie|programme une publication' tests/integration/verification-corrections-1-navigateurs.mjs tests/integration/verification-actions-cartes-navigateurs.mjs tests/integration/verification-programmation-chrome.mjs
node --test tests/integration/verification-programmation-chrome.mjs
node --test --test-name-pattern 'gère les espaces' tests/integration/verification-centre-loisirs-navigateurs.mjs

$env:FR_CATALOGUE_HISTORIQUE = 'C:/Users/Elden/AppData/Local/Temp/fr-lot02-compat-550c99c3176c48f1be6f1bc05807105f/ab417ab'
$env:FR_CATALOGUE_REPLI = 'C:/Users/Elden/AppData/Local/Temp/fr-lot02-compat-550c99c3176c48f1be6f1bc05807105f/avant-refonte'
node --test tests/documents/verification-retour-espaces-loisirs.mjs
$frArchive = Join-Path (Get-Location) 'REPLI-STATIQUE-LOT02.local'
if ((Get-FileHash -LiteralPath $frArchive -Algorithm SHA256).Hash -ne '9BE505137C961A5110F8E14421F1817058194986E3191AEA42BCFB6A862C6B00') { throw 'Empreinte de repli inattendue' }
$env:FR_CANDIDAT_REPLI = Join-Path $env:TEMP ('fr-inscriptions-repli-' + [guid]::NewGuid().ToString('N'))
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($frArchive, $env:FR_CANDIDAT_REPLI)
node --test --test-name-pattern 'revient à la présentation' tests/integration/verification-centre-loisirs-navigateurs.mjs

$frFixtures = 'C:/Users/Elden/AppData/Local/Temp/fr-audit-transversal-dist-captures'
$env:FR_PDF_REEL = Join-Path $frFixtures 'Programme de vacances.pdf'
$env:FR_PDF_SUPPLEMENT = Join-Path $frFixtures 'Horaires de recette.pdf'
$env:FR_ANNEXE_DOCX = Join-Path $frFixtures 'Annexe de recette.docx'
$env:FR_PAGES_IMPORT = '2'
node --test tests/integration/verification-composition-reelle-chrome.mjs

$env:FR_REFERENCE_PUBLIQUE = 'D:\Marie\FamillesRurales-reprise-locale\reference-publique-e81cfd7\dist'
$env:FR_TELECHARGEMENTS = Join-Path $env:TEMP ('fr-inscriptions-pdf-' + [guid]::NewGuid().ToString('N'))
$env:FR_MOTEUR_PUBLIC = 'chrome'
node --test tests/integration/verification-reference-publique.mjs
$env:FR_MOTEUR_PUBLIC = 'firefox'
node --test tests/integration/verification-reference-publique.mjs
node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-inscriptions-reclassement-final'
$env:FR_CANDIDAT_DIST = 'C:/Users/Elden/AppData/Local/Temp/fr-inscriptions-reclassement-final'
node --test --test-name-pattern 'gère les espaces|modifie puis supprime' tests/integration/verification-centre-loisirs-navigateurs.mjs
```

Le calcul des SHA-256 utilise la commande Node de la première partie avec `fr-inscriptions-reclassement-final` comme dossier candidat. Les requêtes HTTP rejouées figurent dans les scripts cités et visent exclusivement des hôtes de test locaux. Le relevé n’énumère pas chaque lecture intermédiaire. Aucun SQL, accès distant, commit, push ni déploiement. L’index est vide. Le candidat reste à `ab417ab37ce4126a8254960113bd56e222ac1614`.

## Suppression et confirmation intégrée

### Règles mises en œuvre

- La modale prépare les suppressions et ne transmet la commande qu’à Enregistrer. Le bouton Annuler de la confirmation, la croix et Échap reviennent à la liste sans ajouter de suppression. Annuler la gestion des espaces annule aussi les suppressions déjà préparées.
- Le serveur vérifie la révision, le rôle et la clé d’opération. Il examine les rattachements avant et après les réaffectations du même enregistrement. Le traitement de tous les espaces visés, de leurs rattachements, du journal et de la corbeille forme une seule écriture conditionnelle. Les quatre espaces standards restent protégés.
- Un document de loisirs qui conserve une destination garde ses publications, ses versions et ses programmations. Le même principe conserve les contenus administratifs. Seuls les rattachements et les rangs de l’espace supprimé sont retirés. Les emplacements historiques administratifs restent protégés.
- Pour un document propre aux espaces supprimés, le serveur conserve ses fichiers et ses versions, interrompt la diffusion et annule les programmations. Le brouillon existant reste le contenu de reprise. À défaut, le contenu de la dernière programmation ou publication devient un brouillon. Les anciennes versions restent identifiables, y compris un document qui n’avait plus que des archives. Un élément déjà en corbeille garde son échéance.
- Restaurer un document ou une version le rend disponible dans l’administration. Une destination est ensuite nécessaire pour republier. La suppression de l’espace demeure enregistrée.
- Le composant `ConfirmationGestion` mutualise la confirmation des espaces et les actions documentaires qui utilisaient une fenêtre du navigateur. Les confirmations d’identité et les modales existantes de la corbeille gardent leurs contrôles.

### Compatibilité et repli

Les catalogues précédents restent lisibles. Dans les nouvelles versions mises en corbeille depuis une suppression, `corbeilleLe` indique le début du délai de sept jours indépendamment des dates de publication ou de remplacement. Cela permet de conserver la date d’une programmation annulée, même lorsqu’elle était future. Les anciennes entrées en corbeille gardent `remplaceeLe` comme référence. Le test de compatibilité montre le refus `VERSION_REMPLACEE_INVALIDE` dans le lecteur strict antérieur et l’acceptation dans le lecteur courant. Le retour de présentation conserve le backend courant, les fichiers et le catalogue le plus récent. Le test du repli vérifie la consultation. La confirmation de l’ancien artefact ne présente pas les conséquences de la suppression actuelle. La restauration d’un ancien instantané pourrait rétablir des publications retirées et perdre les changements ultérieurs. Le repli complet du backend reste à qualifier.

### Fichiers

- Serveur. `server/documents/rubriques.js`, `catalogue.js`, `versions.js`, `montage.js` et `operations.js`.
- Interface. `src/admin/ConfirmationGestion.jsx`, `src/admin/ModaleGestion.jsx`, `src/admin/maquettes-administration.css`, `src/admin/documents/EcranRubriques.jsx`, `EditeurDocuments.jsx` et `Corbeille.jsx`.
- Scénarios. `tests/documents/rubriques.test.mjs`, `verification-retour-espaces-loisirs.mjs`, `tests/integration/espaces-loisirs.test.mjs`, `verification-centre-loisirs-navigateurs.mjs` et `verification-actions-cartes-navigateurs.mjs`. Deux scénarios navigateur utilisant PostgreSQL ont aussi été adaptés à la confirmation intégrée.
- Suivi. `ROADMAP.md` et ce rapport. Aucune dépendance changée ni fichier supprimé.

### Contrôles de suppression

- **242/242 tests** dans la suite générale, dont les 241 de référence avec les assertions de l’ancien blocage adaptées, et un nouveau test sur les suppressions simultanées, une écriture incertaine réconciliée, les contenus partagés et les échéances des archives.
- **4/4 tests de compatibilité.** Le rejeu du repli graphique part du ZIP local vérifié et d’un catalogue contenant des versions mises en corbeille par la suppression.
- **8/8 scénarios du Centre de loisirs** sur la compilation finale, dont les parcours Chrome et Firefox et la restauration après redémarrage. Les **2/2 scénarios des actions documentaires** ont aussi réussi dans Chrome et Firefox. Les captures à 1440 et 390 px ont été inspectées visuellement.
- Les 8 routes et 16 liens publics ont été vérifiés dans Chrome et Firefox avant le dernier ajustement de la touche Échap de la confirmation d’administration. Les empreintes des neuf PDF historiques sont identiques dans la compilation finale.
- Lint, build et `git diff --check` réussis. Les deux scripts navigateur utilisant PostgreSQL ont été adaptés et vérifiés syntaxiquement. Leurs scénarios PostgreSQL n’ont pas été exécutés dans cette intervention.

### Commandes de contrôle et reprises

Les appels HTTP sont effectués par les scénarios cités, depuis le worktree candidat. Ils ciblent uniquement les hôtes jetables locaux. Aucun SQL, accès distant ni action Git d’écriture. Les consultations intermédiaires du code utilisent `Get-Content` et `rg`. Les recherches avec accolades ou glob dans un chemin PowerShell ont échoué, puis les fichiers ont été lus directement. Deux premières applications du patch de la confirmation ont échoué sur des lignes de contexte et n’ont écrit aucun fichier. Le premier scénario Échap a montré que la fermeture native ne ciblait pas correctement la seconde modale. Après correction, le navigateur a confirmé le retour du focus. Un sélecteur du test après redémarrage a aussi été corrigé avant le rejeu de la restauration. Le relevé n’énumère pas chaque lecture intermédiaire.

```powershell
git status --short --branch
git rev-parse HEAD main develop
git diff --cached --name-only
node --test tests/integration/espaces-loisirs.test.mjs tests/documents/rubriques.test.mjs
npm.cmd run lint
git -c core.safecrlf=false diff --check
node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-suppression-espaces-dist'

$env:FR_CHROME_LOCAL = 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL = 'C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST = 'C:/Users/Elden/AppData/Local/Temp/fr-suppression-espaces-dist'
$env:FR_CAPTURES_AUTH = 'C:/Users/Elden/AppData/Local/Temp/fr-suppression-espaces-captures'
New-Item -ItemType Directory -Force -Path $env:FR_CAPTURES_AUTH | Out-Null
node --test --test-name-pattern 'gère les espaces|modifie puis supprime' tests/integration/verification-centre-loisirs-navigateurs.mjs
node --test tests/integration/verification-actions-cartes-navigateurs.mjs

node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-suppression-espaces-final'
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
$env:FR_CATALOGUE_HISTORIQUE = 'C:/Users/Elden/AppData/Local/Temp/fr-lot02-compat-550c99c3176c48f1be6f1bc05807105f/ab417ab'
$env:FR_CATALOGUE_REPLI = 'C:/Users/Elden/AppData/Local/Temp/fr-lot02-compat-550c99c3176c48f1be6f1bc05807105f/avant-refonte'
node --test tests/documents/verification-retour-espaces-loisirs.mjs

$env:FR_CANDIDAT_DIST = 'C:/Users/Elden/AppData/Local/Temp/fr-suppression-espaces-final'
$frArchive = Join-Path (Get-Location) 'REPLI-STATIQUE-LOT02.local'
if ((Get-FileHash -LiteralPath $frArchive -Algorithm SHA256).Hash -ne '9BE505137C961A5110F8E14421F1817058194986E3191AEA42BCFB6A862C6B00') { throw 'Empreinte de repli inattendue' }
$env:FR_CANDIDAT_REPLI = Join-Path $env:TEMP ('fr-suppression-repli-' + [guid]::NewGuid().ToString('N'))
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($frArchive, $env:FR_CANDIDAT_REPLI)
node --test --test-name-pattern 'modifie puis supprime|revient à la présentation' tests/integration/verification-centre-loisirs-navigateurs.mjs

$env:FR_REFERENCE_PUBLIQUE = 'D:\Marie\FamillesRurales-reprise-locale\reference-publique-e81cfd7\dist'
$env:FR_TELECHARGEMENTS = Join-Path $env:TEMP ('fr-suppression-pdf-' + [guid]::NewGuid().ToString('N'))
$env:FR_MOTEUR_PUBLIC = 'chrome'
node --test tests/integration/verification-reference-publique.mjs
$env:FR_MOTEUR_PUBLIC = 'firefox'
node --test tests/integration/verification-reference-publique.mjs

node node_modules/vite/bin/vite.js build --configLoader runner --outDir 'C:/Users/Elden/AppData/Local/Temp/fr-suppression-espaces-verifie'
$env:FR_CANDIDAT_DIST = 'C:/Users/Elden/AppData/Local/Temp/fr-suppression-espaces-verifie'
node --test --test-name-pattern 'modifie puis supprime' tests/integration/verification-centre-loisirs-navigateurs.mjs
node --test tests/integration/verification-actions-cartes-navigateurs.mjs
node --test tests/integration/verification-centre-loisirs-navigateurs.mjs
node --check tests/integration/verification-annulation-postgres-navigateurs.mjs
node --check tests/integration/verification-fin-recette-navigateurs.mjs
rg -n 'window.confirm|window.prompt|RUBRIQUE_UTILISEE' src/admin server/documents
```

Le calcul des SHA-256 utilise la commande Node de la première partie avec `fr-suppression-espaces-verifie` comme dossier candidat.

## Clôture de la recette du Centre de loisirs

La responsable technique a validé manuellement le rendu et les dimensions des cartes, l’activation, la désactivation et l’ordre des espaces, la création et la suppression, le reclassement d’Inscriptions, la suppression d’un espace occupé, le visuel de la confirmation, l’import, l’aperçu WebP et l’ajout de plusieurs documents. Le dernier essai a montré le nom original et le titre attendus. Le symptôme UUID initial reste non reproduit. Le téléchargement d’une annexe DOCX a été testé automatiquement lors de la qualification de la composition. Il ne fait pas partie des contrôles manuels déclarés validés. La dernière retouche remplace uniquement le texte de la confirmation.

### Visuels de production

Les pixels publics de `menu.webp` et `allergenes.webp` proviennent exactement du commit local `6a76baa`. Les empreintes de l’inventaire d’initialisation sont respectivement `955be383cdb06931db531fedbd8e651413aed672728644c940a338b18bdb03bc` et `bacd48f5c634093d24c2530b4b07592edcffe1e5eb15818a036e5e914f238703`. L’inventaire simulé ne publie rien. Le test vérifie l’état historique d’une catégorie vierge, la priorité d’une publication dynamique et le maintien du masquage après retrait. Le candidat ne réécrit aucun fichier dynamique. La cible de production doit faire l’objet d’un contrôle des deux catégories avant activation du backend. Une publication déjà présente et en vigueur prime sur les assets statiques. Si elle est obsolète, utiliser une nouvelle publication autorisée et maintenir les autres données.

### Retour arrière obligatoire avant production

Le repli statique qualifié sert l’archive locale avec le serveur compatible actuel et son catalogue courant. Il a validé la consultation. La confirmation de l’ancien artefact ne décrit pas la mise en corbeille liée à une suppression. Le repli des fonctions serveur a un périmètre distinct. Les anciens lecteurs refusent `espacesLoisirs`, `espacesLoisirs.inscriptions` ou `corbeilleLe` selon leur version. Retirer ces propriétés serait susceptible de rouvrir des accès, de perdre le reclassement ou de changer les échéances de récupération.

Avant production, conserver un artefact serveur de secours qui lit et écrit le format courant et vérifier son comportement sur un instantané jetable représentatif. Au moment du repli, suspendre les publications et les nettoyages, protéger le dernier catalogue et ses objets, puis tester le lecteur de secours avec cette même révision et les données de sécurité compatibles. Contrôler les accès directs aux retraits, les programmations, la corbeille, les droits et les changements postérieurs au déploiement. Reprendre les écritures après validation. Si une ancienne sauvegarde est la seule option, préparer une réconciliation vérifiée des écritures, retraits, révocations et fichiers ultérieurs avant toute décision de restauration. La qualification de cette procédure complète est encore obligatoire.


### Résultats de clôture locale

| Vérification | Attendu | Résultat |
| --- | --- | --- |
| Suite de référence | 242 cas sans régression et un contrôle de l’initialisation des menus | 243 réussis, aucun échec ni saut |
| Deux scripts PostgreSQL dans Chrome et Firefox | Annulation, abandon, ordre, persistance, corbeille et conservation des documents partagés. La restauration reste en brouillon | 5 scénarios réussis sur le contenu sélectionné, dont le nouveau scénario Chrome de suppression, redémarrage et restauration |
| Suite du Centre de loisirs dans Chrome et Firefox | Grille commune, espaces, coupon, texte exact, reclassement et import par destination | 7 réussis |
| Référence publique locale construite depuis `6a76baa` | Contenus, interactions et téléchargements conformes | Chrome et Firefox réussis |
| Composition et téléchargement d’une annexe DOCX | Annexe synthétique conservée | 1 scénario Chrome réussi, couverture automatisée |
| Compatibilité des lecteurs et repli graphique | Incompatibilités reproduites et bascule statique avec le catalogue courant intact | 4 cas de compatibilité et 1 scénario Chrome réussis |
| Lint, build et qualité du diff | Sortie zéro sur la sélection | Réussis |

Le premier contrôle d’identité Docker a échoué sur les guillemets d’un gabarit `docker inspect --format` dans PowerShell. L’inspection JSON a permis de confirmer le nom, l’image, le libellé et le montage jetable avant usage. Le premier essai du nouveau scénario a atteint la limite de connexion avec une réponse HTTP 429 à la deuxième authentification après redémarrage. Le scénario vérifie maintenant la reprise de la session existante. Il a réussi lors du rejeu. Une première copie de l’index a échoué à l’analyse PowerShell sur une apostrophe typographique dans un message. La copie corrigée a abouti. Le contrôle automatique d’autorisation a bloqué une première invocation du scénario navigateur en mémoire, faute de preuve explicite sur la cible. La lecture de `lancer-recette-locale.mjs` et de la fixture Better Auth a confirmé les deux stockages en mémoire. Le rejeu a supprimé les variables de connexion héritées du seul processus enfant.

Les deux conteneurs PostgreSQL de cette clôture utilisaient un montage en mémoire et une liaison réservée à `127.0.0.1`, sur les ports 50610 et 52270. L’exécution a utilisé une image locale sans téléchargement. Ils ont été retirés par `--rm` après arrêt contrôlé. `fr-candidat-commun-local` est resté actif sur le port 59002. Aucune intervention sur son stockage.

### Relevé des vérifications et commandes reproductibles

La lecture Git a vérifié la branche, les références `main` et `develop`, les différences intégrales et la sélection fichier par fichier. Les empreintes et les deux sources de production ont été vérifiées localement. Les essais navigateur ont envoyé uniquement des requêtes HTTP de test sur les hôtes en boucle locale. Le script PostgreSQL initialise un schéma synthétique avec les propositions et migrations du dépôt. Les valeurs d’authentification de test sont générées et restent masquées. Aucune source distante n’a été consultée.

```powershell
$frSource = 'D:/Marie/FamillesRurales-maintenance-main'
foreach ($frFichier in @('src/assets/menu/menu.webp', 'src/assets/menu/allergenes.webp')) {
  $frAttendu = git rev-parse ("6a76baa:" + $frFichier)
  $frReel = git hash-object -- (Join-Path $frSource $frFichier)
  if ($LASTEXITCODE -ne 0 -or $frReel -cne $frAttendu) { throw 'Les octets source divergent du commit autorisé' }
  git diff --quiet HEAD -- $frFichier
  if ($LASTEXITCODE -ne 0) { throw 'Modification locale préexistante sur cet asset' }
  Copy-Item -LiteralPath (Join-Path $frSource $frFichier) -Destination (Join-Path (Get-Location) $frFichier)
  Get-FileHash -LiteralPath $frFichier -Algorithm SHA256
}
node scripts/documents/inventaire-migration.mjs --simulation .
$frIndex = Join-Path $env:TEMP ('fr-index-loisirs-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $frIndex | Out-Null
git checkout-index --all --prefix="$frIndex/"
if ($LASTEXITCODE -ne 0) { throw 'Copie de la sélection impossible' }
New-Item -ItemType Junction -Path (Join-Path $frIndex 'node_modules') -Target (Join-Path (Get-Location) 'node_modules') | Out-Null
Write-Output "CANDIDAT_INDEX=$frIndex"
Push-Location $frIndex
try {
  npm.cmd run lint
  if ($LASTEXITCODE -ne 0) { throw 'Lint de la sélection en échec' }
  node node_modules/vite/bin/vite.js build --configLoader runner
  if ($LASTEXITCODE -ne 0) { throw 'Build de la sélection en échec' }
  node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
  if ($LASTEXITCODE -ne 0) { throw 'Tests de la sélection en échec' }
} finally { Pop-Location }
```

Les commandes ci-dessous sont lancées depuis la copie temporaire de l’index. Le build public de référence est issu de l’archive Git locale de `6a76baa`, compilée avec `node node_modules/vite/bin/vite.js build --configLoader runner`.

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
$env:FR_CANDIDAT_DIST = Join-Path (Get-Location).Path 'dist'
$env:FR_CAPTURES_AUTH = Join-Path $env:TEMP ('fr-cloture-loisirs-captures-' + $frNom)
New-Item -ItemType Directory -Force -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output "Conteneur jetable $frNom $frId, liaison $frLien, captures $env:FR_CAPTURES_AUTH"
  node --test --test-concurrency=1 tests/integration/verification-annulation-postgres-navigateurs.mjs tests/integration/verification-fin-recette-navigateurs.mjs
  $frCode = $LASTEXITCODE
} finally {
  if ((@(docker inspect $frId | ConvertFrom-Json)[0]).Config.Labels.'fr.fixture' -ceq 'cloture-loisirs-jetable') {
    docker stop --time 2 $frId | Out-Null
  }
}
exit $frCode
```

```powershell
$env:FR_CHROME_LOCAL='C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL='C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location).Path 'dist'
$env:FR_CAPTURES_AUTH=Join-Path $env:TEMP ('fr-loisirs-cloture-visuel-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output $env:FR_CAPTURES_AUTH
# Le lanceur testé utilise histoire() avec memoryAdapter et portMemoire ; il ne reçoit ni fixtureAuth ni ouvrirCatalogue.
# Exclure les variables héritées qui pourraient désigner PostgreSQL, Neon ou Blob.
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test tests/integration/verification-centre-loisirs-navigateurs.mjs
```

```powershell
$env:FR_CHROME_LOCAL='C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL='C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location).Path 'dist'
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

```powershell
$env:FR_CHROME_LOCAL='C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL='C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location).Path 'dist'
$env:FR_CAPTURES_AUTH=Join-Path $env:TEMP ('fr-loisirs-cloture-visuel-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output $env:FR_CAPTURES_AUTH
# Le lanceur testé utilise histoire() avec memoryAdapter et portMemoire ; il ne reçoit ni fixtureAuth ni ouvrirCatalogue.
# Exclure les variables héritées qui pourraient désigner PostgreSQL, Neon ou Blob.
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
$frDonnees = Join-Path $env:TEMP 'fr-audit-transversal-dist-captures'
$env:FR_PDF_REEL = Join-Path $frDonnees 'Programme de vacances.pdf'
$env:FR_PDF_SUPPLEMENT = Join-Path $frDonnees 'Horaires de recette.pdf'
$env:FR_ANNEXE_DOCX = Join-Path $frDonnees 'Annexe de recette.docx'
$env:FR_PAGES_IMPORT = '2'
node --test tests/integration/verification-composition-reelle-chrome.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$env:FR_CATALOGUE_HISTORIQUE = Join-Path $env:TEMP 'fr-lot02-compat-550c99c3176c48f1be6f1bc05807105f/ab417ab'
$env:FR_CATALOGUE_REPLI = Join-Path $env:TEMP 'fr-lot02-compat-550c99c3176c48f1be6f1bc05807105f/avant-refonte'
node --test tests/documents/verification-retour-espaces-loisirs.mjs
```

```powershell
$env:FR_CHROME_LOCAL='C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
$env:FR_FIREFOX_LOCAL='C:\Program Files (x86)\Mozilla Firefox\firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location).Path 'dist'
$env:FR_CAPTURES_AUTH=Join-Path $env:TEMP ('fr-loisirs-cloture-visuel-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output $env:FR_CAPTURES_AUTH
# Le lanceur testé utilise histoire() avec memoryAdapter et portMemoire ; il ne reçoit ni fixtureAuth ni ouvrirCatalogue.
# Exclure les variables héritées qui pourraient désigner PostgreSQL, Neon ou Blob.
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
$frArchive = 'D:/Marie/FamillesRurales-candidat-consolide/REPLI-STATIQUE-LOT02.local'
if ((Get-FileHash -LiteralPath $frArchive -Algorithm SHA256).Hash -ne '9BE505137C961A5110F8E14421F1817058194986E3191AEA42BCFB6A862C6B00') { throw 'Empreinte de repli inattendue' }
$env:FR_CANDIDAT_REPLI = Join-Path $env:TEMP ('fr-cloture-repli-' + [guid]::NewGuid().ToString('N'))
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($frArchive, $env:FR_CANDIDAT_REPLI)
node --test --test-name-pattern 'revient .* la pr.sentation compatible' tests/integration/verification-centre-loisirs-navigateurs.mjs
```

```powershell
git -c core.safecrlf=false diff --check
git diff --cached --check
git diff --cached --name-status
git rev-parse main develop
docker ps --filter 'name=^/fr-candidat-commun-local$' --format '{{.ID}} {{.Names}} {{.Status}} {{.Ports}}'
docker ps -a --filter 'label=fr.fixture=cloture-loisirs-jetable' --format '{{.ID}} {{.Names}} {{.Status}}'
```

### Fichiers sélectionnés pour le commit de clôture

- `AUDIT-DOCUMENTAIRE-LOT02.md`
- `ROADMAP.md`
- `scripts/documents/inventaire-migration.mjs`
- `server/documents/actions-http.js`
- `server/documents/catalogue.js`
- `server/documents/composer-dossier.js`
- `server/documents/emplacements.js`
- `server/documents/montage.js`
- `server/documents/operations.js`
- `server/documents/regles.js`
- `server/documents/rubriques.js`
- `server/documents/versions.js`
- `shared/espaces-loisirs.js`
- `shared/visuels-documentaires.js`
- `src/admin/ConfirmationGestion.jsx`
- `src/admin/GestionDocumentaire.jsx`
- `src/admin/ModaleGestion.jsx`
- `src/admin/documents/ApercuFichierDocument.jsx`
- `src/admin/documents/ContenusPage.jsx`
- `src/admin/documents/Corbeille.jsx`
- `src/admin/documents/EcranRubriques.jsx`
- `src/admin/documents/EditeurDocuments.jsx`
- `src/admin/documents/FlechesOrdre.jsx`
- `src/admin/documents/OrdreDocuments.jsx`
- `src/admin/documents/clientDocuments.js`
- `src/admin/documents/espaces-loisirs.css`
- `src/admin/maquettes-administration.css`
- `src/assets/menu/allergenes.webp`
- `src/assets/menu/menu.webp`
- `src/components/partials/PlanningCarrousel.jsx`
- `src/components/partials/ProjectionsCatalogue.jsx`
- `src/components/partials/planningCarrousel.css`
- `src/pages/AccueilDeLoisirs.jsx`
- `tests/documents/inventaire-migration.test.mjs`
- `tests/documents/rubriques.test.mjs`
- `tests/documents/verification-retour-espaces-loisirs.mjs`
- `tests/integration/depot-pdf-local.mjs`
- `tests/integration/espaces-loisirs.test.mjs`
- `tests/integration/fixtures-inscriptions.mjs`
- `tests/integration/lancer-recette-locale.mjs`
- `tests/integration/recette-corrections-1.test.mjs`
- `tests/integration/verification-actions-cartes-navigateurs.mjs`
- `tests/integration/verification-annulation-postgres-navigateurs.mjs`
- `tests/integration/verification-centre-loisirs-navigateurs.mjs`
- `tests/integration/verification-composition-reelle-chrome.mjs`
- `tests/integration/verification-corrections-1-navigateurs.mjs`
- `tests/integration/verification-fin-recette-navigateurs.mjs`
- `tests/integration/verification-programmation-chrome.mjs`
- `tests/integration/verification-reference-publique.mjs`

Le premier contrôle du diff final a détecté une fin de ligne CRLF dans la version indexée de la feuille de route. La reprise par entrée UTF-8 normalisée en LF a conservé la section locale et sa sélection partielle.
Le contrôle du diff de l’arbre de travail a ensuite signalé une ligne vide finale dans cette même section. Elle a été retirée.
