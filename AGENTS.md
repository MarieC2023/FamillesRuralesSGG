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
- Node.js : 22.23.5 LTS.
- npm : 11.1.0.
- Neon CLI : 9.15.0.
- Plugin officiel `neon-postgres` : 3.1.1, avec sept Skills Neon disponibles.
- Serveur MCP Neon authentifié et fonctionnement confirmé par des lectures.

Le projet Neon Familles Rurales est créé sur l'offre Free, chez AWS à Francfort (`aws-eu-central-1`), avec PostgreSQL 18. Il est destiné au futur environnement de production. Le projet indépendant `familles-rurales-recette` existe et les connexions locales `pg` y ont été vérifiées. Le palier Neon A avec Postgres.js et Kysely est clos sur le direct et le pooler sous 001. Better Auth applicatif reste à qualifier en B sur une cible jetable distincte. Les preuves et le périmètre des autorisations figurent dans [le dossier Neon](RECETTE-NEON-SOCLES.md). Le [suivi du lot 03](PLAN-LOT-03.md) conserve les preuves des sondes Vercel.

Les versions exactes des dépendances doivent être vérifiées dans package.json et package-lock.json.

Le site en service est statique. L'architecture retenue pour la conception utilise Vercel Functions, Vercel Blob privé pour les fichiers et métadonnées documentaires JSON, Better Auth pour les comptes locaux et Neon PostgreSQL Free en région UE avec l'adaptateur PostgreSQL officiel. Neon est réservé à l'authentification et aux mécanismes de sécurité. L'adoption de cette architecture en production reste soumise à la réussite des validations techniques en recette lors des prochains lots.

La responsable technique a validé le maintien de Vercel Hobby et accepté explicitement l'incertitude résiduelle sur l'éligibilité de l'association. Les réponses de l'équipe Vercel sur son forum officiel sont favorables à des projets associatifs à but non lucratif développés bénévolement. Le support Vercel n'a pas confirmé l'éligibilité de Familles Rurales et n'a pas pu ouvrir de demande auprès du support humain. La décision relève du projet. Une autorisation officielle de Vercel fait toujours défaut. L'incertitude est un point de vigilance et le lot 02 peut être engagé après validation du bilan de clôture. Suivre l'évolution des conditions d'utilisation et des quotas gratuits. Voir le lot 01 et TECH-007 dans [ROADMAP.md](ROADMAP.md).

Ne pas introduire de nouvelle technologie, bibliothèque ou dépendance sans justification et validation préalable.

## 3. Objectifs du projet

Faire évoluer progressivement le site statique vers un site disposant d'un backend sécurisé et d'un espace d'administration.

Permettre aux responsables de l'association de gérer les documents et publications sans intervenir dans le code source ni effectuer de déploiement.

L'interface d'administration doit être accessible à des utilisateurs non techniques.

La responsable technique du projet restera disponible pendant plusieurs années pour assurer le support et la maintenance.

### Périmètre fonctionnel validé pour la V1

- Publication immédiate ou programmée, avec une date de fin facultative.
- Prévisualisation avant publication et modification des documents déjà publiés.
- Gestion de plusieurs documents simultanément et classement chronologique et manuel.
- Corbeille avec restauration pendant sept jours et journal des actions avec conservation de trois mois. Purge quotidienne automatique, avec rattrapage et relance exceptionnelle réservée à l'Admin+.

Toute remise en question d'une fonctionnalité validée exige une contrainte technique, financière ou de sécurité démontrée et la validation de la responsable technique. Les notifications fonctionnelles par e-mail sont différées au-delà de la V1. Les alertes techniques par e-mail sont requises avant livraison. [Référentiel de l’administration](REFERENTIEL-ADMINISTRATION.md)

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

Isoler strictement la recette et la production avec des stores Blob, des projets Neon, des secrets et des données distincts. Vérifier en recette l'impossibilité d'atteindre les ressources de production depuis une Preview. Toute intervention sur l'environnement de production requiert l'autorisation explicite de la responsable technique.

Ne jamais utiliser les données de production pour effectuer des tests destructifs.

Ne jamais modifier les paramètres Vercel ou déclencher un déploiement sans autorisation.

La responsable technique a écarté le MCP Vercel pour ce projet. L'écran de consentement présentait 30 permissions de lecture et d'écriture et 5 de lecture seule, sans choix individuel malgré la demande du scope `openid` et la possibilité de limiter l'accès au projet. La responsable a refusé le consentement et révoqué l'accès. La déclaration locale a été retirée. L'inventaire Vercel du lot 03 se fait manuellement, en lecture seule dans le tableau de bord, à partir de captures sans valeurs sensibles. Ne pas substituer de connecteur, de jeton d'accès ou de CLI Vercel à cette procédure.

