# Audit local de préparation au déploiement — 20 décembre

## Périmètre et état Git

Le lot précédent est clôturé au commit `02ca4edf12bb0cfab416d103b1916eb354274bb2` sur `feature/candidat-consolide-local`. Les 17 fichiers de l’index ont été recopiés dans un dossier temporaire, testés puis comparés à l’arbre commité. Les 249 tests, le lint et le build ont réussi sur cette sélection. Les notes historiques d’`AGENTS.md`, `ROADMAP.md`, `RECETTE-ADMINISTRATION-MAQUETTES.md` et le test Chrome Centre de loisirs sont restés hors de ce commit. Les nouveaux travaux décrits ici sont soumis à une nouvelle validation.

## Adaptations et anomalies corrigées

- **Attestation du déploiement.** Le premier montage attendait un SHA inscrit dans les sources du commit qu’il devait lui-même identifier. La cible versionnée épingle l’origine, la branche et, pour Auth, les hôtes. Le SHA fait l’objet d’une attestation séparée par `FR_PREVIEW_SHA` et doit égaler `VERCEL_GIT_COMMIT_SHA`. Une valeur manquante ou divergente ferme le montage. Le gel conserve aussi le contrôle de `VERCEL_DEPLOYMENT_ID`.
- **PDF statiques.** Le build public conserve ses neuf PDF historiques. Le build destiné à la Preview connectée ne copie aucun PDF de `public/docs`. Il refuse aussi un dossier `docs` déjà présent dans l’artefact à marquer. Une erreur de routage ne doit donc pas servir le PDF historique depuis ce même artefact. Confirmer sur le déploiement réel que les alias passent par la Function et restent fermés après retrait.
- **Raccordement Auth.** Les ports Preview réutilisent Better Auth, le routeur de comptes, les contrôles d’origine et la couche SQL existants. Le routeur historique garde ses arguments par défaut. Le nouveau montage exige la cible Preview attestée et des URI explicites, sans repli sur le pilote `pg`, sans substitution de rôle ou de base et sans désactivation du TLS. L’accès métier utilise le pooler épinglé, le direct reste destiné aux preuves opérateur. Les deux pools d’application et d’admission sont distincts. Postgres.js et son dialecte Kysely sont injectés depuis le banc local épinglé pour le test. Le verrou du site ne les contient toujours pas. Leur intégration au package de la Preview exige une autorisation distincte. Le registre Blob et les ports d’activation restent fermés.
- **Intégrité de la campagne historique.** Le routeur Auth passe de l’empreinte `C75CC5DD35A3F222AFF72B190DF0C40196F4308175896145BC6503AFD9BBC2BF` à `0CF0426A251C22A4426FCC76FCDF46350A339590060A40211983EC14F82FD4E6`. Le lanceur a été actualisé pour ces octets. L’exigence d’intégrité et les contrôles de cible sont conservés. Le test hors réseau historique vérifie toujours le refus de ses entrées inappropriées. La campagne distante close n’a pas été relancée.
- **Reprise des dépôts.** Le vérificateur de preuves exige une révision et un ETag stables, des flux terminés attestés, un inventaire complet et une observation postérieure à la dernière expiration des réservations encore présentes. Un objet tardif connu reste en quarantaine. Un objet étranger, dupliqué, une référence modifiée ou un relevé incomplet bloque le verdict de reprise. Le vérificateur n’ouvre ni fenêtre d’écriture ni accès fournisseur. Une réponse de COMMIT perdue après admission exige une réconciliation. Aucun rejeu automatique.

## Matrice de prévol

