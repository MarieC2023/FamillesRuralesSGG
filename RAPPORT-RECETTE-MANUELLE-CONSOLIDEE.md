# Recette manuelle consolidée — corrections préparées

La responsable a validé le candidat de référence à l’issue des corrections successives, y compris le dernier ajustement de l’équipe salariée. Le présent rapport conserve les preuves et les attentes à la date de cette campagne. Consulter [la matrice courante](FINALISATION.md).

## Périmètre

Travail dans `D:/Marie/FamillesRurales-corrections-recette-isolee`, worktree détaché à `30a9b7a` créé à partir de la révision du candidat et de ses 115 fichiers de travail. Le code de la recette en cours reste dans `D:/Marie/FamillesRurales-reprise-technique-isolee`. La recette sur 4188 a conservé son écoute, et Docker affichait le même démarrage et zéro redémarrage lors du contrôle final. Aucun accès de test au site 4188 ni écriture sur son volume. Les migrations 008, 009 et 010 et les modifications manuelles sont préservées. Les exécutions du banc PostgreSQL portent sur ses données jetables uniquement.

La responsable a validé sur le candidat précédent les connexions par Entrée et successives, la publication et les opérations Équipe avec portraits, la restauration, les fermetures et confirmations de saisie, le responsive Utilisateurs, les comptes et permissions, la récupération d’accès et la prévisualisation Bénévoles. Les nouveaux changements attendent une recette distincte.

## Montage PDF et preuves

Le candidat persistant cherchait QPDF 12.4.3 et Sharp dans le dossier `familles-rurales-prototypes-38c20f09` directement sous `TEMP`. Le QPDF était absent de ce chemin. Le banc qualifié redéfinissait `TEMP` sous `fr-reprise-technique-outils-30a9b7a`, où QPDF, le prototype Sharp et ses bibliothèques étaient disponibles. La nouvelle résolution utilise le cache direct puis le cache de qualification, ou le dossier fourni par `FR_PDF_OUTILS_LOCAUX` quand il est explicitement configuré. Elle contrôle QPDF et Python au démarrage, identifie un Sharp indisponible et conserve les validations QPDF, WinRT, WebP et DOCX. La sortie d’échec reste expurgée. Aucun téléchargement.

La CLI a rendu un PDF de deux pages en deux WebP avec l’environnement Windows habituel. Le test Chrome a monté le même validateur dans un serveur jetable et a effectué composition de PDF réels, ajout d’image et d’annexe Word, conversion, prévisualisation privée, publication et vérification du carrousel public dans l’ordre choisi. Les neuf PDF historiques sont restés identiques dans la vérification du build public.

Le candidat actuellement lancé sur 4188 conserve sa configuration précédente. Le prochain redémarrage ou basculement contrôlé permettra de vérifier la capacité de composition sur le candidat persistant. En Vercel Preview, qualifier séparément le moteur Linux, le manifeste d’artefact, les limites de poids et mémoire, les fichiers temporaires, l’aperçu privé, la publication et les liens publics. Le build Preview local démontre le marquage et l’absence de fichiers historiques exposés.

## Corrections et points de recette