### Livraison intégrée validée le 29 décembre 2026

Appliquer [la procédure de livraison intégrée](LIVRAISON-INTEGREE.md). Une seule Preview Git protégée est requise. La conversion PDF reste dans la livraison avec des plafonds vérifiés par processus, un temps borné, un créneau global et le contrôle de fin avant libération. Le cgroup de 512 Mio et la sonde de capacité séparée appartiennent aux campagnes historiques. Le canal opérateur spécialisé reste fermé. Qualifier les premiers comptes à partir d’une fixture isolée et des invitations existantes. Traiter le premier Admin+ réel dans une fenêtre indépendante.

Conserver le contrôle des sourcemaps publiques, des secrets, des permissions, de la séparation des cibles et de la capacité de restauration. Le mode maintenance et le redéploiement compatible remplacent l’exercice de secours distant à deux Preview. Resend et alertes automatiques sont différés. Les formulaires publics restent vierges. La fréquence des sauvegardes suit les changements et les risques. Les opérations distantes et la production restent soumises à une autorisation explicite. L’inventaire Vercel reste manuel.

## 7. Méthode de collaboration

La responsable technique possède des compétences en développement web et en assurance qualité logicielle.

Elle souhaite comprendre et maîtriser chaque modification.

Codex avance en autonomie dans le grand point de la feuille de route autorisé. Il peut analyser les fichiers et les dépendances, lancer les diagnostics, réaliser les corrections et les mises à jour ciblées compatibles, exécuter les builds, audits et tests, et mettre à jour la documentation. Il vérifie les résultats et signale les modifications imprévues.

Codex sollicite la responsable technique dans les situations suivantes.

- Une décision technique importante doit être prise ou plusieurs solutions présentent des compromis significatifs.
- Une information ou une validation fonctionnelle est nécessaire.
- La modification présente un risque important de régression.
- Une mise à jour majeure ou forcée est nécessaire, ou une dépendance doit être ajoutée.
- L'action dépasse le périmètre autorisé ou peut engendrer un coût financier.
- Un blocage ne peut pas être résolu raisonnablement.
- Un commit, push, merge, déploiement ou une autre opération soumise à autorisation par les règles Git et Vercel est nécessaire.
- Le grand point en cours est terminé.

### Isolation des qualifications automatisées

Jusqu’à nouvelle consigne, les qualifications automatisées n’enregistrent aucune capture d’écran ni aucun visuel. La responsable technique effectue la validation visuelle. Conserver les assertions fonctionnelles, de sécurité et de mise en page, avec des preuves textuelles. Réutiliser les contrôles déjà réussis lorsqu’une nouvelle exécution ne vérifie aucun changement pertinent.

Les tests utilisent des comptes synthétiques, des profils navigateur temporaires, un serveur HTTP de test et un stockage jetable. Le candidat de recette manuelle sur le port 4188, sa base locale, ses comptes, ses sessions et ses compteurs de connexion sont réservés à la responsable technique.

La recette fonctionnelle locale est validée. Les qualifications fournisseur et la décision de production restent distinctes. Consulter l’[index documentaire](INDEX-DOCUMENTATION.md) et les réserves du [rapport directeur](FINALISATION.md). Conserver les preuves de navigateur sous forme textuelle jusqu’à nouvel ordre.

### Clôture technique et recette progressive

Terminer d’abord les travaux locaux et les qualifications connectées autorisées séparément, puis réunir les corrections fonctionnelles dans une base de recette unique. Cette base doit proposer une seule URL, trois comptes nominatifs de test et les mêmes données persistantes pour les trois profils. Garder les candidats et branches historiques jusqu’à validation de leur remplacement.

La responsable effectue la recette fonctionnelle depuis Admin+. Direction et Responsable restauration servent ensuite à contrôler les droits effectifs côté serveur. Corriger la vue en cours dans le périmètre convenu, rejouer ses tests et ceux des vues qui partagent les composants modifiés, puis attendre la validation explicite de la responsable avant de fixer un commit de référence et de passer à la suivante. Tenir à jour le [registre des validations fonctionnelles](RECETTE-FONCTIONNELLE.md). La recette globale dans l’environnement cible précède la préparation de la mise en production.

Comparer les huit routes publiques, les seize téléchargements et les neuf PDF historiques sur une base initiale. Vérifier séparément les changements explicites de titre ou de fichier publiés depuis l’administration, leurs échéances et leur restauration. Préserver les textes fixes, visuels, composants, pied de page, interactions et responsive existants. Un brouillon et une programmation avant échéance restent privés.

