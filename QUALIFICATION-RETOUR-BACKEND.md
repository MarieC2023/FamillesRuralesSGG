# Qualification technique du retour arrière du backend

## Point de départ

La recette fonctionnelle de l’administration est terminée selon la responsable technique. Les modifications de ce lot étaient encore locales au démarrage. La qualification a utilisé cet arbre de travail sur `feature/candidat-consolide-local`, à partir de `c4cc8a2`. Le serveur de secours a chargé les modules réellement archivés de `c4cc8a228c5df61e11304579d5bdcdd82cddc63c`. Aucun commit n’a été créé. Les validations de repli graphique et les campagnes Neon antérieures restent acquises à leur périmètre.

## Stratégie retenue

Revenir à un code de secours compatible avec le **dernier état cohérent**, en gardant les données en place. Le secours en lecture seule continue de servir les documents publics à leurs échéances. Il suspend la gestion, les mutations d’authentification, les dépôts et les traitements de fond. Les lecteurs antérieurs à `espacesLoisirs`, `espacesLoisirs.inscriptions` ou `corbeilleLe` peuvent rejeter le catalogue. Une ancienne copie peut perdre des retraits, des publications ou des révocations plus récentes. Les preuves existantes de cette incompatibilité figurent dans [l’audit du Centre de loisirs](AUDIT-DOCUMENTAIRE-LOT02.md).

### Procédure à répéter en recette avant toute mise en service

1. **Identifier les artefacts et les ressources.** Épingler le SHA et le manifeste du candidat et du secours. Relever les identifiants du déploiement, du store privé, du projet et de la branche Neon ainsi que les révisions du schéma et du catalogue. Vérifier l’isolement de la Preview. Le secours doit comprendre le format et les états de sécurité les plus récents. Le commit local de ce rapport est un candidat de code et n’a encore aucun artefact Vercel de secours qualifié.
2. **Suspendre les mutations et stabiliser la révision.** En recette autorisée, bloquer à l’origine les écritures documentaires et d’authentification, les émissions de jetons, les callbacks, le Cron et les relances. Couper les droits d’écriture résiduels des anciennes instances et des URL historiques de déploiement. Attendre la fin des écritures déjà acceptées et l’expiration des autorisations de dépôt. Relever les intentions incertaines à l’origine avant tout rejeu et contrôler que la révision reste stable.
3. **Protéger l’état récent.** Conserver une copie cohérente du catalogue et de tous ses objets référencés, y compris les versions, les annexes, les réservations et les dérivés à réconcilier. Relever chemin, taille, SHA-256, ETag et révision. Conserver un point Neon et ses preuves de comptes, rôles, révocations et événements. Les supports de sauvegarde doivent être restreints et les éventuels secrets restent dans leurs canaux dédiés. Consigner l’heure UTC, le point de sauvegarde et l’absence de modifications après ce point tant que le gel est actif.
4. **Basculer le code.** Garder les données et le contrat de lecture. Tester la diffusion publique des versions actives et les refus sur les retraits, les brouillons, la corbeille et les espaces masqués. Vérifier un passage d’échéance, les neuf alias historiques, l’absence de recréation d’un espace et le maintien du blocage des sessions révoquées. Contrôler que les notifications lues et incidents restent cohérents. Vérifier le refus des écritures sur tous les points d’entrée et l’absence de variation de la révision hors des effets explicitement autorisés.
5. **Reprendre sur un code compatible.** Relire la dernière révision, contrôler de nouveau droits et versions, puis faire une écriture synthétique bornée en recette. Vérifier sa persistance et l’absence de doublon après relance. Réactiver séparément les écritures, le Cron et les traitements de fond après accord. Conserver le relevé des contrôles et les références permettant une nouvelle mise en lecture seule.

**Si les données elles-mêmes sont endommagées**, restaurer seulement vers une cible isolée après accord. Une copie récente doit être comparée avec les objets et le point Neon correspondants. Si seule une copie plus ancienne existe, la reprise des écritures exige une réconciliation vérifiée de chaque changement ultérieur, y compris retraits, suppressions, expirations, révocations et remises déjà acquittées. En l’absence de preuve complète, garder les écritures fermées et demander une décision. Les scripts de ce lot ne font aucune fusion de sauvegardes divergentes et ne rebranchent aucune cible restaurée.

