# ROADMAP — Familles Rurales Saint-Georges-des-Gardes

Dernière mise à jour : 03/12/2026

# 1. Présentation du projet

## Contexte

Le site internet de Familles Rurales de Saint-Georges-des-Gardes est actuellement un site statique développé avec React et hébergé sur Vercel.

Les menus, plannings, documents administratifs et autres publications sont actuellement intégrés directement dans le projet.

Chaque mise à jour nécessite une intervention technique, une modification du code ou des fichiers et un nouveau déploiement.

## Objectif principal

Mettre en place un backend et un espace d'administration sécurisé permettant aux responsables de l'association de gérer eux-mêmes les documents et publications du site.

## Objectifs complémentaires

- Réduire les interventions techniques récurrentes.
- Simplifier les mises à jour.
- Sécuriser les accès et les données.
- Maintenir une infrastructure gratuite.
- Préserver le fonctionnement du site existant.
- Faciliter la maintenance et la transmission du projet.
- Permettre des évolutions futures.

# 2. Contraintes du projet

## Contraintes obligatoires

- Maintien du site public en fonctionnement pendant toute la durée du développement.
- Développement progressif et migration par fonctionnalité.
- Sécurité des accès et des opérations administratives.
- Gratuité des services techniques.
- Interface simple pour des utilisateurs non techniques.
- Conservation de l'identité visuelle du site.
- Maintenance raisonnable.
- Séparation des environnements de recette et de production.
- Absence de régression sur les fonctionnalités existantes.

## Arbitrages

Si une fonctionnalité présente un risque important pour la gratuité, la sécurité ou la maintenabilité du projet, elle pourra être simplifiée, reportée ou abandonnée après validation.

La responsable technique restera disponible pendant plusieurs années.

L'autonomie fonctionnelle des utilisateurs est prioritaire sur l'autonomie technique complète de l'association.

# 3. Architecture cible

## Architecture actuelle

- Frontend React 19.
- Vite.
- React Router.
- Bootstrap et CSS personnalisé.
- Documents statiques.
- EmailJS.
- Leaflet.
- Hébergement Vercel.
- Dépôt GitHub.

## Architecture envisagée

### Site public

- Consultation des informations.
- Consultation des documents publiés.
- Affichage des menus et allergènes.
- Affichage des plannings.
- Téléchargement des documents administratifs.
- Formulaire de contact existant.

### Espace d'administration

- Authentification.
- Gestion des comptes.
- Gestion des droits.
- Gestion des documents.
- Gestion des publications.
- Tableau de bord.
- Journal des actions, selon faisabilité.

### Backend

- Authentification.
- Base de données.
- Stockage des fichiers.
- Gestion des autorisations.
- Gestion des métadonnées.
- Contrôle des publications.
- Journalisation.

## Choix techniques

Aucune technologie backend n'a encore été sélectionnée.

Solutions à étudier :

- Supabase.
- Firebase.
- Appwrite.
- Autres solutions pertinentes si nécessaire.

Supabase constitue une piste intéressante, notamment pour son fonctionnement relationnel et SQL, mais ne constitue pas un choix validé.

# 4. Gestion des utilisateurs

## 4.1. Admin+ — SUPER_ADMIN

Utilisateur : responsable technique du site.

Droits prévus :

- Accès à toutes les fonctionnalités.
- Gestion de tous les documents.
- Gestion de toutes les publications.
- Gestion des comptes administrateurs.
- Gestion des comptes responsables de restauration.
- Désactivation des comptes.
- Consultation du journal global.
- Gestion des paramètres techniques disponibles.
- Support et maintenance.
- Gestion des opérations de récupération.

## 4.2. Admin — ADMIN

Utilisateur : directeur de la structure.

Droits prévus :

- Gestion de tous les documents.
- Gestion des publications du centre de loisirs.
- Gestion des publications de restauration.
- Gestion des documents administratifs.
- Création des comptes responsables de restauration.
- Désactivation des comptes responsables de restauration.
- Consultation du journal global, si disponible.

Restrictions :

- Ne peut pas modifier le compte Admin+.
- Ne peut pas modifier les droits Admin+.
- Ne peut pas créer de compte administrateur supplémentaire sans validation technique.

Un seul compte Admin standard est prévu initialement, avec une procédure de récupération.

## 4.3. Responsable restauration — MANAGER

Droits prévus :

- Gestion des menus.
- Gestion des documents relatifs aux allergènes.
- Gestion des visuels de fermeture ou de vacances.
- Gestion des publications de restauration.
- Consultation et modification des documents de son périmètre.

Restrictions :

- Aucun accès aux publications du centre de loisirs.
- Aucun accès à la gestion des comptes.
- Aucun accès aux paramètres techniques.
- Aucun accès aux documents administratifs hors autorisation spécifique.

