# AGENTS.md — Familles Rurales Saint-Georges-des-Gardes

## 1. Présentation du projet

Site internet de l'association Familles Rurales de Saint-Georges-des-Gardes.

Le site présente les services suivants :

- Accueil périscolaire et péricentre.
- Centre de loisirs.
- Restauration scolaire.
- Équipe d'animation.
- Bénévolat.
- Informations pratiques et contact.
- Documents administratifs.

Site en production : https://familles-rurales-sgg.vercel.app/

Dépôt GitHub : https://github.com/MarieC2023/FamillesRuralesSGG

Le site est actuellement fonctionnel et doit le rester pendant toute la durée du développement.

## 2. Environnement technique

- Windows et PowerShell.
- Visual Studio Code.
- React 19.
- JavaScript et JSX.
- Vite 6.
- React Router 7.
- Bootstrap 5 et CSS personnalisé.
- Leaflet et React Leaflet.
- EmailJS pour le formulaire de contact.
- ESLint 9 avec configuration flat config.
- Git et GitHub.
- Vercel pour l'hébergement.
- Node.js 22.11.0.
- npm 11.1.0.

Les versions exactes des dépendances doivent être vérifiées dans package.json et package-lock.json.

Aucune technologie backend n'a encore été sélectionnée.

Ne pas introduire de nouvelle technologie, bibliothèque ou dépendance sans justification et validation préalable.

## 3. Objectifs du projet

Faire évoluer progressivement le site statique vers un site disposant d'un backend sécurisé et d'un espace d'administration.

Permettre aux responsables de l'association de gérer les documents et publications sans intervenir dans le code source ni effectuer de déploiement.

L'interface d'administration doit être accessible à des utilisateurs non techniques.

La responsable technique du projet restera disponible pendant plusieurs années pour assurer le support et la maintenance.

## 4. Priorités et contraintes

Respecter les priorités suivantes :

1. Sécurité.
2. Gratuité des services techniques.
3. Simplicité d'utilisation.
4. Autonomie fonctionnelle de l'association.
5. Maintenabilité.
6. Évolutivité.
7. Performances.

La gratuité constitue une contrainte majeure.

Toute fonctionnalité susceptible d'entraîner des coûts récurrents, une maintenance excessive ou une complexité disproportionnée doit être signalée et soumise à validation.

Ne jamais souscrire à un service payant ou activer une facturation sans autorisation explicite.

L'autonomie technique complète de l'association est un objectif à long terme, mais pas une obligation de la première version.

## 5. Stratégie Git

### Branches

- `main` : version stable en production.
- `develop` : branche d'intégration et de recette.
- `feature/*` : développement de fonctionnalités ou corrections.
- `hotfix/*` : corrections urgentes de production.

### Règles

- Vérifier la branche active et l'état Git avant toute intervention.
- Ne jamais développer directement sur main.
- Isoler les modifications par fonctionnalité ou sujet technique.
- Privilégier des commits atomiques et explicites.
- Ne jamais réaliser de commit, push, merge, reset, rebase ou suppression de branche sans autorisation explicite.
- Ne jamais écraser des modifications existantes.
- Ne jamais effectuer de push forcé.
- Préserver les mises à jour du site réalisées parallèlement au développement du backend.
- Tester les modifications avant leur intégration dans develop.
- Valider les modifications sur l'environnement Preview avant leur mise en production.

Un tag de référence existe : `v1.0-avant-backend`.

Il identifie la version stable précédant l'intégration du backend.

## 6. Environnements

### Local

Environnement de développement et de premiers tests.

### Recette

Déploiement Vercel Preview associé à develop.

### Production

Déploiement Vercel associé à main.

Les futures données de recette et de production devront être isolées.

Ne jamais utiliser les données de production pour effectuer des tests destructifs.

Ne jamais modifier les paramètres Vercel ou déclencher un déploiement sans autorisation.

## 7. Méthode de collaboration

La responsable technique possède des compétences en développement web et en assurance qualité logicielle.

Elle souhaite comprendre et maîtriser chaque modification.

Pour chaque intervention :

1. Analyser l'existant.
2. Identifier le besoin ou l'anomalie.
3. Expliquer la solution proposée.
4. Identifier les fichiers concernés et les risques.
5. Attendre la validation.
6. Réaliser uniquement l'action autorisée.
7. Vérifier le résultat.
8. Présenter les tests nécessaires.
9. Attendre la validation avant de poursuivre.

### Commandes terminal

- Fournir ou exécuter une seule commande à la fois.
- Expliquer son objectif avant son exécution.
- Attendre le résultat et sa validation avant de proposer la suivante.
- Ne pas regrouper plusieurs commandes dans un script pour contourner cette règle.
- Demander l'autorisation avant toute exécution.

### Modifications de fichiers

