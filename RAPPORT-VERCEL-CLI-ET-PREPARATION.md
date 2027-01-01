# Attestations Vercel par CLI et préparation historique de qualification

## Métadonnées vérifiées le 22 décembre 2026

La session de la CLI Vercel 69.7.0 est accessible. Les réponses JSON ont été filtrées avant restitution. Aucun jeton ni URL de hook n’a été affiché. Les deux déploiements appartiennent à `prj_1fuMWBH2MJysfVdZtFdDhAan09B9` (`familles-rurales-sgg`).

| Déploiement | ID API | Hôte immuable | Git |
| --- | --- | --- | --- |
| Preview historique | `dpl_4SnZotC6krtN4qSXuFj5tLJuH5a6` | `familles-rurales-48i1jsu2s-maries-projects-c8af82d2.vercel.app` | `develop` à `cf759be00979f2ca6c229957c4c76c95c4f01f8f` |
| Production à exclure | `dpl_4cNRxQhaKT7hxja3oDi1gfhGfKz8` | `familles-rurales-h2tytiaou-maries-projects-c8af82d2.vercel.app` | `main` à `6a76baac4de9668e9f9a7cca0bb89903519d05c5` |

`inspect --json` indique Preview et Production. Le GET enrichi retourne `target: null` pour la Preview historique et `target: production` pour la production. Il confirme l’alias historique develop et le domaine de production `familles-rurales-sgg.vercel.app`. Les SHA Git et les SHA des métadonnées GitHub concordent. Les relevés opératrice de protection, y compris OIDC, restent applicables. Aucune requête au site de production. [CLI inspect](https://vercel.com/docs/cli/inspect) · [API de métadonnées](https://vercel.com/docs/rest-api/deployments/get-a-deployment-by-id-or-url)

Les deux IDs ont été intégrés dans les brouillons privés `autorisation-prevol-a-identites-20261222.json` et `observation-historique-identite-20261222.json`, dans le même dossier privé de prévol. Le prévol réel a rendu `FENETRE_OPERATEUR_REFUSEE`. Les dates de la fenêtre et l’identité de la future Preview connectée restent à renseigner. Le déploiement historique n’est pas assimilé à cette cible. Les preuves Neon et Blob d’exclusion sont conservées.

## Git, hooks et deux générations

Le projet Vercel est lié à `MarieC2023/FamillesRuralesSGG`, branche de production `main`, racine du dépôt, Node 22.x. La protection des forks Git est active. Aucun Ignored Build Step sur le projet. Le GET projet et `deploy-hooks list` concordent sur zéro Deploy Hook. Le premier filtre de liste avait compté l’enveloppe JSON comme un hook. Le contrôle corrigé compte le tableau `hooks`. Aucun workflow GitHub versionné dans le commit d’amorçage `73ca226`. La règle `git.deploymentEnabled` de ce commit désactive les déploiements Git de la branche dédiée. GitHub renvoie les deux SHA attestés pour main et develop et aucune référence pour la branche dédiée. Les webhooks propres au dépôt et intégrations externes ne sont pas couverts par la session Vercel. Il reste à faire confirmer leur périmètre côté GitHub. [Configuration Git Vercel](https://vercel.com/docs/project-configuration/git-configuration) · [Droits de lecture des webhooks GitHub](https://docs.github.com/en/rest/repos/webhooks)

L’autorisation A conditionne le push au prévol. Il faut donc une décision explicite pour publier le seul commit d’amorçage sans déploiement, avant la concordance de la future cible connectée. Vérifier les hooks GitHub avant ce push, puis contrôler immédiatement l’absence de déploiement Vercel pour la nouvelle branche. Cela rendrait la branche disponible pour les affectations Preview tout en réservant les deux générations pour E. La liste opératrice est dans le [rapport d’attestations](RAPPORT-ATTESTATIONS-PREVOL-A-H.md#saisie-opératrice-après-publication-de-la-branche). Le SHA d’assemblage, l’origine finale et la qualification complète ne peuvent être déclarés acquis à ce stade. Garder la première génération sans Resend. Aucun push, build Vercel ou déploiement engagé.

## Préparation reproductible de la qualification locale

Dans le worktree à qualifier, après disponibilité de son `node_modules` conforme au verrou, exécuter `node scripts/recette/preparer-environnement-qualification.mjs` avant la suite. Cette commande reste hors réseau. Elle installe uniquement les fichiers manquants de la fixture historique dans le répertoire temporaire, récupère le verrou depuis la copie versionnée et vérifie les fichiers déjà présents. Une divergence entraîne un refus, même si les versions affichées concordent. La préparation ne modifie aucun lanceur ni contrôle de tests.

| Module | Version | SHA-256 de l’arborescence installée |
| --- | --- | --- |
| Kysely | 0.29.9 | `453798a205d5067fc3491622b450bb7fc98ab23a132809bbe98d7659b88a9a49` |
| Kysely Postgres.js | 5.1.0 | `6e9d8f3d51e068b15f1d1b987fe3cacaa7175287ba869bd4f639e669a523c6a7` |
| Postgres.js | 4.3.0 | `12ea397fb54df13ddf247a654ed88319145a4f92544b4251129f618aef0f982d` |

Empreinte du verrou historique `87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2`. Empreinte du pilote selon les lanceurs historiques `95e10fc6f1f581cab179fda1fe50eec396d92d9b23b1e537122e8b1ab456a3f3`. Les versions, URL de résolution et empreintes d’intégrité des trois archives concordent entre les deux verrous. Aucun téléchargement, aucune installation dans le dépôt. La préparation a réussi avec le cache existant, puis deux fois sur une fixture temporaire neuve. Elle a signalé un verrou volontairement altéré sur cette fixture et a préservé son contenu.

## Commandes et lectures

Lecture des consignes A à H, des plans, du verrou historique et de l’implémentation des lanceurs. Deux essais de lecture de la pièce jointe d’autorisation ont échoué sur un nom de dossier erroné, puis la lecture du chemin exact a réussi. Le premier contrôle de disponibilité de la CLI a trouvé `vercel.cmd`; la recherche combinée retournait 1 car `vercel.exe` était absent. `Get-Command gh.exe -ErrorAction SilentlyContinue` a confirmé l’absence de cette commande. Consultation de la documentation officielle référencée ci-dessus.

<details>
<summary>Commandes terminal et requêtes de qualification</summary>

```powershell
vercel.cmd whoami
vercel.cmd inspect --help
vercel.cmd api --help
vercel.cmd deploy-hooks list --help
node --test tests/integration/fenetre-operateur.test.mjs
git diff --check
git ls-tree -r --name-only 73ca226 -- .github/workflows

$frReponse = vercel.cmd inspect '4SnZotC6krtN4qSXuFj5tLJuH5a6' --json --scope maries-projects-c8af82d2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$x = $frReponse | ConvertFrom-Json
[ordered]@{ id=$x.id; projectId=$x.projectId; name=$x.name; url=$x.url; target=$x.target; environment=$x.environment; gitBranch=$x.gitSource.ref; gitSha=$x.gitSource.sha; shaGithub=$x.meta.githubCommitSha; aliases=@($x.alias) } | ConvertTo-Json -Depth 3

$frReponse = vercel.cmd inspect '4cNRxQhaKT7hxja3oDi1gfhGfKz8' --json --scope maries-projects-c8af82d2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$x = $frReponse | ConvertFrom-Json
[ordered]@{ id=$x.id; projectId=$x.projectId; name=$x.name; url=$x.url; target=$x.target; environment=$x.environment; gitBranch=$x.gitSource.ref; gitSha=$x.gitSource.sha; shaGithub=$x.meta.githubCommitSha; aliases=@($x.alias) } | ConvertTo-Json -Depth 3

$frReponse = vercel.cmd api /v13/deployments/dpl_4SnZotC6krtN4qSXuFj5tLJuH5a6 -X GET -q withGitRepoInfo=true --scope maries-projects-c8af82d2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$x = $frReponse | ConvertFrom-Json
[ordered]@{ id=$x.id; projectId=$x.projectId; name=$x.name; url=$x.url; target=$x.target; gitBranch=$x.gitSource.ref; gitSha=$x.gitSource.sha; shaGithub=$x.meta.githubCommitSha; aliases=@($x.alias) } | ConvertTo-Json -Depth 3

$frReponse = vercel.cmd api /v13/deployments/dpl_4cNRxQhaKT7hxja3oDi1gfhGfKz8 -X GET -q withGitRepoInfo=true --scope maries-projects-c8af82d2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$x = $frReponse | ConvertFrom-Json
[ordered]@{ id=$x.id; projectId=$x.projectId; name=$x.name; url=$x.url; target=$x.target; gitBranch=$x.gitSource.ref; gitSha=$x.gitSource.sha; shaGithub=$x.meta.githubCommitSha; aliases=@($x.alias) } | ConvertTo-Json -Depth 3

$frReponse = vercel.cmd api /v9/projects/prj_1fuMWBH2MJysfVdZtFdDhAan09B9 -X GET --scope maries-projects-c8af82d2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$x = $frReponse | ConvertFrom-Json
[ordered]@{ id=$x.id; name=$x.name; provider=$x.link.type; org=$x.link.org; repo=$x.link.repo; productionBranch=$x.link.productionBranch; rootDirectory=$x.rootDirectory; gitForkProtection=$x.gitForkProtection; commandIgnoredBuildStepDefined=[bool]$x.commandForIgnoringBuildStep; gitComments=$x.gitComments; nodeVersion=$x.nodeVersion; hookFieldPresent=($x.link.PSObject.Properties.Name -contains 'deployHooks'); hooks=@($x.link.deployHooks | Where-Object { $_ } | ForEach-Object { [ordered]@{name=$_.name; ref=$_.ref} }) } | ConvertTo-Json -Depth 4

$frReponse = vercel.cmd deploy-hooks list --project prj_1fuMWBH2MJysfVdZtFdDhAan09B9 --json --scope maries-projects-c8af82d2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$x = $frReponse | ConvertFrom-Json
[ordered]@{hookCount=@($x | Where-Object { $_ }).Count; hooks=@($x | Where-Object { $_ } | ForEach-Object { [ordered]@{name=$_.name; ref=$_.ref} })} | ConvertTo-Json -Depth 3

$env:GIT_TERMINAL_PROMPT='0'
git ls-remote --heads origin refs/heads/main refs/heads/develop refs/heads/feature/qualification-distante-20261222
exit $LASTEXITCODE

$frReponse = vercel.cmd deploy-hooks list --project prj_1fuMWBH2MJysfVdZtFdDhAan09B9 --json --scope maries-projects-c8af82d2
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$x = $frReponse | ConvertFrom-Json
[ordered]@{ topLevelFields=@($x.PSObject.Properties.Name); hookCount=if($null -ne $x.hooks){@($x.hooks).Count}elseif($null -ne $x.deployHooks){@($x.deployHooks).Count}elseif($x -is [array]){$x.Count}else{$null} } | ConvertTo-Json -Depth 3

node scripts/recette/preparer-environnement-qualification.mjs

$frFixture = Join-Path $env:TEMP ('fr-test-preparation-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $frFixture | Out-Null
$env:TEMP=$frFixture
$env:TMP=$frFixture
node scripts/recette/preparer-environnement-qualification.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/preparer-environnement-qualification.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$frVerrou = Join-Path $frFixture 'familles-rurales-prototypes-38c20f09/scram/package-lock.json'
Add-Content -LiteralPath $frVerrou -Value 'fixture-volontairement-alteree'
node scripts/recette/preparer-environnement-qualification.mjs
if ($LASTEXITCODE -ne 1) { throw 'Refus attendu absent' }
if (-not (Select-String -Quiet -SimpleMatch 'fixture-volontairement-alteree' -LiteralPath $frVerrou)) { throw 'Verrou de test remplace' }
'REFUS_CONFIRME_SANS_ECRASEMENT'
exit 0

@'
const fs=require('node:fs'),assert=require('node:assert/strict')
const racine=JSON.parse(fs.readFileSync('package-lock.json','utf8')), historique=JSON.parse(fs.readFileSync('scripts/recette/verrou-scram-historique.json','utf8'))
for(const nom of ['kysely','kysely-postgres-js','postgres']){
 const cle='node_modules/'+nom
 for(const champ of ['version','resolved','integrity']) assert.equal(racine.packages[cle][champ],historique.packages[cle][champ])
 console.log(nom+' '+historique.packages[cle].version+' INTEGRITE_ARCHIVE_CONCORDANTE')
}
'@ | node
exit $LASTEXITCODE
```

Le prévol a été exécuté avec `node scripts/recette/verifier-fenetre-operateur.mjs preview`, suivi des deux chemins privés indiqués dans ce rapport. Le commit local du correctif `d731709` a été effectué après un contrôle d’index limité aux deux fichiers du prévol et à leur vérification `git diff --cached --check`. Les sept tests ciblés ont réussi.

</details>

Dernier passage de la suite locale de livraison. **293 réussis, zéro échec, zéro ignoré**. ESLint et `git diff --check` ont réussi. Les 20 contrôles PostgreSQL, le scénario 011, Chrome, Firefox et les preuves de build avec neuf PDF figurent au [rapport de la fenêtre précédente](RAPPORT-ATTESTATIONS-PREVOL-A-H.md#relevé-des-vérifications-et-reprises). Ils restent à rejouer sur le commit d’assemblage exact lorsque la cible et sa configuration sont attestées.

```powershell
npm.cmd run lint

git diff --check

node --test --test-concurrency=2 'tests/**/*.test.mjs' | Select-String -Pattern '^\s*not ok|^\s*error:|^# (tests|pass|fail|skipped|duration_ms)' -Context 0,7
exit $LASTEXITCODE
```