## Preuves locales obtenues

| Contrôle | Attendu | Résultat et portée |
| --- | --- | --- |
| Bascule complète des modules serveur | Même PostgreSQL et même stockage simulant Blob, même dernière révision, public disponible, mutations fermées puis reprise | Réussi. Deux serveurs HTTP locaux distincts ont utilisé successivement les modules candidat, les modules archivés puis le candidat. Une modification produite après le démarrage et une modification après reprise ont été relues. |
| États documentaires | Publication active, retrait maintenu, brouillon privé, programmation qui prend effet à l’heure, archive et corbeille datée conservées, espace désactivé invisible, espace supprimé absent | Réussi, avec vérification HTTP et contrôle des états et des SHA-256 des fichiers référencés. La valeur `inscriptions: null` est restée en place. |
| Sécurité et alertes | Session Direction encore valide, compte restauration désactivé et ancienne session inutilisable, lecture conservée, incident inchangé et pas d’écriture au secours | Réussi. Le secours n’amorce ni comptes ni stockage. |
| Restauration logique récente | Copie PostgreSQL séparée identique sur catalogue, objets, comptes, profils, sessions et journal. Lecture de sessions permise au rôle service et refusée au rôle préparations | Réussi avec `pg_dump -Fc`, `pg_restore --exit-on-error --single-transaction` et comparaison de sept résultats SQL dans l’instance jetable. Le rétablissement du service a été démontré sur l’état courant. La copie logique a fait l’objet des comparaisons SQL et de permissions. |
| File technique et notifications PostgreSQL | Reprise après réponse perdue et absence de doublons, transport fictif | 2 tests réussis. Aucune expédition. |
| Nettoyage, anomalies et garde-fous | Orphelins, reprise sur curseur, cas de panne, suppression physique bornée, références protégées, idempotence, durée des alertes, contrat de restauration et manifeste PDF | 27 tests ciblés réussis. Ils couvrent les doubles locaux et la logique des ports, avec tests d’échecs statiques ou injectés. |
| Reprise historique et menus | Inventaire local, neuf alias, 17 sources intègres, deux visuels de production de `6a76baa`, aucune publication | Simulation réussie. Menu SHA-256 `955be383cdb06931db531fedbd8e651413aed672728644c940a338b18bdb03bc`, allergènes `bacd48f5c634093d24c2530b4b07592edcffe1e5eb15818a036e5e914f238703`. Vérifier encore les publications dynamiques actives de la cible. |
| Build public et prévol Vercel | Neuf PDF strictement identiques, aucun point d’entrée API absorbé par le repli SPA et aucune sonde dans le build | Build et vérificateur réussis. Le fichier `vercel.json` actuel ne déclare que le repli SPA et le candidat n’a pas de répertoire `api/` déployable. Les modules de mesure et de contrôle existants ont passé le contrôle de syntaxe. |

### Limites avant production

Le stockage de fichiers du banc est un adaptateur local sur PostgreSQL. La qualification ne prouve donc ni le comportement des ETag et du cache sur le store Blob réel, ni l’efficacité d’un gel distribué sur d’anciennes Functions, ni le rétablissement géré par Neon. Le mode de secours d’authentification de l’exercice est mis en œuvre dans le banc de tests. Une Preview dédiée devra appliquer un gel couvrant les véritables points d’entrée et les anciennes instances. La qualification de l’artefact PDF natif et des contraintes du runtime Vercel reste obligatoire. La mesure de coupure, la reprise matérielle de la copie logique via un déploiement et la bascule sur une paire Neon/Blob dédiée restent ouvertes. Les tests de logique de nettoyage n’autorisent aucune nouvelle politique de purge.

## Campagnes distantes préparées