| Axe | Preuve locale | Contrôle obligatoire sur la cible |
| --- | --- | --- |
| Routes et repli SPA | Entrées Node, Host, HTTP, cookies multiples, routes privées et refus des anciens alias retirés exercés. Build statique et neuf PDF intacts. Le finaliseur Preview connecté exclut les PDF statiques. | Protection Vercel sur l’alias **et** les URL des déploiements, priorité du rewrite, vérification hors session, requêtes HEAD et GET des alias, 404 des retraits sans repli ni cache. |
| Auth, sessions et CSRF | Mauvaise cible, mauvais hôte, mauvaise origine et mutation intersite refusés. PostgreSQL 18 jetable en TLS avec pilote strict, échec pour certificat de mauvais nom, invitation et activation, droits distincts et révocation d’une session. | Identifier direct et pooler dans Neon. Vérifier certificat, nom, TLS et succès avec `channel_binding=require` sur les deux hôtes, schéma et droits depuis des connexions fraîches, pools concurrentiels et révocations à travers deux instances. Deux connexions locales vers la même instance ne constituent pas une preuve du pooler géré. |
| Variables et secrets | Une configuration incomplète échoue avant activation. Aucune valeur fournisseur dans les sources. Contrôles de signatures de secrets sur les changements et contrôle des sorties du build. Logs de tests expurgés. | Variables serveur Preview uniquement et scopes exacts. Attester `FR_PREVIEW_SHA`, région, origine et identifiant système du déploiement. Contrôler build logs, erreurs redirigées et absence d’URI et de jetons. |
| Dépendances et PDF | Versions constatées. Build Node 22.23.5. Le verrou courant reste inchangé. Le précédent relevé donne environ 23,50 Mo pour les paquets existants hors pilote et PDF. L’empreinte de l’archive PDF de référence correspond. | Autorisation sur les dépendances épinglées `postgres` 4.3.0 et `kysely-postgres-js` 5.1.0, et vérification de Kysely 0.29.9. Mesurer le bundle réel incluant QPDF, Cairo, WebP, bibliothèques et polices. Relever ABI, notices, limites de durée, 512 Mio du banc, taille du corps et des réponses. Le navigateur doit transférer les fichiers volumineux directement au store. |
| Gel et connexions | Les instances déjà actives qui appliquent la barrière relisent l’état. Le verrou exclusif est indisponible pendant une mutation admise. Une autre publication du même SHA reste exclue. Cas de COMMIT incertain sans rejeu et contrôle des preuves de dépôts. | Bloquer aussi les instances qui précèdent cette barrière, y compris les connexions SQL déjà établies. Arrêter les tâches, attendre les validations fournisseur, comparer les états et les ETag à l’origine et tester deux URL de déploiement. Un verrou libéré après perte de connexion ne suffit pas à attester l’arrêt d’un effet fournisseur déjà lancé. |
| Blob, documents privés et incidents | Catalogue et références contrôlés. Les lecteurs publics ne dépendent pas d’Auth. Corpus et logique de validation préexistants. Réservations déjà émises modélisées en quarantaine et refus des preuves incomplètes. | Révocation ou expiration effective des jetons, fin des multiparties en cours ou preuve d’abandon, relecture à l’origine, refus de la diffusion et nettoyage conditionnel des seuls objets de test. Vérifier le comportement en cas d’ETag en conflit et l’accès public en cas de panne Neon. En cas de panne Blob, vérifier le refus explicite et l’absence de repli privé. |
| Traitements et e-mail | Cron autorisé par secret avant admission, fermeture exercée, alertes et idempotence testées sur PostgreSQL avec transport fictif. | Contrôler la cadence, l’arrêt réel du Cron et son rattrapage. La panne du transport d’alertes doit conserver la file sans affecter la diffusion. Aucun envoi réel dans la première fenêtre. Le formulaire public EmailJS reste inchangé et n’a fait l’objet d’aucun envoi. |

## Séquence opérateur

1. **Vercel → projet et environnements Preview.** Attester protection, branche et région, origine, SHA, identifiants des déploiements et scope des variables. Autoriser les dépendances et la publication Preview séparément. Préparer `FR_PREVIEW_SHA` après validation du commit et comparer le SHA et l’identifiant du déploiement dans les journaux expurgés. Arrêter si les alias ou URL de déploiement ne sont pas protégés. Fermer et retirer uniquement la Preview autorisée si la qualification est interrompue.
2. **Neon → projets, branches, rôles et connexions.** Relever l’hôte direct, le pooler dédié et le statut des rôles. Autoriser séparément l’activation Preview, l’introduction du DDL d’admission et la fenêtre déjà préparée pour les contrôles restant ouverts de B. Exiger une connexion fraîche avec le pilote strict et sa vérification de nom avant toute écriture. Le compte opérateur ne figure pas dans l’environnement de la Function. Vérifier `current_database()`, `current_user`, le `search_path` et la visibilité des relations avant de monter Auth. Révoquer les accès temporaires et confirmer leur fermeture après essais. Les anciens jalons Neon réussis restent clos.
3. **Vercel → artefact PDF, puis Vercel Storage → Blob de recette.** Appliquer les limites et mesures de [RECETTE-PDF-VERCEL.md](RECETTE-PDF-VERCEL.md), puis les transferts 4 objets et éventuellement 6 objets de [RECETTE-BLOB-VOLUMINEUX.md](RECETTE-BLOB-VOLUMINEUX.md). Arrêter au premier écart de chiffrement, de taille, de type, d’intégrité ou de quota. L’autorisation de nettoyage doit désigner les chemins et ETag exacts. Conserver les objets encore référencés.
4. **Répéter le gel et le secours sur les deux déploiements.** Fermer la ligne d’admission et drainer. Vérifier l’impossibilité d’écrire depuis les anciennes URL et sessions SQL. Confirmer la fin ou l’abandon des envois côté Blob et la stabilité de la révision. Examiner le relevé de reprise hors réseau avant toute réouverture. Si le relevé est refusé, conserver l’état fermé et réconcilier à l’origine. Reprendre uniquement le couple SHA et identifiant du déploiement attesté. Vérifier les menus et allergènes du catalogue cible en dernier.

SQL de prévol Neon en lecture seule, via chacun des deux accès attestés et avec les contrôles TLS du pilote. Un résultat TLS seul ne vaut pas preuve de la configuration SCRAM du client.

```sql
SELECT current_database(), current_user, current_setting('search_path'),
       pg_catalog.to_regclass('app_auth.session'),
       (SELECT ssl FROM pg_catalog.pg_stat_ssl WHERE pid = pg_catalog.pg_backend_pid());
```

