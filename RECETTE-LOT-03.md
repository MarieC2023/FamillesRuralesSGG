# Lot 03 — Campagne de recette connectée

La recette connectée vise `develop` au commit `b5004df`. Le tableau de bord identifie le déploiement par son URL unique. Les POST sont lancés depuis l’alias develop authentifié. Les actions Vercel s’effectuent dans le tableau de bord ou dans le navigateur authentifié.

**Build de référence validé.** La responsable a contrôlé l’intégralité des Build Logs de la Preview `develop` à `26117ee`. L’installation et le déploiement ont réussi sans erreur ni avertissement. Vite 6.4.6 a transformé 186 modules et terminé en 4,15 s. Le build Vercel a pris 10 s. Le cache a été créé et téléversé. La machine de compilation est en `iad1`. La région `fra1` reste à vérifier lors de l’exécution des fonctions. [Preview de référence](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/DMCjtAqC1CBPMKDngxMJF834yWHy)

## Premier retour connecté du 10/12/2026

**Observé par la responsable.** La Preview develop à `b5004df` est Ready. Build Logs sans erreur ni avertissement, 294 packages, 186 modules et 5,35 s de compilation Vite. Les quatre variables sont limitées à Preview / develop, sans doublon visible. Projet Neon `familles-rurales-recette`, branche `recette`, Frankfurt, Free. Compteurs avant l’essai : 0,58 CU-h, 32,47 Mo de stockage, 448,56 Ko d’historique et 51,37 Ko de transfert. Le POST Neon lancé depuis l’URL unique `familles-rurales-ebj5oyg6g-maries-projects-c8af82d2.vercel.app` a répondu `403 ORIGINE_REFUSEE` en 526 ms. Blob n’a pas été appelé. Les en-têtes de la requête initiale n’ont pas été relevés.

