# Montage local des Functions et gel de la Preview

## État et périmètre

Travail local sur `feature/candidat-consolide-local` à partir de `009ae1e`. La Function Node `api/[...route].js` relaie les requêtes vers les ports existants. La cible et les ports fournisseur livrés sont fermés. La configuration Preview est proposée séparément dans `config/vercel.preview.json`. Le `vercel.json` historique, le serveur local et les interfaces restent en place. Aucun calendrier, nouvelle politique de conservation ou transport d’e-mail n’a été ajouté.

### Routage et assemblage

- `server/vercel/node.js` normalise l’entrée Node vers le contrat `Request/Response`. L’origine provient de la cible attestée et le port vérifie le Host, le chemin, les cookies multiples, le corps et le flux de réponse. Aucun hôte transmis dans un en-tête de proxy ne choisit les ressources.
- Dans la configuration isolée, `/docs/*` passe par la Function **avant** les fichiers statiques. Seuls les alias historiques connus sont remis au routeur documentaire. Les chemins `/api` et `/docs` sont exclus du repli SPA. En cas de retrait, la réponse contrôlée reste 404, sans nouvelle diffusion du PDF historique. Les routes publiques du catalogue utilisent Blob et n’ouvrent aucun port Neon.
- L’assemblage délègue à `monterDocuments`, à l’adaptateur Blob privé et au journal existant. Le point d’entrée Auth de la future cible doit fournir les deux ports `traiter(Request)` et `chargerRuntime()`, sous les contrôles d’origine existants. Le montage refuse les requêtes privées dont l’origine attendue diverge et les mutations intersites. Le connecteur Auth déployé n’est pas encore scellé.
- Le build statique actuel conserve les neuf PDF historiques. La commande de build alternative ajoute le marqueur de catalogue uniquement dans la Preview attestée et avec les ports attendus. Elle échoue avant Vite si la cible est absente. La reconnaissance du fichier dynamique par Vercel, la sémantique du rewrite et le fonctionnement des cookies et flux derrière le proxy restent à constater sur l’artefact réel.

### Configuration et compatibilité

| Entrée | Valeur ou preuve attendue |
| --- | --- |
| Déploiement | `APP_ENV=recette`, environnement Vercel Preview, région `fra1`, branche feature dédiée, origine HTTPS exacte et SHA épinglés dans le registre de la branche d’essai. L’identifiant système `VERCEL_DEPLOYMENT_ID` doit être disponible et correspondre au déploiement attesté pour admettre des écritures. |
| Runtime | Node 22.x pour retrouver la version majeure locale. La proposition indique 60 secondes pour la Function. Vérifier la durée réelle, la marge avec les limites du banc et du plan et les délais de connexion avant tout traitement. La durée maximale d’une transaction d’admission doit couvrir la requête et son effet externe. |
| Auth | Réutiliser le contrat de Better Auth, les permissions et la validation TLS de l’origine et de l’hôte Neon. Les contrôles historiques sont épinglés sur la Preview de `develop`. Pour une feature isolée, préparer le scellage de la cible attestée dans l’assemblage Auth, puis rejouer les refus de mauvaises cibles. Le pilote qualifié avec liaison SCRAM obligatoire utilisait Postgres.js et son dialecte Kysely hors du verrou de ce site. Le paquet installé `pg` permet d’activer la liaison de canal lorsqu’elle est proposée et ne remplace pas cette preuve de refus du repli. Aucun choix de dépendance ni changement de garde historique dans ce lot. |
| Secrets serveur seulement | Les valeurs Auth existantes, `DATABASE_URL`, `AUTH_ACTIVATION_KEY`, la clé documentaire distincte `FR_DOCUMENT_SESSION_KEY` de 32 octets représentée par 64 caractères hexadécimaux, et l’accès Blob destiné à l’environnement `BLOB_RECETTE_READ_WRITE_TOKEN`. Les valeurs sont injectées après accord. Aucune valeur secrète ou URI dans les artefacts ou `VITE_*`. |
| Blob | `FR_BLOB_STORE_ID` confirmé séparément du jeton et du registre toujours fermé. Le validateur Vercel est à qualifier avant d’ouvrir les envois. Raccordement de `depotsDirects` et callbacks fermé par défaut. |
| Traitements | Cron fermé par défaut et sans calendrier. Un test dédié impose son Bearer avant l’accès au gel et à ses ports. Le `CRON_SECRET` et le port de purge restent réservés au futur passage autorisé. |