## 4.4. Authentification

Fonctionnalités prévues :

- Connexion par adresse email et mot de passe.
- Déconnexion.
- Réinitialisation du mot de passe.
- Désactivation des comptes.
- Gestion des sessions.
- Protection des routes administratives.
- Contrôle des permissions côté backend.

Les contrôles frontend ne doivent jamais constituer l'unique mécanisme de sécurité.

# 5. Périmètre fonctionnel

## 5.1. Restauration scolaire

Documents à rendre administrables :

- Menus.
- Fiches allergènes.
- Visuels de fermeture.
- Visuels spécifiques aux vacances scolaires.
- Autres publications de restauration, si nécessaire.

Fonctionnalités :

- Ajouter plusieurs documents simultanément.
- Remplacer un document.
- Modifier son titre.
- Prévisualiser le document.
- Publier immédiatement.
- Programmer une publication, selon faisabilité.
- Définir une date de fin facultative.
- Retirer une publication.
- Organiser l'ordre d'affichage.

Le visuel actuellement représenté par 0menu.webp doit pouvoir être remplacé selon les périodes de vacances ou de fermeture.

Il ne doit pas être considéré comme un visuel permanent.

## 5.2. Centre de loisirs

Documents à rendre administrables :

- Plannings des mercredis.
- Plannings des vacances scolaires.
- Dates d'ouverture.
- Informations relatives aux inscriptions.
- Publications ponctuelles.
- Plannings des camps et séjours.

Les camps et séjours ne sont pas nécessairement organisés chaque année.

L'espace d'administration doit néanmoins permettre d'ajouter cette catégorie de publication lorsqu'un besoin se présente.

Le site public ne doit pas afficher de section vide ou inutile lorsqu'aucun document n'est publié.

## 5.3. Documents administratifs

Les neuf documents administratifs actuellement présents dans public/docs doivent devenir modifiables depuis l'espace d'administration.

Liste de référence :

- Bulletin d'inscription cantine.
- Coupon d'inscription.
- Dossier d'inscription.
- Droit à l'image.
- Fiche sanitaire.
- Formulaire d'adhésion.
- Règles de vie.
- Règlement intérieur de la restauration scolaire.
- Règlement intérieur du centre de loisirs.

Les noms exacts des fichiers et leurs emplacements doivent être vérifiés dans le dépôt avant la migration.

Ces documents sont actualisés régulièrement, au minimum une fois par an pour les documents concernés.

Leur gestion depuis l'espace d'administration est obligatoire.

Fonctionnalités :

- Remplacer le fichier existant.
- Prévisualiser le document.
- Modifier son titre si nécessaire.
- Conserver son emplacement fonctionnel sur le site.
- Permettre son téléchargement depuis le site public.
- Éviter les liens cassés lors d'un remplacement.

La gestion de ces documents est attribuée par défaut à Admin+ et Admin. Les éventuelles exceptions restent à confirmer.

## 5.4. Contenus permanents

Les textes permanents et les éléments structurels du site restent dans le code source pour la première version.

Aucun CMS complet de gestion des pages n'est prévu.

# 6. Gestion des documents

## Formats

Formats envisagés :

- PDF.
- JPG.
- JPEG.
- PNG.
- WebP.

Les documents Word devront être convertis manuellement dans un format accepté.

La conversion automatique des images en WebP pourra être étudiée, sans constituer une obligation.

## Informations associées

Chaque document pourra comporter, selon sa catégorie :

- Identifiant unique.
- Titre.
- Catégorie.
- Fichier.
- Format.
- Taille.
- Date de création.
- Date de modification.
- Auteur de la création.
- Auteur de la dernière modification.
- Date de début de publication.
- Date de fin facultative.
- Statut.
- Ordre d'affichage.

Cette liste constitue une base fonctionnelle, pas un modèle de données définitif.

## Actions

- Ajouter.
- Prévisualiser.
- Modifier.
- Remplacer.
- Publier.
- Dépublier.
- Supprimer.
- Restaurer, si la corbeille est mise en œuvre.

## Affichage

- Plusieurs documents peuvent être publiés simultanément.
- Le classement pourra combiner ordre chronologique et ordre manuel.
- Les documents non publiés ne doivent pas apparaître sur le site public.
- Les documents expirés ne doivent plus être affichés.
- Les sections sans publication doivent être masquées ou présenter un état adapté.

## Historique

Aucun système complet de versionnement des anciens fichiers n'est prévu.

Le remplacement d'un document ne doit pas entraîner une accumulation permanente des anciennes versions dans le stockage.

# 7. Cycle de vie des publications

Statuts fonctionnels envisagés :

- Brouillon.
- Programmée.
- Publiée.
- Expirée.
- Dépubliée.
- Dans la corbeille.

