# Lot B — Administration de la page Bénévoles

## Objectif, périmètre et état

Permettre de tenir la page publique à jour depuis l’administration existante. Les recettes manuelles Équipe salariée, Maintenance Admin+ et Permissions restent ouvertes. Travaux dans le worktree isolé `D:/Marie/FamillesRurales-reprise-technique-isolee`, détaché au commit `30a9b7a`. Le candidat `127.0.0.1:4188` et le volume `fr-candidat-commun-pg18` sont réservés aux recettes en cours.

## Fonctionnement implémenté

- La page `/Benevoles` reprend ses textes, listes, titres, deux illustrations et bouton Contact. Le même rendu sert à la page publique et à l’aperçu privé. Les 317 730 octets des deux illustrations historiques sont déjà fournis par le build Vite. Les nouvelles images optimisées sont stockées dans le catalogue privé et comptabilisées séparément dans Maintenance.
- L’éditeur utilise une structure JSON fermée pour les paragraphes, titres, sous-titres, listes, liens, gras et italique. React rend les textes comme du texte. Les liens sont limités aux chemins locaux et aux URL HTTPS. La mise en page reste imposée par les composants du site.
- Chaque section est modifiable, réorganisable, masquable ou récupérable. Les images JPG, PNG ou WebP sont décodées par l’optimiseur existant et conservées en WebP. Les droits et la révision sont vérifiés avant et après le dépôt. Le public ne reçoit que les fichiers référencés par les sections visibles de l’édition publiée.
- Le brouillon et le contenu public sont indépendants. La modification du catalogue est atomique et vérifie la révision. La publication remplace la page en une opération. Les anciennes versions et les sections en corbeille restent récupérables selon la politique de sept jours. La récupération alimente le brouillon. Une action de publication reste nécessaire.
- Les images sont protégées tant que le brouillon, une publication ou une version conservée les référence. Le nettoyage et les sauvegardes réutilisent l’inventaire du catalogue. Le journal réutilise la durée de conservation de trois mois. La purge définitive d’une entrée reste réservée à Direction et Admin+.
- La direction ou l’Admin+ peut initialiser les contenus. Un Gestionnaire habilité peut aussi lancer cette initialisation lorsque la fonctionnalité est ouverte. L’opération est explicite et idempotente. Aucun amorçage automatique en passant sur la page publique.

## Matrice et sauvegardes

| Fonction | Admin+ | Direction | Gestionnaire avec Bénévoles | Gestionnaire sans Bénévoles |
| --- | --- | --- | --- | --- |
| Lire, éditer, prévisualiser et publier | Oui | Oui | Oui | Refus |
| Transférer ou lire les ressources privées | Oui | Oui | Oui | Refus |
| Restaurer un contenu en brouillon | Oui | Oui | Oui | Refus |
| Supprimer définitivement une entrée | Oui | Oui | Refus | Refus |
| Accéder à d’autres espaces | Accès global | Accès global | Selon ses autres permissions | Selon ses permissions |
| Accéder aux fonctions techniques | Selon le profil technique | Accès limité aux fonctions métier existantes | Refus | Refus |

### Séquence de consolidation et bascule