Node local 22.23.5 a exécuté les imports et le build. Les paquets locaux Better Auth 1.7.29, pg 8.23.1 et Blob 2.4.0 et leur fermeture installée représentent environ **23,50 Mo** sur 45 paquets, fichiers de distribution compris. C’est un inventaire de fichiers, avec dépendances optionnelles et paires installées. Il exclut le futur pilote non installé, l’artefact PDF natif et la résolution du bundle Vercel. Relever le poids et les notices de l’artefact réellement déployé, les limites de corps, de transfert et de flux et la preuve du support du package Node dans la Preview. Le passage Vercel exige ces mesures même si le build Vite réussit.

## Gel et reprise

Le schéma SQL proposé `app_preview.admission` commence fermé et le rôle applicatif ne peut que lire son état. Un pool d’admission distinct du pool métier conserve un verrou partagé **transactionnel** pendant toute mutation HTTP autorisée. Une lecture fraîche associe la fenêtre à un SHA et à un identifiant de déploiement. À la réouverture, un autre déploiement du même SHA reste fermé. Les lectures publiques n’ouvrent pas la base d’admission. La consultation des notifications peut s’effectuer en lecture seule lorsque l’actualisation qui écrit est suspendue. Si l’admission ne peut pas être établie, refuser les écritures. Si une requête a été admise mais que sa fin est incertaine, relire ses effets à l’origine et réconcilier la même intention.

### Séquence opérateur après autorisation

1. **Préparer et attester.** Sur la seule paire Neon/Blob dédiée, préparer les deux artefacts, les pools et le rôle SQL de moindre privilège. Vérifier que la Preview refuse la production, que les URL historiques sont identifiées et que l’identifiant système de chaque déploiement est indépendant d’une valeur fournie par la requête. Appliquer le DDL proposé sous le rôle propriétaire après approbation et vérifier que le service n’a que `USAGE` et `SELECT` sur cet état.
2. **Fermer l’admission et les traitements.** L’opérateur met `ouvert=false` pour la paire attendue et confirme le COMMIT. Bloquer les callbacks et les émissions de nouvelles autorisations de dépôt. Arrêter le déclenchement du Cron et les relances. Relever l’heure de la dernière autorisation de dépôt effectivement délivrée. La fermeture de l’admission empêche les nouvelles mutations, même depuis une instance déjà démarrée qui applique ce protocole.
3. **Drainer.** Vérifier l’acquisition du verrou exclusif depuis une transaction indépendante, après la fermeture. Un refus indique une opération HTTP toujours admise. Rester fermé et répéter la lecture après sa fin. Relever ensuite révision, ETag, état du journal et catalogue depuis des connexions fraîches. Traiter explicitement les réponses perdues ou les mutations dont l’accusé n’est pas certain. Une connexion perdue peut libérer son verrou alors qu’un effet fournisseur a déjà été lancé. Le verrou sert à prouver le drainage des transactions qui restent attachées à leur connexion. Les preuves fournisseur restent nécessaires.
4. **Fermer la frontière fournisseur.** Pour une version qui ne connaît pas ce protocole, bloquer ses accès d’écriture à l’origine et vérifier aussi ses sessions SQL déjà ouvertes. Le passage d’un rôle en `NOLOGIN` bloque les connexions futures et demande un contrôle des sessions déjà établies. Ne pas présumer que le remplacement d’un jeton invalide immédiatement une autorisation client déjà délivrée. Attendre la révocation confirmée, ou l’expiration de la dernière autorisation Blob (borne produite par le code de dix minutes) et la fin prouvée des envois encore en cours. Réconcilier les objets non rattachés, sans publication, et les conserver en quarantaine tant que leur retrait n’est pas autorisé. Tester un ancien lien, une URL de déploiement déjà démarré, une requête en cours et un renouvellement de session. Le verdict attendu associe le refus HTTP et l’absence de variation à l’origine. Si le retrait des droits d’écriture empêche la lecture publique, suspendre la bascule et documenter la coupure attendue.
5. **Servir le secours compatible.** Basculer le code sur la lecture de la dernière révision cohérente. Garder la barrière fermée. Comparer les publications, les retraits, les échéances, les fichiers de corbeille, les sessions révoquées et les alertes avec les preuves avant bascule. [Procédure de retour backend](QUALIFICATION-RETOUR-BACKEND.md).
6. **Réouvrir uniquement le déploiement retenu.** Sous le verrou exclusif, après preuve de drainage et validation de la cible, inscrire ensemble SHA, ID de déploiement et état ouvert. Vérifier au COMMIT l’unique ligne modifiée. Rejouer une mutation synthétique idempotente et tester les anciens déploiements, dont un autre artefact du même SHA si disponible. Réactiver séparément les dépôts, les callbacks et le Cron s’ils sont dans la fenêtre approuvée. Contrôler et retirer les seules fixtures explicitement inventoriées, jamais les objets existants.

