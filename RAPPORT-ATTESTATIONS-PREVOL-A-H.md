# Attestations opératrice et reprise du prévol A à H

> Les deux identifiants Vercel ont depuis été confirmés. Voir le [rapport CLI et préparation du banc](RAPPORT-VERCEL-CLI-ET-PREPARATION.md).

L’opératrice a relevé Vercel Authentication et Require Log In actifs avec le mode (Legacy) Standard Protection. Elle n’a relevé ni protection par mot de passe, ni Trusted IPs, ni secret de contournement, ni lien partageable actif, ni exception de domaine, ni OPTIONS Allowlist. Protected Sourcemaps est désactivé. Aucun réglage n’a été modifié. La décision sur Hobby du [rapport de reprise](RAPPORT-REPRISE-QUALIFICATION-A-H.md) reste acquise.

## Portée de la protection

Dans Trusted Sources, seul le projet lui-même est listé. Les identités OIDC du projet peuvent appeler leurs environnements correspondants et Development peut appeler Preview. La Preview n’est donc pas réservée aux seules sessions utilisateur Vercel. Cette règle porte sur des environnements, sans isolation par branche attestée. Elle impose de maintenir les contrôles du backend, l’origine épinglée, le SHA attendu, l’admission fermée et les secrets limités à la branche. Aucune autre source n’a été relevée. Le contrôle historique anonyme ne prouve pas la politique effectivement appliquée aux deux futures générations. Aucun jeton OIDC n’a été utilisé pour tester cet accès. [Protection Vercel](https://vercel.com/docs/deployment-protection) · [Trusted Sources](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/trusted-sources)

La Preview historique est repérée dans le tableau de bord par `4SnZotC6krtN4qSXuFj5tLJuH5a6` et la production par `4cNRxQhaKT7hxja3oDi1gfhGfKz8`. Les IDs complets restent à relever dans les métadonnées authentifiées. Le CLI Vercel et la variable de jeton Vercel n’étaient pas disponibles. Depuis les deux fiches du tableau de bord, l’opératrice peut consulter les réponses de métadonnées déjà chargées par la page et relever seulement l’ID canonique, le projet, l’hôte, l’environnement et le SHA. Si l’ID n’y figure pas, un accès de lecture déjà autorisé permet d’interroger le point officiel `GET /v13/deployments/{idOrUrl}`, sans ouvrir le site de production. Aucune récupération authentifiée Vercel ni requête au site de production dans cette fenêtre. [Métadonnées de déploiement Vercel](https://vercel.com/docs/rest-api/deployments/get-a-deployment-by-id-or-url)

## Exclusions et prévol

- Neon Production. Le MCP `list_branch_computes` a été appelé avec `project_id=weathered-hat-01919153` et `branch_id=br-bitter-darkness-bgbl83fh`. Seul endpoint relevé, `ep-royal-glade-bgofeg8y`, hôte `ep-royal-glade-bgofeg8y.c-9.eu-central-1.aws.neon.tech`, région `aws-eu-central-1`, état `idle`, pooler désactivé. Aucune connexion SQL ni activation du calcul.
- Blob Production. Le constat est limité au compte et au projet inspectés. L’inventaire Storage All Projects montre seulement `store_PpgYWWnfndaCSxew`, privé, disponible, sans connexion automatique à un projet. L’inventaire des variables du projet indique Preview/develop exclusivement et aucune variable partagée. Les deux pièces alimentent la déclaration d’absence déjà testée. Elles ne couvrent pas les comptes et organisations non inspectés.
- Les nouveaux brouillons `autorisation-prevol-a-20261222.json` et `observation-historique-20261222.json` sont conservés hors Git dans `%LOCALAPPDATA%/FamillesRurales-Sauvegardes/prevol-20261222-c6ac74a9`. Les inconnues Vercel et la fenêtre n’ont pas été renseignées. L’observation historique ne peut servir de preuve pour une génération qui n’existe pas. Le prévol réel a donc refusé l’ouverture.
- Le contrôle local exige désormais le format `dpl_…` pour les identités Vercel. Le pooler peut être nul sur l’exclusion Neon Production attestée, tandis que les deux hôtes restent obligatoires pour la recette. Deux tests ciblent précisément ces règles.

## Saisie opératrice après publication de la branche

Dans **Settings → Environment Variables**, choisir **Preview** et exclusivement `feature/qualification-distante-20261222`. Contrôler chaque portée avant l’enregistrement. Ne pas utiliser Connect to Project ou reprendre les affectations de develop. Le premier déploiement n’est à déclencher qu’après l’assemblage versionné, la qualification locale de cet assemblage et le contrôle de tous les prérequis.

| Variable | Affectation |
| --- | --- |
| `APP_ENV` | `recette`. |
| `BETTER_AUTH_URL` | Origine HTTPS exacte de la branche, après attestation et correspondance avec le code. |
| `FR_PREVIEW_SHA` | SHA complet du commit d’assemblage retenu. |
| `FR_BLOB_STORE_ID` | `store_PpgYWWnfndaCSxew`. |
| `BLOB_RECETTE_READ_WRITE_TOKEN` | Jeton du seul store privé de recette, à saisir en privé après vérification de sa provenance. |
| `DATABASE_URL` | Connexion poolée `fr_recette_service` de l’enfant Neon, base `neondb`. La requête de l’URI contient uniquement `sslmode=verify-full` et `channel_binding=require`. La connexion directe de migration reste hors de Vercel. |
| `BETTER_AUTH_SECRET`, `AUTH_RATE_LIMIT_SECRET` | Secrets distincts de recette, au moins 32 octets chacun. |
| `AUTH_ACTIVATION_KEY`, `FR_DOCUMENT_SESSION_KEY` | Clés distinctes de recette, chacune sous forme de 64 caractères hexadécimaux minuscules. Maintenir les mêmes clés dans les deux générations compatibles si aucune rotation n’est décidée. |
| `AUTH_MAX_COMPTEURS`, `AUTH_FRAICHEUR_SECONDES` | Entiers attendus par le code. Le banc utilise 512 et 60. À confirmer avec l’assemblage. |
| `AUTH_TOTP_IP_MAX`, `AUTH_TOTP_COMPTE_MAX`, `AUTH_RECUPERATION_IP_MAX` | Le banc utilise 5 pour chacune. À confirmer avec l’assemblage. |
| `AUTH_TOTP_IP_FENETRE_SECONDES`, `AUTH_TOTP_COMPTE_FENETRE_SECONDES`, `AUTH_RECUPERATION_IP_FENETRE_SECONDES` | Le banc utilise 60 pour chacune. À confirmer avec l’assemblage. |

Vérifier la disponibilité des variables système Vercel `VERCEL_ENV`, `VERCEL_GIT_COMMIT_REF`, `VERCEL_GIT_COMMIT_SHA`, `VERCEL_REGION` et `VERCEL_DEPLOYMENT_ID`. Ne pas saisir de valeurs de remplacement. Ne pas enregistrer de secret Cron. Garder la première génération sans Resend. Préparer la seconde pour F seulement si E garde ses deux générations compatibles. L’envoi réel unique et la révocation de la clé dédiée restent séparés de l’assemblage.

## Publication et qualification

Le commit d’amorçage `73ca226` porte une règle Git spécifique à la branche avec la valeur `false`. Aucune automatisation GitHub versionnée n’a été relevée dans ce worktree. Les éventuels hooks et réglages distants n’ont pas été vérifiés. Avant tout push, rapprocher la règle du tableau de bord, des éventuels hooks et du prévol. Après un push autorisé, constater que le commit d’amorçage n’a déclenché aucun déploiement. Garder les deux déploiements pour deux générations connectées compatibles. Le contrôle complet des artefacts de chaque Function reste à faire après leur assemblage sur Vercel.

## Relevé des vérifications et reprises

| Contrôle | Résultat |
| --- | --- |
| Prévol réel | `FENETRE_OPERATEUR_REFUSEE` comme attendu avec fenêtre et IDs manquants. Les preuves observées ont été inscrites au brouillon privé. Un contrôle de format ne confirme pas une identité Vercel. |
| Prévol sur fixtures | Sept tests ciblés réussis, dont deux nouveaux sur les IDs Vercel et le pooler de production. |
| Suite de référence | Premier passage 284 sur 291, puis 286 sur 293 après les deux tests ajoutés. Sept échecs Windows dans les prévols historiques persistaient après remise en place du verrou, car le pilote temporaire et ses dialectes manquaient. Les empreintes de trois scripts historiques concordaient. Les lancements explicites en mode Inventaire ont refusé avant tout SQL. Le verrou et les trois modules historiques ont été rétablis hors dépôt sans écrasement. Le pilote a été validé avant et après copie avec l’empreinte des lanceurs `95e10fc6f1f581cab179fda1fe50eec396d92d9b23b1e537122e8b1ab456a3f3`. |
| PostgreSQL | 20 contrôles et scénario 011 réussis sur le conteneur `fr-retour-backend-88ecfc5fd0cb` jetable. Le banc a vérifié la restauration, le démarrage du secours, les permissions et le gel. |
| Navigateurs | Chrome et Firefox réussis sans capture. Le premier lancement direct avait refusé faute de variables désignant les exécutables. La reprise a pointé vers les exécutables installés et le build public jetable validé. |
| Builds et source maps | Deux builds publics identiques fichier par fichier, 65 fichiers et neuf PDF historiques, empreinte du manifeste `3f698d58ed31f3eff515de82c46cf21b4c6239f2a57cdfe14459f497a1e3c4f0`. La fixture statique connectée contient 48 fichiers. Aucun fichier de source map et aucune directive `sourceMappingURL` dans les formats textuels contrôlés sur les trois sorties. Aucun signal du vérificateur de build. Avertissement de Vite attendu pour les répertoires de sortie neufs hors du projet. Les sorties de la Function Vercel restent à contrôler. |
| Lint et Git | Lint et `git diff --check` réussis. Git a signalé sa règle locale de conversion LF vers CRLF lors de la lecture des différences. |

Les commandes de lecture comprenaient `git status --short --branch`, `git show feature/qualification-distante-20261222:vercel.json`, la lecture UTF-8 de la pièce jointe, des deux brouillons, des consignes, du Skill Neon et des scripts de prévol, d’authentification, de construction et de test. L’interrogation initiale du dossier privé a été refusée en lecture standard et a réussi en lecture autorisée. Les jokers transmis à `rg` comme chemins Windows ont échoué et ont été remplacés par des filtres `-g`. Une sonde de présence Vercel avec conversion `[pscustomobject]` a été refusée par PowerShell restreint. La sonde suivante n’affichait qu’un booléen. La tentative de lecture `server/vercel/cible-preview.js` a été corrigée en ciblant `server/vercel/cible-approuvee.js`.

Commandes de test et de diagnostic, dans l’ordre des campagnes. Les sorties longues de la suite ont été filtrées sur les lignes TAP d’échec et de bilan après le premier passage.

```powershell
node --test --test-concurrency=2 'tests/**/*.test.mjs'
npm.cmd run lint
powershell.exe -NoProfile -File scripts/recette/qualifier-retour-backend-local.ps1 -BancIsole -IntegrationEquipe -Permissions -ConserverConteneur
node --test --test-concurrency=1 --test-name-pattern 'cartes historiques' tests/integration/verification-equipe-navigateurs.mjs
node --test tests/integration/fenetre-operateur.test.mjs
$frPrevol = Join-Path $env:LOCALAPPDATA 'FamillesRurales-Sauvegardes/prevol-20261222-c6ac74a9'
node scripts/recette/verifier-fenetre-operateur.mjs preview (Join-Path $frPrevol 'autorisation-prevol-a-20261222.json') (Join-Path $frPrevol 'observation-historique-20261222.json')
exit $LASTEXITCODE
```

<details>
<summary>Builds, test navigateur, restauration hors dépôt et relance</summary>

```powershell
$ErrorActionPreference='Stop'
$frAudit = Join-Path $env:TEMP ('fr-build-attestation-' + [guid]::NewGuid().ToString('N'))
$env:FR_BUILD_RACINE = $frAudit
@'
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const run = args => { const r = spawnSync(process.execPath,args,{stdio:'inherit'}); assert.equal(r.status,0) }
const empreinte = b => createHash('sha256').update(b).digest('hex')
const fichiers = root => readdirSync(root,{recursive:true,withFileTypes:true}).filter(x=>x.isFile())
const racine = process.env.FR_BUILD_RACINE
function controler(sortie, connecte = false) {
  run(['scripts/recette/verifier-build.mjs',sortie,...(connecte?['--preview']:[])])
  return fichiers(sortie).map(x=>{
    const f=join(x.parentPath,x.name), b=readFileSync(f)
    assert(!/\.map(?:\.gz|\.br)?$/i.test(f), 'Source map présente')
    if(/\.(?:js|css|html|json)$/i.test(f)) assert(!/sourceMappingURL\s*=/.test(b.toString()),'Référence de source map présente')
    return [f.slice(sortie.length+1).replaceAll('\\','/'),empreinte(b)]
  }).sort((a,b)=>a[0].localeCompare(b[0]))
}
const a = join(racine,'public-a'), b = join(racine,'public-b')
for(const sortie of [a,b]) run(['node_modules/vite/bin/vite.js','build','--configLoader','runner','--logLevel','warn','--outDir',sortie])
const livrable=controler(a)
assert.deepEqual(livrable,controler(b))
console.log(JSON.stringify({fichiers:livrable.length,pdf:livrable.filter(([f])=>f.endsWith('.pdf')).length,empreinte:empreinte(JSON.stringify(livrable))}))
const sortie=join(racine,'connecte')
const { compilerStatiquePreview }=await import('./scripts/recette/marquer-preview.mjs')
await compilerStatiquePreview({configLoader:'runner',logLevel:'error',outDir:sortie})
console.log(JSON.stringify({connecte:controler(sortie,true).length,sourceMaps:0}))
'@ | node --input-type=module
exit $LASTEXITCODE

$ErrorActionPreference='Stop'
@'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const origine='D:/Marie/FamillesRurales-reprise-locale/scram/package-lock.json'
const dossier=path.join(os.tmpdir(),'familles-rurales-prototypes-38c20f09','scram')
const cible=path.join(dossier,'package-lock.json')
const attendu='87368f12459f79d40e44d201cc040d719e46549442ff8fb4061c7d3176fb3ba2'
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
assert.equal(sha(origine),attendu)
if(!fs.existsSync(cible)) { fs.mkdirSync(dossier,{recursive:true}); fs.copyFileSync(origine,cible,fs.constants.COPYFILE_EXCL); console.log('VERROU_HISTORIQUE_RECOPIE') }
assert.equal(sha(cible),attendu)
console.log('VERROU_HISTORIQUE_CONFORME')
'@ | node
exit $LASTEXITCODE

$env:FR_CHROME_LOCAL='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
$env:FR_FIREFOX_LOCAL='C:/Program Files (x86)/Mozilla Firefox/firefox.exe'
$env:FR_CANDIDAT_DIST=Join-Path $env:TEMP 'fr-build-attestation-7e0145948a47472691febc5b5f07e543/public-a'
node --test --test-concurrency=1 --test-name-pattern 'cartes historiques' tests/integration/verification-equipe-navigateurs.mjs

node --test --test-concurrency=2 'tests/**/*.test.mjs' | Select-String -Pattern '^\s*not ok|^\s*error:|^# (tests|pass|fail|skipped|duration_ms)' -Context 0,7
exit $LASTEXITCODE
npm.cmd run lint
git diff --check
powershell.exe -NoProfile -File scripts/recette/lancer-migrations-neon-b.ps1 -Etape Inventaire
powershell.exe -NoProfile -File scripts/recette/lancer-persistance-neon-b.ps1 -Etape Inventaire

$ErrorActionPreference='Stop'
@'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const racine=path.join(os.tmpdir(),'familles-rurales-prototypes-38c20f09','scram')
const source=path.resolve('node_modules'),dst=path.join(racine,'node_modules')
const versions={kysely:'0.29.9','kysely-postgres-js':'5.1.0',postgres:'4.3.0'}
function pilote(racine){
 const dir=path.join(racine,'postgres'), hash=crypto.createHash('sha256')
 for(const f of ['package.json',...fs.readdirSync(path.join(dir,'src')).sort().map(f=>'src/'+f)]) hash.update(f+'\0').update(fs.readFileSync(path.join(dir,f))).update('\0')
 return hash.digest('hex')
}
const attendu='95e10fc6f1f581cab179fda1fe50eec396d92d9b23b1e537122e8b1ab456a3f3'
assert.equal(pilote(source),attendu)
for(const [mod,version] of Object.entries(versions)){
 assert.equal(JSON.parse(fs.readFileSync(path.join(source,mod,'package.json'),'utf8')).version,version)
 assert(!fs.existsSync(path.join(dst,mod)),'Module historique deja present')
}
fs.mkdirSync(dst,{recursive:true})
for(const mod of Object.keys(versions)) fs.cpSync(path.join(source,mod),path.join(dst,mod),{recursive:true,errorOnExist:true,force:false})
assert.equal(pilote(dst),attendu)
console.log('PILOTE_HISTORIQUE_ET_DIALECTES_PRESENTS')
'@ | node
exit $LASTEXITCODE

node --test --test-concurrency=2 'tests/**/*.test.mjs' | Select-String -Pattern '^\s*not ok|^\s*error:|^# (tests|pass|fail|skipped|duration_ms)' -Context 0,7
exit $LASTEXITCODE
powershell.exe -NoProfile -File scripts/recette/lancer-migrations-neon-b.ps1 -Etape Inventaire
```

</details>

Aucun déploiement, push, changement de configuration distante, accès au store Blob, envoi d’e-mail ou accès SQL à la production. Aucune dépendance du dépôt modifiée. Les qualifications du commit d’assemblage, de l’artefact Function et des deux générations restent à réaliser.

Bilan de la dernière relance. Les **293 tests** ont réussi sans échec ni test ignoré. Le lanceur de migrations en mode Inventaire a confirmé `OK_HORS_RESEAU`. Le correctif du vérificateur et ses deux tests restent hors du commit documentaire.