### Traçabilité et compte rendu

Codex tient au fil du travail un relevé des actions, des commandes, des requêtes, des résultats et des décisions. Il produit un compte rendu structuré à la fin de chaque grand point. En cas d'arrêt nécessitant une intervention, il rend compte du travail réalisé et du point de reprise.

1. **Objectif de l'étape.** Indiquer l'objectif initial, le périmètre et les critères de réussite.
2. **Actions réalisées.** Retracer toutes les actions dans l'ordre, avec les analyses, les corrections et la justification des choix techniques.
3. **Commandes et requêtes exécutées.** Relever toutes les commandes terminal, requêtes SQL, API ou HTTP et recherches documentaires dans leur ordre d'exécution. Donner leur syntaxe exacte, leur objectif, leur résultat et, le cas échéant, les erreurs, les tentatives suivantes et les solutions. Inclure les échecs et les sources consultées. Masquer systématiquement les secrets, mots de passe, jetons et données sensibles.
4. **Modifications des fichiers.** Lister les fichiers créés, modifiés et supprimés, avec la description et la justification de chaque changement.
5. **Dépendances.** Lister les ajouts, suppressions et mises à jour, les versions avant et après, leur justification et leurs effets sur la sécurité et la compatibilité.
6. **Tests et validation.** Pour chaque test, préciser l'objectif, le résultat attendu, le résultat obtenu et le statut (réussi, échoué, bloqué ou non exécuté). Distinguer les tests automatiques des tests manuels nécessitant une intervention de la responsable technique.
7. **Anomalies et risques.** Recenser les anomalies rencontrées, corrigées et restantes, les risques de régression, les limites, les incertitudes et les décisions prises en autonomie.
8. **Bilan de l'étape.** Comparer l'état avant et après, préciser les critères atteints, l'état Git et les mises à jour de la feuille de route, puis indiquer les actions restantes et le prochain grand point proposé.

Le compte rendu doit permettre à la responsable technique de comprendre, de contrôler et de reproduire le travail. Signaler toute information indisponible. À la fin du compte rendu, attendre sa validation avant de passer au grand point suivant.

### Stockage des qualifications locales

Sous Windows, utiliser `D:\Caches\FamillesRurales\Temp` pour les builds, profils navigateur, fixtures, journaux et artefacts volumineux de Péri. La surcharge `FR_QUALIFICATION_TEMP` doit désigner un dossier absolu de D: sans redirection. Positionner TEMP, TMP et TMPDIR pour les seuls processus lancés, sans modifier la configuration Windows. Vérifier la capacité avant et pendant les copies ou tests volumineux. Les lanceurs de qualification exigent au moins 5 Go libres à l'entrée. Les opérations plus grandes prévoient leur propre marge en fonction du volume à copier.

Conserver les preuves utiles sur D: ou dans la documentation pérenne. Après un test réussi, nettoyer uniquement les ressources jetables créées par ce test dont le chemin réel et la propriété sont vérifiés. Garder les artefacts d'un échec ou les chemins incertains pour diagnostic. Aucun nettoyage automatique des ressources historiques, des données persistantes ou des profils personnels. Valider tout nouveau mécanisme de nettoyage sur une fixture jetable. Réutiliser les caches qualifiés et respecter la suspension des captures.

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
- Les mises à jour forcées sont interdites pour le chantier en cours. Toute exception future exige une autorisation explicite.
- Ne jamais supprimer package-lock.json pour résoudre une erreur sans analyse et validation.
- Ne pas mettre à jour toutes les dépendances simultanément sans justification.

## 10. Sécurité du futur backend