Commandes SQL de contrôle préparées, à exécuter une à une dans la console opérateur **uniquement après autorisation** et sur l’endpoint attesté. En cas de résultat inattendu, préserver l’état fermé. Les exemples n’ouvrent aucune fenêtre.

```sql
SELECT singleton, ouvert, revision, deploiement FROM app_preview.admission;
```

```sql
UPDATE app_preview.admission SET ouvert = false WHERE singleton AND ouvert;
```

```sql
SELECT pg_catalog.pg_try_advisory_xact_lock(5098016::bigint) AS transactions_drainees;
```

Le contrôle de drainage s’exécute après le COMMIT de la fermeture. Le verrou de cette requête est relâché après son COMMIT. Avant de modifier l’ID cible pour la réouverture, reprendre le verrou dans la transaction opérateur et ne mettre à jour que la ligne fermée de la paire attestée. Remplacer les valeurs seulement à partir des SHA et ID confirmés dans la console.

## Preuves locales et contraintes restantes

- Les quatre nouveaux tests Node couvrent le refus de la mauvaise cible, le partage du même adaptateur, l’indépendance des PDF publics, HEAD/GET, un retrait sans repli, les cookies distincts, le Host et le routage. Le premier banc HTTP utilisait `fetch`, qui remplaçait le Host du test. Le client `node:http` en boucle locale envoie réellement le Host attendu. Les deux tests Cron existants ont également réussi.
- Le scénario PostgreSQL jetable vérifie le refus de modification de l’état par le rôle service, l’écriture déjà admise, le Cron refusé, la fermeture pour les autres instances, le verrou exclusif indisponible avant drainage, un retrait conservé, la reprise sur un seul déploiement et l’exclusion d’un autre déploiement du même SHA. Le cas d’un fichier émis avant le gel est modélisé en stockage privé, sans rattachement public. Le scénario de retour au backend archivé et la restauration logique ont aussi été rejoués.
- Restent à prouver sur Vercel et ses fournisseurs. Acheminement réel, protection y compris sur anciennes URL, session et limites du pooler, rejet d’identifiants et d’autorisations anciens, fin des envois et absence d’effet résiduel, poids/runtime de la Function, cache et masquage réel des alias. L’attestation des cibles, le connecteur Auth scellé avec le pilote strict et le registre Blob sont des prérequis, de même que l’activation expressément autorisée du DDL, du gel distribué et de chaque fenêtre de mutation.
- Le nettoyage local est limité au conteneur identifié par le lanceur de qualification sur le moteur local, monté en mémoire et avec port de boucle locale. Il est arrêté et retiré en fin de test. L’environnement persistant, les branches et les autres worktrees sont réservés.

## Modifications historiques laissées en place

- `AGENTS.md` porte une précision sur la comparaison graphique avec la référence publique et un écart de mise en forme.
- `ROADMAP.md` et `RECETTE-ADMINISTRATION-MAQUETTES.md` contiennent les blocs historiques sur les premiers correctifs, le lanceur Neon B, les cartes, l’import, la restauration scolaire et les règles de conservation encore à décider. Certaines sections figurent à une autre position dans les commits précédents. Une sélection par section sera nécessaire si elles doivent être régularisées.
- `tests/integration/verification-contenus-metier-chrome.mjs` remplace les assertions de l’ancien panneau ouvrable par l’attendu de cinq sections du Centre de loisirs. Cet ajustement préexistait à ce lot et n’a pas été modifié. Son inclusion requiert une décision du périmètre Centre de loisirs.
- Aucun de ces changements préexistants n’est indexé ou incorporé automatiquement. La feuille de route conserve ses modifications historiques, auxquelles le présent suivi est ajouté.