Les statuts techniques exacts seront définis lors de la conception du backend.

## Publication immédiate

Le document devient visible dès sa publication.

Fonctionnalité obligatoire.

## Publication programmée

Le document devient visible à partir d'une date définie.

Fonctionnalité souhaitée, à conserver si sa mise en œuvre reste simple et gratuite.

Privilégier une logique de visibilité basée sur les dates plutôt qu'une infrastructure de tâches planifiées complexe.

## Expiration

Une date de fin peut être renseignée.

À expiration :

- Le document n'est plus visible publiquement.
- Il reste accessible dans l'espace d'administration.
- Il peut être modifié ou republié.

## Corbeille

Durée souhaitée : 7 jours.

Fonctionnalités envisagées :

- Suppression temporaire.
- Restauration.
- Suppression définitive après expiration du délai.

La restauration doit respecter les dates de publication du document.

La purge automatique est conditionnée par la faisabilité technique et la gratuité.

Une purge manuelle pourra être envisagée si nécessaire.

# 8. Journalisation et notifications

## Journal des actions

Fonctionnalité souhaitée.

Actions à journaliser selon faisabilité :

- Création d'un document.
- Modification.
- Remplacement.
- Publication.
- Dépublication.
- Suppression.
- Restauration.
- Création d'un compte.
- Désactivation d'un compte.

Informations envisagées :

- Date et heure.
- Utilisateur.
- Type d'action.
- Élément concerné.

Durée de conservation souhaitée : 3 mois.

Aucun historique complet des anciennes versions des fichiers n'est demandé.

## Notifications

Notifications envisagées :

- Publication d'un document.
- Expiration d'un document.
- Rappels concernant les publications.

Canaux envisagés :

- Tableau de bord.
- Notifications internes.
- Email.

Les notifications fonctionnelles par email sont optionnelles et pourront être abandonnées si elles entraînent des coûts ou une complexité excessive.

Les emails nécessaires à la récupération des comptes doivent rester fonctionnels.

# 9. Espace d'administration

## Interface

L'espace d'administration doit reprendre les codes visuels du site public.

- Quicksand pour les titres.
- Lato pour les textes.
- Palette de couleurs existante.
- Interface claire et responsive.
- Navigation simple.
- Actions explicites.
- Messages de confirmation.
- Messages d'erreur compréhensibles.

## Rubriques envisagées

- Tableau de bord.
- Restauration scolaire.
- Centre de loisirs.
- Documents administratifs.
- Utilisateurs.
- Corbeille.
- Journal des actions.
- Paramètres.

Les rubriques sont affichées selon les droits de l'utilisateur.

## Tableau de bord

Informations souhaitées :

- Documents actuellement publiés.
- Publications à venir.
- Documents expirés.
- Documents à actualiser.
- Dernières actions.
- Accès rapides aux fonctionnalités.

Le contenu définitif dépendra des fonctionnalités retenues.

# 10. Sécurité

## Authentification et autorisations

- Contrôle des droits côté backend.
- Principe du moindre privilège.
- Protection des routes administratives.
- Protection des opérations sensibles.
- Gestion sécurisée des sessions.
- Réinitialisation des mots de passe.
- Désactivation des comptes.
- Vérification des accès directs aux ressources.

## Fichiers

- Validation des formats.
- Validation de la taille.
- Vérification du type réel des fichiers.
- Protection contre les fichiers malveillants.
- Protection contre les téléversements non autorisés.
- Gestion sécurisée du stockage.
- Nettoyage des fichiers devenus inutiles.

Un document non publié ne doit pas rester accessible publiquement par une URL directe lorsque cela contourne les règles de publication.

## Données

- Aucun secret dans le code frontend.
- Aucun secret dans Git.
- Utilisation de variables d'environnement.
- Isolation des données de recette et de production.
- Limitation des données personnelles collectées.
- Politique de conservation adaptée.
- Procédure de récupération des accès.

# 11. Priorisation des fonctionnalités

## Obligatoires pour la V1

- Authentification sécurisée.
- Trois profils utilisateurs.
- Gestion des autorisations.
- Gestion des comptes.
- Récupération des accès.
- Gestion des documents de restauration.
- Gestion des documents du centre de loisirs.
- Gestion des neuf documents administratifs.
- Ajout de plusieurs documents.
- Prévisualisation.
- Modification et remplacement.
- Publication immédiate.
- Retrait d'une publication.
- Gestion de l'ordre d'affichage.
- Interface d'administration simple.
- Contrôles de sécurité.
- Maintien du fonctionnement du site public.

## Souhaitées, sous réserve de faisabilité

- Publication programmée.
- Expiration automatique.
- Corbeille de 7 jours.
- Purge automatique.
- Journal des actions.
- Conservation du journal pendant 3 mois.
- Tableau de bord enrichi.
- Notifications internes.