1. Préserver les recettes en cours, figer leurs résultats, relever les écarts et composer des sélections isolées pour reprise technique, Équipe, Maintenance, Permissions et Bénévoles. Examiner ligne par ligne les interfaces ou modules communs, notamment le montage documentaire, les comptes, le catalogue, les indicateurs de stockage, la navigation et les procédures.
2. Préparer un lecteur et un backend de secours compatibles avec le catalogue éditorial et le schéma des permissions. Capturer l’empreinte du candidat et vérifier que chaque instance appelée utilise la version attendue.
3. En environnement cible autorisé, geler les écritures, attendre le drainage, inventorier les dépôts temporaires et sauvegarder le catalogue, les objets référencés et la base. Vérifier la restauration isolée avant la bascule. Conserver cette copie chiffrée et un relevé des révocations.
4. Appliquer les migrations dans l’ordre `008_parametres_maintenance.sql`, `009_espaces_gestion.sql`, `010_permission_benevoles.sql`, uniquement si elles sont encore nécessaires sur cette cible. Les étapes 009 et 010 se font pendant le même gel. Aligner la version applicative avant réouverture et contrôler les routes publiques indépendantes de la base.
5. La migration 009 renomme la colonne physique `role` en `role_metier` et incrémente les révisions d’accès. Les profils, facteurs TOTP, sessions et preuves sont conservés dans la base. Les anciennes preuves ne correspondent plus à la révision. Les anciennes requêtes d’autorisation qui exigent `role` échouent côté PostgreSQL. Vérifier la reconnexion, les droits de chacun et le traitement des codes de récupération ou invitations liés à une ancienne révision avant de lever le gel. Réémettre les codes devenus invalides selon les procédures existantes.
6. La migration 010 autorise la nouvelle valeur en base. Les tableaux de permissions existants demeurent identiques. N’initialiser la page qu’après contrôle de la Preview et autorisation de la cible persistante.
7. Si la bascule échoue, garder les écritures gelées et utiliser un backend **compatible** avec les données actuelles. Ne jamais recréer une colonne `role` lisible par l’ancienne administration sur une base déjà personnalisée. Un ancien lecteur strict de catalogue peut aussi refuser un catalogue contenant la page Bénévoles. Restaurer une copie antérieure implique une réconciliation vérifiée des documents, des permissions, des révocations et des changements éditoriaux avant remise en service. Les validations distantes de ce scénario restent obligatoires.

### Recette manuelle proposée

1. Connecter Direction, ouvrir les comptes, attribuer Bénévoles seul puis Bénévoles avec une autre permission. Vérifier qu’Utilisateurs et Maintenance restent absents du compte Gestionnaire et que leur accès direct échoue. Retirer le droit dans une seconde fenêtre et constater le refus de la session en cours.
2. Ouvrir la page historique sur ordinateur et mobile. Contrôler les deux images, les titres, le bouton Contact et la page obtenue depuis le menu public.
3. Dans Bénévoles, modifier le titre et créer une section avec un lien, deux paragraphes, du gras, de l’italique et une liste. Déplacer la section, masquer une section existante, tester Échap et clic extérieur. Vérifier que la saisie est conservée après le choix de reprendre l’édition.
4. Enregistrer et se reconnecter. Comparer aperçu et page publique, puis publier. Charger et remplacer une image, modifier son texte alternatif et vérifier qu’elle reste privée avant publication. Contrôler l’indicateur de stockage dans Maintenance.
5. Ouvrir deux fenêtres d’édition, enregistrer une modification dans la première et vérifier le refus de l’enregistrement ancien dans la seconde.
6. Supprimer une section, vérifier la corbeille et restaurer. Vérifier que la restauration reste masquée dans le brouillon. Récupérer une version précédente, prévisualiser puis publier. Vérifier les droits de suppression définitive et le filtrage du journal.
7. Rejouer les parcours courts Équipe, Restauration et Centre de loisirs avec des comptes disposant d’espaces distincts. Contrôler les documents partagés, les photos, les notifications, le gel et le maintien du site public.

## Traçabilité

L’écriture initiale d’une version de migration contenant des suppressions de sessions et de défis a été rejetée par le contrôle automatique. Cette version n’a été ni enregistrée ni exécutée. Le mécanisme retenu utilise un renommage de métadonnée et un changement de révision qui conservent les lignes. Le premier essai de création d’un fichier d’interface a aussi échoué sur un répertoire absent. Le composant a été placé avec les composants d’administration existants.

Le premier passage transversal a révélé quatre échecs de référence ou ciblés. Les doubles SQL ne simulaient pas encore l’amorçage du schéma renommé et le catalogue en mémoire partageait une référence éditoriale entre le brouillon et la version publique. Le premier passage PostgreSQL a également relevé une requête d’invitation qui lisait encore la colonne historique. Les corrections ont été soumises à une nouvelle exécution. Les résultats finaux sont ajoutés ci-dessous à l’issue du banc.