| Ordre | Autorisation et accès | Prévol, preuve, retrait |
| --- | --- | --- |
| 1. Montage et vérification de la Preview | Validation du périmètre des fonctions, autorisation distincte de publier seulement une Preview protégée, accès tableau de bord Vercel | Identifier le projet, l’alias, le SHA, la région et vérifier l’absence de secrets de production. Relier les routes serveur, vérifier que les routes privées restent fermées, que les quatre points d’entrée de gel sont effectifs et que le public conserve les PDF. Conserver les identifiants et retirer uniquement les sondes ou la Preview désignées, après accord. |
| 2. Blob privé et artefact PDF | Store de recette dédié et attesté, accès bornés, accord distinct pour dépôts, callbacks, échantillons et nettoyage | Utiliser [le protocole Blob](RECETTE-BLOB-VOLUMINEUX.md) puis [le prévol PDF](RECETTE-PDF-VERCEL.md). Valider le manifeste, les notices, l’ABI, les plafonds et la diffusion autorisée. En cas d’ETag douteux ou d’objet exposé, garder les écritures fermées. Relever les objets jetables exacts avant retrait et vérifier leur absence depuis une lecture fraîche. |
| 3. Neon et restauration gérée | Compte opérateur, projet et branche source identifiés, nouvelle branche jetable dérivée et hôte direct épinglé, accords séparés pour créer, restaurer et retirer | Suivre [le registre Neon](RECETTE-NEON-SOCLES.md). Consigner T0 après désactivation, révocation et remise fictive, puis T1 avec marqueur synthétique. Vérifier droits, état récent et absence de doublons après restauration de la seule cible jetable. Les scripts de passage Neon B déjà clôturés ne sont pas à relancer. Prévoir le retrait explicite de la branche d’essai et des ressources désignées par l’opératrice. |
| 4. Répétition du retour de code sur la Preview | Accord de bascule entre deux artefacts Preview sur la paire dédiée, mêmes points de contrôle de versions | Appliquer les cinq étapes ci-dessus. Tester indépendance des routes publiques vis-à-vis de Neon et de l’authentification, refus des anciennes instances, reprise d’écriture sur révision intacte, puis Cron et rattrapage uniquement sur données jetables. Avant production, vérifier aussi les deux documents dynamiques de restauration. |

Aucun accès distant, courriel réel, déploiement ou nettoyage global n’a été effectué. La refonte de Maintenance et les décisions de conservation restent hors périmètre.

## Fichiers et commandes

- `scripts/recette/qualifier-retour-backend-local.ps1` identifie une fixture locale nommée et étiquetée, archive Git sans récupération d’objet distant, initialise PostgreSQL, lance la bascule, restaure une copie et compare les données. Le vidage et la copie PostgreSQL restent dans l’instance jetable.
- `tests/integration/verification-retour-backend-postgres.mjs` vérifie la bascule HTTP et la conservation des données. `tests/integration/candidat-postgres-local.mjs` et `tests/integration/lancer-recette-locale.mjs` permettent de charger les modules archivés et de suspendre l’authentification et les mutations dans le banc.
- `scripts/recette/verifier-build.mjs` accepte le dossier temporaire du build afin de préserver les artefacts existants. `ROADMAP.md` et ce rapport enregistrent les preuves et les limites. Aucune dépendance changée.

Les commandes sont exécutées depuis `D:\Marie\FamillesRurales-candidat-consolide` avec PowerShell. Le fichier du lanceur contient les opérations Docker, SQL et HTTP de la bascule et la restauration. Le test Node contient les chemins, méthodes et requêtes des vérifications. Les identifiants de connexion synthétiques générés ne sont jamais affichés.

```powershell
git status --short --branch
git log -3 --oneline
git rev-parse HEAD main develop
git diff --cached --name-only
node scripts/documents/inventaire-migration.mjs --simulation .
& .\scripts\recette\qualifier-retour-backend-local.ps1
node --test tests/documents/maintenance.test.mjs tests/documents/cron.test.mjs tests/documents/alertes-metier.test.mjs tests/documents/fin-recette.test.mjs tests/integration/restauration-preuve.test.mjs tests/integration/artefact-pdf-vercel.test.mjs tests/documents/inventaire-migration.test.mjs
$frListe = @('scripts/recette/preuve-restauration-neon-b.mjs','scripts/recette/qualifier-neon-b.mjs','scripts/recette/qualifier-ddl-neon-b.mjs','scripts/recette/verifier-corpus-blob.mjs','scripts/documents/route-mesure-pdf-preview.mjs','tests/integration/verification-retour-backend-postgres.mjs')
foreach ($frFichier in $frListe) {
  node --check $frFichier
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  Write-Output "Syntaxe OK $frFichier"
}
$frParse = $null
$frTokens = $null
[void][System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path 'scripts/recette/qualifier-retour-backend-local.ps1').Path, [ref]$frTokens, [ref]$frParse)
if ($frParse.Count) { throw $frParse[0].Message }
Write-Output 'Syntaxe OK scripts/recette/qualifier-retour-backend-local.ps1'
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
$frDist = Join-Path $env:TEMP ('fr-qualification-backend-dist-' + [guid]::NewGuid().ToString('N'))
Write-Output $frDist
node node_modules/vite/bin/vite.js build --configLoader runner --outDir $frDist
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-build.mjs $frDist
npm.cmd run lint
git -c core.safecrlf=false diff --check
```