## Optionnelles

- Notifications fonctionnelles par email.
- Conversion automatique en WebP.
- Surveillance des quotas.
- Statistiques avancées.
- Autonomie technique complète de l'association.

## Hors périmètre initial

- Application mobile dédiée.
- Gestion complète du contenu des pages.
- Historique complet des versions des fichiers.
- Infrastructure payante.
- Refonte graphique complète du site public.

# 12. Choix du backend

## Critères de comparaison

- Gratuité réelle.
- Conditions d'utilisation pour une association.
- Quotas de stockage.
- Quotas de transfert.
- Quotas de base de données.
- Quotas d'authentification.
- Restrictions liées à l'inactivité.
- Conditions de suspension.
- Gestion des emails d'authentification.
- Sécurité et gestion des permissions.
- Simplicité d'intégration avec React.
- Compatibilité avec Vercel.
- Facilité de maintenance.
- Documentation.
- Pérennité.
- Possibilité de séparer recette et production.
- Facilité de récupération des données.
- Transfert futur de la propriété des services.

Les conditions commerciales et quotas doivent être vérifiés à partir de la documentation officielle au moment du choix.

Ne pas considérer les offres gratuites comme garanties à vie.

Vérifier également l'éligibilité de l'association à l'offre Vercel Hobby.

# 13. Feuille de route technique

## LOT 00 — Sécurisation de l'existant

Statut : clôturé le 03/12/2026. Diagnostic de référence et validation fonctionnelle globale terminés.

- [x] Vérifier le dépôt Git.
- [x] Vérifier la branche main.
- [x] Vérifier la synchronisation GitHub.
- [x] Identifier la version de production.
- [x] Créer un tag de référence.
- [x] Créer la branche develop.
- [x] Publier develop sur GitHub.
- [x] Créer un environnement Vercel Preview.
- [x] Identifier les versions Node.js et npm.
- [x] Exécuter un build de référence.
- [x] Exécuter ESLint.
- [x] Exécuter les audits de sécurité.
- [x] Identifier les anomalies techniques.
- [x] Valider le fonctionnement global du site à partir des campagnes de recette du lot 00 bis.

Le tag de référence préserve la version stable initiale. Les anomalies identifiées et leur suite sont documentées dans le lot 00 bis et dans la section 15.

## LOT 00 bis — Assainissement technique

Statut : clôturé le 03/12/2026 après validation fonctionnelle en production.

- [x] Créer la branche feature/technical-cleanup.
- [x] Nettoyer les dépendances résiduelles avec npm ci.
- [x] Identifier les dépendances inutilisées.
- [x] Supprimer Swiper.
- [x] Supprimer @babel/eslint-parser.
- [x] Supprimer eslint-plugin-react.
- [x] Supprimer l'ancienne configuration .eslintrc.js.
- [x] Valider ESLint.
- [x] Valider le build intermédiaire.
- [x] Enregistrer le premier commit de nettoyage.
- [x] Identifier l'incompatibilité React Helmet avec React 19.
- [x] Migrer les huit pages vers les métadonnées natives de React 19.
- [x] Supprimer React Helmet.
- [x] Vérifier la suppression de react-side-effect.
- [x] Valider les 12 tests relatifs aux métadonnées.
- [x] Valider ESLint après migration.
- [x] Valider le build après migration.
- [x] Enregistrer le deuxième commit.
- [x] Diagnostiquer l'erreur npm ETARGET. La version demandée est disponible sur le registre public et l'erreur ne se reproduit plus.
- [x] Corriger les vulnérabilités de production. React Router et React Router DOM sont verrouillés en 7.18.7. L'audit de production signale zéro vulnérabilité.
- [x] Corriger les vulnérabilités de développement.
- [x] Analyser et traiter l'avertissement de double import de la page 404.
- [x] Vérifier les dépendances finales.
- [x] Exécuter ESLint final.
- [x] Exécuter le build final.
- [x] Exécuter npm audit.
- [x] Exécuter npm audit --omit=dev.
- [x] Effectuer les tests de non-régression finaux. Recette locale validée par la responsable technique, 22 contrôles sur 22 réussis et aucune régression constatée.
- [x] Publier la branche de travail.
- [x] Valider le déploiement Preview de feature/technical-cleanup sur le commit `161b0c5`. La responsable technique a validé 24 contrôles sur 24, sans régression fonctionnelle. HTTPS est conforme et aucun contenu mixte n'a été observé.
  - Les 22 avertissements CSS sur `-moz-column-gap` sont identiques à ceux observés en production. Ils sont préexistants, mineurs et non bloquants. Leur correction est hors du périmètre de ce lot. Le site de production reste fonctionnel selon la recette.