### Empreintes du lanceur historique

Les empreintes ont été recalculées sur les sources normalisées LF. Aucun contrôle retiré et aucune qualification Neon distante exécutée.

| Fichier | SHA-256 avant | SHA-256 après |
| --- | --- | --- |
| `server/auth/activation-code.js` | `FD334E8CD2735498E454EE44295762DAFC556169ED2AD579B0DA406B8D0F456B` | `AD8F6AFFAD8C3B7B1CAE04E4F870584FC459E4C285384BF58A04716008991598` |
| `server/auth/comptes.js` | `A4F34F37B37CAA8EC41B2E77ADFE3CCF46D1A8022EE0302BD348C71E868F41F8` | `330416215506448E28EDB00F6AC969136FB2DA2E5F7DC509A3F252D6F3FA2C89` |
| `server/auth/permissions.js` | `370CF0EFC2C606D91E1FEB969BDF76D4970846079E5A2F804A188ABF461BD19A` | `77B95C2F76C1C00E8E44187B49264950DA987A5002AC4AAD376B5FE02F8E8401` |
| `server/auth/sessions.js` | `1A05D30F43C17FE1F38EEAE929D4C404C117A1A56A48B897D6BA97E06CF80371` | `0CB2F083B30D5BA340816EBB63520A39430C923CB0D9050F5C26E815C7C87652` |
| `shared/espaces-administrables.js` | `004C058990CE00A11EC8A86BE8803AC8A7875755F9B40FBC1897A73EF9FC68F7` | `E0A4EEA896F67C08E5D06F148F3069D68E4DF025D0F4429E290138964A901715` |

