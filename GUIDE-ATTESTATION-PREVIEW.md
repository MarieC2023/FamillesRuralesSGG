# Première intervention distante — attestation de la Preview

Prévoir une courte session dans les tableaux de bord Vercel et Neon. Cette première session est en lecture seule. La publication, la configuration, les connexions aux bases et les essais sur Blob feront l’objet d’autorisations distinctes. Si une valeur manque, la noter comme inconnue et poursuivre uniquement les inventaires indépendants. Les noms des écrans peuvent varier selon le tableau de bord.

Consulter [le bilan du 22 décembre](RAPPORT-ATTESTATION-DISTANTE.md) pour les champs restant à relever et la différence entre région configurée au build et région observée à l’exécution.

## 1. Vercel — identifier la Preview protégée

| Où aller | Contrôle à effectuer | À transmettre |
| --- | --- | --- |
| Tableau de bord → équipe → projet → Settings → General et Git | Identifier le projet concerné, la branche de production et le suivi Git. Relever la branche feature prévue pour la qualification. Vérifier Node.js 22.x pour les Functions et la région Francfort attendue par le code, fra1. | Projet et identifiant, branche de production observée, branche de qualification prévue, version Node et région. |
| Settings → Deployment Protection | Identifier la protection disponible pour l’environnement Preview et sa couverture sur l’alias stable et les URL propres à chaque déploiement. Si une Preview existe déjà, réserver le contrôle hors session de chaque URL à la fenêtre autorisée. Un écran de configuration seul ne prouve pas le refus effectif. | Mode de protection et périmètre constatés. URLs déjà existantes par canal privé, si elles sont utiles au test. |
| Deployments → filtre Preview → déploiement concerné, s’il existe | Comparer environnement, statut, branche et commit. Relever l’identifiant du déploiement, son URL propre et l’alias attendu. Si aucun déploiement de qualification n’existe, l’indiquer. | Statut, SHA complet, identifiant du déploiement, origine HTTPS attendue et alias. |
| Settings → Environment Variables, puis Usage | Vérifier les noms et la portée des variables serveur Preview, la disponibilité des variables système et la marge sur les quotas. Ne pas révéler les valeurs. | Liste des noms et scopes, état des variables système et compteurs de quotas utiles. |

**Modification éventuelle après autorisation.** Limiter les réglages à la branche Preview isolée. Restreindre l’origine HTTPS, la branche et les hôtes dans la cible attestée. Renseigner FR_PREVIEW_SHA après sélection du commit exact. Il doit correspondre à VERCEL_GIT_COMMIT_SHA. L’identifiant VERCEL_DEPLOYMENT_ID doit provenir de Vercel et correspondre au déploiement soumis au gel. Contrôler ensuite le refus hors session sur les URL concernées. Aucun réglage de main, develop ou Production.

**Résultat attendu.** Une seule cible de recette clairement identifiée, accessible aux personnes autorisées uniquement. **Arrêt** si le projet est partagé avec des ressources de production sans isolation démontrable, si une URL échappe à la protection ou si le commit, la région, les variables ou la couverture des quotas restent indéterminés. Ne communiquer ni jeton de contournement, ni cookie, ni valeurs des variables serveur.

## 2. Neon — attester les deux endpoints et les rôles

| Où aller | Contrôle à effectuer | À transmettre |
| --- | --- | --- |
| Console Neon → projet de recette → Branches → branche et compute | Confirmer projet hors production, branche, région européenne, version PostgreSQL attendue et base neondb. Identifier le compute de recette. | Identifiants du projet, de la branche et du compute, région, version et nom de base. |
| Connect → choisir la branche et le rôle de service → désactiver puis activer le pooler | Relever uniquement les noms d’hôtes directs et poolés. Le code épingle les deux. Vérifier que les deux sélections pointent bien sur la même branche. | Les deux noms d’hôtes seuls, sans chaîne de connexion, paramètres, identifiant avec mot de passe ou capture du panneau complet. |
| Branche → Roles & Databases ou vue équivalente | Confirmer que fr_recette_service est disponible pour l’application. Identifier séparément le rôle technique de migration et le propriétaire. Vérifier la matrice technique pendant la qualification prévue, à partir des contrôles existants. | Noms des rôles et état visible. Un nom de rôle dans le tableau de bord ne démontre aucun privilège effectif. |

**Modification éventuelle après autorisation.** Configurer uniquement les identifiants de service pour Preview, avec sslmode=verify-full et channel_binding=require, via le canal masqué prévu. Les identifiants de migration et de propriétaire restent côté opérateur. Les DDL, rotations et opérations sur une branche enfant exigent leur autorisation. Conserver les résultats déjà acquis pour Neon B.