- [x] Intégrer les corrections dans develop. Avance rapide vers le commit `5c0ca5d`.
- [x] Valider develop. Réinstallation, ESLint, build et audits global et production réussis. La responsable technique a validé 9 contrôles sur 9 sur Vercel Preview, sans régression constatée.
- [x] Intégrer les corrections dans main. Avance rapide de `ced23de` vers `e567651`.
- [x] Vérifier la production. Vercel confirme le commit `e567651` de `main` en environnement Production avec le statut Ready. La recette manuelle a obtenu 25 contrôles réussis sur 25.

### Bilan de clôture

- Dépendances inutilisées et ancienne configuration ESLint supprimées. Les huit pages utilisent les métadonnées natives de React 19. Les 12 contrôles des métadonnées ont réussi et figurent dans le suivi technique.
- React Router et React Router DOM sont passés à 7.18.7. Les corrections de développement ont été verrouillées avec Vite 6.4.6 et sans mise à jour forcée. L'erreur ETARGET a cessé de se reproduire et les audits global et production signalent zéro vulnérabilité.
- Le double import de la 404 est corrigé. La page est exclue des routes générées par Vite et reste le composant de secours. La réinstallation, ESLint et le build final ont réussi.
- Les contrôles automatisés en production ont confirmé la redirection vers HTTPS, les réponses attendues sur les routes publiques, la disponibilité des ressources principales et celle des neuf PDF administratifs.

| Recette manuelle | Réussis | Total |
|---|---:|---:|
| Locale | 22 | 22 |
| Vercel Preview de la branche de travail | 24 | 24 |
| Vercel Preview de develop | 9 | 9 |
| Production | 25 | 25 |
| **Bilan global** | **80** | **80** |

Aucune régression fonctionnelle n'a été constatée. Les avertissements CSS et l'observation de performances sont consignés en section 15.

## LOT 01 — Choix du backend

Statut : à faire.

- [ ] Comparer les solutions disponibles.
- [ ] Vérifier les offres gratuites.
- [ ] Vérifier les conditions d'utilisation.
- [ ] Estimer les besoins de stockage.
- [ ] Estimer les besoins de transfert.
- [ ] Étudier l'authentification.
- [ ] Étudier les mécanismes de sécurité.
- [ ] Étudier la séparation des environnements.
- [ ] Identifier les limites techniques.
- [ ] Sélectionner la solution.
- [ ] Documenter le choix.

## LOT 02 — Conception technique

Statut : à faire.

- [ ] Définir l'architecture cible.
- [ ] Concevoir le modèle de données.
- [ ] Définir les catégories de documents.
- [ ] Définir les statuts de publication.
- [ ] Définir les relations entre les entités.
- [ ] Définir la matrice des permissions.
- [ ] Concevoir le stockage.
- [ ] Définir les règles de sécurité.
- [ ] Définir les routes administratives.
- [ ] Concevoir les maquettes.
- [ ] Définir les critères de recette.
- [ ] Valider la conception.

## LOT 03 — Mise en place du backend

Statut : à faire.

- [ ] Créer l'environnement de recette.
- [ ] Configurer la base de données.
- [ ] Configurer le stockage.
- [ ] Configurer l'authentification.
- [ ] Configurer les variables d'environnement.
- [ ] Configurer les permissions.
- [ ] Connecter React au backend.
- [ ] Tester les communications.
- [ ] Vérifier la sécurité.
- [ ] Documenter la configuration.

## LOT 04 — Authentification et utilisateurs

Statut : à faire.

- [ ] Créer l'interface de connexion.
- [ ] Gérer la déconnexion.
- [ ] Gérer les sessions.
- [ ] Protéger les routes.
- [ ] Implémenter les trois profils.
- [ ] Créer la gestion des comptes.
- [ ] Gérer la désactivation.
- [ ] Gérer la récupération des mots de passe.
- [ ] Tester les permissions.
- [ ] Tester les tentatives d'accès non autorisées.

## LOT 05 — Administration et gestion documentaire

Statut : à faire.

- [ ] Créer le layout d'administration.
- [ ] Créer la navigation.
- [ ] Créer le tableau de bord initial.
- [ ] Créer la liste des documents.
- [ ] Créer le formulaire d'ajout.
- [ ] Gérer les téléversements.
- [ ] Valider les fichiers.
- [ ] Gérer la prévisualisation.
- [ ] Gérer les modifications.
- [ ] Gérer les remplacements.
- [ ] Gérer la publication immédiate.
- [ ] Gérer la dépublication.
- [ ] Gérer l'ordre d'affichage.
- [ ] Gérer les suppressions.
- [ ] Tester les fonctionnalités.

## LOT 06 — Migration de la restauration scolaire

Statut : à faire.

