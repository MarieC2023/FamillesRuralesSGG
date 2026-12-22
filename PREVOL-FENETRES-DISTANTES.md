# Prévol hors réseau des fenêtres distantes

Les fenêtres restent régies par le [plan opérateur](PLAN-QUALIFICATION-DISTANTE-OPERATEUR.md). Le nouveau contrôle local compare deux relevés JSON préparés séparément. Le premier consigne l’autorisation de la responsable et les cibles attendues, y compris les identités de production à exclure. Le second transcrit les identités observées au tableau de bord. Le résultat ne renseigne ni l’état en ligne ni l’authenticité d’un tableau de bord. Le contrôle n’effectue aucune requête, configuration, migration ou déploiement. La configuration versionnée de la Preview reste fermée.

Exécuter séparément du déploiement et conserver uniquement le statut et les références non sensibles. Reprendre le prévol pour chaque nouvelle observation et pour toute prolongation de fenêtre.

```powershell
node scripts/recette/verifier-fenetre-operateur.mjs preview autorisation.json observation.json
```

- Opérations admises : `preview`, `neon`, `blob`, `pdf`, `secours` et `restauration`.
- Premier fichier : `operation`, `debut`, `fin` aux instants UTC autorisés, puis `recette` et `production`. Second fichier : `environnement` (`preview`), puis `cible`.
- Une cible a exactement trois objets : `vercel` (`projet`, `deploiement`, `hote` DNS sans protocole, `sha` complet, `protege` booléen), `neon` (`projet`, `branche`, `direct` et `pooler` sous forme d’hôtes européens, sans identifiant ni URI), `blob` (`store`, `prive` booléen).
- Employer l’identifiant API `dpl_…` retourné par Vercel pour les deux déploiements. Ne pas déduire cet identifiant de l’URL du tableau de bord. Pour une exclusion Neon Production dont le pooler est explicitement attesté désactivé, `production.neon.pooler` peut être `null`. Les deux hôtes restent obligatoires pour la recette.
- Préparer les deux fichiers JSON UTF-8 hors du dépôt, sur un volume local et avec au plus 16 Kio par fichier. Un projet Vercel peut être commun si l’hôte et le déploiement diffèrent. Les projets et branches Neon et les stores Blob doivent être distincts. En cas de divergence, vérifier à l’écran, conserver l’erreur générique et arrêter.
- Si l’absence de Blob ou de Neon de production est prouvée, son objet dans `production` devient `{ "absent": true, "preuveRef": "reference-accord" }`. L’observation indique par exemple `"absencesProduction": { "blob": "reference-inventaire" }` avec une référence indépendante, sans secret. Utiliser uniquement pour une absence certaine. Les champs Vercel restent obligatoires et aucun objet de recette ne peut être absent. Le test de concordance n’autorise aucune opération. Identité observée, budgets, taille du corpus, délai d’arrêt et autorisations d’écriture font partie du compte rendu opérateur. Les mutations et le nettoyage de fixtures ont des accords distincts.

| Fenêtre | Script ou preuve déjà disponible | Limite et arrêt |
| --- | --- | --- |
| Preview et Functions | `node scripts/recette/verifier-package-preview.mjs`, `node scripts/recette/verifier-build.mjs <sortie> --preview` et [attestation Preview](GUIDE-ATTESTATION-PREVIEW.md). | Vérifier le SHA, l’hôte, la protection avant action et l’identité de l’ancienne génération. Arrêt sur routage API contourné, fuite, dépassement de budget ou absence du verrou partagé. |
| Neon | [Plan opérateur](PLAN-QUALIFICATION-DISTANTE-OPERATEUR.md), prévol dédié et `scripts/recette/preuve-restauration-neon-b.mjs`. | Distinguer rôle direct et rôle de service poolé. Isoler la branche jetable de restauration. Arrêt sur cible, statut TLS/SCRAM, empreinte d’un lanceur ou droit divergent. |
| Blob | `server/documents/cible-blob.js` et `tests/documents/cible-blob.test.mjs` en prévol local. | Corpus synthétique fixé d’avance, clés sous préfixe isolé, octets et opérations plafonnés. Arrêt sur store, ETag, lecture non autorisée ou jeton d’envoi encore utilisable lors du gel. |
| PDF | `scripts/documents/verifier-artefact-pdf-vercel.mjs`, `scripts/documents/route-mesure-pdf-preview.mjs` et fixtures PDF locales. | Vérifier dépendances natives, intégrité, taille et limites du runtime. Noter mémoire, durée, pages, ordre des WebP et erreurs. Arrêt sur provenance ou empreinte divergente. |
| Secours et reprise | `tests/integration/verification-gel-preview-postgres.mjs`, [guide de secours](GUIDE-SECOURS-RECETTE-LOCALE.md). | D’abord lecture seule et fin des écritures engagées. Vérifier ancienne génération et autorisations Blob en vol, puis reprise seulement sur la génération attendue et preuves concordantes. |
| Sauvegardes fournisseurs | [Plan de reprise](PLAN-PRODUCTION-ET-REPRISE.md) et [guide portable](GUIDE-SAUVEGARDE-PORTABLE.md). | Exercices sur ressources de recette expressément autorisées. Vérifier chaque relation, rôle, inventaire et objet avant de conclure. Aucun écrasement si un état récent n’est pas rapproché. |