## Fichiers et commandes

Ajouts `api/[...route].js`, `config/vercel.preview.json`, `server/vercel/{node,preview,gel,cible-approuvee}.js`, `db/propositions/gel-preview.sql`, `scripts/recette/marquer-preview.mjs`, les deux tests d’intégration Preview et ce rapport. Modifications ciblées du point d’entrée Cron, du vérificateur de build, du lanceur jetable, de la feuille de route et des procédures existantes.

```powershell
git status --short --branch
git log -3 --oneline
node --test tests/integration/preview-vercel.test.mjs tests/documents/cron.test.mjs
& .\scripts\recette\qualifier-retour-backend-local.ps1
npm.cmd run lint
$frDist= Join-Path $env:TEMP ('fr-preview-locale-dist-' + [guid]::NewGuid().ToString('N'))
Write-Output $frDist
node node_modules/vite/bin/vite.js build --configLoader runner --outDir $frDist
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-build.mjs $frDist
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
node scripts/recette/marquer-preview.mjs
git -c core.safecrlf=false diff --check
```

Le dernier lancement du marqueur doit rendre `ASSEMBLAGE_PREVIEW_NON_ATTESTE` avec un code non nul. Il n’amorce aucun accès. La première recherche PowerShell utilisait une expansion à accolades invalide et a été relancée avec des chemins simples. Le premier test Node a échoué sur les deux appels dont l’en-tête Host avait été réécrit. Le rejeu validé utilise `node:http`. Les tests du lanceur envoient les requêtes SQL et HTTP à la boucle locale uniquement. Les commandes et les SQL de création, de restauration et de comparaison figurent dans les scripts, avec des mots de passe générés dans le processus.

### Mesure des dépendances hors réseau

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@'
import { readFileSync, readdirSync, lstatSync, existsSync } from 'node:fs'
import { join } from 'node:path'
const verrou=JSON.parse(readFileSync('package-lock.json','utf8')).packages
const racines=['better-auth','pg','@vercel/blob']
const vus=new Set()
function poids(p) {
 const s=lstatSync(p)
 if (!s.isDirectory()) return s.size
 return readdirSync(p).filter(n=>n!=='node_modules').reduce((n,f)=>n+poids(join(p,f)),0)
}
function resoudre(n,parent){
 let p=parent
 while(p){
  const k=p+'/node_modules/'+n
  if(verrou[k] && existsSync(k))return k
  const i=p.lastIndexOf('/node_modules/')
  p=i>=0?p.slice(0,i):''
 }
 const k='node_modules/'+n
 return verrou[k]&&existsSync(k)?k:null
}
function visiter(k){
 if(!k||vus.has(k))return
 vus.add(k)
 for(const n of Object.keys({...verrou[k].dependencies,...verrou[k].optionalDependencies,...verrou[k].peerDependencies}))visiter(resoudre(n,k))
}
for(const n of racines){
 const k=resoudre(n,'')
 visiter(k)
 console.log(n,verrou[k].version,verrou[k].engines?.node??'sans champ engines.node')
}
console.log('Node',process.versions.node,'paquets',vus.size,'octets inventoriés', [...vus].reduce((n,k)=>n+poids(k),0))
for(const n of ['postgres','kysely-postgres-js'])console.log(n,Boolean(verrou['node_modules/'+n]))
'@ | node --input-type=module
```

## Résultats finaux et reprises

- 249 tests de référence et d’intégration légère réussis, dont les 245 existants et les quatre cas Preview. Lint, build public et contrôle des neuf PDF réussis.
- Le scénario jetable renforcé a d’abord refusé le DDL avant tout test en raison du texte SQL de la contrainte sur l’identifiant. La contrainte a été réécrite en texte littéral. Le rejeu complet a passé les deux scénarios de gel et de retour arrière, la restauration logique et les deux tests d’alertes.
- Vérification finale sans commit, avec index Git vide et absence de conteneur de qualification restant.


## Suite du 20 décembre

Le SHA est désormais attesté séparément par `FR_PREVIEW_SHA`, égal à celui du déploiement. Le build Preview connecté exclut les PDF statiques. Le raccordement Auth et le vérificateur des preuves de reprise ont passé les tests locaux. [Audit et résultats du 20 décembre](AUDIT-PREVIEW-20-DECEMBRE.md). Le registre de cibles reste fermé.