- [ ] Analyser RestaurantScolaire.jsx.
- [ ] Analyser PlanningCarrousel.jsx.
- [ ] Adapter l'affichage aux documents dynamiques.
- [ ] Gérer les menus.
- [ ] Gérer les allergènes.
- [ ] Gérer les visuels de vacances et fermeture.
- [ ] Gérer plusieurs documents.
- [ ] Gérer les états vides.
- [ ] Gérer les erreurs.
- [ ] Migrer les documents existants.
- [ ] Tester les droits du responsable restauration.
- [ ] Tester le site public.
- [ ] Valider la migration.

## LOT 07 — Migration du centre de loisirs

Statut : à faire.

- [ ] Analyser AccueilDeLoisirs.jsx.
- [ ] Gérer les plannings des mercredis.
- [ ] Gérer les plannings des vacances.
- [ ] Gérer les dates d'ouverture.
- [ ] Gérer les publications ponctuelles.
- [ ] Gérer les camps et séjours.
- [ ] Gérer les sections sans publication.
- [ ] Migrer les documents existants.
- [ ] Tester les permissions.
- [ ] Tester le site public.
- [ ] Valider la migration.

## LOT 08 — Migration des documents administratifs

Statut : à faire.

- [ ] Inventorier les neuf documents.
- [ ] Identifier tous leurs emplacements sur le site.
- [ ] Analyser CardDocument.jsx.
- [ ] Adapter les liens et téléchargements.
- [ ] Créer la gestion des documents administratifs.
- [ ] Migrer les fichiers existants.
- [ ] Tester les remplacements.
- [ ] Vérifier l'absence de liens cassés.
- [ ] Tester les permissions.
- [ ] Valider la migration.

## LOT 09 — Fonctionnalités complémentaires

Statut : à faire, sous réserve de validation.

- [ ] Publication programmée.
- [ ] Gestion des dates d'expiration.
- [ ] Corbeille.
- [ ] Restauration.
- [ ] Purge des documents.
- [ ] Journal des actions.
- [ ] Purge du journal.
- [ ] Notifications internes.
- [ ] Notifications par email, si retenues.
- [ ] Surveillance des quotas, si retenue.
- [ ] Optimisation des fichiers, si retenue.

Chaque fonctionnalité doit être évaluée au regard de la gratuité, de la sécurité et de la maintenabilité.

## LOT 10 — Recette finale et mise en production

Statut : à faire.

- [ ] Préparer le plan de recette.
- [ ] Tester les fonctionnalités publiques.
- [ ] Tester les fonctionnalités administratives.
- [ ] Tester les trois profils.
- [ ] Tester les autorisations côté backend.
- [ ] Tester les accès directs aux documents.
- [ ] Tester les fichiers invalides.
- [ ] Tester les cas limites.
- [ ] Tester les erreurs réseau.
- [ ] Tester la récupération des comptes.
- [ ] Tester les suppressions et restaurations.
- [ ] Vérifier les performances.
- [ ] Vérifier l'accessibilité.
- [ ] Vérifier le responsive.
- [ ] Exécuter les audits de sécurité.
- [ ] Configurer l'environnement de production.
- [ ] Migrer les données nécessaires.
- [ ] Valider le déploiement.
- [ ] Vérifier le site en production.
- [ ] Préparer une procédure de retour arrière.
- [ ] Rédiger la documentation utilisateur.
- [ ] Rédiger la documentation technique.
- [ ] Former les utilisateurs.

# 14. État technique actuel

Situation au 03/12/2026.

## Environnement

- Node.js : v22.11.0.
- npm : 11.1.0.
- Vite : 6.4.6.
- React : 19.1.0.
- React Router et React Router DOM : 7.18.7 en production.

## Références Git et Vercel

| Référence | Commit | Vérification |
|---|---|---|
| Production, `main` | `e567651` | Vercel Production, Ready. |
| Recette, `develop` | `e567651` | Recette sur `5c0ca5d`, puis commit limité à ROADMAP.md. |
| Branche `feature/technical-cleanup` | `5c0ca5d` | Branche publiée et conservée. |
| Version stable précédente, tag `v1.0-avant-backend` | `ced23de` | Tag annoté conservé, cible locale et distante confirmée. |

