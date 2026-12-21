# Corrections transversales de la recette locale

## Périmètre

Intervention dans `D:/Marie/FamillesRurales-reprise-technique-isolee` au commit de base `30a9b7a`. Les travaux Équipe, Maintenance, Permissions et Bénévoles restent soumis à la recette manuelle. Le candidat persistant sur le port 4188 est resté séparé. Les migrations 009 et 010 et les modifications de données de test concernent uniquement les bancs jetables.

## Anomalies et corrections

| Point | Cause ou constat | Correction et preuve attendue |
| --- | --- | --- |
| ANO-008 | Chaque demande admise alimentait une fenêtre avant le hachage ou le TOTP. Les authentifications réussies restaient en mémoire. La déconnexion ne touche pas aux compteurs. Better Auth a son limiteur natif désactivé et les fenêtres applicatives persistent dans PostgreSQL. | Une réussite certifiée retire exactement une réservation dans chaque dimension concernée, sous le même verrou que la réservation. Les autres échecs et demandes en cours sont conservés. Les seuils restent identiques. Les tests exercent un mélange de succès et d’échecs, les anciens plafonds IP et compte, le TOTP et des cycles entre deux comptes. |
| ANO-009 | Le texte affichait le délai initial sans minuteur. | La boîte de connexion décompte à partir de `Retry-After` sur son horloge monotone. Le formulaire bloque la soumission et le bouton est réactivé à l’expiration, sans requête automatique. Le serveur demeure la source de vérité. Les tests Chrome et Firefox injectent un vrai HTTP 429 local et vérifient le décompte, l’absence d’appel et la réactivation. |
| ANO-001 et ANO-010 | Sur le candidat persistant, `/TeamAnim` avait le marqueur connecté et l’API publique renvoyait huit fiches au moment du contrôle. La liste publique était chargée uniquement au montage. Une fiche restaurée est volontairement masquée par le serveur. L’état exact de la fiche au premier essai manuel est inconnu. | Relecture au retour dans l’onglet et toutes les 30 secondes tant qu’il est visible, sans requêtes concurrentes. Le parcours jetable crée un salarié différent des huit historiques, vérifie son portrait public, le retrait de l’ancienne URL, la restauration masquée et le réaffichage explicite. |
| ANO-002 | Une modification remplaçait la fiche courante. | L’historique commun reçoit la fiche précédente et les références du portrait. Une confirmation est requise. La récupération est journalisée et remet la fiche en état masqué. Le nettoyage tient compte des références et de leur période de récupération. |
| ANO-003 | Le retour générique pouvait manquer de visibilité, notamment lors de modifications rapides. | Retour visuel dans une zone de statut après confirmation HTTP, avec libellés de création, modification, portrait, ordre, visibilité, retrait et récupération. Les erreurs restent dans la modale avec la reprise existante. |
| ANO-004 | Le panneau réagissait au bouton et à Échap, sans traitement du clic hors panneau. | Écoute du clic extérieur, fermeture explicite et retour du focus lors de la fermeture volontaire. Les dialogues et confirmations de saisie gardent leurs propres protections. |
| ANO-005 | La largeur minimale du tableau obligeait à défiler latéralement sur mobile. | Le tableau desktop devient une liste de cartes étiquetées sur petit écran. Les filtres passent sur une colonne et les actions, rôles, permissions et modales sont conservés. |
| Pied de page | Le composant partagé prenait `100vw`, qui inclut la barre de défilement verticale. | Largeur du conteneur à `100%`. Contrôle des liens et du pied de page à 320, 390, 768, 1024 et 1440 px sur plusieurs routes publiques. |
| ANO-006 | Les prompts concaténaient une suggestion générale et pouvaient omettre la preuve locale. | Les prompts indiquent la cible, la révision connue, le constat ou la prévention, la preuve horodatée, ce qui reste à confirmer et les contrôles avec leurs restrictions. La consultation du texte est repliée par défaut. La copie reste une action séparée. Les avis de sécurité nominatifs par dépendance rejoignent les actions. |
| ANO-007 | La route `/email-test` vérifie la preuve fraîche, puis retourne volontairement `TRANSPORT_TECHNIQUE_NON_CONFIGURE`. Définir un destinataire ne configure aucun transport. | Le tableau de bord explique la différence entre destinataire, transport et autorisation. La qualification réelle requiert une décision de fournisseur et une fenêtre autorisée. Aucun envoi réel effectué. |
| Budget et alertes | Input en octets et champ courrier limité par son libellé. | Saisie en Mo ou Go, conversion décimale en octets, champ e-mail sur la largeur disponible, conservation de la configuration existante. Pourcentage calculé uniquement si la référence et le volume sont attestés, seuils et nature de la référence affichés. |
| Mises à jour et archives | Liste brute et catégorie protégée sans règle expliquée. | Versions installée et disponible, nature, avis et action lorsque connus. Simulation d’archive étiquetée avec durée et date d’éligibilité lorsqu’elles existent. Les catégories protégées restent en attente d’arbitrage. |
| Volumes et rapport Markdown | Le catalogue complet et le tableau de bord n’exposaient pas forcément le même périmètre. La ventilation exclusive des fichiers peut légitimement différer de l’ensemble des fichiers référencés par les archives. Le rapport appelait la preuve locale « Vercel Functions ». | Le total des archives documentaires vient du même calcul dédupliqué que la modale. Le rapport et Maintenance utilisent les mêmes unités et répartitions. Les portraits et images Bénévoles ont leurs propres lignes. L’API locale est identifiée, la dernière tentative est distincte du succès attesté, et la preuve Vercel distante reste ouverte. |
| Camps | La grille pouvait étirer une carte vide à la hauteur d’une carte avec visuel. | L’état vide indique l’absence de contenu et la carte adopte la hauteur de ses éléments. Les cartes avec contenu conservent leurs dimensions. |