| Périmètre | Changements | À vérifier lors de la recette |
| --- | --- | --- |
| Avatar et cloche | En-tête et petite croix dédiée. Échap, clic extérieur et restitution du focus conservés. | Ouvrir les deux panneaux au clavier et à la souris. Fermer par croix, Échap et clic extérieur. |
| Équipe salariée | Grille limitée à quatre colonnes, avec trois, deux puis une colonne selon la largeur. Actions en bas, icône d’historique nommée et dotée d’une infobulle. Confirmation temporaire visible même en bas de page, après la réponse serveur. | Créer, modifier le portrait, réordonner, masquer, supprimer puis restaurer. Vérifier les messages et leur séparation du centre de notifications. Contrôler les cartes à cinq largeurs. |
| Utilisateurs | Statut actif insécable. Nombre d’espaces et détail dépliable. Désactivation avec révocation immédiate, conservation des données et réactivation expliquées. Le texte d’échec de connexion reste générique. | Accorder les cinq espaces à un Gestionnaire, déplier le détail et vérifier ses restrictions. Contrôler les dialogues de désactivation et réactivation. |
| Accès sans session | Logo, identité, accès direct à la modale existante, retour au site et message lors de la fin de session constatée. | Ouvrir `/administration` sans session, fermer la modale, se connecter puis retester à expiration de session. |
| Bénévoles | Cartes, états publiés et brouillon, édition dans une zone visuelle avec paragraphes, titres, gras, italique, listes, liens et annulation/rétablissement. Le collage est textuel, la sortie est structurée et contrôlée de nouveau par le serveur. Ajout et remplacement d’images depuis les cartes, retrait, ordre et texte alternatif dans l’éditeur. Consultation privée des versions récupérables, reprise de la publication ou du titre seul dans le brouillon. | Vérifier les commandes de formatage et les liens, l’annulation de saisie, les images, l’aperçu, le titre seul, l’abandon du brouillon et une publication volontaire. Vérifier le refus d’accès à l’historique depuis un compte hors périmètre. |
| Maintenance | Tableau des dépendances sur ordinateur, lignes étiquetées sur mobile. Les niveaux inconnus restent signalés. | Comparer installée, disponible, criticité et action recommandée à un relevé attesté. |
| Stockage | Le catalogue complet couvre les fichiers stockés référencés selon son périmètre. Le résumé Archives agrège les fichiers distincts des archives. La ventilation range chaque fichier une fois, par exemple sous Original s’il est également utilisé par une publication. Deux WebP historiques Bénévoles, **317 730 octets**, sont affichés séparément du catalogue dynamique. | Comparer tableau de bord, résumé Archives, ventilation et export sur le même état. L’écart d’environ 2 Mo doit être relu sur le candidat suivant. Les anciens relevés de 77,54 Mo, 12,22 Mo et 10,22 Mo n’ont pas été reconstitués sur la base de recette. |
| Sauvegardes | Lecture d’une attestation locale privée fournie par `FR_PREUVE_RESTAURATION_LOCALE`. Le document JSON attendu contient `date` ISO, `relations` et `preuve: "postgresql_jetable_verifie"`. Le rapport révèle uniquement date, environnement local, périmètre, nombre et résultat. | Fournir sur le prochain candidat l’attestation de l’opération qualifiée, avec la date exacte du journal. Les sauvegardes fournisseur restent soumises à une preuve distincte. |
| E-mail | Adaptateur Resend testé avec une réponse HTTP simulée. La route exige une Preview attestée et activée explicitement, un Admin+ avec preuve fraîche et le seul destinataire configuré et enregistré. Adresse et contenu sont bornés, aucun envoi par défaut. | Qualifier d’abord le fournisseur et le domaine, puis un test autorisé sur Preview. L’acceptation d’une requête par le fournisseur ne suffit pas à démontrer sa livraison. |

### Courriel — préparation du test séparé