- Appliquer le principe du moindre privilège.
- Contrôler les autorisations côté serveur ou via les politiques de sécurité du backend.
- Ne jamais considérer un contrôle frontend comme une protection suffisante.
- Ne jamais exposer de secrets ou de clés privilégiées dans le frontend.
- Ne jamais enregistrer de secrets ni d'identifiants de connexion dans Git.
- Le MCP Neon dispose de droits de lecture et d'écriture.
- La branche Neon `production` est actuellement non protégée. Étudier les mécanismes de protection avant la mise en production.
- Valider les fichiers téléversés : format, taille et contenu.
- Conserver les routes publiques indépendantes de Neon et de Better Auth. Vérifier les droits de diffusion dans le catalogue privé côté serveur pour chaque accès contrôlé.
- Utiliser des comptes nominatifs avec identifiant et mot de passe locaux, sans fournisseur d'identité externe.
- Prévoir une récupération hiérarchique sans SMTP et une procédure technique de secours pour l'Admin+. Appliquer le TOTP à l'Admin+.
- Limiter les tentatives d'authentification avant le hachage, avec des compteurs persistants dans Neon. Les tentatives de connexion ne doivent consommer aucune opération Blob.
- Permettre la désactivation des comptes.
- Protéger les opérations administratives.
- Vérifier les accès directs aux documents non publiés.
- Limiter la collecte et la conservation des données personnelles.
- Prévoir un journal des actions adapté aux besoins de l'association, avec une conservation de trois mois.
- Isoler la purge Blob de la purge Neon afin qu'une panne d'un service ne bloque pas la maintenance de l'autre. Contrôler les échéances indépendamment de la suppression physique.
- Prévoir des copies techniques chiffrées du catalogue et de Neon, à durée de conservation limitée, et une reprise exceptionnelle qui préserve retraits, désactivations et révocations. Les originaux restent conservés par l'association, qui peut les téléverser à nouveau.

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

Gestion limitée aux menus, aux allergènes et aux fermetures scolaires.

Aucun accès aux fonctionnalités d'administration non autorisées.

Les droits détaillés devront être définis et testés avant leur mise en œuvre.

## 12. Identité visuelle

Préserver l'identité visuelle du site public et l'utiliser comme référence pour l'espace d'administration.

- Police des titres : Quicksand.
- Police du texte : Lato.
- Couleurs et styles : se référer aux fichiers CSS existants, notamment variables.css.

Ne pas modifier l'identité visuelle du site public sans demande explicite.

Comparer les pages publiques à la référence historique de `main` avant toute intervention. Conserver les textes, titres, descriptions, proportions, bordures, espacements, interactions, liens historiques, header, footer et organisation des pages. Réutiliser les composants et styles historiques pour publier les contenus administrables. Les seuls ajouts publics admis sans nouvelle décision graphique sont le remplacement dynamique des contenus, les espaces administrables prévus et l’accès à l’administration.

### Référence publique permanente

Le site sur la révision `main` validée constitue la référence fonctionnelle, graphique et éditoriale. Adapter le backend aux emplacements et interactions existants. Préserver mot pour mot les textes, titres et libellés, ainsi que les illustrations, carrousels, agrandissements, téléchargements, composants, couleurs, typographies, espacements, navigation et responsive. Toute modification du rendu public doit avoir été demandée. Utiliser les composants existants pour intégrer les contenus administrables. Les captures d’un candidat ne remplacent jamais la référence validée.

Comparer le candidat à la référence isolée sur ordinateur, tablette et mobile. Cliquer sur tous les liens historiques et vérifier les octets reçus. Une indisponibilité du catalogue ne doit jamais réintroduire un document retiré ou exposer un brouillon. Valider tous les documents migrés avant de supprimer les anciens accès statiques. Voir [la recette publique](RECETTE-NON-REGRESSION-PUBLIQUE.md).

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

Mettre à jour la feuille de route après chaque étape significative dans le périmètre autorisé.

En cas d'incohérence entre la documentation et le code, signaler l'écart sans prendre de décision arbitraire.

## 15. Règle fondamentale

Le rôle de Codex est d'accompagner la responsable technique, pas de se substituer à elle.

Aucune action non autorisée ne doit être réalisée.

Appliquer les conditions d'arrêt et de validation de la section 7.

Le maintien d'un site fonctionnel, sécurisé, gratuit et maintenable prime sur la rapidité de développement.

## Administration et identité graphique

L’administration partage l’identité visuelle du site. Réutiliser les composants React et les variables CSS existants, notamment les typographies, le bouton d’action et les couleurs. Utiliser des surfaces crème ou d’autres couleurs déjà présentes dans le site, y compris dans les menus, les champs, les modales et les aperçus. Les fichiers présentés conservent leurs couleurs. Toute nouvelle couleur ou variable graphique nécessite une justification et une validation préalable. Préserver les usages des composants publics partagés.


## Gestion des comptes ordinaires — décision métier

Une session métier valide et les permissions serveur suffisent pour créer un compte Direction ou Responsable restauration et modifier son nom d’affichage. La confirmation simple s’applique aux changements de profil autorisés, à la réinitialisation d’un compte actif, à la réémission du code, à la désactivation, à la réactivation et à la suppression définitive d’un document ordinaire. Ces opérations n’exigent pas de preuve supplémentaire de fraîcheur. L’authentification initiale renforcée d’Admin+, ses propres accès et son facteur, le secours technique et les opérations sensibles conservent leurs protections.