### Interprétation des valeurs des captures

Les valeurs de 65,61, 76,52, 77,45 et 12,22 Mo ne permettent pas de reconstituer une différence d’octets sans instant commun, configuration et liste de fichiers. 10 216 849 octets correspondent à environ 10,22 Mo. Les mesures distinguent maintenant le tableau de bord métier, le catalogue complet de Maintenance, les fichiers uniques référencés dans les archives et la ventilation où chaque fichier n’occupe qu’une seule ligne. La mesure physique et le quota attesté restent séparés. Aucune occupation n’est estimée en l’absence de données.

### Qualification du fournisseur e-mail

Aucun fournisseur d’e-mail technique réel n’est attesté ou configuré dans le dépôt. La qualification nécessite une décision explicite sur le fournisseur et le plafond gratuit applicable, y compris les conditions de blocage en cas de dépassement. Préparer une Preview protégée, une identité d’expéditeur vérifiée, une adresse de recette autorisée, un secret limité à l’envoi et isolé de la production, un délai maximal, des erreurs expurgées et une preuve de livraison. Avant activation du bouton, vérifier la capacité serveur, la protection de l’origine, la preuve Admin+ récente et l’autorisation d’envoi. Avec une validation séparée, réaliser un seul envoi de test, vérifier sa réception et l’absence de fuite, puis désactiver ou révoquer la capacité de recette. Ne pas transmettre de secret ni d’adresse personnelle dans le rapport. Les tests avec transport fictif couvrent la file locale seulement.

## Consolidation et recette

1. Relever et conserver les travaux des deux worktrees. Qualifier les corrections sur une copie intégrant 008, puis 009 et 010, avec restauration logique et verrou de compatibilité.
2. Préparer un lecteur et un backend de secours compatibles avec l’archive précédente des fiches de l’équipe, l’éditorial Bénévoles et les permissions. Une ancienne version peut refuser le catalogue après le premier archivage de fiche. Garder les écritures gelées et le repli public compatible disponible avant toute migration ou activation.
3. En recette manuelle, alterner Direction et Gestionnaire, vérifier une expiration de délai, puis exécuter le cycle d’un salarié de test complet. Comparer les fiches publiques à leur état de visibilité et vérifier la récupération du texte et du portrait. Tester les retours après changement d’ordre et fermeture des notifications.
4. Sur mobile, tester les filtres et les modales Utilisateurs, puis Maintenance à 320 et 390 px. Vérifier les unités du budget, la reprise des destinataires, la consultation du prompt, les archives et le PDF public. Comparer Maintenance, modale Archives et export sur un même relevé.
5. Les autorisations distinctes couvrent la consolidation Git, les migrations sur le volume persistant, la création ou modification de ressources distantes, la Preview, le Blob, le runtime PDF Vercel, les fournisseurs, la sauvegarde indépendante et l’envoi d’e-mail. Aucune purge réelle n’est requise pour la qualification locale.

## Fichiers et commandes