Resend documente un plafond gratuit de 100 messages par jour. L’envoi à des destinataires usuels demande un domaine contrôlé et vérifié. Le transport de recette attend côté serveur `FR_MAINTENANCE_MAIL_TEST=autorise`, `FR_MAINTENANCE_RESEND_KEY`, `FR_MAINTENANCE_MAIL_EXPEDITEUR` et `FR_MAINTENANCE_MAIL_DESTINATAIRE`. La clé d’idempotence est commune à la journée UTC pour ce test fixe. Le compte, le domaine/DNS et le secret restreint restent à autoriser. Le transport est interdit hors Preview par sa garde. Ce branchement concerne l’e-mail de test, sans déclencher les alertes automatiques. Ne pas injecter les variables dans le client et ne pas les réutiliser en production. Une qualification séparée vérifiera une acceptation, puis l’événement de livraison dans la console, et désactivera le test après usage. Sources consultées : [tarifs](https://resend.com/pricing), [envoi et idempotence](https://resend.com/docs/api-reference/emails/send-email), [domaines](https://resend.com/docs/dashboard/domains/introduction), [adresses de simulation](https://resend.com/docs/dashboard/emails/send-test-emails).

### Vérifications

Le scénario de composition Chrome est réussi. Les deux scénarios de l’éditeur visuel Chrome et Firefox sont réussis aux largeurs 320, 390, 768, 1024 et 1440 px, avec mise en forme d’une sélection et prévisualisation. La première fixture mémoire manquait de permissions Bénévoles et a retourné 403, puis a été adaptée. Le groupe de navigateurs existant a obtenu 14 succès sur 15 au premier passage. La reprise du scénario Firefox d’ouverture et fermeture de la confirmation imbriquée a réussi. Le banc PostgreSQL jetable a terminé 20 contrôles, avec les restaurations logiques avant et après migrations. Le build public et le build statique Preview ont réussi. Lint sans avertissement après extraction de la lecture du modèle éditorial dans son module. Le premier lancement de la suite hors du `TEMP` qualifié avait 7 échecs de prévol Neon hors réseau ; la relance réutilise le dossier qualifié sans accès à Neon.
### Relevé des commandes

Les inspections initiales ont utilisé `Get-Content -Raw -Encoding UTF8` sur la pièce jointe, `git status --short --branch`, `rg` et des lectures locales ciblées. Une recherche de plusieurs chemins avec accolades a été refusée par PowerShell ; les lectures ont été refaites avec des chemins explicites. Le premier lint a signalé un export non-composant dans un fichier React ; la lecture du modèle est désormais dans `lireBlocsEditorial.js`. Le premier test du titre tentait de supprimer une section via l’enregistrement ; il conserve maintenant la section et exerce la préservation des modifications. Le premier test de navigateur Bénévoles utilisait un profil sans permissions personnalisables ; la version finale utilise une fixture propre au schéma simulé. Le prévol hors réseau a encore signalé un blocage après reprise du dossier temporaire : le verrou du dialecte manquait dans le sous-dossier `scram`. Son original historique a été retrouvé et recopié seulement après contrôle de l’empreinte attendue. La suite finale passe **273 tests sur 273**, sans test ignoré. Le dernier build public et ESLint ont réussi sans avertissement ESLint, ainsi que git diff --check.

#### pdf-cache

```powershell
$frCache='familles-rurales-prototypes-38c20f09/outils/qpdf-win/qpdf-12.4.3-mingw64/bin/qpdf.exe'
[pscustomobject]@{CacheDirect = Test-Path (Join-Path $env:TEMP $frCache); CacheQualification = Test-Path (Join-Path (Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a') $frCache)} | Format-List
```

#### pdf

```powershell
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location) 'dist'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
$env:FR_PDF_REEL='D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/deux-pages-distinctes.pdf'
$env:FR_PDF_SUPPLEMENT='D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/fixtures/annexe-synthetique.pdf'
$env:FR_ANNEXE_DOCX='D:/Marie/FamillesRurales-reprise-locale/composition-1213/annexe-de-recette.docx'
$env:FR_PAGES_IMPORT='3'
node --test tests/integration/verification-composition-reelle-chrome.mjs
exit $LASTEXITCODE
```

#### brows

```powershell
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location) 'dist'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node --test --test-concurrency=1 tests/integration/verification-connexion-navigateurs.mjs tests/integration/verification-fermeture-modales-navigateurs.mjs tests/integration/verification-maintenance-navigateurs.mjs tests/integration/verification-firefox-recette.mjs | Tee-Object -FilePath (Join-Path $env:TEMP 'fr-corrections-recette-navigateurs.log') | Select-String '^# (tests|pass|fail)|^not ok'
exit $LASTEXITCODE
```

#### firefox-reprise

```powershell
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path (Get-Location) 'dist'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node --test --test-name-pattern 'firefox protège la saisie' tests/integration/verification-fermeture-modales-navigateurs.mjs
exit $LASTEXITCODE
```

#### preview

```powershell
$env:FR_CANDIDAT_DIST=Join-Path $env:TEMP ('fr-ergo-preview-'+[guid]::NewGuid().ToString('N'))
@'
import { compilerStatiquePreview } from './scripts/recette/marquer-preview.mjs'
await compilerStatiquePreview({configLoader:'runner', logLevel:'error', outDir:process.env.FR_CANDIDAT_DIST})
'@ | node --input-type=module
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs $env:FR_CANDIDAT_DIST --preview
exit $LASTEXITCODE
```

#### banc

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions | Tee-Object -FilePath (Join-Path $frBanc 'postgres-ergo-final.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|compatibilit|Build'
exit $LASTEXITCODE
```

#### editeur-fin

```powershell
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_PREPARATIONS_PG_PORT=''
$env:FR_CAPTURES_AUTH=''
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-build.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node --test --test-concurrency=1 tests/integration/verification-editeur-recette-navigateurs.mjs
exit $LASTEXITCODE
```

#### suite-verifiee

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-ergo-verifiee.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

#### verrou

```powershell
$ErrorActionPreference='Stop'
$frVerrou='D:/Marie/FamillesRurales-reprise-locale/scram/package-lock.json'
$frCopie=Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a/familles-rurales-prototypes-38c20f09/scram/package-lock.json'
$frAttendu='87368F12459F79D40E44D201CC040D719E46549442FF8FB4061C7D3176FB3BA2'
if ((Get-FileHash -LiteralPath $frVerrou).Hash -cne $frAttendu) { throw 'Empreinte inattendue sur le verrou historique' }
if (Test-Path -LiteralPath $frCopie) { throw 'Le fichier de destination a change' }
Copy-Item -LiteralPath $frVerrou -Destination $frCopie
if ((Get-FileHash -LiteralPath $frCopie).Hash -cne $frAttendu) { throw 'Copie divergente' }
'Verrou historique recopie dans le banc temporaire avec SHA-256 identique'
```

#### suite-consolidee

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-ergo-consolidee.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

#### etat-4188

```powershell
Get-NetTCPConnection -LocalPort 4188 -State Listen | Select-Object LocalAddress,LocalPort
docker.exe inspect --format '{{.State.Running}} {{.State.StartedAt}} {{.RestartCount}}' 16a53d5165da6f7089b0f35f674c39c63930f32457f6c9a3a6ce9a19052c6171
```

#### build-final

```powershell
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 5
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-build.mjs
exit $LASTEXITCODE
```

#### lint-final

```powershell
npm.cmd run lint
```

#### diff

```powershell
git -c core.safecrlf=false diff --check
```
## Préparation de la bascule suivante

Voir le [plan opérationnel](PREPARATION-PROCHAIN-CANDIDAT-LOCAL.md) pour le relevé de stockage unique, les outils PDF stabilisés, l’attestation locale et la recette ciblée. Le [guide Resend](GUIDE-QUALIFICATION-RESEND.md) sépare l’activation du test fournisseur et les alertes automatiques. Aucun basculement effectué.
