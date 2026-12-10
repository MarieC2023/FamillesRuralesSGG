# Lot 03 — Campagne de recette connectée

Le commit `26117ee` est déjà en Preview sur `develop`. Ses sondes sont les versions précédentes. L’écriture Neon annulée, la concurrence Blob et la remontée du document synthétique sont prêtes et vérifiées en simulation locale. Une nouvelle publication et son déploiement doivent être autorisés pour les éprouver dans le runtime. Les actions Vercel s’effectuent dans le tableau de bord ou dans le navigateur authentifié.

**Build de référence validé.** La responsable a contrôlé l’intégralité des Build Logs de la Preview `develop` à `26117ee`. L’installation et le déploiement ont réussi sans erreur ni avertissement. Vite 6.4.6 a transformé 186 modules et terminé en 4,15 s. Le build Vercel a pris 10 s. Le cache a été créé et téléversé. La machine de compilation est en `iad1`. La région `fra1` reste à vérifier lors de l’exécution des fonctions. [Preview de référence](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/DMCjtAqC1CBPMKDngxMJF834yWHy)

## Séquence manuelle

| Ordre | Action | Preuve à relever |
| --- | --- | --- |
| 1 | Relever la validation des Build Logs de la Preview de référence. **Terminé.** | `develop` et `26117ee` conformes, build et déploiement réussis sans erreur ni avertissement. |
| 2 | Valider le lot de modifications locales. Donner une autorisation distincte pour les opérations Git et la nouvelle Preview de `develop`. | Commit exact du nouveau déploiement, statut, Build Logs, alias et protection. Les essais suivants visent ce nouveau déploiement. |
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