- Authentification et décompte. `server/auth/http.js`, `server/auth/limitation.js`, `src/admin/Connexion.jsx`, doubles de test et vérifications navigateur.
- Équipe. `server/documents/equipe.js`, `server/documents/catalogue.js`, `src/admin/equipe/GestionEquipe.jsx`, `src/pages/TeamAnim.jsx`, `src/admin/GestionDocumentaire.jsx`, scénarios PostgreSQL locaux.
- Ergonomie. `src/admin/CadreAdministration.jsx`, `src/admin/GestionComptes.jsx`, `src/admin/maquettes-administration.css`, `src/admin/documents/ContenusPage.jsx`, `src/components/layout/footer.css`.
- Maintenance. `server/documents/conservation-documentaire.js`, `server/documents/indicateurs-stockage.js`, `server/documents/rapport-maintenance.js`, `src/admin/MaintenanceAdmin.jsx`, `src/admin/ArchivesMaintenance.jsx`, `src/admin/ParametresMaintenance.jsx`, `src/admin/rapportMaintenance.js`, tests et procédures.
- Aucun changement de dépendance ni nouvelle migration. Les deux empreintes du lanceur historique ont été renouvelées après contrôle des fichiers exacts.

- `server/auth/http.js` de `43956098A3CB2521E7267AE08C5C78247DA1E9469573513DBF5789D85D06A537` à `C54C47C037C68883406D1216BD2331A40ADD9651698472FE6673FDE45BCA0FB3`
- `server/auth/limitation.js` de `3E43C5AD18E94D8F154DADF0A86F09B3EC2CA0CF633187DF60A2DFDE0D530AA0` à `BC9E8DCAE344A60C30DC70A59D3D2CE39F6712A73122BE451E029E46302218C6`

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 3
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-corrections-transversales-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions
```

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_CAPTURES_AUTH=Join-Path $frBanc ('corrections-navigateurs-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $env:FR_CAPTURES_AUTH | Out-Null
Write-Output "Captures ${env:FR_CAPTURES_AUTH}"
node --test --test-concurrency=1 tests/integration/verification-connexion-navigateurs.mjs tests/integration/verification-maintenance-navigateurs.mjs tests/integration/verification-fermeture-modales-navigateurs.mjs
exit $LASTEXITCODE
```

```powershell
npm.cmd run lint
git -c core.safecrlf=false diff --check
git status --short --branch
```

Les requêtes SQL et HTTP de qualification sont reproductibles à partir des scripts correspondants. Aucune requête SQL ou mutation n’a été faite sur la recette persistante. L’observation de son état utilisait deux GET sur `/api/documents/equipe` et `/TeamAnim`. Le premier affichage PowerShell du résultat a été refusé pour conversion `PSCustomObject` en mode contraint. L’affichage a réussi avec une simple table de hachage. Les premières exécutions ont révélé un ancien test TOTP qui comptait deux succès parmi les cinq tentatives et une attente de purge qui ne tenait pas compte du nouveau portrait restaurable. Le test TOTP a été adapté pour conserver cinq vrais échecs. La purge définitive d’une fiche, lorsqu’elle est explicitement demandée par un rôle habilité, libère aussi son historique. Les substitutions de libellés Maintenance ont nécessité des motifs adaptés aux apostrophes et accents du module.

## Isolation de la recette et suspension des visuels

La nouvelle consigne a été inscrite dans `AGENTS.md`. Depuis sa réception, les passes Chrome et Firefox exécutent les assertions fonctionnelles et de mise en page sans prendre de capture. Les captures déjà créées avant cette consigne restent en place. La validation visuelle est réservée à la responsable technique.

- Les scénarios récents exécutent l’API de test sur `127.0.0.1` avec un port libre. Les profils Chrome et Firefox sont créés dans des dossiers temporaires. Les comptes sont synthétiques. Le banc PostgreSQL fait correspondre le port choisi à l’identifiant du conteneur jetable vérifié. Les tests à stockage mémoire ne contactent pas PostgreSQL.
- Le seul ancien scénario repéré avec une URL explicite sur le port 4188 vérifiait les liens publics par GET sans authentification. Il n’était pas dans les commandes de qualification transversale analysées. Ce scénario utilise désormais le serveur jetable commun. Le contrôle des seize liens a été conservé.
- Le banc HTTP, le navigateur commun et le connecteur PostgreSQL refusent les ports réservés à la recette. Le lancement manuel existant passe par un paramètre explicite réservé à son script. Les assertions automatisées couvrent le refus HTTP 4188 et PostgreSQL 59002 avant toute connexion. Le serveur manuel n’a pas été redémarré.
- Les sources présentes dans le worktree du candidat manuel utilisent encore la réservation antérieure aux corrections. Les commandes de qualification examinées ne montrent aucun appel d’authentification vers ce candidat. L’examen ne permet pas de reconstituer les requêtes à l’origine du blocage signalé. Les journaux, sessions et compteurs de recette manuelle n’ont pas été consultés ou modifiés.
- La carte Camps a maintenant un contrôle de mesure sur les cinq largeurs. Même lorsqu’un brouillon existe, la carte sans publication conserve son état vide explicite et son bloc visuel a une hauteur nulle. L’ancienne hauteur réservée est conservée sur les cartes avec publication.