**Commande unitaire pour la fenêtre de connexion autorisée.** Réutiliser la requête SQL de lecture seule de l’[audit du 20 décembre](AUDIT-PREVIEW-20-DECEMBRE.md#séquence-opérateur) via une connexion fraîche et strictement attestée. Contrôler base, rôle et search_path, puis TLS, SCRAM avec channel binding et droits effectifs selon les contrôles existants. Le tableau de bord n’atteste pas le protocole négocié. **Arrêt** en cas d’hôte divergent, de rôle privilégié dans la Function, d’options manquantes, de schéma inattendu ou d’échec TLS/SCRAM. Ne partager aucune URI, mot de passe, clé, code TOTP ou code de secours.

## 3. Blob — attester le store privé

| Où aller | Contrôle à effectuer | À transmettre |
| --- | --- | --- |
| Tableau de bord Vercel → Storage → store de recette → Overview | Vérifier identité, accès privé, région, compteurs et marge pour objets synthétiques, téléversements, lectures et nettoyage. | Nom/identifiant du store, région, mode privé, unités consommées et plafond visible. |
| Store → Projects / Connected Projects, puis projet → Settings → Environment Variables | Vérifier le rattachement au projet de qualification et le scope Preview. Comparer les identités recette et production. Laisser le registre distant fermé. | Identifiants des projets connectés, noms des variables et scopes uniquement. |

**Modification éventuelle après autorisation.** Isoler le store et ses accès avant tout transfert. Après qualification PDF, reprendre le jeu synthétique borné et la séquence upload direct, validation, publication, lecture contrôlée, révocation, échec et nettoyage de la [procédure existante](QUALIFICATIONS-RESTANTES.md#4-blob-privé-opérations-bornées-et-retrait-vérifié). Vérifier que les fichiers antérieurs sont présents et qu’aucun jeton déjà émis ne peut republier ou réintroduire un document retiré.

**Résultat attendu.** Store privé exclusivement associé à la recette pour les essais, marge suffisante et périmètre de nettoyage attribuable. **Arrêt** si le store est public, partagé avec Production, mal identifié, hors budget ou si une révocation ou un nettoyage demeure incertain. Ne pas ouvrir de registre pour cette session ni transmettre de jeton, URL signée, contenu ou métadonnée personnelle.

## Commandes de passage, une à la fois

| Moment | Commande unitaire | Attendu ou arrêt |
| --- | --- | --- |
| Avant tout transfert | git status --short --branch | Branche feature/candidat-consolide-local. Identifier les modifications locales et garder les travaux de préparation hors publication tant qu’ils ne sont pas validés. |
| Identifier la version | git rev-parse HEAD | Vérifier le SHA validé pour la qualification. Au stade actuel, 4c9e592876fcf25c0e0c0b0ad4927380c0180f16 est le commit de clôture, tandis que les préparatifs du package sont encore locaux. |
| Après disponibilité de l’archive officielle, dans une copie jetable du candidat | npm.cmd ci --offline --ignore-scripts --no-audit --no-fund | Installation reproductible depuis les archives verrouillées. Le précédent ENOTCACHED pour postgres@4.3.0 a été levé dans le banc isolé, avec contrôle du verrou et installation propre documentés dans RAPPORT-REPRISE-TECHNIQUE-ISOLEE.md. Le package du candidat consolidé est importable. Refaire le prévol propre sur les fichiers exacts qui seront sélectionnés pour la Preview. Si une archive manque, relever son nom et sa version et arrêter. |
| Dans la même copie | node scripts/recette/verifier-package-preview.mjs | PACKAGE_PREVIEW_OK sous Node 22 avec les versions verrouillées et les exports importables. Aucun contact avec Neon. |
| Après validation du package et intégration de la cible attestée | node scripts/recette/marquer-preview.mjs | Générer l’artefact statique contrôlé. Aujourd’hui la cible est fermée et le script renvoie ASSEMBLAGE_PREVIEW_NON_ATTESTE. Aucun déploiement ne découle de cette commande. |
| Après le build Preview dans la même copie | node scripts/recette/verifier-build.mjs dist --preview | Marqueur actif, absence de PDF et de sources serveur publiques, signatures de secrets recherchées absentes. |

## Ordre et opérations encore ouvertes

1. **Achevé localement.** Clôture et contrôle du lot Auth/SCRAM, gel/reprise et sécurisation du build. Préparation du verrou du pilote, de son raccordement différé et du contrôle statique. Le paquet PDF Linux existant passe sa vérification locale de manifeste et de démarrage.
2. **Installation locale reproduite.** Sur une archive propre de `95503ca`, `npm ci --offline --ignore-scripts --no-audit --no-fund` a installé 297 paquets. Les imports de `postgres@4.3.0`, `kysely@0.29.9` et `kysely-postgres-js@5.1.0` passent sous Node 22.23.5. Le build public reproduit les neuf PDF. Sur l’artefact destiné à Vercel, attester encore l’inventaire et la taille de la Function, les notices et dépendances natives PDF, l’absence de secrets et le chargement effectif dans le runtime cible.
3. **Fenêtres distantes obligatoires.** Attestation dans les tableaux de bord, validation du package généré et du montage Preview (y compris les variables système accessibles au build et au runtime), contrôles Neon directs et poolés depuis le runtime, puis preuve du gel sur les anciens déploiements, requêtes en vol et traitements programmés. Qualifier PDF avant les transferts Blob dépendants, puis Blob privé, uploads tardifs et révocation, restauration gérée Neon et accès/journal restant ouverts. Répéter le retour arrière complet et contrôler le catalogue, les menus/allergènes de 6a76baa, les priorités dynamiques et l’absence de résurrection des contenus retirés. Voir la [séquence existante](QUALIFICATIONS-RESTANTES.md#feuille-de-route-opérationnelle-après-les-recettes-locales).
4. **Décisions fonctionnelles ultérieures.** Politique de conservation des archives et éventuel passage de sept à trente jours pour la récupération d’une version précédente. Maintenance Admin+ et e-mails restent hors de cette intervention.