- Commits du nettoyage et de la recette : `a36c033` (dépendances inutilisées et ESLint), `1daf624` (métadonnées natives de React 19), `feabfdd` (documentation initiale), `eb959b1` (correctifs npm), `d58ee99` (404), `161b0c5` (méthode de travail et recette locale), `5c0ca5d` (recette Preview de la branche de travail), `e567651` (recette Preview de develop). L'intégration dans develop puis main s'est faite en avance rapide.
- [Domaine public](https://familles-rurales-sgg.vercel.app/). Le déploiement courant de `e567651` est enregistré sous [8256640326](https://api.github.com/repos/MarieC2023/FamillesRuralesSGG/deployments/8256640326/statuses). [URL du build courant](https://familles-rurales-f319bgrcm-maries-projects-c8af82d2.vercel.app/).
- Le déploiement précédent de `ced23de` est enregistré sous [8116271978](https://api.github.com/repos/MarieC2023/FamillesRuralesSGG/deployments/8116271978/statuses). [Déploiement de référence dans le tableau de bord Vercel](https://vercel.com/maries-projects-c8af82d2/familles-rurales-sgg/EtBrTNPKeipUmQrzTRu7jJJzoGPw).
- Retour arrière Vercel après autorisation : réaffecter le domaine au build précédent éligible. Git conserve son historique et ses références. Une promotion explicite rétablit ensuite l'affectation automatique des domaines.
- Retour arrière Git après autorisation : créer un commit d'annulation sur une branche hotfix, vérifier son arbre avec `ced23de` et faire valider l'intégration. Recalculer la plage si main a avancé depuis `e567651`. Le retour complet rétablit aussi les anciennes dépendances. Si un retour arrière Vercel a suspendu l'affectation automatique, prévoir la promotion explicite du build validé.

## Résultats techniques

- Packages audités initialement après npm ci : 311.
- Packages audités après la dernière réinstallation : 191.
- ESLint : aucune erreur.
- Dernier build de contrôle sur main : réussi en 2,95 secondes, sans avertissement.
- Modules transformés : 186.
- Bundle JavaScript principal initial : 397,38 Ko.
- Bundle JavaScript principal actuel : 393,61 Ko.
- Tests des métadonnées : 12/12 validés.
- React Helmet : supprimé.
- React Side Effect : supprimé.
- Swiper : supprimé.

## Vulnérabilités

Audit initial :

- 20 vulnérabilités.
- 2 faibles.
- 3 modérées.
- 13 élevées.
- 2 critiques.

Après la mise à jour de React Router, l'audit de production signale zéro vulnérabilité. L'audit global signalait encore 17 vulnérabilités de développement, dont une critique dans `cross-spawn`.

Après réinstallation, les audits global et production signalent zéro vulnérabilité. ESLint et le build réussissent.

# 15. Anomalies et blocages

## TECH-001 — Vulnérabilités des dépendances

Statut : corrigé. Les audits global et production signalent zéro vulnérabilité.

Les corrections restent dans les plages déjà déclarées pour les dépendances directes de développement. Vite passe de 6.3.5 à 6.4.6 et `cross-spawn` passe de 7.0.6 à 7.1.2.

Privilégier les corrections ciblées et compatibles.

Ne pas exécuter npm audit fix --force.

## TECH-002 — Erreur npm ETARGET

Statut : erreur non reproduite après vérification sur le registre public npm. La simulation a résolu `@babel/code-frame` en version `7.29.17`. La cause de l'échec initial reste inconnue.

Commande ayant rencontré l'erreur :

npm audit fix --dry-run

Erreur :

No matching version found for @babel/code-frame@^7.29.17.

La cause exacte n'a pas encore été identifiée.

Pistes de diagnostic à reprendre uniquement si l'erreur réapparaît.

- Registre npm utilisé.
- Disponibilité de la version demandée.
- Métadonnées du registre.
- Cache npm.
- Résolution des dépendances transitives.

Ne pas supprimer package-lock.json.

Ne pas forcer une mise à jour.

## TECH-003 — Double import de la page 404

Statut : avertissement corrigé. La page est exclue des routes générées par Vite et reste le composant de secours de la route `*`. Le build ne signale plus de double import. La recette fonctionnelle en production est validée.

## TECH-004 — Poids des images et observation de performances

Statut : observation non bloquante. Optimisation reportée à la conception de la gestion documentaire du backend.

- Un chargement des images légèrement plus lent a été perçu après la mise en production. La comparaison de `ced23de` et `e567651` montre 34 images de contenu et de taille identiques, pour 24 682 253 octets dans le dépôt. Quatre images servies en production sont identiques octet pour octet aux fichiers des deux commits.
- Certaines images restent lourdes : menu.webp (1 205 430 octets), 404.webp (1 296 430 octets), vac1.webp (1 651 526 octets) et vac2.webp (2 363 294 octets).
- Les 36 requêtes de mesure sur la production actuelle étaient servies par le cache CDN, malgré les tentatives de contournement. Les six requêtes conditionnelles ont renvoyé 304. L'ancien déploiement exige une authentification Vercel. Les temps de rendu avant et après n'ont donc pas pu être comparés et le ralentissement reste non objectivé.
- À la conception documentaire, utiliser les poids existants pour définir les limites de téléversement, les besoins de stockage et de transfert, puis étudier les miniatures et formats optimisés selon les usages.

## TECH-005 — Adaptation de PlanningCarrousel

Statut : à traiter lors de la migration documentaire.

Le composant actuel utilise des tableaux d'images transmis par les pages.

Points à étudier :

- Prise en charge des PDF.
- Gestion des données dynamiques.
- Gestion des tableaux vides.
- États de chargement.
- États d'erreur.
- Accessibilité de la modale.
- Conservation du fonctionnement existant.

## TECH-006 — Formulaire de contact

Statut : point de vigilance.

Le formulaire utilise EmailJS.

Les protections contre les abus et la configuration du service devront être vérifiées.

Ne pas modifier le fonctionnement actuel sans besoin identifié.

## Avertissements CSS préexistants

Les 22 avertissements relatifs à `-moz-column-gap` observés en Preview étaient identiques à ceux de la production de référence. Ils sont mineurs, non bloquants et conservés sans correction immédiate.

# 16. Point de reprise

Les lots 00 et 00 bis sont clôturés. La configuration de Codex et les règles de collaboration sont documentées dans AGENTS.md. La prochaine intervention, après validation, est le lot 01 consacré au choix de la solution backend.

1. Relever les besoins du projet à partir des sections 4 à 8 et 12, notamment les volumes de stockage et de transfert, les trois profils, la récupération des accès et l'isolation entre recette et production.
2. Préparer une comparaison de Supabase, Firebase et Appwrite fondée sur leurs documentations officielles au moment de l'étude. Vérifier la gratuité, les quotas, les conditions applicables à l'association, la sécurité, les autorisations de fichiers, la séparation des environnements, les sauvegardes et la portabilité. Vérifier aussi l'éligibilité de l'association à Vercel Hobby.
3. Présenter les hypothèses, les limites et les compromis pour validation. Le livrable attendu est un comparatif argumenté et une recommandation soumise à la responsable technique.

# 17. Décisions restant à prendre

- Choix définitif du backend.
- Éligibilité aux offres gratuites.
- Modèle de données.
- Limites de taille des fichiers.
- Architecture du stockage.
- Matrice détaillée des permissions.
- Modalités de publication programmée.
- Modalités de purge de la corbeille.
- Modalités de journalisation.
- Notifications retenues.
- Gestion précise des documents administratifs par profil.
- Maquettes définitives de l'administration.
- Procédure de sauvegarde et récupération.
- Procédure de transfert futur des accès techniques.

# 18. Règles de mise à jour de la roadmap

Ce document est évolutif.

Après chaque étape significative :

- Mettre à jour les tâches réalisées.
- Ajouter les nouvelles anomalies.
- Documenter les décisions validées.
- Identifier les blocages.
- Mettre à jour le point de reprise.
- Conserver les références des commits importants.
- Distinguer les faits vérifiés des hypothèses.
- Ne jamais déclarer une fonctionnalité terminée sans validation.
- Mettre à jour ce document en autonomie dans le périmètre du point en cours.
- Présenter un bilan à la fin de chaque grand point et attendre sa validation avant de passer au suivant, selon les conditions définies dans AGENTS.md.
- Tenir le relevé des actions et produire le compte rendu détaillé défini dans AGENTS.md.

Les règles permanentes du projet sont définies dans AGENTS.md.

# 19. Journal des décisions

## Avant le 02/12/2026

- Conservation du frontend React existant.
- Développement progressif du backend.
- Gratuité comme contrainte majeure.
- Maintien du site en production.
- Trois profils utilisateurs.
- Gestion des neuf documents administratifs obligatoire.
- Gestion des camps et séjours à conserver.
- Publication immédiate obligatoire.
- Fonctionnalités avancées conditionnées par leur faisabilité.
- Absence de versionnement complet des fichiers.
- Conservation du support technique pendant plusieurs années.

## 02/12/2026

- Création du tag v1.0-avant-backend.
- Création de develop.
- Mise en place du déploiement Preview.
- Création de feature/technical-cleanup.
- Suppression des dépendances inutilisées.
- Suppression de l'ancienne configuration ESLint.
- Migration vers les métadonnées natives de React 19.
- Identification du blocage npm ETARGET.
- Installation et configuration de Codex.
- Adoption d'une méthode de travail avec une seule commande à la fois.
- Création de la documentation AGENTS.md et ROADMAP.md.

## 03/12/2026

- Adoption de l'autonomie encadrée par grand point de la feuille de route, avec maintien des validations définies dans AGENTS.md.
- Adoption d'un compte rendu reproductible par grand point, fondé sur un relevé des actions et résultats tenu pendant le travail.
- Clôture des lots 00 et 00 bis après validation de 80 contrôles manuels sur 80. Report de l'optimisation des images à la conception documentaire.
