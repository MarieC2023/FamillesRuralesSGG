# Familles Rurales Saint-Georges-des-Gardes

Le site public présente l’accueil périscolaire, le centre de loisirs, la restauration scolaire et les documents utiles aux familles. Il est actuellement statique et servi par Vercel. L’administration en préparation permettra au personnel habilité de gérer les publications et les accès de façon autonome.

## État du projet

| Périmètre | État |
| --- | --- |
| Site public | React, React Router, Vite et Bootstrap. Pages, plannings, menus et neuf PDF historiques. [Site public](https://familles-rurales-sgg.vercel.app/) |
| Backend d’administration | Socles et tests locaux. Better Auth pour l’identité, Neon PostgreSQL pour les comptes et les mécanismes de sécurité, Vercel Blob privé pour le catalogue et les fichiers. Le montage cible utilise Vercel Functions. La mise en service dépend des recettes connectées. |
| Interface de gestion | Spécifications validées. Les deux premiers écrans de référence sont destinés à une démonstration isolée sur doubles locaux, puis à une validation graphique. |

## Organisation

| Chemin | Contenu |
| --- | --- |
| `src/pages`, `src/components`, `public/docs` | Site public, composants partagés et PDF historiques |
| `src/admin` | Clients et ports de l’administration |
| `server/auth`, `db` | Authentification, permissions, migrations et propositions SQL |
| `server/documents` | Catalogue, dépôt, publication, diffusion et nettoyage |
| `shared`, `scripts`, `tests` | Contrats communs, outils de recette et tests |

`main` porte la production statique, `develop` l’intégration et la Preview de recette, et les branches `feature/*` les travaux isolés. Le poste local utilise des données synthétiques. Recette et production ont des stores, bases et accès distincts. Un push, un déploiement, une migration distante et l’activation d’un nouveau format requièrent une autorisation distincte.

## Installation et vérification locales

Le poste de référence utilise Node.js 22.23.5 et npm 11.1.0. Cloner le dépôt dans un emplacement séparé et vérifier la branche avant de travailler.

```powershell
git clone https://github.com/MarieC2023/FamillesRuralesSGG.git
cd FamillesRuralesSGG
npm ci
npm run dev
```

Le terminal affiche l’adresse locale. Pour vérifier le projet :

```powershell
npm run lint
npm run build
node scripts/recette/verifier-build.mjs
$fichiersTests = rg --files tests -g '*test.mjs'
node --test $fichiersTests
```

Exécuter le build avant les scénarios HTTP qui chargent `dist`. Le site public et les tests hors fournisseurs ne nécessitent aucun accès réel à Neon ou Blob. Les secrets serveur sont fournis uniquement à l’environnement autorisé. Les variables `VITE_*` sont exposées au navigateur. Les valeurs d’accès restent hors Git, captures et journaux.

## Documentation et maintenance

- [Référentiel en vigueur](REFERENTIEL-ADMINISTRATION.md) et [feuille de route](ROADMAP.md).
- [Conception technique](CONCEPTION-TECHNIQUE.md) et [spécifications et recette](RECETTE-LOT-02.md).
- [Guide de maintenance](GUIDE-MAINTENANCE.md) et [guide de l’association](GUIDE-ASSOCIATION.md).
- [Recette Neon](RECETTE-NEON-SOCLES.md) et [recette Blob](RECETTE-BLOB-VOLUMINEUX.md).

Le guide de maintenance couvre l’exploitation, la reprise et la transmission à un autre intervenant. Les preuves de qualité et d’accessibilité sont rattachées aux campagnes, à leur périmètre et au commit éprouvé.

L’administration candidate se teste sur le vrai site à l’aide de l’[hôte synthétique local](GUIDE-MAINTENANCE.md#lancement-de-ladministration-connectée-au-double-local). Les parcours fournisseur et les montages distants exigent leurs autorisations de recette.

Pour une recette de diffusion locale, l’hôte synthétique peut activer les projections du catalogue sur les pages publiques. Le [guide de maintenance](GUIDE-MAINTENANCE.md#vérifier-la-diffusion-et-le-secours-v3-en-local) décrit ce mode et la reprise en lecture seule.