### Commandes de qualification et de vérification

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 3
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-benevoles-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions
```

```powershell
node --test tests/documents/benevoles.test.mjs tests/auth/espaces-gestion.test.mjs
node --test tests/documents/benevoles.test.mjs tests/auth/port-operateur-postgres.test.mjs
node --test tests/documents/benevoles.test.mjs
npm.cmd run lint
git -c core.safecrlf=false diff --check
git status --short --branch
(Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:4188/' -TimeoutSec 5).StatusCode
```

Le lanceur déclenche les migrations et la restauration logique sur PostgreSQL jetable. Les requêtes d’API HTTP locales sont définies dans [le parcours Bénévoles](tests/integration/verification-benevoles-postgres.mjs) et [le parcours Permissions](tests/integration/verification-permissions-postgres.mjs). Aucun compte ni service externe appelé. Aucune dépendance du site ajoutée.

## Inventaire de consolidation

La comparaison a été faite en lecture seule. Les deux ensembles sont comparés sur les fichiers signalés par Git avec des fins de ligne normalisées. Les divergences sont des points de revue avant consolidation et n’ont fait l’objet d’aucune fusion.

```text
identiques 52
AGENTS.md
DEMARRER-RECETTE-LOCALE.md
QUALIFICATION-RETOUR-BACKEND.md
RECETTE-ADMINISTRATION-MAQUETTES.md
config/vercel.preview.json
scripts/recette/lancer-candidat-persistant.ps1
scripts/recette/marquer-preview.mjs
scripts/recette/servir-candidat-persistant.mjs
scripts/recette/verifier-build.mjs
server/documents/conservation-documentaire.js
server/documents/politique-maintenance.js
server/vercel/preview.js
src/admin/ArchivesMaintenance.jsx
src/admin/Connexion.jsx
src/admin/MaintenanceAdmin.jsx
src/admin/ModaleGestion.jsx
src/admin/ModifierMotDePasse.jsx
src/admin/documents/Corbeille.jsx
src/admin/documents/EcranRubriques.jsx
src/admin/documents/EditeurDocuments.jsx
src/admin/documents/OrdreDocuments.jsx
src/components/partials/PlanningCarrousel.jsx
src/components/partials/TeamCard.jsx
src/pages/TeamAnim.jsx
tests/integration/approfondissement-preview.test.mjs
tests/integration/candidat-postgres-local.mjs
tests/integration/hote-documentaire.mjs
tests/integration/lancer-recette-locale.mjs
tests/integration/navigateur-local.mjs
tests/integration/preview-vercel.test.mjs
tests/integration/verification-connexion-navigateurs.mjs
tests/integration/verification-contenus-metier-chrome.mjs
RAPPORT-EQUIPE-SALARIEE.md
RAPPORT-INTEGRATION-MAINTENANCE-EQUIPE.md
RAPPORT-MAINTENANCE-ADMIN-PLUS.md
RECETTE-CORRECTIFS-CLAVIER-MODALES.md
db/migrations/008_parametres_maintenance.sql
scripts/documents/portraits-equipe-locaux.mjs
server/documents/nettoyage-maintenance.js
server/documents/parametres-maintenance.js
server/documents/sauvegarde-maintenance.js
shared/parametres-maintenance.js
src/admin/ParametresMaintenance.jsx
src/admin/equipe/clientEquipe.js
src/admin/equipe/equipe.css
src/admin/maintenance-admin.css
src/admin/useFermetureModale.js
tests/documents/equipe.test.mjs
tests/integration/verification-equipe-maintenance-postgres.mjs
tests/integration/verification-equipe-navigateurs.mjs
tests/integration/verification-fermeture-modales-navigateurs.mjs
tests/integration/verification-maintenance-navigateurs.mjs
divergents 20
ROADMAP.md
scripts/recette/lancer-auth-neon-b.ps1
scripts/recette/qualifier-retour-backend-local.ps1
server/auth/documentaire.js
server/documents/catalogue.js
server/documents/indicateurs-stockage.js
server/documents/montage.js
server/documents/rapport-maintenance.js
server/documents/referentiel.js
src/admin/Administration.jsx
src/admin/CadreAdministration.jsx
src/admin/GestionComptes.jsx
src/admin/GestionDocumentaire.jsx
server/documents/controles-maintenance.js
server/documents/equipe-http.js
server/documents/equipe.js
server/documents/maintenance-http.js
src/admin/equipe/GestionEquipe.jsx
src/admin/rapportMaintenance.js
tests/documents/maintenance-admin-plus.test.mjs
candidat seul 0

worktree isole seul 29
scripts/auth/port-operateur-postgres.js
server/auth/activation-code.js
server/auth/comptes.js
server/auth/http.js
server/auth/permissions.js
server/auth/sessions.js
server/documents/operations.js
server/documents/rubriques.js
src/components/partials/BlocImageTexte.jsx
src/pages/Benevoles.jsx
tests/auth/port-operateur-postgres.test.mjs
RAPPORT-LOT-A-PERMISSIONS.md
RAPPORT-LOT-B-BENEVOLES.md
RAPPORT-REPRISE-TECHNIQUE-ISOLEE.md
db/migrations/009_espaces_gestion.sql
db/migrations/010_permission_benevoles.sql
server/documents/benevoles-http.js
server/documents/benevoles.js
shared/benevoles-historiques.js
shared/contenu-editorial.js
shared/espaces-administrables.js
src/admin/EditeurSectionBenevoles.jsx
src/admin/GestionBenevoles.jsx
src/components/ContenuBenevoles.jsx
src/editorialBenevoles.js
tests/auth/espaces-gestion.test.mjs
tests/documents/benevoles.test.mjs
tests/integration/verification-benevoles-postgres.mjs
tests/integration/verification-permissions-postgres.mjs
```

- Les changements propres à Bénévoles sont le modèle structuré, les données historiques, le rendu public, l’éditeur, la gestion et corbeille, le service de publication, la route privée et publique, la migration 010 et les nouveaux tests.
- Les changements communs sont la reprise de 009 et des lectures de profils, la gestion des comptes, du menu et du tableau de bord, les références du stockage, le journal, le banc PostgreSQL, les empreintes Neon B et les rapports.
- La proposition SQL opérateur historique `db/propositions/admin-plus.sql` devra être vérifiée si elle est retenue pour une future intervention avec le schéma post-009. Le port opérateur JavaScript prend en compte les deux états du schéma et sa sélection de colonne est testée.

```powershell
@'
const fs=require('node:fs');const path=require('node:path');const cp=require('node:child_process');const crypto=require('node:crypto');const courant=process.cwd();const candidat='D:/Marie/FamillesRurales-candidat-consolide';const lire=d=>new Set(cp.execFileSync('git',['--no-optional-locks','-c','core.quotepath=false','-c','safe.directory='+candidat,'status','--porcelain=v1','-uall'],{encoding:'utf8',cwd:d}).trimEnd().split(/\r?\n/).filter(Boolean).map(l=>l.slice(3)));const a=lire(candidat),b=lire(courant);const hash=(d,f)=>crypto.createHash('sha256').update(fs.readFileSync(path.join(d,f),'utf8').replaceAll('\r\n','\n')).digest('hex');for(const [g,l] of [['identiques',[...a].filter(f=>b.has(f)&&hash(candidat,f)===hash(courant,f))],['divergents',[...a].filter(f=>b.has(f)&&hash(candidat,f)!==hash(courant,f))],['candidat seul',[...a].filter(f=>!b.has(f))],['worktree isole seul',[...b].filter(f=>!a.has(f))]])console.log(g+' '+l.length+'\n'+l.join('\n'));
'@ | node
```

## Fonction Preview et réserves distantes

Le vérificateur de package local confirme Node `22.23.5`, `postgres@4.3.0`, `kysely@0.29.9`, `kysely-postgres-js@5.1.0`. La trace actualisée de l’entrée de Function inclut les modules Bénévoles. Elle compte **1 333 fichiers et 6 845 788 octets**. Le contrôle n’a repéré aucun des motifs de secrets recherchés. Le seul avertissement de résolution porte sur le module optionnel `@opentelemetry/api`, déjà documenté. La trace établit la fermeture locale des imports requis. Le bundle d’une Preview réelle, son identité, Blob, le runtime PDF Vercel, les fournisseurs, les relevés techniques réels, la sauvegarde indépendante et l’envoi e-mail demeurent à qualifier dans une fenêtre autorisée.

```powershell
node scripts/recette/verifier-package-preview.mjs
@'
import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const base = process.cwd()
const outils = join(process.env.TEMP, 'fr-reprise-technique-outils-30a9b7a', 'outils-trace', 'package.json')
const { nodeFileTrace } = createRequire(outils)('@vercel/nft')
const { fileList, warnings } = await nodeFileTrace(['api/[...route].js'], { base, processCwd: base })
const fichiers = [...fileList].map(chemin => chemin.replaceAll('\\', '/'))
for (const necessaire of ['server/documents/benevoles.js','server/documents/benevoles-http.js','shared/contenu-editorial.js','shared/benevoles-historiques.js']) {
  assert(fichiers.includes(necessaire), 'Import attendu absent : ' + necessaire)
}
for (const prefixe of ['node_modules/postgres/', 'node_modules/kysely/', 'node_modules/kysely-postgres-js/']) {
  assert(fichiers.some(fichier => fichier.startsWith(prefixe)), 'Dependance attendue absente : ' + prefixe)
}
let octets = 0
for (const fichier of fichiers) {
  assert(!/(?:^|\/)\.env(?:[/.]|$)|\.(?:pem|key)$/i.test(fichier), fichier)
  const chemin = join(base, fichier)
  octets += statSync(chemin).size
  assert(!/\b(?:postgres(?:ql)?:\/\/[^\/\s:'"]+:[^@\s'"]+@|vercel_blob_rw_[A-Za-z0-9_]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(readFileSync(chemin, 'utf8')), 'Motif sensible dans ' + fichier)
}
const avis = [...warnings].map(warning => warning.message.split('\n')[0])
console.log(JSON.stringify({ fichiers: fichiers.length, octets, avis }))
'@ | node --input-type=module
```

## Qualification transversale finale

| Contrôle | Attendu | Résultat et statut |
| --- | --- | --- |
| Suite Node complète | Préserver les 263 tests du lot A et couvrir éditorial, images, concurrence et port opérateur | **267/267, réussi**, aucun test sauté |
| Banc PostgreSQL jetable | Conserver les acquis et qualifier les migrations, le refus de l’ancien backend, le nouveau profil et la reprise | **18/18, réussi**. Neuf tests Équipe, Maintenance et gel, sept Permissions et Bénévoles, deux notifications avec transport fictif |
| Restauration logique | Retrouver profils, sessions, révisions et droits, preuves, TOTP, journal, catalogue et fichiers | **Réussie**. Empreintes de onze relevés cohérentes entre source et copie |
| Build public et Preview statique | Conserver les PDF historiques, vérifier la séparation du fallback SPA et des API | **Réussi**. Neuf PDF publics identiques. Preview statique vérifiée |
| Chrome à 1440 et 390 px | Contrôler la page historique, la page publiée, le menu Gestionnaire et le pied de l’éditeur | **Réussi**, captures inspectées |
| ESLint et `git diff --check` | Aucun problème bloquant | **Réussis** |
| Candidat de recette port 4188 | Réponse du candidat existant | **HTTP 200**. Aucune migration 009 ou 010 ni initialisation de Bénévoles sur son volume |
| Recettes manuelles Équipe, Maintenance, Permissions et Bénévoles | Validation de la responsable technique | **En attente** |
| Qualification Vercel, Blob et fournisseurs | Obtenir les preuves dans l’environnement de recette réel | **Non exécutée**. Accès distant et autorisations à préparer |

Les passages intermédiaires ont aussi permis de corriger un mauvais nom de propriété de réservation d’image et une jointure du scénario SQL avec la mauvaise clé de preuve. Le dernier passage a comparé les preuves via la session PostgreSQL et les onze relevés de la copie logique. L’ajustement du pied de modale a été rejoué après l’inspection des premières captures.

### Captures

| Écran | Ordinateur | Mobile |
| --- | --- | --- |
| Page historique | [1440 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-5c14b110d1464f589abcc1fb7361b0c5/captures-integration/chrome-benevoles-historique-1440.png>) | [390 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-5c14b110d1464f589abcc1fb7361b0c5/captures-integration/chrome-benevoles-historique-390.png>) |
| Page publiée | [1440 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-5c14b110d1464f589abcc1fb7361b0c5/captures-integration/chrome-benevoles-public-1440.png>) | [390 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-5c14b110d1464f589abcc1fb7361b0c5/captures-integration/chrome-benevoles-public-390.png>) |
| Administration | [1440 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-5c14b110d1464f589abcc1fb7361b0c5/captures-integration/chrome-benevoles-administration-1440.png>) | [390 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-5c14b110d1464f589abcc1fb7361b0c5/captures-integration/chrome-benevoles-administration-390.png>) |
| Éditeur de section | [1440 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-5c14b110d1464f589abcc1fb7361b0c5/captures-integration/chrome-benevoles-editeur-1440.png>) | [390 px](<C:/Users/Elden/AppData/Local/Temp/fr-reprise-technique-outils-30a9b7a/fr-source-secours-5c14b110d1464f589abcc1fb7361b0c5/captures-integration/chrome-benevoles-editeur-390.png>) |

Les captures publiques présentent la barre horizontale liée à la largeur `100vw` du pied de page commun en présence d’une barre verticale classique. Cette règle figurait déjà dans `src/components/layout/footer.css`. Le lot conserve la mise en page historique. Les actions de l’éditeur restent accessibles au bas de la modale lors du défilement.

Les modifications restent locales, sans commit. Le lot B est qualifié localement et proposé pour recette manuelle. L’application des migrations sur une cible persistante, l’amorçage persistant, les opérations de consolidation Git et les actions distantes restent à autoriser séparément.