Commande de vérification du relevé de reprise expurgé, **hors réseau**, à exécuter après collecte des preuves. Le document JSON contient `catalogue` (révision et index de fichiers/réservations), `stable` (ETag et révision avant/après), `fournisseur` (constats de fin des flux et d’inventaire complet, date UTC) et `objets` (chemin et ETag du relevé différentiel), sans URI ni jeton. L’attestation opérateur est indépendante des champs déclaratifs.

```powershell
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {verifierRepriseDepots} from './server/vercel/reconciliation-depots.js'; try { console.log(JSON.stringify(verifierRepriseDepots(JSON.parse(readFileSync(process.argv[1],'utf8'))))) } catch { console.error('REPRISE_DEPOTS_NON_ATTESTEE'); process.exitCode=1 }" 'D:/chemin-atteste/preuve-depots.json'
```

## Exécutions et traçabilité

- Lecture des consignes et des fichiers avec `Get-Content` et recherches `rg`, puis vérification Git par `git status --short --branch`, `git diff --cached --name-only`, `git log -3 --oneline` et `git diff --cached --check`. Le premier essai de rappel de la commande de copie n’avait plus sa valeur en session. La commande a été reconstruite et a réussi. Le contenu exact a été extrait par `git checkout-index --all --prefix="$frIndex/"` vers un dossier temporaire, avec jonction du seul `node_modules`, puis contrôlé par `git hash-object --path=…`. Le commit local autorisé a été créé avec le message `feat(recette): prepare protected Vercel functions and write freeze`.
- Sur les nouveaux travaux, 255 tests Node ont réussi, dont les 249 de référence et six nouveaux cas. Le lint et le build public réussissent. Le contrôle `node scripts/recette/marquer-preview.mjs` rend `ASSEMBLAGE_PREVIEW_NON_ATTESTE` sans exécuter Vite lorsque les cibles restent fermées.
- Le lanceur jetable a validé gel, backend de secours, copie restaurée et file technique. Le premier essai TLS a été stoppé par la progression OpenSSL interprétée comme erreur PowerShell. Le deuxième a échoué avant connexion, car les fichiers copiés par `docker cp` n’étaient pas visibles dans le montage mémoire. Le rejeu a confié OpenSSL à un processus enfant silencieux et transmis les PEM fictifs directement dans le montage vérifié. PostgreSQL jetable a alors confirmé le TLS strict, le refus du mauvais nom et les parcours Auth. Les hôtes de test miment les deux configurations et les sockets sont toutes redirigées vers la même instance PostgreSQL locale.
- Les seules requêtes HTTP, SQL et commandes Docker de ce lot sont locales. Le script PostgreSQL garde une liste explicite des opérations et ferme uniquement le conteneur identifié. La clé TLS de fixture du rejeu final est retirée par son chemin exact. Aucun changement de dépendance, stockage persistant, ressource distante ou email.

```powershell
& .\scripts\recette\qualifier-retour-backend-local.ps1 -AuthStricte
node --test tests/integration/approfondissement-preview.test.mjs tests/integration/preview-vercel.test.mjs
npm.cmd run lint
$frDist= Join-Path $env:TEMP ('fr-preview-audit-20-' + [guid]::NewGuid().ToString('N'))
node node_modules/vite/bin/vite.js build --configLoader runner --outDir $frDist | Select-Object -Last 3
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/recette/verifier-build.mjs $frDist
Get-ChildItem Env: | Where-Object { $_.Name -match 'DATABASE|^PG|NEON|BLOB|^FR_.*(DB|PG)' } | ForEach-Object { Remove-Item -LiteralPath ('Env:' + $_.Name) }
node --test --test-concurrency=2 --test-reporter=tap 'tests/**/*.test.mjs' | Select-String '^# (tests|pass|fail|skipped)|^not ok'
Get-FileHash -LiteralPath 'D:/Marie/FamillesRurales-reprise-locale/paquet-pdf-vercel-1214/paquet-webp160.tar.gz' -Algorithm SHA256
git -c core.safecrlf=false diff --check
```

### Fichiers du nouveau lot

- `server/vercel/auth-preview.js`, `server/auth/http.js` et `scripts/recette/lancer-auth-neon-b.ps1` pour le pilote et le routeur, avec contrôle d’empreinte.
- `server/vercel/preview.js`, `scripts/recette/marquer-preview.mjs` et `server/vercel/reconciliation-depots.js` pour l’attestation, la diffusion et la preuve de reprise.
- `scripts/recette/qualifier-retour-backend-local.ps1`, `tests/integration/approfondissement-preview.test.mjs`, `tests/integration/verification-auth-preview-postgres.mjs`, `tests/integration/preview-vercel.test.mjs` et `tests/integration/verification-gel-preview-postgres.mjs` pour les contrôles locaux.
- Le présent audit, `ROADMAP.md`, `QUALIFICATIONS-RESTANTES.md` et `PREPARATION-PREVIEW-VERCEL.md` consignent les preuves et les interventions restantes.

Les nouveaux travaux restent locaux et non indexés. Attendre la validation avant tout nouveau commit.