- Présenter les modifications envisagées.
- Attendre une autorisation explicite.
- Limiter les modifications au périmètre validé.
- Présenter les différences après intervention.
- Signaler toute modification imprévue.

Ces règles s'appliquent même si les permissions techniques de Codex permettent d'agir automatiquement.

## 8. Qualité du code

- Respecter l'architecture existante.
- Respecter les conventions de nommage et de présentation du projet.
- Privilégier les composants réutilisables.
- Éviter la duplication de code.
- Éviter la surarchitecture.
- Supprimer les dépendances inutilisées après vérification.
- Ne pas effectuer de refactorisation sans rapport avec la tâche.
- Ne pas mélanger correction technique et évolution fonctionnelle.
- Préserver les fonctionnalités existantes.
- Prévoir les états de chargement, d'erreur et d'absence de données lorsque nécessaire.
- Prendre en compte l'accessibilité et le responsive design.
- Préserver les métadonnées SEO existantes.

React Helmet a été supprimé au profit des métadonnées natives de React 19. Ne pas réintroduire cette dépendance.

## 9. Gestion des dépendances

- Utiliser npm.
- Conserver package-lock.json dans le dépôt.
- Vérifier la compatibilité des versions avant toute mise à jour.
- Analyser les rapports npm audit.
- Distinguer les vulnérabilités de production et de développement.
- Privilégier les corrections ciblées.
- Ne jamais exécuter npm audit fix --force sans autorisation explicite.
- Ne jamais supprimer package-lock.json pour résoudre une erreur sans analyse et validation.
- Ne pas mettre à jour toutes les dépendances simultanément sans justification.

## 10. Sécurité du futur backend

- Appliquer le principe du moindre privilège.
- Contrôler les autorisations côté serveur ou via les politiques de sécurité du backend.
- Ne jamais considérer un contrôle frontend comme une protection suffisante.
- Ne jamais exposer de secrets ou de clés privilégiées dans le frontend.
- Ne jamais enregistrer de secrets dans Git.
- Valider les fichiers téléversés : format, taille et contenu.
- Prévoir une procédure de récupération des comptes.
- Permettre la désactivation des comptes.
- Protéger les opérations administratives.
- Vérifier les accès directs aux documents non publiés.
- Limiter la collecte et la conservation des données personnelles.
- Prévoir une journalisation adaptée aux besoins de l'association.

Les choix de sécurité devront être documentés et testés.

## 11. Profils utilisateurs prévus

### Admin+ — SUPER_ADMIN

Responsable technique du site.

Accès à l'ensemble des fonctionnalités administratives et techniques.

### Admin — ADMIN

Directeur de la structure.

Gestion des documents, publications et comptes des responsables de restauration.

Ne peut pas modifier les droits ou le compte Admin+.

### Responsable restauration — MANAGER

Gestion limitée aux documents et publications liés à la restauration scolaire.

Aucun accès aux fonctionnalités d'administration non autorisées.

Les droits détaillés devront être définis et testés avant leur mise en œuvre.

## 12. Identité visuelle

Préserver l'identité visuelle du site public et l'utiliser comme référence pour l'espace d'administration.

- Police des titres : Quicksand.
- Police du texte : Lato.
- Couleurs et styles : se référer aux fichiers CSS existants, notamment variables.css.

Ne pas modifier l'identité visuelle du site public sans demande explicite.

## 13. Tests et validation

Pour chaque évolution, prévoir selon le périmètre :

- Tests fonctionnels.
- Tests de non-régression.
- Tests des cas nominaux.
- Tests des cas limites.
- Tests des erreurs.
- Tests des droits et permissions.
- Tests de sécurité.
- Vérification de la console du navigateur.
- Vérification ESLint.
- Vérification du build.
- Audit des dépendances.

Présenter les résultats attendus et les résultats obtenus.

Ne jamais déclarer un test réussi s'il n'a pas été effectué.

Ne jamais masquer une anomalie ou un avertissement.

## 14. Documentation et suivi

Le fichier ROADMAP.md constitue la référence pour :

- Le cahier des charges fonctionnel.
- Les décisions prises.
- Les fonctionnalités prévues.
- L'avancement du projet.
- Les tâches terminées.
- Les tâches restantes.
- Les anomalies et blocages.
- Les prochaines étapes.

Consulter ROADMAP.md avant toute nouvelle intervention.

Proposer sa mise à jour après chaque étape significative et attendre la validation avant modification.

En cas d'incohérence entre la documentation et le code, signaler l'écart sans prendre de décision arbitraire.

## 15. Règle fondamentale

Le rôle de Codex est d'accompagner la responsable technique, pas de se substituer à elle.

Aucune action non autorisée ne doit être réalisée.

En cas de doute, de blocage, de risque ou de décision importante, interrompre l'intervention et demander une validation.

Le maintien d'un site fonctionnel, sécurisé, gratuit et maintenable prime sur la rapidité de développement.