**Déduit du code du commit.** Les deux sondes comparent exactement `Host` à `VERCEL_BRANCH_URL` et `Origin` à l’origine HTTPS de cet alias. `VERCEL_URL` identifie l’URL unique et ne participe pas à cette décision. Firefox envoie normalement l’origine de la page pour ce POST relatif. Vercel documente que Host correspond au domaine visité et que X-Forwarded-Host reflète Host. La garde émet ce 403 avant le contrôle de région et avant l’appel fournisseur. Le résultat ne valide donc encore ni fra1 ni la connexion Neon. [Variables système Vercel](https://vercel.com/docs/environment-variables/system-environment-variables) · [En-têtes Vercel](https://vercel.com/docs/headers/request-headers) · [En-tête Origin](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Origin)

**Reprise.** Confirmer dans Vercel que l’alias develop pointe sur `b5004df`. Ouvrir l’alias dans Firefox avec la session autorisée et utiliser le fragment de l’étape 5 pour Neon uniquement. Dans l’onglet Réseau, relever l’URL, Origin et le domaine ou l’autorité affichée pour cet appel, sans cookies ni export HAR. Si l’alias répond encore `ORIGINE_REFUSEE`, arrêter les POST et vérifier le domaine configuré et l’exposition des variables système. Pour Blob, terminer d’abord la vérification indépendante de l’Unique Store ID sur ce même déploiement.

## Retour connecté sur l’alias canonique develop, b5004df

**Neon PASS observé.** HTTP 200 OK, fra1, TLSv1.3, SCRAM-SHA-256-PLUS, 4 transactions, 2 backends, `ecritureAnnulee: true`, 2 191 ms. Le résultat clôt le diagnostic Origine pour Neon.

**Contrôle Blob préalable PASS observé.** Fiche du store privé de recette en FRA1, Unique Store ID relevé séparément et égal à la valeur visible de `BLOB_RECETTE_STORE_ID`. Quatre variables réservées à Preview/develop, aucune variable partagée et provenance du jeton confirmée par la responsable. Seule tentative Blob : HTTP 503 `STORE_BLOB_INATTENDU`, 548 ms.

**Déduit de b5004df.** La sonde retire un seul préfixe `store_` et compare, à casse exacte, au quatrième segment du jeton, après avoir exigé le préfixe `vercel_blob_rw_`. Le SDK 2.4.0 lit ce même segment pour un jeton explicite. La minuscule s’applique à l’hôte DNS, pas à l’identité de l’API. Le 503 ne distingue pas un préfixe inattendu d’un segment différent dans la configuration effective du déploiement. Aucun SDK appelé ni chemin objet créé à cette étape. En lecture seule depuis Storage, filtrer `sondes-lot-03/` pour confirmer l’absence de résidu et dater tout objet déjà présent. Un objet antérieur éventuel doit être traité séparément. Ne pas rejouer tant que la cohérence de l’instantané effectif de la Preview reste inconnue.

**Préparé localement.** La sonde distingue format du jeton, comparaison des identifiants et cible configurée non approuvée. Elle compare l’ID nu à une empreinte indépendante dérivée de la fiche du store validée. Les tests exercent les deux formes de configuration, la casse et les paires étrangères cohérentes. Le lot 05 suit déjà cette règle d’isolation et sa référence reste vide à ce stade. Pour la suite, rapprocher d’abord les dates du déploiement et des entrées Preview/develop dans Vercel. Ne relever ni valeur de jeton ni fragment. Une éventuelle publication de la correction et une nouvelle tentative demandent deux validations explicites.

**Contrôles manuels complémentaires.** Aucun objet sous `sondes-lot-03/` dans le store de recette. `BLOB_RECETTE_READ_WRITE_TOKEN` a été ajouté le 06/12/2026 à 14:37:29 et `BLOB_RECETTE_STORE_ID` le 09/12/2026 à 19:11:02, heures GMT+1. Les deux créations précèdent le déploiement `b5004df`. Aucune configuration n’a été modifiée. Cette chronologie écarte l’hypothèse d’une variable créée après ce déploiement. Elle ne permet pas de reconstituer les valeurs effectivement reçues par la Function ni de distinguer les deux conditions de refus du code déployé. L’absence de résidu est constatée et aucun nouveau POST n’a été effectué.

### Revue finale et republication proposée

- SDK contrôlé : version 2.4.0 installée, `dist/chunk-3D2SZ6M2.js`. Les fonctions `parseStoreIdFromReadWriteToken`, `normalizeStoreId`, `resolveBlobAuth` et `constructBlobUrl` confirment l’extraction du quatrième segment sans normaliser sa casse, le retrait du préfixe `store_` pour les chemins qui utilisent un ID explicite et la priorité du jeton passé explicitement. Les écritures transmettent l’identité telle quelle via `x-vercel-blob-store-id`. Le DNS est canonisé à part. La sonde conserve sa validation stricte du format local. La tolérance du parseur du SDK à une chaîne mal formée ne définit pas un format approuvé.
- Empreinte de revue recalculée par une seconde implémentation SHA-256 depuis la valeur relevée par la responsable, après retrait du seul préfixe `store_`. Comparaison exacte réussie avec le point d’entrée livré. L’empreinte obtenue avec l’ID mis en minuscules est différente. Aucun jeton ni ID brut n’est contenu dans le diff technique.
- Correction démontrée : une paire étrangère mais cohérente aurait passé la comparaison locale à deux termes de `b5004df`. Elle est désormais refusée avant le SDK par l’empreinte indépendante. Amélioration diagnostique : le refus observé est séparé entre format local, cible configurée et concordance. Les nouveaux retours sont des statuts constants sans jeton, identifiant, empreinte, hôte, chemin ou message du fournisseur. Aucune anomalie de casse du SDK ni cause runtime unique du 503 ne sont démontrées.
- Deux commits proposés après accord. `fix(recette): épingler la cible Blob et expurger les diagnostics` pour `api/recette-blob.js` et `scripts/recette/sondes.test.mjs`. `docs(recette): consigner les essais et la reprise Blob` pour `PLAN-LOT-03.md` et `RECETTE-LOT-03.md`. Les autres fichiers locaux restent hors périmètre. Comparer les références et vérifier le contenu exact et l’absence de secrets dans l’index avant chaque commit.
- Republier seulement la branche de travail après accord explicite. Contrôler le nouveau commit déployé, les Build Logs, la protection de la Preview et les deux refus hors develop. L’intégration et la publication de develop demandent un accord distinct. Sur l’alias develop authentifié, rattacher à nouveau la vérification indépendante du store au déploiement corrigé. N’effectuer qu’un POST Blob après autorisation de l’essai. En cas de refus, relever le seul statut et arrêter. Contrôler la présence éventuelle d’un objet sous le préfixe synthétique en lecture seule. La preuve Neon déjà acquise reste attachée à `b5004df`, avec non-régression à vérifier pour la nouvelle révision.

- Revue locale du 11 décembre. Le SDK installé est bien `@vercel/blob` 2.4.0. Les 12 tests hors réseau, ESLint, le build Vite et son vérificateur ont réussi. L’artefact public conserve les neuf PDF à l’identique et n’embarque pas les sondes. Les alertes lexicales du diff de tests correspondent aux identifiants et jetons fictifs. L’index est vide. Lors de chaque commit autorisé, contrôler à nouveau la liste et le contenu de l’index.

## Retrait coordonné des sondes après recette

1. Clore d’abord la recette connectée et conserver la preuve liée au commit, les compteurs avant/après et les statuts sans identifiants sensibles. Vérifier depuis le tableau de bord que le préfixe `sondes-lot-03/` est vide. La sonde tente de supprimer et de relire son objet synthétique même si la réponse d’écriture est perdue. En cas de résidu, identifier la clé, l’essai et le store en lecture seule. La suppression manuelle ciblée nécessite un accord distinct.
2. Préparer un changement séparé pour retirer les deux points d’entrée de sonde de la branche active, les déclarations de région propres à ces fonctions et leurs contrôles devenus obsolètes. Maintenir les anciennes URL hors de la réécriture SPA. Vérifier en Preview autorisée que les deux chemins renvoient le 404 attendu sans servir l’HTML de l’application, que le graphe public reste indépendant des fournisseurs et que `fra1` est conservée pour les fonctions encore requises.
3. Inventorier dans Vercel les Previews historiques contenant les sondes par commit, branche, URL unique, alias et protection constatée. Une nouvelle Preview et la suppression de variables ne suffisent pas à démontrer l’inaccessibilité des anciennes. Après validation, retirer les anciens accès ou déploiements concernés par le tableau de bord, en protégeant les déploiements à conserver et la production. Vérifier chaque ancien accès depuis le navigateur, sans POST de sonde. Pour un déploiement conservé temporairement, documenter sa protection, sa date de retrait et le risque restant.
4. Révoquer les seuls accès devenus inutiles après inventaire des usages par les lots suivants. Distinguer les variables et jetons dédiés aux sondes des accès de service encore nécessaires. Retirer les variables et révoquer ou renouveler un jeton de recette si son retrait est approuvé et requis pour invalider un ancien accès. Vérifier l’absence de résidu et enregistrer les résultats. Ces changements Vercel, Blob et Neon restent soumis à autorisation séparée.

## Séquence manuelle

| Ordre | Action | Preuve à relever |
| --- | --- | --- |
| 1 | Relever la validation des Build Logs de la Preview de référence. **Terminé.** | `develop` et `26117ee` conformes, build et déploiement réussis sans erreur ni avertissement. |
| 2 | Identifier `b5004df` dans le tableau de bord et vérifier que l’alias `develop` le sert. | Commit exact du nouveau déploiement, statut, Build Logs, alias et protection. Les essais suivants visent ce déploiement via son alias. |
| 3 | Dans **All Environments**, relever la portée des quatre variables. Dans **Storage**, vérifier la cible Blob selon le contrôle indépendant ci-dessous, avant le premier POST Blob. | `Preview / develop` exclusivement, type Secret/Config attendu, aucun doublon de portée. Référence indépendante, store privé, identité et liaisons concordantes pour le déploiement testé. Secrets masqués. |
| 4 | Ouvrir l’alias `develop` sans session, puis avec le compte Vercel autorisé dans une session normale. | L’accès anonyme est redirigé vers Vercel Authentication. Les résultats anonymes déjà obtenus sur `26117ee` sont un relevé de référence. |
| 5 | Sur l’alias authentifié, lancer un seul POST Neon. Après validation du contrôle indépendant de l’étape 3, lancer un seul POST Blob dans un essai séparé. Utiliser le fragment ci-dessous. | Neon `200 OK`, `fra1`, TLS, SCRAM-SHA-256-PLUS, 4 transactions en lecture seule sur au moins deux backends et `ecritureAnnulee: true`. Blob `200 OK`, `fra1`, refus anonyme `401`, `403` ou `404`, `conflitETag: 412`, document synthétique de la version gagnante et `objetSupprime: true`. |
| 6 | Contrôler le préfixe `sondes-lot-03/` dans le store de recette en lecture seule. | Aucun objet de cette campagne. En cas de `NETTOYAGE_BLOB_A_VERIFIER`, relever le chemin expurgé renvoyé et faire valider une suppression ciblée en recette après identification. |
| 7 | Refaire la non-régression sur l’alias `develop`. | Accueil, restauration, centre et périscolaire, parcours Contact au menu et F5, lien profond, page 404 React, les neuf PDF, titres/métadonnées et console, sur ordinateur et mobile. Le script PDF ci-dessous complète la vérification visuelle d’un fichier. Le test EmailJS reste soumis à l’autorisation d’un envoi contrôlé. |
| 8 | Comparer les relevés d’usage avant/après les appels et consigner les constats. | Vercel invocations/CPU/transfert, Blob opérations simples et avancées, Neon calcul et transfert. Comparer à la marge validée de 30 %. Les compteurs agrégés seuls ne démontrent pas un refus d’accès. |
| 9 | Soumettre le bilan avant toute opération de clôture. | L’acceptation couvre les résultats connectés, les anomalies ou limites publiées et la procédure de retrait des sondes. Le retrait Git et des accès d’essai, ainsi que l’ouverture du lot 04, demandent les validations prévues. |

**Protection et isolation.** Les contrôles hors réseau bloquent une autre branche, une autre origine, une autre région, un autre hôte et un autre store, avant l’accès au fournisseur. Les deux sondes ont déjà renvoyé `404 INTROUVABLE` sur la Preview de la branche de travail. Répéter ce contrôle là où le nouveau commit est publié hors `develop` si la stratégie Git le prévoit. Ne pas déclencher de Preview supplémentaire uniquement pour le contrôle sans accord. Les vérifications de portées et l’empreinte de cible n’impliquent aucune tentative vers la production.

**Indépendance et limites.** Le test hors réseau fait réussir Neon sans configuration Blob, puis Blob sans configuration Neon. Il simule aussi des pannes de chaque service et vérifie le nettoyage. Les appels distincts sur la nouvelle Preview de Vercel devront confirmer les parcours nominaux des deux services. Une démonstration connectée en panne forcée ou face à une seconde ressource exige un scénario isolé et une autorisation dédiée. Ne pas suspendre un service, retirer un secret ni viser une ressource de production pour obtenir cette preuve. Les critères fonctionnels de retrait des documents, de reprise et de purge automatique seront éprouvés avec les composants des lots correspondants.

### Contrôle indépendant du store avant le premier POST Blob

1. Partir de l’inventaire de recette validé par la responsable. Dans **Storage**, ouvrir le store privé de recette à partir de la ressource ainsi désignée. Relever son **Unique Store ID** directement sur sa fiche, indépendamment de `BLOB_RECETTE_STORE_ID` et du jeton. Si l’identité de la ressource ne peut pas être établie par cet inventaire, faire confirmer la fiche de référence avant de poursuivre.
2. Pour le déploiement `develop` identifié à l’étape 2, comparer localement l’identifiant configuré à l’Unique Store ID de référence. Vérifier également dans **Storage** la liaison de la ressource avec le projet et la recette, l’absence de liaison vers le store de production et la provenance du jeton à partir du rattachement ou du relevé de configuration approuvé. Le jeton reste masqué. Une paire jeton/store cohérente vers un autre store échoue à la comparaison avec la référence.
3. Consigner le commit ou l’identifiant de déploiement, la date, la source de référence et le verdict, sans valeur de jeton. Si la comparaison ou la provenance est inconclusive, ou si la configuration a changé depuis le déploiement vérifié, suspendre le POST Blob jusqu’à obtention d’une preuve pour la version testée. Refaire le contrôle pour toute nouvelle configuration ou nouveau déploiement de la campagne.

### Appel connecté

Exécuter une fois par service depuis la console de l’alias authentifié. Pour le second essai, remplacer uniquement `'neon'` par `'blob'`. Le document éventuellement affiché est le texte synthétique vérifié par la sonde, obtenu depuis l’origine avant suppression.

```javascript
{
  const attendu = 'https://familles-rurales-sgg-git-develop-maries-projects-c8af82d2.vercel.app';
  if (location.origin !== attendu) throw new Error('Ouvrir l’alias develop autorisé');

  const service = 'neon';
  const reponse = await fetch(`/api/recette-${service}`, {
    method: 'POST', redirect: 'error', cache: 'no-store'
  });
  const resultat = await reponse.json();
  if (service === 'neon') {
    const { statut, region, tls, scram, transactions, backends, ecritureAnnulee } = resultat;
    console.log({ http: reponse.status, statut, region, tls, scram, transactions, backends, ecritureAnnulee });
  } else {
    const { statut, region, refusAnonyme, conflitETag, objetSupprime, document } = resultat;
    console.log({ http: reponse.status, statut, region, refusAnonyme, conflitETag, objetSupprime, document });
  }
}
```

En cas d’erreur, relever le seul statut, le code rendu et l’ordre des opérations. Une réponse de l’ancienne sonde Neon peut réussir sans `ecritureAnnulee`; ce résultat couvre uniquement les lectures. En cas d’ordre de réexécution, effectuer d’abord le contrôle de résidu et conserver le relevé précédent.

### Contrôle groupé des PDF sur develop

```javascript
{
  if (location.hostname !== 'familles-rurales-sgg-git-develop-maries-projects-c8af82d2.vercel.app')
    throw new Error('Ouvrir l’alias develop autorisé');
  const fichiers = [
    'BulletinInscriptionCantine.pdf', 'CouponInscription.pdf', 'DossierInscription.pdf',
    'DroitALimage.pdf', 'FicheSanitaire.pdf', 'FormulaireAdhesionFamillesRurales.pdf',
    'RegleDeVie.pdf', 'ReglementInterieur.pdf', 'ReglementInterieurCentre.pdf'
  ];
  const releve = [];
  for (const nom of fichiers) {
    const r = await fetch(`/docs/${nom}`, { method: 'HEAD', redirect: 'error', cache: 'no-store' });
    releve.push({ nom, http: r.status, pdf: /^application\/pdf\b/i.test(r.headers.get('content-type') || '') });
  }
  console.table(releve);
}
```

Neuf réponses `200` avec `pdf: true` sont attendues. Un retour HTML serait une régression de routage, même en `200`.

## Essai React et contrôles locaux

La page de test React se lance avec `npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort`. Ouvrir `http://127.0.0.1:5173/scripts/recette/interface.html?neon=indisponible`, cliquer sur Neon puis Blob et vérifier que l’erreur Neon et le document synthétique Blob coexistent. Rejouer avec `?blob=indisponible` et dans l’ordre inverse. L’écran est local, simulé et exclu du build public. Le navigateur interactif reste à vérifier. Le rendu React statique et les états de contrat ont été testés hors réseau. L’appel Blob connecté produit le même DTO minimal. Le raccordement d’un écran React dans la Preview demanderait une décision distincte; le test local et le test Vercel des contrats ne prouvent pas à eux seuls ce raccordement.

```powershell
npm.cmd run lint
npm.cmd run build
node --test scripts/recette/sondes.test.mjs
node scripts/recette/verifier-build.mjs
```

Les neuf PDF du build local sont identiques aux sources. La vérification locale de la règle de réécriture couvre les deux exclusions API, les routes SPA et les chemins PDF. Elle ne remplace pas le test du routage déployé. Aucun identifiant réel n’est nécessaire à ces commandes.