### Échecs et reprises

1. La lecture de la consigne jointe a abouti malgré le refus par PowerShell de changer l’encodage console dans son mode restreint. Aucun assouplissement de protection.
2. Le premier lanceur a atteint la fixture mais la première lecture a renvoyé 503. Le test avait ajouté des champs V3 avant de déclarer ce format. La préparation V3 a été corrigée.
3. Le deuxième essai s’est arrêté avant le dépôt d’un nom contenant une apostrophe typographique. Le nom placé dans l’en-tête du test a été encodé comme dans le client du site.
4. Le troisième essai a montré que le retrait en V3 est représenté par une archive, sans `withdrawnAt` pour ce scénario. La preuve vérifie maintenant l’archive, l’absence de publication courante et les réponses HTTP 404. Le secours ne réinitialise plus le stockage et les comptes de la fixture.
5. La bascule suivante a réussi, mais la représentation des booléens par PostgreSQL ne correspondait pas au format du contrôle SQL de permissions. Les booléens sont maintenant convertis explicitement en texte. Le rejeu complet a réussi avec contrôle supplémentaire du droit `USAGE` sur `app_auth`.

La validation suivante porte sur les procédures et le choix d’un lot de Preview. Elle précède toute opération distante et tout nouveau commit.


## Régularisation Git et prévol des prochaines campagnes

La responsable a validé la recette Administration et ce rapport. Le commit local `f98b9f718c2145de9584726b95988502570ecd5b` clôture l’Administration. L’index de ce commit contenait 42 fichiers. Une copie exacte de cet index a passé les 245 tests, le lint et le build. Les changements du lanceur Neon B déjà présents, qui épinglent la version du contrat de comptes soumise aux tests, ont été conservés avec cette version. Ils ne rouvrent aucune campagne Neon B close. Les sections documentaires historiques étrangères aux deux lots et un ajustement de scénario propre au Centre de loisirs ont été laissés dans l’arbre de travail.