### Relevé sans image après la nouvelle consigne

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node node_modules/vite/bin/vite.js build --configLoader runner | Select-Object -Last 3
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node scripts/recette/verifier-build.mjs
if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Tee-Object -FilePath (Join-Path $frBanc 'suite-corrections-isolees-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok'
exit $LASTEXITCODE
```

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions
```

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
node --test --test-concurrency=1 --test-name-pattern 'Retry-After|pied de page|Maintenance Admin|carte Camps|seize liens' tests/integration/verification-connexion-navigateurs.mjs tests/integration/verification-maintenance-navigateurs.mjs tests/integration/verification-firefox-recette.mjs
exit $LASTEXITCODE
```

```powershell
$ErrorActionPreference='Stop'
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
node --test tests/integration/verification-firefox-recette.mjs
exit $LASTEXITCODE
```

Le premier déplacement du contrôle public Firefox a exposé un ordre incorrect des commandes BiDi. La demande de changement de taille était faite avant la première navigation et Firefox a répondu `unsupported operation`. Le parcours isolé a été ajusté et rejoué sans modifier les assertions sur les liens publics.

### Résultats finaux et état Git

- Suite de référence isolée : 270 réussis, aucun échec ni test ignoré. Le journal TAP `suite-corrections-isolees-tap.log` est conservé dans le dossier temporaire du banc. Le build public vérifie les neuf PDF historiques, le retrait des sondes et l’exclusion de l’API du repli SPA. Le build local de Preview vérifie son marqueur et l’absence de données historiques embarquées dans l’artefact connecté. Le déploiement Vercel demeure hors périmètre.
- Navigateurs : Chrome et Firefox ont exercé le délai `Retry-After`, la réactivation et l’absence de nouvel appel pendant le blocage. Les assertions fonctionnelles et responsive couvrent notamment Maintenance, le pied de page et la carte Camps. Après la correction de l’ordre des commandes BiDi, Firefox a vérifié les seize liens et le chargement du visuel public sur le serveur jetable. Aucune capture après la nouvelle consigne. Les tests précédemment réussis sont réutilisés pour les parcours sans changement pertinent.
- `npm.cmd run lint` et `git diff --check` se terminent avec le code 0. Le second signale les conversions LF vers CRLF de la configuration locale. `git rev-parse --short HEAD` donne `30a9b7a`. `git status --short --branch` affiche un HEAD détaché et les travaux locaux. `git diff --cached --name-only` ne renvoie aucun fichier. Aucun commit ni modification de dépendance.
- Le scénario `tests/integration/isolation-recette.test.mjs` passe avec le reste de la suite. Les contrôles d’isolation refusent les ports réservés avant de contacter une base ou un serveur manuel. Le fichier `tests/integration/verification-firefox-recette.mjs` utilise la fixture jetable et conserve son contrôle des liens. Le navigateur commun n’appelle plus de commande de capture. Le lanceur PostgreSQL ne crée plus de dossier de captures.
- Les sorties de quatre sessions de contrôle se sont trouvées indisponibles lors d’un second relevé (`Unknown process id`). La suite est attestée par son journal TAP. Le parcours Firefox public a été rejoué seul. Le banc PostgreSQL a conservé sa sortie textuelle lors de la dernière qualification dans `postgres-corrections-isolees-tap.log`. Les 19 tests sont réussis (10 Équipe, Maintenance et gel, 7 Permissions et Bénévoles, 2 tests techniques de notifications). La restauration logique sur le banc jetable conserve les résultats des onze comparaisons entre la base et sa copie. La sortie du lanceur confirme la cohérence du catalogue, des objets, des comptes, des profils, des sessions, du journal et du cloisonnement de la table des sessions.

```powershell
$frBanc = Join-Path $env:TEMP 'fr-reprise-technique-outils-30a9b7a'
$env:TEMP=$frBanc
$env:TMP=$frBanc
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions | Tee-Object -FilePath (Join-Path $frBanc 'postgres-corrections-isolees-tap.log') | Select-String '^# (tests|pass|fail|skipped)|^not ok|restaur|isole'
exit $LASTEXITCODE
```

La recette manuelle du candidat isolé et les qualifications distantes Vercel, Blob et du runtime PDF demeurent ouvertes. Les tests de transport fictif ne valident pas l’envoi ou la livraison d’e-mail. Aucune demande automatique ne doit être adressée au candidat manuel pour reproduire le blocage de connexion.