Le commit technique regroupe le banc et le lanceur du retour arrière, le vérificateur de build, les documents de qualification et les prévols Blob et Neon. Il ne contient pas de nouvelles routes Vercel. Les campagnes distantes sont organisées dans [la séquence opérationnelle](QUALIFICATIONS-RESTANTES.md#feuille-de-route-opérationnelle-après-les-recettes-locales).

### Contrôles supplémentaires exécutés hors réseau

- Le corpus minimal contient 4 objets et 5 001 838 octets. Le corpus multipage contient 6 objets et 5 001 956 octets. L’option inconnue a été refusée avec le code attendu 1. Le premier bloc de diagnostic conservait ce code en sortie PowerShell. Le rejeu a vérifié explicitement le refus avant de sortir avec zéro.
- Le vérificateur Neon a accepté la preuve synthétique nominale et refusé l’hôte source et la perte d’une révocation. Il ne se connecte à aucune base ni API.
- Les 16 cas de garde de cible, transfert Blob sur double, mesure PDF, restauration et inventaire ont réussi. L’empreinte et le contenu listé de l’archive PDF de référence concordent. La compatibilité du runtime distant reste à établir.
- Une première commande de lecture de fichiers a échoué sur une extension Bash avec accolades, non reconnue par PowerShell. La relance avec les deux chemins séparés a réussi.
- Les chemins définitifs de la Preview, ses points d’entrée de production, le store et les accès de la branche Neon jetable restent à attester avant scellage. Le verrou de mutations sur des anciennes instances reste un critère bloquant.

```powershell
$frCorpus='D:/Marie/FamillesRurales-reprise-locale/fixtures-blob-pages-distinctes-1214'
node scripts/recette/verifier-corpus-blob.mjs $frCorpus
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-corpus-blob.mjs $frCorpus --multipage
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-corpus-blob.mjs $frCorpus --cible-inconnue
if ($LASTEXITCODE -ne 1) { throw 'Option non autorisée acceptée' }
exit 0
```

```powershell
node --test tests/integration/mesure-pdf-preview.test.mjs tests/integration/artefact-pdf-vercel.test.mjs tests/integration/restauration-preuve.test.mjs tests/documents/inventaire-migration.test.mjs tests/documents/cible-blob.test.mjs tests/documents/adaptateur-blob.test.mjs
Get-FileHash -LiteralPath 'D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/paquet-webp160.tar.gz' -Algorithm SHA256 | Select-Object -ExpandProperty Hash
tar.exe -tf 'D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/paquet-webp160.tar.gz' | Select-String 'manifeste|provenance|COPYING|PATENTS|fixtures'
```

Le contrôle de preuve Neon a utilisé uniquement trois fichiers JSON synthétiques dans un répertoire temporaire, sans valeurs de connexion.

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { cibleNeonB } from './scripts/recette/qualifier-neon-b.mjs'
const dossier = mkdtempSync(join(tmpdir(), 'fr-preuve-neon-hors-reseau-'))
const hote = 'ep-fixture-enfant.c-9.eu-central-1.aws.neon.tech'
const attestation = { projet: cibleNeonB.idProjet, brancheSource: cibleNeonB.branche, brancheId: 'br-fixture',
  hoteSource: cibleNeonB.direct, hoteDirect: hote }
const t0 = { desactivation:true, sessions_absentes:true, defis_absents:true, alerte_remise:true, revision_dossier:3 }
const t1 = { ...t0, revision_dossier:4 }
for (const [mode, preuve, statut] of [
  ['nominal', { attestation,hote,t0,t1,apres:t0 },0],
  ['source', { attestation:{ ...attestation,hoteDirect:cibleNeonB.direct },hote:cibleNeonB.direct,t0,t1,apres:t0 },1],
  ['revocation', { attestation,hote,t0,t1,apres:{ ...t0,sessions_absentes:false } },1],
]) {
  const fichier = join(dossier, mode + '.json')
  writeFileSync(fichier, JSON.stringify(preuve), { flag:'wx' })
  const r = spawnSync(process.execPath,['scripts/recette/preuve-restauration-neon-b.mjs','--preuves-locales',fichier],{ encoding:'utf8' })
  assert.equal(r.status,statut)
  console.log(mode, (r.stdout || r.stderr).trim())
}
'@ | node --input-type=module
```

La commande de rejeu du secours et de la restauration est inchangée.

```powershell
& .\scripts\recette\qualifier-retour-backend-local.ps1
```


## Complément local de préparation de la Preview

Le [rapport de montage et de gel](PREPARATION-PREVIEW-VERCEL.md) précise la preuve locale de drainage et de reprise par identifiant de déploiement et SHA, ainsi que l’attestation fournisseur encore nécessaire. Le code de secours ne peut être considéré prêt à basculer sur Vercel tant que les anciennes capacités d’écriture et les envois déjà engagés n’ont pas été réconciliés.

## Actualisation requise après activation de l’équipe salariée

Le candidat connecté utilise un catalogue V3 enrichi de fiches équipe, d’un marqueur d’initialisation et de références privées aux originaux et aux WebP. La sauvegarde associe le catalogue complet à tous ses objets référencés, y compris les portraits de fiches masquées ou encore récupérables. Le contrôle doit aussi couvrir les objets en attente de nettoyage, les révisions d’accès et, après migration autorisée, les paramètres privés de Maintenance côté PostgreSQL.

Le lecteur historique qualifié avant ce lot ne lit pas ce format enrichi. Son artefact statique possède les portraits historiques et ne doit pas servir de repli après activation. Employer un artefact du candidat connecté avec son lecteur compatible et le montage en lecture seule. Garder les anciennes routes de déploiement fermées et vérifier les refus de toutes les anciennes URL de portraits. Les téléchargements réalisés avant retrait ne peuvent pas être révoqués.

Les vérifications locales et les critères de passage sont détaillés dans le [rapport d’intégration](RAPPORT-INTEGRATION-MAINTENANCE-EQUIPE.md). Cette procédure ne qualifie pas le retour complet sur Vercel. Le gel des anciennes instances et la fermeture effective de leurs accès restent à démontrer lors de la fenêtre distante autorisée.
