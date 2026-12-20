# ROADMAP — Familles Rurales Saint-Georges-des-Gardes

Dernière mise à jour : 09/12/2026

Le candidat local de décembre conserve les carrousels publics et réamorce les alias administratifs avec les PDF historiques. Voir [la référence publique et ses preuves](RECETTE-NON-REGRESSION-PUBLIQUE.md). Les recettes connectées restent suspendues jusqu’à validation de ce candidat. Avant la bascule, vérifier les documents migrés et le point de secours en lecture seule compatible avec le catalogue déployé.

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
- Accès aux documents déjà publiés sans dépendance au service de connexion ni à sa base de données, y compris pendant les vacances scolaires.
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

## Architecture fonctionnelle cible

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
- Journal des actions conservé trois mois.

### Backend

- Authentification.
- Base de données.
- Stockage des fichiers.
- Gestion des autorisations.
- Gestion des métadonnées.
- Contrôle des publications.
- Journalisation.

## Choix techniques du lot 01

La responsable technique a validé cette architecture pour la conception et le maintien de Vercel Hobby avec l'incertitude d'éligibilité documentée au lot 01 et dans TECH-007. Son adoption en production reste conditionnée à la réussite des validations techniques en recette lors des prochains lots. Le site en service est encore statique.

| Composant | Choix et justification |
|---|---|
| Frontend | React, Vite et JavaScript existants. La migration documentaire se fera progressivement en conservant la navigation et l'identité visuelle. |
| Backend | Vercel Functions pour la diffusion des documents et les opérations d'administration. L'intégration conserve l'hébergement actuel et évite un service de diffusion supplémentaire. |
| Documents | Vercel Blob privé pour les fichiers et leurs métadonnées JSON. Pour une vingtaine de documents, le principe retenu est un catalogue JSON avec un numéro de révision et des écritures conditionnelles. |
| Authentification | Better Auth pour les comptes nominatifs, l'identifiant et le mot de passe propres au site, la révocation des sessions et le TOTP obligatoire pour l'Admin+. La récupération est hiérarchique et sans SMTP. |
| Base d'authentification | Neon PostgreSQL Free en région UE, via l'adaptateur PostgreSQL officiel de Better Auth. Elle héberge les comptes, rôles, sessions et mécanismes de sécurité. Les transactions protègent les opérations sensibles. Après inactivité, le calcul se réveille automatiquement à la première requête. |
| Environnements | Séparation stricte de la recette et de la production, avec des projets Neon, des stores Blob privés et des secrets distincts. La recette utilise des comptes et fichiers de test. |

Les routes publiques ne consultent jamais Neon ou Better Auth, même pour déterminer si un document peut être servi. Elles vérifient la publication et les dates côté serveur à partir du catalogue Blob. Une indisponibilité de l'authentification affecte les opérations d'administration. Une indisponibilité de Vercel, de ses fonctions ou de Blob peut affecter les téléchargements publics.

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
- Consultation du journal global.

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

- Connexion par identifiant et mot de passe propres au site, sur des comptes nominatifs créés par l'administration.
- TOTP obligatoire pour l'Admin+, avec codes de secours conservés hors ligne.
- Déconnexion.
- Récupération hiérarchique sans SMTP. L'Admin+ récupère le compte du directeur, et le directeur les comptes de restauration après vérification de l'identité. Le titulaire choisit lui-même son nouveau mot de passe.
- Procédure technique distincte de récupération de l'Admin+, réservée à la propriétaire des comptes techniques, avec révocation des sessions et réenrôlement TOTP si nécessaire.
- Désactivation des comptes et révocation des sessions concernées après désactivation, changement de rôle ou réinitialisation.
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
- Modifier le document et son titre, y compris après publication.
- Prévisualiser le document avant publication.
- Publier immédiatement ou programmer la publication.
- Définir une date de fin facultative.
- Retirer une publication.
- Organiser l'affichage par ordre chronologique et par classement manuel.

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
- Prévisualiser le document avant publication.
- Modifier son titre si nécessaire, y compris après publication.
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

- Ajouter et gérer plusieurs documents simultanément.
- Prévisualiser avant publication.
- Modifier les documents, y compris après publication.
- Remplacer.
- Publier immédiatement ou programmer la publication.
- Dépublier.
- Supprimer.
- Restaurer depuis la corbeille dans le délai de conservation.

## Affichage

- Plusieurs documents peuvent être publiés simultanément.
- Le classement combine ordre chronologique et ordre manuel.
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

Fonctionnalité obligatoire pour la V1.

Privilégier une logique de visibilité basée sur les dates plutôt qu'une infrastructure de tâches planifiées complexe.

## Expiration

Une date de fin peut être renseignée.

À expiration :

- Le document n'est plus visible publiquement.
- Il reste accessible dans l'espace d'administration.
- Il peut être modifié ou republié.

## Corbeille

La corbeille conserve les documents pendant sept jours. Elle permet les opérations suivantes.

- Suppression temporaire.
- Restauration.
- Suppression définitive après expiration du délai.

La restauration doit respecter les dates de publication du document.

À la fin des sept jours, la restauration devient impossible. La purge physique est quotidienne et automatique, avec rattrapage des passages manqués. L'Admin+ peut relancer exceptionnellement la purge. Le fonctionnement isolé et gratuit est à vérifier en recette.

# 8. Journalisation et notifications

## Journal des actions

Le journal des actions fait partie du périmètre validé de la V1. Il consigne les actions suivantes.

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

Les entrées du journal sont consultables pendant trois mois. Après leur échéance, la purge quotidienne élimine les entrées du journal documentaire et du journal de sécurité dans leurs stockages respectifs.

Aucun historique complet des anciennes versions des fichiers n'est demandé.

## Notifications

Notifications envisagées :

- Publication d'un document.
- Expiration d'un document.
- Rappels concernant les publications.

Canaux envisagés :

- Tableau de bord.
- Notifications internes.

Les notifications fonctionnelles par e-mail sont différées au-delà de la V1.

La récupération des comptes repose sur une procédure hiérarchique sans SMTP. Le formulaire de contact EmailJS reste une fonctionnalité distincte.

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
- Aucun secret ni identifiant de connexion dans Git.
- Utilisation de variables d'environnement.
- Séparation stricte des environnements de recette et de production, y compris de leurs données et de leurs accès.
- Limitation des données personnelles collectées.
- Politique de conservation adaptée.
- Procédure de récupération des accès.

## Accès à Neon

- Le MCP Neon dispose de droits de lecture et d'écriture.
- Toute intervention sur l'environnement de production exige l'autorisation explicite de la responsable technique.
- La branche Neon `production` est actuellement non protégée. Les mécanismes de protection devront être étudiés avant la mise en production.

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
- Gestion de plusieurs documents simultanément.
- Prévisualisation avant publication.
- Modification et remplacement des documents, y compris après publication.
- Publication immédiate ou programmée, avec une date de fin facultative.
- Retrait d'une publication.
- Classement chronologique et manuel.
- Corbeille avec conservation de sept jours.
- Journal des actions avec conservation de trois mois.
- Purge automatique quotidienne, indépendante pour Blob et Neon.
- Interface d'administration simple.
- Contrôles de sécurité.
- Contrôle des quotas Vercel en recette et suivi de leur consommation en exploitation.
- Maintien du fonctionnement du site public.

Toute remise en question d'une fonctionnalité validée exige une contrainte technique, financière ou de sécurité démontrée et la validation de la responsable technique.

## Souhaitées, sous réserve de faisabilité

- Tableau de bord enrichi.
- Notifications internes.

## Optionnelles

- Conversion automatique en WebP.
- Automatisation du suivi des quotas.
- Statistiques avancées.
- Autonomie technique complète de l'association.

## Hors périmètre initial

- Application mobile dédiée.
- Gestion complète du contenu des pages.
- Historique complet des versions des fichiers.
- Infrastructure payante.
- Refonte graphique complète du site public.

# 12. Bilan du choix du backend

## Besoins retenus

- L'inventaire du lot 01 a recensé environ 12,3 Mo de fichiers référencés et 15,4 Mo avec réserve, pour environ vingt documents. Le plus gros fichier pesait 2,36 Mo. L'enveloppe de travail de 500 Mo pour la croissance et la recette reste à affiner au lot 02.
- Transfert estimé à 1,09, 2,93 ou 6,50 Go par mois selon le scénario, marge de 30 % comprise. Ces ordres de grandeur ne proviennent pas de mesures de fréquentation et ne suffisent pas à estimer les opérations Blob, notamment les lectures sans cache.
- Les documents déjà publiés doivent rester accessibles pendant une indisponibilité de l'administration. Le site diffuse des informations, des tarifs et des formulaires. Les inscriptions et paiements ont lieu hors du site. La maintenance technique est bénévole, les publications sont gérées par des salariés dans le cadre de leurs fonctions et le site ne génère ni revenu ni publicité. La responsable technique conserve la propriété des comptes techniques.

## Solutions écartées

| Solution étudiée | Motif du choix |
|---|---|
| Firebase pour la V1 | Cloud Storage nécessite une offre avec facturation activée, incompatible avec la contrainte retenue. |
| Supabase ou Appwrite comme origine des documents publics | Les restrictions d'inactivité créent un risque d'indisponibilité publique. Appwrite reste une alternative étudiée et écartée pour cette V1. |
| Supabase pour l'authentification ou sa base seule | Pour la base dédiée, PostgreSQL est compatible, mais la pause Free peut exiger une réactivation manuelle. L'authentification locale est confiée à Better Auth. |
| Supabase et diffusion Cloudflare Workers, D1 et KV ou R2 | La dissociation est faisable, mais ajoute des composants et une synchronisation disproportionnés. KV présente un délai de propagation et R2 active une facturation à l'usage. |
| Déploiements statiques ou URL Blob publiques comme mode de diffusion | Une ancienne URL directe peut rester accessible. Le retrait, l'expiration et le contrôle de publication exigent un accès par une fonction à un store privé. |
| Vercel Blob comme stockage d'authentification | Un adaptateur transactionnel spécifique et des compteurs de sécurité dans Blob augmenteraient la maintenance et exposeraient le quota documentaire aux tentatives de connexion. |
| Turso comme base d'authentification | Alternative viable via Drizzle et libSQL, avec davantage de couches à vérifier que l'adaptateur PostgreSQL direct. |
| Auth.js Credentials, fournisseur d'identité externe ou SMTP en V1 | Le parcours Credentials laisserait davantage de logique sensible au projet. La connexion Microsoft ou autre a été écartée au profit de comptes locaux. La récupération sans SMTP répond au besoin des trois profils. |

Références des études, consultées le 05/12/2026. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Conditions Vercel](https://vercel.com/legal/terms) · [Vercel Blob privé](https://vercel.com/docs/vercel-blob/private-storage) · [Lectures cohérentes Blob](https://vercel.com/changelog/vercel-blob-now-supports-consistent-reads-on-private-storage) · [Better Auth et PostgreSQL](https://better-auth.com/docs/adapters/postgresql) · [Neon Free](https://neon.com/pricing)

## Simplifications et reports de la V1

- La publication immédiate ou programmée, la date de fin facultative, le retrait et la gestion des neuf documents administratifs font partie de la V1. La programmation et l'expiration reposent sur les dates contrôlées à la lecture. Le traitement planifié sert à la purge physique et n'intervient pas dans la visibilité publique.
- La corbeille permet la restauration pendant sept jours et le journal conserve les entrées trois mois. La purge quotidienne et autonome est validée au lot 02. Vercel Cron Jobs est retenu sous réserve de recette, avec rattrapage et exécution indépendante pour Blob et Neon. L'historique complet des versions reste hors périmètre.
- L'association conserve les fichiers originaux et pourra les téléverser à nouveau. Le site assure leur diffusion. La V1 prévoit uniquement des copies techniques protégées du catalogue JSON, des métadonnées nécessaires et de Neon PostgreSQL, avec reprise exceptionnelle réservée à la responsable technique. La récupération des octets perdus n'est pas garantie.
- Reporter les notifications par e-mail, les statistiques avancées, la conversion automatique et le tableau de bord enrichi. Étudier l'optimisation des images au lot 02 à partir des poids existants. Le suivi des quotas dans Vercel est un contrôle d'exploitation nécessaire. L'automatisation de ce suivi reste facultative.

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

Statut : clôturé le 06/12/2026. La responsable technique a validé le maintien de Vercel Hobby et accepté explicitement l'incertitude résiduelle sur l'éligibilité de l'association. Le blocage lié à l'éligibilité est levé pour le lot 02, qui pourra commencer après validation du bilan de clôture.

- [x] Comparer les solutions et documenter les arbitrages, les offres gratuites et leurs limites.
- [x] Inventorier les documents et estimer les besoins de stockage et de transfert.
- [x] Retenir l'architecture, l'authentification locale et l'isolation des environnements.
- [x] Consigner les risques résiduels et les critères de recette.
- [x] Vérifier l'installation et le fonctionnement du MCP Neon par des lectures, puis confirmer l'offre, la région et les branches du projet.
- [x] Confirmer le périmètre fonctionnel validé de la V1.
- [x] Consigner les retours du forum officiel et l'issue de la démarche auprès du support Vercel.
- [x] Consigner la décision de maintenir Vercel Hobby et l'acceptation explicite de l'incertitude résiduelle.

### Décision sur Vercel Hobby

Des réponses de l'équipe Vercel sur son forum officiel sont favorables à des projets associatifs à but non lucratif développés bénévolement. Le support Vercel n'a pas confirmé l'éligibilité spécifique de Familles Rurales de Saint-Georges-des-Gardes et n'a pas pu ouvrir de demande auprès du support humain. L'incertitude porte notamment sur le cas où le site présente des tarifs ou des consignes de paiement hors site et où des salariés gèrent les publications dans le cadre de leurs fonctions. [Question sur l’usage commercial](https://community.vercel.com/t/question-about-commercial-usage/23321) · [Association à but non lucratif collectant des cotisations](https://community.vercel.com/t/hobby-plan-eligibility-non-profit-association-collecting-membership-fees/51027)

La responsable technique maintient Vercel Hobby en connaissance de cette incertitude et l'accepte explicitement. Cet arbitrage interne clôt le lot 01. Une autorisation officielle de Vercel fait toujours défaut. Le suivi des conditions d'utilisation et des quotas gratuits relève de TECH-007. Les validations techniques ci-dessous restent à réaliser lors des prochains lots avant l'adoption de l'architecture en production.

### Critères techniques à valider en recette

| Contrôle | Résultat attendu |
|---|---|
| Indépendance publique | Base Neon indisponible et Better Auth hors service. Un visiteur sans cookie peut consulter le catalogue et télécharger les documents publiés. Les dates et retraits restent appliqués. La connexion échoue de façon contrôlée. |
| Publication et retrait | Un brouillon, une publication future, expirée ou retirée et un accès direct non autorisé sont bloqués. Aucun nouvel accès via le lien géré ne rend un fichier retiré. Recenser les anciennes URL de déploiement avant la migration. |
| Gestion documentaire | Prévisualiser avant publication, modifier un document publié, gérer plusieurs documents simultanément et vérifier le classement chronologique et manuel. Vérifier la restauration depuis la corbeille pendant sept jours et la conservation des entrées du journal pendant trois mois. |
| Intégrité documentaire | Deux écritures concurrentes ne s'écrasent pas. Une panne entre dépôt du fichier privé et mise à jour du catalogue ne rend aucun brouillon visible. Une reprise du catalogue n'expose aucun fichier manquant, supprimé ou d'état récent inconnu. |
| Permissions et sessions | Contrôler les trois profils sur les appels directs au serveur. Un responsable restauration ne sort pas de son périmètre. Le directeur ne modifie pas l'Admin+. Une session est rejetée dès l'échéance absolue de huit heures ou après désactivation, changement de rôle ou réinitialisation. |
| Récupération et TOTP | Un jeton de réinitialisation expire et ne peut être consommé deux fois. Une panne ne laisse pas un changement partiel. Démontrer la récupération hiérarchique sans SMTP et la récupération de l'Admin+ en recette, y compris le TOTP. |
| Protection de l'authentification | Vérifier le refus CSRF, la limitation WAF, les compteurs persistants sous concurrence, le blocage avant hachage des demandes rejetées et l'absence d'opération Blob sur les routes d'authentification. |
| Quotas et disponibilité | Mesurer opérations Blob, transfert, invocations et CPU Vercel, en usage normal et lors d'un test d'abus borné. Distinguer les requêtes bloquées au WAF des fonctions réellement invoquées. Vérifier la marge de 30 % sur chaque enveloppe, purge et rattrapage inclus, et le comportement de la connexion à froid. |
| Isolation et non-régression | Une Preview ne peut ni lire ni modifier le store ou la base de production, même avec leurs identifiants de ressource. Vérifier la reprise technique du catalogue et le parcours public existant, notamment les PDF, menus et allergènes. |

Ces critères sont des résultats attendus. Aucun test de cette architecture n'a été exécuté pendant le lot 01.

## LOT 02 — Conception technique

Statut : clôturé le 06/12/2026 après validation finale de la conception et de sa révision. Aucun essai d'implémentation ou d'exploitation n'a été exécuté dans le lot 02.

Paramètres initiaux validés, à éprouver en recette : purge quotidienne à 02 h UTC, avertissement dès 48 heures sans exécution réussie par traitement et conservation maximale des copies techniques pendant 30 jours à partir de leur création.

- [Conception technique du lot 02](CONCEPTION-TECHNIQUE.md).
- [Maquettes et plan de recette du lot 02](RECETTE-LOT-02.md).

- [x] Détailler l'architecture retenue, ses flux publics et administratifs et ses frontières de sécurité.
- [x] Concevoir les métadonnées JSON, le cycle des fichiers Blob et le schéma Better Auth dans Neon.
- [x] Définir les catégories de documents.
- [x] Définir les statuts de publication.
- [x] Définir les relations entre les entités.
- [x] Définir la matrice des permissions.
- [x] Concevoir le stockage.
- [x] Définir les règles de sécurité.
- [x] Définir les routes administratives.
- [x] Concevoir les maquettes.
- [x] Définir les critères de recette.
- [x] Consigner les paramètres validés et concevoir la purge quotidienne et la reprise technique simplifiée.
- [x] Valider la révision finale de la conception.

## LOT 03 — Mise en place du backend

Statut : en cours au 09/12/2026. La [migration Better Auth](db/migrations/001_app_auth.sql) est appliquée et vérifiée sur Neon recette. Les permissions du service, le pooler local et la lecture via l'adaptateur sont validés. La sonde locale a négocié TLS 1.3. Les quatre variables des sondes sont vérifiées dans le tableau de bord sur `Preview / develop`. Les sondes Neon et Blob sont prêtes localement. La branche de travail est publiée à `26117ee`. Sa Preview protégée est validée pour le build, le refus des sondes, la portée des variables et les parcours publics contrôlés. `develop` a été intégrée en avance rapide et publiée à `26117ee`. GitHub confirme la réussite de sa Preview protégée. La responsable a validé les Build Logs de `develop` à `26117ee`. Installation et déploiement réussis, Vite 6.4.6 avec 186 modules, build Vite en 4,15 s et build Vercel en 10 s, sans erreur ni avertissement. Le cache a été créé et téléversé depuis la machine de compilation en `iad1`. L’exécution des fonctions en `fra1` et les communications avec les fournisseurs restent à éprouver. Les extensions des sondes ont été éprouvées en local. [Bilan du lot 03](PLAN-LOT-03.md) · [Campagne de recette](RECETTE-LOT-03.md).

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

Statut : développement local anticipé dans un répertoire de travail distinct. Les migrations complémentaires et la validation connectée restent en attente d’autorisation.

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

### Critères techniques issus de la revue `app_auth`

- [ ] Exiger un `username` pour chaque compte applicatif.
- [ ] Garantir un compte credential et un facteur TOTP au plus par utilisateur, y compris lors d’opérations concurrentes. Étudier des contraintes SQL compatibles avec Better Auth avant de retenir un contrôle applicatif seul.
- [ ] Mesurer les besoins réels de `UPDATE` sur `verification` dans les parcours retenus.
- [ ] Vérifier le chiffrement des secrets TOTP et la protection des codes de secours.
- [ ] Vérifier la protection et l’expiration des jetons de session et de vérification, ainsi que leur absence des journaux.
- [ ] Vérifier la minimisation de la collecte de `ipAddress` et `userAgent`.
- [ ] Vérifier l’atomicité de la récupération de compte et de la révocation des sessions.
- [ ] Vérifier la résolution de `app_auth` sur plusieurs connexions serveur et transactions mutualisées, puis avec l’adaptateur Better Auth. En cas d’instabilité, étudier la configuration explicite du schéma en évitant les `SET` de session.

## LOT 05 — Administration et gestion documentaire

Statut : à faire.

- [ ] Créer le layout d'administration.
- [ ] Créer la navigation.
- [ ] Créer le tableau de bord initial.
- [ ] Créer la liste des documents.
- [ ] Créer le formulaire d'ajout.
- [ ] Gérer les téléversements.
- [ ] Valider les fichiers.
- [ ] Gérer la prévisualisation avant publication.
- [ ] Gérer les modifications, y compris sur les documents publiés.
- [ ] Gérer les remplacements.
- [ ] Gérer la publication immédiate.
- [ ] Gérer la dépublication.
- [ ] Gérer le classement chronologique et manuel.
- [ ] Gérer les suppressions.
- [ ] Tester les fonctionnalités.
- [ ] Valider l’identité du store Blob avant le raccordement des routes documentaires.

### Critère d’intégration Blob du lot 05

Au raccordement de l’adaptateur Blob, associer côté serveur chaque environnement autorisé à l’identifiant exact de son store privé approuvé. Faire valider cette référence à partir de l’inventaire des ressources et la gérer séparément de la paire jeton/identifiant fournie au runtime. Un changement de référence exige une revue dédiée. La garde vérifie l’environnement, compare l’identifiant configuré à la référence et vérifie que le jeton correspond au même store. Si la référence ou une donnée manque, ou en cas d’écart, la garde bloque toute lecture, écriture ou suppression avant le premier appel au SDK.

Tester hors réseau, avec des cibles synthétiques, la paire attendue, les valeurs manquantes ou divergentes et le remplacement simultané par un jeton et un identifiant cohérents d’un autre store. La paire attendue franchit la garde. Tous les refus laissent le compteur d’appels au fournisseur à zéro. En recette connectée, vérifier la référence et l’affectation du déploiement selon la campagne du lot 03 avant le premier accès Blob. [Contrôle de campagne](RECETTE-LOT-03.md#contrôle-indépendant-du-store-avant-le-premier-post-blob)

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

Statut : à faire.

### Fonctionnalités validées pour la V1

- [ ] Publication programmée et date de fin facultative.
- [ ] Corbeille avec conservation de sept jours, restauration et purge.
- [ ] Journal des actions avec conservation de trois mois et purge.
- [ ] Configurer et éprouver la purge automatique quotidienne, son rattrapage, son isolation et son indicateur de suivi.
- [ ] Tester les copies techniques protégées du catalogue et de PostgreSQL, leur rotation et la reprise exceptionnelle.

### Fonctionnalités complémentaires à évaluer

- [ ] Notifications internes.
- [ ] Automatisation du suivi des quotas, si nécessaire.
- [ ] Optimisation des fichiers, si retenue.

Les modalités de mise en œuvre doivent respecter la gratuité, la sécurité et la maintenabilité. Les notifications fonctionnelles par e-mail sont différées au-delà de la V1.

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

Situation au 05/12/2026. Les résultats techniques ci-dessous retracent les contrôles de clôture du lot 00 bis.

## Environnement

- Node.js : 22.23.5 LTS.
- npm : 11.1.0.
- Neon CLI : 9.15.0.
- Plugin officiel `neon-postgres` : 3.1.1, avec sept Skills Neon disponibles.
- Serveur MCP Neon authentifié et fonctionnement confirmé par des lectures.
- Vite : 6.4.6.
- React : 19.1.0.
- React Router et React Router DOM : 7.18.7 en production.

## Projet Neon

Le projet Neon Familles Rurales est créé sur l'offre Free, chez AWS à Francfort (`aws-eu-central-1`), avec PostgreSQL 18. Il est destiné au futur environnement de production. Un projet Neon indépendant sera créé ultérieurement pour la recette. Aucune connexion applicative à Neon n'a encore été configurée.

La lecture MCP a confirmé que `production` est l'unique branche du projet, qu'elle est la branche par défaut et qu'elle est actuellement non protégée.

## Références Git et Vercel

Au 06/12/2026, `develop` pointe sur `997d68b` en local et sur GitHub. `main` pointe sur `3a82bfa` en local et sur GitHub, commit de mise à jour des menus et allergènes. La documentation précédente consignait la validation manuelle des déploiements de `25027f2` sur `develop` et de `3a82bfa` sur `main`. Les références ci-dessous sont celles de la clôture du lot 00 bis et servent d'historique.

| Référence | Commit | Vérification |
|---|---|---|
| Production, `main` | `e567651` | Vercel Production, Ready. |
| Recette, `develop` | `e567651` | Recette sur `5c0ca5d`, puis commit limité à ROADMAP.md. |
| Branche `feature/technical-cleanup` | `5c0ca5d` | Branche publiée et conservée. |
| Version stable précédente, tag `v1.0-avant-backend` | `ced23de` | Tag annoté conservé, cible locale et distante confirmée. |

- Commits du nettoyage et de la recette : `a36c033` (dépendances inutilisées et ESLint), `1daf624` (métadonnées natives de React 19), `feabfdd` (documentation initiale), `eb959b1` (correctifs npm), `d58ee99` (404), `161b0c5` (méthode de travail et recette locale), `5c0ca5d` (recette Preview de la branche de travail), `e567651` (recette Preview de develop). L'intégration dans develop puis main s'est faite en avance rapide.
- Le déploiement de clôture de `e567651` est enregistré sous [8256640326](https://api.github.com/repos/MarieC2023/FamillesRuralesSGG/deployments/8256640326/statuses). [Domaine public](https://familles-rurales-sgg.vercel.app/) · [URL du build de clôture](https://familles-rurales-f319bgrcm-maries-projects-c8af82d2.vercel.app/)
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

## TECH-007 — Réserves et risques de l'architecture retenue

- **Éligibilité Vercel Hobby, vigilance non bloquante pour le lot 02.** La responsable technique accepte l'incertitude résiduelle documentée au lot 01. Suivre les évolutions des conditions d'utilisation de Hobby et réexaminer la décision si ces conditions ou l'usage du site évoluent. [Conditions de Vercel](https://vercel.com/legal/terms) · [Règles d’usage](https://vercel.com/docs/limits/fair-use-guidelines)
- **Quotas Vercel.** L'étude a relevé 1 Go de stockage Blob, 10 Go de transfert Blob, 10 000 opérations simples et 2 000 avancées sur Hobby. Les contrôles de diffusion sans cache et le transfert via les fonctions peuvent également solliciter Fast Origin Transfer. Un dépassement peut rendre Blob inaccessible avec un délai de reprise annoncé de 30 jours. Vérifier les quotas gratuits en vigueur et la marge disponible avant la migration, puis suivre leur évolution et la consommation en exploitation. [Tarifs et limites Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing)
- **Abus de l'authentification.** Appliquer une limitation WAF aux routes sensibles et des compteurs atomiques persistants dans Neon. Les tentatives n'utilisent ni le catalogue ni le journal documentaire Blob. Un trafic distribué peut encore consommer des ressources Vercel partagées. Un second projet Vercel ne garantit pas une nouvelle enveloppe Hobby. [Limitation WAF](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [Suivi de l'usage Vercel](https://vercel.com/docs/pricing/manage-and-optimize-usage)
- **Disponibilité et retrait.** L'indépendance de Neon protège le public pendant une panne de l'administration. Un blocage de Blob ou des fonctions Vercel reste un risque commun. Contrôler les retraits via la fonction et recenser les URL statiques historiques. Prévoir une procédure de récupération pour l'Admin+ et vérifier en conception la possibilité d'un retrait urgent pendant une panne de l'authentification.
- **Reprise et isolement.** Une copie ancienne ne doit réactiver ni publication retirée, ni compte désactivé, ni session révoquée. Valider séparément la reprise du catalogue et celle de l'identité. Le catalogue ne garantit pas la récupération des fichiers. Les originaux restent auprès de l'association.
- **Purge quotidienne.** Vérifier les limites de Cron Jobs sur Hobby et l'exécution effective en recette isolée. Les Previews ordinaires permettent de rejouer l'appel technique et de vérifier la relance manuelle. Le rattrapage couvre les passages manqués et les indisponibilités indépendantes de Blob et Neon. [Limites de Cron Jobs](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)

## Avertissements CSS préexistants

Les 22 avertissements relatifs à `-moz-column-gap` observés en Preview étaient identiques à ceux de la production de référence. Ils sont mineurs, non bloquants et conservés sans correction immédiate.

# 16. Point de reprise

Les lots 00, 00 bis, 01 et 02 sont clôturés. La recette connectée du lot 03 est terminée. Neon a confirmé l’annulation de l’écriture de recette et Blob a confirmé sur `develop` au commit `cf759be` l’exécution en `fra1`, le refus anonyme 403, le conflit ETag 412 et le nettoyage. Le retrait des sondes est intégré localement par `976ab0d`. La migration, les droits du service et le pooler local sont validés en recette. Les worktrees d’origine des lots 04 et 05 sont préservés. Leurs socles sont intégrés dans une branche locale dédiée. L’intégration à `develop` et les validations connectées restent à autoriser.

1. `feature/integration-socles-locaux` réunit le retrait des sondes, les socles d’authentification et documentaire, le correctif 409 et les tests de liaison. Les routes ont été éprouvées en boucle locale. Le montage Vercel, le choix du pilote après le palier Neon direct et pooler, ainsi que l’application des migrations restent soumis à validation.
2. La composition locale conserve les originaux, l’ordre des pages WebP et les annexes. Les liens publics vers les originaux sont choisis explicitement par version. Le dépôt direct privé et son rattachement atomique ont été exercés avec des doubles. L’ouverture des routes en recette attend la qualification des validateurs serveur, de la Preview protégée et des limites opérationnelles. [Dossier Blob volumineux](RECETTE-BLOB-VOLUMINEUX.md) · [Dossier Neon](RECETTE-NEON-SOCLES.md)
3. Avant mise en production, valider la disponibilité de tous les documents migrés avant de supprimer les anciens accès statiques. Traiter les anciennes Preview des sondes et la publication parallèle GitHub Pages avant la mise en service du backend. La préférence de partage des données Vercel reste une décision distincte.

## Retour arrière du catalogue documentaire

Le même objet catalogue est mis à jour sous ETag. La version est portée par `schemaVersion` dans le JSON.

1. Déployer un lecteur compatible V1/V2 en mode V1. Garder le dépôt direct et les écritures V2 fermés.
2. Vérifier les documents existants, les neuf alias, le journal et les téléchargements privés. Capturer la révision à l’origine.
3. Épingler `72cbfd2a4181dcf32d104e27ee4ef33539005fc9` comme candidat de secours compatible V2. Éprouver le mode lecture seule de l’artefact effectivement publié avant de l’approuver pour le secours.
4. Activer les écritures V2 uniquement sur autorisation distincte, après qualification Blob et des validateurs. Le point de non-retour pour le lecteur historique est la première écriture V2 persistante, y compris une réservation dont la réponse est perdue. Un refus ou une interruption avant persistance conserve la V1.

Pour suspendre les mutations, fermer les nouvelles demandes d’écriture, arrêter la maintenance et les émetteurs de jetons, puis attendre la fin des écritures déjà lancées et l’expiration des autorisations délivrées. Sur serverless, vérifier que les anciennes instances et les anciens déploiements ne peuvent plus poursuivre d’écritures. Le test local vérifie le mode à la dernière étape avant le CAS et avant l’émission du jeton. Une mutation déjà acceptée par le fournisseur doit être réconciliée par la lecture à l’origine. Les lectures continuent avec le lecteur compatible V2. Vérifier la révision à l’origine et les références des publications et des originaux. Une réponse perdue se réconcilie par la même intention, sans restauration à l’aveugle. Avant la première écriture V2, le lecteur historique peut relire le catalogue V1. Après cette écriture, revenir si besoin à une version compatible V2 en lecture seule. La rétroconversion destructive et la remise en ligne d’une sauvegarde V1 après des changements éditoriaux sont exclues de ce retour arrière.

Les quatre tests de l’atelier React restent conservés dans l’archive locale de couverture avec leurs fixtures. Réutiliser ces tests au raccordement du futur frontend.

## Échéance de mise en production du 27 décembre 2026

Le dernier suivi local du lot 05 estime la charge à **38–65 h actives**, dont **16–27 h** de Codex autonome, **8–14 h** d’interventions hors recette et **14–24 h** de validation et recette. Ce total dépend des résultats connectés et des décisions techniques. Le tableau ci-dessous conserve l’estimation générale d’origine à titre d’historique. [Traçabilité inter-lots](PLAN-LOT-03.md#écarts-inter-lots-à-conserver-pour-les-prochains-passages)

Estimation initiale au 09/12/2026, en heures de travail effectif pour la V1 validée. Les plages supposent les décisions et accès disponibles au moment des jalons, la réutilisation des composants du site et des corrections ordinaires en recette. Les dates de passage ci-dessous sont des hypothèses de séquencement.

| Lots | Travaux restants | Charge | Fenêtre cible |
| --- | --- | --- | --- |
| 03 | Recette Vercel connectée, preuves d'isolation, bilan et retrait des sondes après accord | 6–10 h | 10–11 décembre |
| 04 | Schéma, sessions, profils, TOTP, récupération et tests de sécurité | 24–36 h | 12–16 décembre |
| 05 | Catalogue Blob, diffusion, administration et gestion documentaire | 30–44 h | 17–21 décembre |
| 06 à 08 | Migration par famille, liens historiques et droits | 14–24 h | 21–23 décembre |
| 09 | Programmation, corbeille, journaux, purge, copies techniques et reprise | 20–32 h | 21–24 décembre, selon disponibilité des socles |
| 10 | Recette globale, retour arrière, documentation, formation et production après accord | 16–28 h | 25–27 décembre |
| **Total** | **Charge cumulée, hors attente des validations ou incident majeur** | **110–174 h** | **18 jours calendaires après le 09/12** |

La date est un objectif serré. Le chemin critique passe par la recette Vercel de `develop`, la preuve de sécurité de l'authentification, les flux documentaires et la recette de mise en production. La purge réelle et la reprise ont leurs propres dépendances et validations. La préparation des inventaires et la prise de rendez-vous de recette peuvent avancer pendant les décisions techniques. En cas de dérive, soumettre immédiatement la charge, les risques et les échéances à la responsable. Le périmètre et les critères de sécurité restent ceux de la V1 validée.

## Consolidation de l’administration du 12 décembre 2026

Le [référentiel de l’administration](REFERENTIEL-ADMINISTRATION.md) fixe les règles en vigueur.

Cette section actualise l’état des lots et les décisions fonctionnelles des sections 4 à 11. Les bilans et estimations datés restent consultables comme historique. Les écrans, critères de recette et écarts sont décrits dans [le lot 02](RECETTE-LOT-02.md#consolidation-des-écrans-et-recette). La [conception technique](CONCEPTION-TECHNIQUE.md#consolidation-des-contrats-et-permissions) expose les conséquences sur le catalogue, les droits et la conservation. Le 27 décembre 2026 demeure l’objectif annoncé. L’estimation de 38 à 65 heures précède l’extension de périmètre et doit être recalée avant engagement.

### Décisions modifiées ou précisées

- Les trois rôles restent prédéfinis et nominatifs selon la règle en vigueur. Le tableau de bord emploie une salutation neutre. Un compte partagé exigerait un arbitrage sur l’imputabilité. MANAGER voit menus, allergènes et fermetures uniquement. Les catégories internes supplémentaires restent à cartographier sans droits implicites.
- ADMIN et ADMIN+ peuvent demander une suppression définitive anticipée depuis la corbeille. MANAGER peut restaurer dans son périmètre. La relance technique de purge et la reprise exceptionnelle restent réservées à ADMIN+.
- Une publication temporaire admissible entre en corbeille 30 jours après sa fin. Les sept jours de restauration courent depuis le placement effectif. Brouillons, publications programmées, éléments sans fin ou permanents et références encore utilisées bénéficient des protections de la conception technique.
- Les documents administratifs permanents gardent leurs neuf alias. Les nouveaux documents peuvent être associés à des blocs publics autorisés. Le rappel annuel et la date de vérification sont distincts du remplacement du fichier. L’ancienne version reste récupérable en brouillon pendant sept jours à compter de la prise d’effet du remplacement.
- Les rubriques dynamiques complètent les rubriques fixes et saisonnières du centre de loisirs. Trois ordres distincts sont requis. Une rubrique temporaire sans contenu publiable est masquée.
- ADMIN et ADMIN+ disposent des cinq dernières activités métier sur le tableau de bord. L’historique complet à trois mois se trouve dans Maintenance ADMIN+. La surveillance externe, les e-mails techniques et les guides d’autonomie deviennent des conditions de livraison. La récupération des comptes demeure hiérarchique sans SMTP. Les rappels fonctionnels par e-mail conservent leur report antérieur.

### Ordre de travail et portes de validation

| Lot conservé | Périmètre et état | Prérequis et travaux parallèles | Validation, risque et retour arrière |
| --- | --- | --- | --- |
| 00, 00 bis, 01, 02 | Clos historiquement. Complément de conception du lot 02 à valider. | Protéger la version statique et maintenir les réserves Hobby. | Vérifier les liens et garder les références historiques. |
| 03 | Sondes Neon et Blob éprouvées en recette. Retrait dans l’intégration locale. | Préparer la promotion du retrait et traiter les anciennes Preview. | Vérifier le refus des deux sondes et retirer les accès résiduels uniquement sur autorisation. |
| 04 | Socle local réutilisable. Neon A clos sur les deux transports. Better Auth et les permissions applicatives relèvent du palier B. | Préparer la cible jetable, les migrations et le raccordement isolé. Les écrans sur doubles gardent leur portée locale. | Droits effectifs, révocation, courses et accès d’urgence. Le pilote reste candidat jusqu’à la validation du palier B. |
| 05 | Socle documentaire, retour arrière V2 et dépôt direct validés localement. Raccorder le runtime, le tableau de bord, les formulaires et les prévisualisations. | Qualifier le rendu PDF, le DOCX retenu, les limites et la recette Blob sans notifications. Préparer la structure UI sur doubles après validation. | Lecteur compatible d’abord, neuf alias, mode lecture seule, garde de store et recette 409/quarantaine. Geler sur le lecteur compatible si V2 a été écrite. |
| 06 | Restauration dynamique et migrations à effectuer. Registre existant à resserrer pour MANAGER. | Réutiliser 05 et programmer les tests des visuels en parallèle du 07/08. | Menu, allergènes, fermetures, ordre, mobile et refus hors périmètre. Préserver les visuels encore statiques tant que leur reprise n'est pas validée. |
| 07 | Centre de loisirs, réutilisation du carrousel, rubriques dynamiques et trois ordres. | Arbitrer le modèle avant la première écriture V2 en recette. Tester la grille et les fenêtres sur doubles en parallèle. | Visibilité croisée, camps masqués, pages ordonnées et inscriptions intactes. Préserver les liens et composants publics existants tant que les données ne sont pas validées. |
| 08 | Neuf alias, nouveaux emplacements contrôlés, validité annuelle et remplacements. | Modèle des références et arbitrage sur version récupérable. Import à blanc indépendant du 06/07. | Vérifier chaque emplacement, ancien lien et remplacement concurrent. Garder la version visible jusqu'au remplacement effectif. |
| 09 | Compléter cycle de vie, suppression anticipée, agrégats de stockage et historique. Ajouter maintenance, alertes externes et guides avant livraison. | Travailler en parallèle sur la qualification de l’e-mail et le guide. La purge réelle dépend de la validation des copies, des droits et des références. | Tester 30 + 7 jours, refus MANAGER, pannes dissociées, quotas, reprises et e-mails. Geler séparément les mutations et chaque purge si nécessaire. |
| 10 | Recette intégrée, formation, retour arrière, validation de la mise en service. | Lots 03 à 09 vérifiés sur leurs périmètres, dont surveillance et e-mails. Statut GitHub Pages et accès statiques vérifiés. | Tests transversaux sur Preview, répétition de la reprise, partage des preuves et autorisations distinctes. La promotion dépend de l’acceptation humaine et de la disponibilité de tous les documents migrés. |

### Point de reprise

Base de code auditée `7f1c07e`, 15 commits en avance locale sur `develop`. Preuve conservée de 132 tests, dont 126 antérieurs. Les quatre tests d’atelier React sont archivés séparément. Cette base correspond à la consolidation documentaire initiale. La suite locale et les portes de recette sont suivies dans « Reprise locale après validation du référentiel ». Le palier B, la Preview Blob, l’activation V2 et la publication sont des décisions distinctes.

# 17. Décisions restant à prendre

- Valider l'architecture lors des prochains lots, notamment la séparation stricte entre recette et production et l'indépendance des routes publiques vis-à-vis de Neon.
- Étudier les mécanismes de protection de la branche Neon `production` avant la mise en production.
- Éprouver en recette le catalogue JSON, les états, la matrice des permissions, les procédures de récupération et les paramètres initiaux validés.
- Vérifier les modalités de programmation, de restauration en corbeille et de purge automatique, ainsi que l'isolement et le rattrapage en cas de panne.
- Valider les maquettes, la cadence et la conservation des copies techniques, le retrait d'urgence, la migration et le retour arrière.
- Formaliser les accès de secours et la continuité de la maintenance sous la responsabilité de la propriétaire des comptes techniques.

### Arbitrages de la consolidation

1. **Avant le lot 04** : vérifier les deux hôtes de recette, l’accès temporaire et l’autorisation exacte du palier A. Décider du pilote après les preuves des deux transports. Approuver séparément le palier B, les droits SQL et les modalités d’enrôlement et de secours.
2. **Avant la mise en service V2** : choisir le format versionné des rubriques et des emplacements, l’éventuel partage entre documents distincts, le sens de « réordonner un PDF », la récupération bornée d’une version remplacée et le traitement d’une restauration expirée ou sans rubrique. Éprouver le lecteur de secours compatible avant la première écriture V2.
3. **Avant les migrations publiques** : confirmer le classement des avis de fermeture et des catégories internes historiques, les blocs administratifs autorisés et le sort de GitHub Pages et des anciennes Preview. La validation de tous les documents migrés conditionne le retrait des accès statiques.
4. **Avant la livraison** : valider le profil de fichiers et le rendu de référence, l’éligibilité des offres, l’accès effectif aux métriques, le service de disponibilité et au plus un canal transactionnel. Identifier le domaine expéditeur et les destinataires, l’hébergement et la cadence des copies, ainsi que la preuve de réception du bilan. Confirmer l’échéance après réévaluation de la charge.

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

## 05/12/2026

- Validation pour la conception de React/Vite, Vercel Functions, Blob privé et métadonnées JSON, avec Better Auth local et Neon PostgreSQL Free en UE limité à l'authentification.
- Validation des comptes nominatifs, de la récupération hiérarchique sans SMTP, du TOTP pour l'Admin+, de l'isolement des environnements et de l'indépendance des routes publiques.
- Validation des outils Neon après authentification du MCP et vérification en lecture seule du projet destiné à la production.
- Validation du périmètre documentaire de la V1, dont la programmation, la date de fin facultative, la corbeille de sept jours et le journal de trois mois. Les notifications par e-mail sont différées.
- Finalisation du bilan documentaire du lot 01, soumis à validation. À cette date, la confirmation écrite de l'éligibilité à Vercel Hobby était encore attendue.

## 06/12/2026

- Consignation de la décision de la responsable technique de maintenir Vercel Hobby avec acceptation explicite de l'incertitude sur l'éligibilité de l'association. Clôture du lot 01 et levée du blocage lié à l'éligibilité pour le lot 02. La surveillance des conditions et quotas gratuits et la recette technique des prochains lots restent requises.
- Livraison de la conception du lot 02 et du plan de recette.
- Validation de la conception générale et des valeurs initiales. Validation de la purge quotidienne et du retrait de l'export complet et de l'interface de restauration documentaire de la V1.
- Validation finale et clôture du lot 02. Horaire de purge fixé à 02 h UTC, avertissement dès 48 heures sans succès et conservation maximale des copies techniques de 30 jours, sous réserve de recette.

## Reprise locale après validation du référentiel

- **Lots 04 et 05, qualification technique**. Le [palier A Neon](RECETTE-NEON-SOCLES.md) est préparé sur 001. Avant de l’exécuter, relever ensemble les deux hôtes de la cible et autoriser expressément les connexions avec le seul rôle service. Le palier B, la qualification du rendu et des fichiers volumineux, les [notifications et dépôts Blob](RECETTE-BLOB-VOLUMINEUX.md) et la qualification Vercel restent des portes distinctes. Les résultats sur doubles sont des preuves locales.
- **Lots 05 à 09, développement local**. Permissions MANAGER nominatives par catégorie, cycle des versions en catalogue V3 local, délais calendaires, droit direction de purge anticipée et agrégats privés. Rubriques dynamiques, liens publics multiples, confirmation annuelle dans les écrans, alertes et mesures physiques restent à raccorder. L’ouverture des écritures V3 sur une cible distante exige une validation séparée et une reprise testée avec un lecteur compatible.
- **Lot 02, deux écrans de référence**. Connexion et tableau de direction sont disponibles dans l’atelier local avec des données synthétiques. La déclinaison sur les onze autres écrans dépend de la validation de la direction graphique.
- **Lot 10, conditions de livraison**. Préserver les neuf alias et valider tous les documents migrés avant de retirer leurs anciens accès statiques. Conserver les portes relatives à GitHub Pages et au dépôt public, aux alertes techniques, à la restauration, aux quotas et à la marge de 30 %. Le 27 décembre 2026 demeure l’objectif annoncé. L’estimation de 38 à 65 heures reste la référence historique antérieure à l’extension de périmètre.

## Intégration locale après validation graphique

- **Interface.** Logo existant agrandi, bandeau bleu et navigation responsive corrigés. Connexion au vrai site et tableau de direction sur les API de l’hôte local. Les écrans documentaires, comptes et corbeille reprennent des composants existants. Ajouter les parcours avancés et achever la démonstration des treize écrans. La recette Firefox et le zoom réel font partie des prochaines preuves.
- **Catalogue.** V1/V2→V3, écriture incertaine et gel éprouvés localement. Le contrat local V3 intègre l’ordre de rubrique et les liens publics multiples sans duplication. Les nouveaux blocs publics restent à monter dans les pages après validation des usages et sans retirer les accès statiques prématurément.
- **Fournisseurs.** Prévol Neon A rejoué avec certificat local renouvelé, aucun accès connecté. Qualifier les deux transports sur la cible indépendante après autorisation. Conserver des campagnes Blob minimale et complète séparées. Exiger les preuves de rendu de confiance et d’exécution du validateur dans le runtime cible.
- **Consolidation.** Voir le relevé des worktrees ci-dessous. Garder les travaux historiques et les candidats de recette. Intégrer le code distant, quand il sera autorisé, par ensembles cohérents entre routage, garde et contrats, sans réintroduire les sondes.

### Inventaire non destructif des worktrees

Relevé de départ par comparaison du SHA-256 des fichiers de travail et du contenu de la branche d’intégration, en ignorant la différence CRLF/LF pour les textes. Les éléments absents correspondent à des chemins qui n’étaient pas présents dans les deux arbres lors du relevé. Une ligne différente désigne un écart de contenu, ensuite examiné selon le périmètre.

| Worktree | Entrées suivies ou non suivies | Identiques | Différentes | Chemins absents |
| --- | ---: | ---: | ---: | ---: |
| Préparation des environnements | 4 | 0 | 2 | 2 |
| Lot 04 | 55 | 32 | 8 | 15 |
| Lot 05 | 51 | 16 | 19 | 16 |

- **Préparation des environnements.** Préserver les preuves du lot 03 et intégrer les décisions utiles du plan 04 et de la recette 10 au moment de consolider leurs portes. La ROADMAP d’intégration contient des décisions postérieures.
- **Lot 04.** Les migrations 002/003, contrôles SQL, propositions Admin+ et journal, opérateur et principaux tests correspondent déjà. Le code configuration, permissions, session métier et frontend a évolué dans l’intégration. Les entrées Vercel Auth/comptes, le runtime d’entrée et les documents spécifiques de permissions sont encore à réconcilier avec le routage, la garde et la cible actuels. La vue de comptes du précédent candidat a été reprise pour ce jalon. Les propositions SQL restent à valider selon la recette dédiée.
- **Lot 05.** Garde de cible Blob, purge, dépôt et fixtures centrales se recouvrent. Les différences concernent en particulier le schéma/catalogue, la reprise, la diffusion, le cycle et les composants publics. Réutiliser les interfaces et procédures archivées en préservant les contrats plus récents. L’éditeur, la publication et le classement du précédent candidat ont été repris à ce jalon. Les documents historiques de migration et de maintenance contiennent des preuves et des décisions à reporter sélectivement, sans réintroduire des procédures V2 devenues insuffisantes.
- **Tests React archivés.** Les deux premiers cas vérifient le cloisonnement d’un ancien atelier Vite et le montage isolé de l’éditeur. Le vérificateur de build et le parcours Chrome couvrent l’isolation de l’atelier actuel et le montage réel. Les deux autres vérifient des réponses perdues sur création et publication via un double. Préserver leurs fixtures. Les propriétés de rejeu sont déjà exercées côté API, avec une recette navigateur ciblée de réponse perdue à compléter sur l’éditeur courant.
- **Consolidation proposée.** Garder les répertoires et branches. Réintégrer sélectivement la documentation de preuve et les entrées distantes uniquement avec leur dossier de recette et leurs contrôles d’environnement. Ne pas recopier en bloc les versions historiques des permissions, du routage ni du catalogue. Aucune opération de nettoyage n’a été effectuée.

## Reprise ergonomique et diffusion publique locale

- Connexion corail dans le vrai Header. Les composants partagés réutilisent les variables du site. Les surfaces de gestion utilisent le crème du site, avec reprise des icônes de l’atelier et contrôles clavier.
- Le tableau, l’éditeur, les comptes et la corbeille séparent consultation et actions. La catégorie historique `restauration.vacances` est toujours présente dans la fixture et le catalogue. Le backend continue de la réserver aux profils autorisés. Elle reste hors des trois catégories de création du parcours restauration.
- Les projections publiques sont raccordées localement aux pages d’accueil, de restauration et de loisirs sous activation explicite de l’hôte synthétique. Les alias historiques restent accessibles. Les nouvelles projections évitent de réafficher un alias comme document supplémentaire. La bascule et la suppression des accès statiques restent des portes distinctes.
- Le secours éprouve le même build avec un instantané V3, la diffusion des PDF et des rubriques et les refus des mutations. Les entrées Vercel des anciens worktrees restent à réconcilier avec les gardes actuelles. Les tests React historiques ont toujours leur archive. Le rapprochement détaillé et la proposition de consolidation figurent au relevé précédent.
- Priorités suivantes : Firefox et zoom navigateur réel, recette complète de l’édition des pièces et des formats volumineux, qualification Linux/Vercel du rendu et des validateurs, alertes techniques et préparation du palier A avec vérification indépendante des deux transports. Les passages Neon et Blob conservent leurs autorisations distinctes.

## Reprise locale du 13 décembre 2026

La branche isolée `feature/finalisation-documentaire-locale` part de `28210cc`. La recette personnelle continue sur les ports 5193 et 5194 depuis le worktree d’intégration.

- Les annexes des compositions affichées sont téléchargeables depuis leurs carrousels. La réponse DOCX force le téléchargement et les originaux restent privés par défaut. La composition client conserve l’ordre et la preuve de réconciliation finale avec un même identifiant d’opération. Le transport réel reste fermé.
- Le lecteur de secours exerce aussi le marqueur V3 des visuels déjà remplacés. Vérifier, avant la bascule, que chaque alias historique possède un fichier validé. Proposition à arbitrer pour les neuf documents indispensables : demander une version de remplacement avant un retrait ordinaire, signaler une échéance imminente, conserver une capacité de retrait d’urgence explicite et auditée. Cette proposition ne change aucune règle d’expiration ou de retrait.
- Comptes : une session absente ou expirée, une preuve trop ancienne et un défaut de rôle peuvent actuellement produire un même 403. Les champs ou actions invalides suivent le contrôle d’entrée. La fraîcheur est relue côté serveur, sous verrou pour les mutations des comptes. Une réauthentification ciblée pourrait confirmer le mot de passe, et le TOTP pour Admin+, puis émettre une preuve de courte durée liée à la session, à la révision des accès, à l’action et à la cible. Exiger une consommation atomique et unique, les mêmes limitations et la même matrice de rôles. Vérifier une preuve concurrente, expirée ou rejouée, le changement de mot de passe et la révocation. Les seuils et permissions restent ceux de la version validée.
- Maintenance Admin+ : classement local de l’absence de preuve, du retard, du nettoyage partiel et de l’échec. Restent à qualifier un relevé de dépendances daté, une sonde dédiée par source, les anomalies de publication et une notification mail à destinataires autorisés. Dédupliquer les notifications et tracer uniquement l’identifiant d’alerte, sa sévérité et les dates afin d’éviter la diffusion de données de comptes ou de documents.

## Administration par contenu — candidat local

La restauration et les loisirs s’ouvrent sur leurs emplacements métier. Les cinq visuels actifs de la référence publique sont consultables depuis l’administration et comptés sans date inventée. Les fermetures et les camps n’ont pas de visuel actif dans la révision publique de référence. Les rubriques techniques restent accessibles depuis une action secondaire. Pour la future initialisation, utiliser les catégories comme correspondances de destination et les SHA-256 de l’inventaire comme preuves. Insérer uniquement les objets absents, relire la référence avant tout remplacement et conserver le fichier WebP historique comme original lorsque le PDF source est absent.

Dans le candidat `--metier`, un PDF seul peut être enregistré ou consulté en privé. La publication sur un emplacement visuel exige une image ou des pages WebP validées. La référence reste affichée si le PDF est refusé pour diffusion. Le test HTTP vérifie un WebP juste avant activation, à l’instant d’activation, pendant la validité, à l’expiration et après. Il n’exerce aucune conversion PDF réelle. La résolution du rendu fidèle requiert un moteur de confiance et une preuve robuste de correspondance des pages, notamment pour les symboles et couleurs des allergènes. La composition multifichier existe sous forme de logique et de tests de protocole. Le formulaire de sélection et réorganisation des pages reste à raccorder à un chemin de rendu qualifié.

Un identifiant de compte accepte 3 à 30 lettres ASCII sans accent, chiffres, points ou tirets bas. Après retrait des espaces périphériques et passage en minuscules, un espace interne reste invalide. Un identifiant admissible peut produire un 403 avec une session trop ancienne ou des droits insuffisants. La cause exacte du 403 manuel reste indéterminée. La réduction des codes à huit chiffres pour 48 h reste à valider. Exiger une liaison à l’identité et à l’invitation, une empreinte avec clé serveur, des compteurs persistants par compte et un plafond global indépendant des IP. Préférer un code plus long si les plafonds nécessaires empêchent une activation acceptable. Le parcours de récupération des comptes existants et l’Admin+ conservent leurs exigences. Aucun code réel n’est utilisé au banc.

La corbeille ordinaire n’affiche plus les documents dont la suppression logique a été confirmée. La purge physique demeure asynchrone et la fraîcheur de session reste exigée. Le suivi détaillé par objet reste à raccorder à la maintenance. Pour les notifications métier, proposer des événements aux bornes de visibilité, dédupliqués par document, version, échéance et type, et un état de lecture par destinataire soumis aux droits actuels. Les rappels à sept jours, un jour et à expiration restent à implémenter. Aucun fournisseur de notification n’est activé.

## Rendu PDF réel et arbitrages métier

Les travaux sont isolés dans `FamillesRurales-finalisation-pdf`, depuis `55acb97`. Les candidats 5193 à 5196 restent sur leurs versions de recette. Le parcours local de rendu utilise le PDF Windows déjà installé, après contrôle QPDF, puis sharp en WebP sans perte. La fonction de validation compare tous les pixels décodés au rendu de référence et le dossier rattache l’original et les pages en une seule écriture conditionnelle. Seules les pièces publiées sont diffusées. L’option `--rendu` reste réservée au banc Windows.

| Fichier de recette | Dimensions | PDF | WebP | Temps local mesuré | Pic du processus de rendu | Pic Node |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Menu du 14 au 18 décembre | 2246 × 1588 | 896 572 octets | 1 956 216 octets | 6,27 s | 149 282 816 octets | 199 700 480 octets |
| Allergènes du 14 au 18 décembre | 2245 × 1588 | 154 123 octets | 147 152 octets | 4,42 s | 135 802 880 octets | 171 679 744 octets |

Les deux pics sont distincts et ne représentent pas une mesure simultanée de l’arbre de processus. L’égalité des pixels valide l’absence de perte à l’encodage WebP. Vérifier visuellement les étiquettes et symboles alimentaires sur le rendu de référence avant toute diffusion métier. Le planning fourni a quatre pages et 198 flux. Il passe la vérification structurelle QPDF mais dépasse le plafond applicatif de 32 flux. Préférer un nouveau PDF exporté par l’auteur ou une image WebP approuvée. Toute modification du budget requiert une qualification des volumes, du temps et de la mémoire, y compris les refus. Ne jamais lever le plafond pour un fichier particulier.

Pour Vercel Hobby, préparer une qualification Linux avec un moteur PDF à version épinglée et une provenance et licence vérifiées. Garder la validation QPDF, les plafonds et la preuve de pixels. Mesurer le bundle, la mémoire cumuléе Node, moteur et QPDF et les délais sur une Preview dédiée. Le corps d’une fonction est limité à 4,5 Mo par défaut. Les originaux au-delà de la limite applicative de 4 Mo doivent conserver le chemin de dépôt direct privé et la validation à l’origine. [Limites Vercel](https://vercel.com/docs/functions/limitations)

Les huit alias permanents conservent leur document jusqu’à l’activation du remplacement et refusent l’expiration programmée, le retrait ordinaire et la mise en corbeille. Le retrait d’urgence exige confirmation, annule un remplacement restant programmé et journalise l’opération séparément. Le coupon de vacances reste temporaire. Une session Direction valide peut supprimer définitivement un document ordinaire sans alias. Le contrôle de fraîcheur demeure pour Admin+ et pour les alias. La corbeille ordinaire masque les suppressions logiques acquises.

Les notifications métier sont produites depuis le nettoyage documentaire quotidien et les refus de publication attestés. Elles persistent dans le catalogue V3 et distinguent la lecture par compte. Les droits sont recalculés à la lecture et à l’acquittement. Admin+ conserve les alertes techniques. Le catalogue V3 enrichi de notifications exige un lecteur de secours qui connaît ce champ. Pas de nouveau canal mail. Les rappels non urgents sautent la fenêtre manquée lors d’un rattrapage pour éviter plusieurs messages obsolètes.

Le formulaire peut copier le code actuel sur un clic explicite et avertit de sa confidentialité. Le format huit chiffres / 48 h reste désactivé. Huit chiffres uniformes représentent environ 26,6 bits. Cinq essais limitent la probabilité par invitation à 5 sur 100 millions. Avant activation, vérifier transactionnellement un plafond persistant par invitation et un budget global contre des essais distribués, ainsi que la génération uniforme, l’empreinte à clé serveur, la rotation, l’expiration, la révocation et la consommation concurrente. Le référentiel NIST sur codes émis et temporisation est un repère de sécurité, sans validation automatique de la durée demandée. [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html)

## Composition multifichier et aperçu à date

Le candidat consolidé Windows part de `d6fd6dc` dans `FamillesRurales-composition-locale`. La recette locale associe plusieurs PDF et images et distingue les annexes. Une image d’origine et son URL publiable restent séparées, même quand les octets WebP sont identiques. Les pièces en préparation sont privées, liées à la session et à la version et expirent au bout de dix minutes. Le même identifiant permet de réconcilier la finalisation sans deuxième catalogue. La préparation en mémoire ne survit pas à un redémarrage du processus. Le chemin Vercel doit conserver la quarantaine Blob et les contrôles du dépôt direct déjà développés.

L’aperçu à date reprend les véritables pages Restauration et Loisirs. Le serveur protège les futurs visuels et les brouillons par session et catégorie. Il utilise le catalogue courant et son remplacement programmé, sans reconstituer des versions historiques déjà purgées. Les liens anticipés des PDF administratifs exigent les droits sur cette catégorie. La possibilité de revoir une version antérieure ou de prévisualiser une pièce d’une autre catégorie ne doit pas élargir les permissions.

### Planning complexe et rendu

Les 198 flux du planning fourni comprennent 4 contenus de page, 105 objets Form, 24 images, un flux XML et 64 flux sans sous-type déclaré. Ces derniers ne doivent pas être assimilés automatiquement à des pages ni à des polices. Le plafond de 32 limitait le nombre d’inspections et le coût de décompression. Le banc séparé a lu 25 flux, soit 20 617 047 octets, puis s’est arrêté au flux suivant sur le budget cumulé de 22 000 000 octets en environ 1,9 s. Le fichier ne doit pas être publié par le moteur sous cette politique. Une qualification alternative doit inspecter les objets, isoler le moteur, borner le volume décodé avant allocation, le nombre de pages, les dimensions, le temps et la mémoire, puis éprouver les arrêts sur fichiers anormaux avant tout changement. Le plafond est resté inchangé.

| Échantillon | WebP de référence | Sans perte, effort 6 | Avec perte, qualité 92 | Largeur à 80 %, sans perte | Miniature 600 px |
| --- | ---: | ---: | ---: | ---: | ---: |
| Menu | 1 956 216 o | 1 941 540 o | 626 918 o | 1 376 736 o | 222 376 o |
| Allergènes | 147 152 o | 150 372 o | 152 118 o | 156 990 o | 40 546 o |

Le pic simultané observé de l’arbre de processus était de 226 963 456 octets pour le menu, sur 72 échantillons, et de 221 220 864 octets pour les allergènes, sur 47 échantillons. Le compteur additionne les mémoires résidentes échantillonnées de Node et de ses processus enfants. Il peut inclure des pages partagées et manquer un pic entre deux relevés. Les légendes rouge et noire se distinguent dans le visuel intégral des allergènes. À 600 px, les petits titres sont moins lisibles. Garder la référence sans perte pour les allergènes et évaluer séparément une miniature, avec accès à la pleine résolution. Aucun profil publié n’a été modifié.

Les conteneurs Docker locaux ont été inspectés sans réseau. Ghostscript 9.53.3 est présent dans une ancienne image, mais son avis de sécurité exclut sa qualification sur des PDF réels. Poppler et MuPDF n’étaient pas présents dans les images inspectées. Une version Linux épinglée et entretenue de Poppler est un candidat pour la prochaine mesure, sous réserve d’acceptation de sa distribution, de ses polices, de sa licence et de ses bibliothèques. Ghostscript récent constitue une autre option, avec conditions AGPL ou commerciales à examiner. Aucun binaire n’a été ajouté. [Avis Ghostscript](https://ghostscript.com/blog/CVE-2021-3781.html) · [Versions Poppler](https://poppler.freedesktop.org/) · [Versions Ghostscript](https://ghostscript.com/releases/)

Vercel Hobby documente un corps de fonction de 4,5 Mo, 2 Go de mémoire et un Cron quotidien à précision horaire. Préparer un budget séparant décompression, rendu, encodage, lectures à l’origine et conservation des originaux. Les dates de visibilité restent évaluées lors des accès publics et les notifications planifiées sont collectées séparément. La consommation réelle et la compatibilité Linux restent à mesurer avant approbation. [Limites des fonctions](https://vercel.com/docs/functions/limitations) · [Cadence du Cron Hobby](https://vercel.com/i/serverless-computing-platforms)

### Qualification isolée du 13 décembre 2026

Le refus du coupon provenait du profil ZIP limité aux entrées XML et RELS. Le fichier fourni contient deux PNG RVBA de 142 × 132 et 136 × 127 reliés à la partie Word par des relations internes. Le profil de qualification accepte seulement des PNG internes déclarés, avec CRC, décodage borné et un budget cumulé d’un million de pixels. Les règles sur les macros, objets intégrés, relations externes et archives malformées restent actives. La recette Chrome locale compare le fichier publié à l’original octet pour octet et vérifie le refus de l’URL avant publication et après retrait.

Le banc Docker sans réseau a produit le menu, les allergènes et les quatre pages du planning avec `pdftoppm` 26.11.0-3 en 144 DPI. Le planning prend environ 14 à 18 s, avec un RSS maximal d’environ 74 500 Kio pour le moteur et 5 913 181 octets de PNG cumulés. Le comptage séparé a lu 198 flux en 6,8 s, avec 101 280 672 octets décodés au total et un flux maximal de 26 135 460 octets. Le pic cgroup du comptage Node et QPDF atteint 84 328 448 octets. Le comptage par flux évite de conserver les sorties en Node. Associer cette méthode à une limite de mémoire native et à une échéance globale. Le planning reste refusé par les seuils applicatifs actuels.

Le paquet Debian `26.11.0-3` reste concerné par l’avis `CVE-2026-93653` pour Splash. Il ne peut pas servir de référence de déploiement. Le banc utilise Node 24 et glibc 2.43. La compatibilité avec le runtime Node 22 cible et ses bibliothèques reste à établir. L’image complète pèse 287 658 955 octets. Les dépendances transitoires de `pdftoppm` observées pèsent environ 47,1 Mo et les polices 7,8 Mo. Le poids final de la fonction dépendra du moteur choisi, de QPDF, des polices et des dépendances applicatives. Vérifier les licences et notices de chaque composant avant redistribution. [Suivi Debian de Poppler](https://security-tracker.debian.org/tracker/source-package/poppler) · [Versions officielles](https://poppler.freedesktop.org/) · [Limites Vercel](https://vercel.com/docs/functions/limitations)

Cairo, dans le même paquet, a rendu le menu en 1,16 s et les allergènes en 0,40 s, en 1 684 × 1 191 px. Le démarrage de l’exécutable a pris 0,02 s. La comparaison visuelle avec Windows retrouve les textes, couleurs, symboles et la distinction entre le X noir et le X rouge. Le menu déclenche un avertissement de graisse de police. Deux rendus Cairo simultanés ont atteint un pic cgroup de 30 171 136 octets pour le menu et les allergènes. L’interruption à 50 ms a renvoyé le statut 124 attendu. Cet essai ne qualifie ni l’absence d’autres vulnérabilités ni le nettoyage sous terminaison forcée dans Vercel. Le paquet distribue notamment du code GPL-2+ avec des notices distinctes pour les composants embarqués. La version officielle 26.12.0 peut être étudiée si un correctif vérifié couvre le risque retenu.

Sur PostgreSQL 18.7 jetable sans réseau, exécuter `psql -X -v ON_ERROR_STOP=1` avec les migrations 001 à 003 sous le rôle local de migration, puis les fichiers `db/controles/lot04_auth.sql` et `db/controles/lot04_refus_service.sql` sous le rôle service. Résultat du 13 décembre, zéro écart effectif sur les six tables de sécurité et refus attendus vérifiés. Le DDL Admin+ proposé a été exécuté uniquement sur cette cible éphémère. Après révocation de l’appartenance temporaire du rôle de migration au rôle propriétaire, `db/propositions/admin-plus-controles.sql` et `db/propositions/admin-plus-scenarios.sql` ont réussi sous le rôle opérateur fictif et se sont terminés par un ROLLBACK. Cette campagne ne couvre pas les nouvelles permutations concurrentes, les codes numériques 48 h ni la recette Neon.

La lecture publique décide de la visibilité à l’instant de la requête. Le Cron Hobby quotidien, à précision horaire, reste adapté à la collecte des notifications et au nettoyage avec rattrapage. Une course de collecte et une course d’acquittement entre deux consommateurs simulés partageant un catalogue CAS ne créent qu’un événement et une lecture. La recette sur un stockage persistant partagé reste à mener. [Cadence du Cron Hobby](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)

Une réponse de mutation perdue est maintenant réconciliée par la relecture à l’origine du bloc des événements attendu. Les tests injectent un échec avant et après écriture. Si le résultat ne peut être confirmé, le statut reste à réconcilier et aucune nouvelle mutation n’est lancée sur le même appel.

La suite locale compte 164 tests réussis, deux de plus que la référence. La recette Chrome rejoue les parcours Direction et Responsable restauration, les contrôles du coupon et la comparaison publique sur ordinateur, tablette et mobile. Sur ordinateur, les 16 liens de téléchargement correspondent aux neuf PDF de référence. Le contrôle de l’artefact vérifie également l’exclusion des API du repli SPA. Firefox a confirmé à 200 % l’affichage de la restauration et l’agrandissement sans débordement horizontal. Une recette Chrome Admin+ couvre le refus de l’espace de maintenance avant enrôlement TOTP et l’accès à l’écran après validation d’un code synthétique. Le zoom Firefox des parcours d’administration reste à rejouer.

La préparation multifichier reste privée et en mémoire dans le candidat local. Pour une qualification multi-instance, reprendre les réservations du dépôt direct et écrire des originaux immuables par identité de fichier dans le stockage privé. Lier le manifeste à l’acteur, à l’empreinte de session calculée côté serveur, au document et à la version. Vérifier à chaque accès les droits et la version. Résoudre les écritures concurrentes par condition sur l’ETag et réconcilier une réponse perdue depuis l’origine. Une finalisation unique promeut les références au catalogue, après quoi la purge ne peut effacer que les objets dont l’absence de référence a été revalidée. Une fenêtre de 30 minutes est proposée pour les essais en regard du coût des compositions réelles. Sa reconduction, l’expiration et le plafond global restent à qualifier.

Pour les nouveaux essais locaux, traiter l’invitation et le secours comme deux parcours distincts. Un code numérique uniforme par invitation doit être associé à l’identifiant du compte, à un contexte signé ou à une référence opaque et à une empreinte HMAC sous clé serveur. Un compteur par invitation doit survivre au changement d’instance et le budget global doit être consommé avant la comparaison. L’activation et la consommation restent dans la même transaction. Prévoir un test de deux consommations concurrentes, puis un renouvellement, une expiration et une révocation. Garder les invitations longues actuelles pendant cette qualification et exclure Admin+ et la récupération sensible du nouveau format.

Pour la réauthentification, conserver uniquement l’intention et les champs métier dans l’interface. Une confirmation par mot de passe doit produire une preuve de fraîcheur distincte, liée à la session et à la révision d’accès. L’opération reprise relit la version du document et vérifie à nouveau droits, état du compte et preuve. Une session expirée renvoie vers la connexion. La confirmation ordinaire ne remplace jamais le TOTP Admin+. La suppression définitive des documents ordinaires garde son parcours validé.

### Persistance et sécurité qualifiées localement le 13 décembre 2026

L’installation 001 à 007 a été rejouée sur une instance PostgreSQL 18 jetable sans réseau. Les permissions croisées et les privilèges sensibles par colonne correspondent à la matrice locale. La suite finale compte 169 tests réussis, avec six scénarios PostgreSQL séparés. Chrome a rejoué la composition avec le vrai coupon et la confirmation ciblée. Les huit routes publiques passent sur ordinateur, tablette et mobile. Les seize téléchargements historiques correspondent aux neuf PDF de référence. Le contrôle des dimensions attend désormais les images locales du pied de page et exclut la disponibilité des tuiles externes.

La composition utilise les routes privées habituelles et un port PostgreSQL de recette. Le rôle `fr_recette_preparation` est distinct du rôle d’authentification. Un manifeste lie le compte, l’empreinte de session calculée côté serveur, le document et sa version. Il sauvegarde l’ordre, les pages retirées et les annexes. Une mutation effective renouvelle 30 minutes d’inactivité, dans la limite de deux heures depuis la création. Une lecture ou un rejeu identique ne prolonge pas la préparation. L’expiration bloque la lecture et la finalisation indépendamment de la purge.

Le banc conserve les octets temporaires en PostgreSQL, avec un plafond de 48 Mo et 18 pièces pour le banc. La finalisation utilise le catalogue documentaire et ses écritures conditionnelles. Le gel transactionnel conserve la même clé de finalisation pour reprendre une réponse perdue. Le catalogue et l’authentification de l’hôte Chrome restent des doubles locaux. Avant une transposition serverless, mesurer le volume d’usage et examiner l’emplacement des octets temporaires, la séparation des accès et le mode de purge. Le dépôt direct volumineux reste une recette distincte.

La confirmation d’identité prolonge uniquement la preuve. La durée maximale de session et le cookie restent ceux de la connexion initiale. La Direction confirme par mot de passe. Admin+ confirme aussi son TOTP. Le serveur relit la révision des accès, le mot de passe courant et la cible avant mutation. La corbeille réutilise la même clé d’opération. La suppression d’un document ordinaire par la Direction conserve son parcours sans confirmation systématique.

Le format d’activation à huit chiffres utilise une référence opaque indépendante, une empreinte HMAC avec une clé détenue par l’application et une validité de 48 h. Les preuves locales couvrent les tentatives concurrentes, la portée par invitation, le budget global, l’expiration, la rotation et la consommation. La référence opaque permet de limiter les essais ciblés et les blocages par des tiers. Le parcours de remise du lien et du code reste à arrêter. Les invitations actuellement visibles et les procédures Admin+ et de secours conservent leurs formats.

Une qualification PostgreSQL avec transport fictif déduplique les alertes techniques par destinataire, catégorie d’événement et jour UTC. Les envois sont repris après 15 minutes en cas de réponse incertaine, après consultation de l’état du transport sous la même clé. Elle est distincte des notifications métier. Le transport réel, les destinataires, l’historique à afficher et le raccordement au planificateur restent à valider. La visibilité des documents suit l’horloge de lecture. Le Cron Hobby quotidien donne une fenêtre horaire de déclenchement et peut décaler un rappel jusqu’au passage suivant. [Cadence du Cron Hobby](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)

Le banc Linux complet utilise QPDF 12.4.3, Cairo de Poppler 26.11.0-3 et cwebp 1.6.0. Sur le planning de 15 236 341 octets, il a validé 198 flux en 8,52 s et produit quatre WebP sans perte en 29,03 s au total, avec un pic cgroup de 248 107 008 octets. Les pages font 1 191 × 1 685 px et représentent 4 257 194 octets au total. Le menu a pris 3,04 s et les allergènes 1,61 s. Les pixels décodés du WebP des allergènes sont identiques à ceux du PNG source. Les essais négatifs ont arrêté le pipeline au plafond par flux, au plafond cumulé et à l’échéance. Le banc compte 54,65 Mo de bibliothèques liées et 7,75 Mo de polices. ABI Vercel, portabilité, licences et couverture de sécurité restent à établir. Splash reste concerné par l’avis Debian. Le benchmark utilise Cairo. Les fonctions de parsing communes restent dans le périmètre à qualifier. PDFium est une piste de comparaison à condition de vérifier la provenance d’une construction Linux, sa maintenance, ses notices et les mêmes limites. Le DOCX avec un JPEG incorporé reste refusé par le profil de qualification, même lorsque ce JPEG est valide. Les limites applicatives historiques restent en vigueur. [Avis Debian](https://security-tracker.debian.org/tracker/CVE-2026-93653) · [Limites Vercel](https://vercel.com/docs/functions/limitations)

## Clôture technique et recette progressive

La nouvelle séquence est la clôture des travaux locaux, les qualifications connectées sous autorisations distinctes, l’intégration des retours fonctionnels, la livraison d’une base de recette unique, la validation vue par vue, les tests de permissions, la recette globale sur la cible puis la préparation de la mise en production. La [liste des vues et règles de validation](RECETTE-FONCTIONNELLE.md) sert de registre. Le profil Bénévole reste une possibilité ultérieure, après validation des trois profils actuels. Aucun droit ni composant public n’est prévu pour ce profil dans la présente phase.

La branche locale de référence part de `c09beed` sur `feature/qualification-technique-locale`. Ses ancêtres incluent l’intégration des socles `28210cc`, la finalisation métier `55acb97`, la qualification Windows `d6fd6dc` et la composition `d504631`. Les branches historiques, les sept candidats et les 110 chemins de travail sont conservés. Une qualification dans un banc ou sur un fournisseur fictif garde son niveau de preuve propre.

| Fonction | Preuves acquises | Reste à qualifier |
| --- | --- | --- |
| Site public et alias historiques | Build public et comparaison Chrome sur trois tailles. Neuf PDF et seize liens contrôlés sur l’état initial | Titres et fichiers remplacés volontairement, puis vérification de restauration dans le candidat commun |
| Authentification et confirmation | Tests unitaires et HTTP, Chrome pour la reprise du formulaire, PostgreSQL local pour la preuve et sa révision | Compte Admin+ dans la base commune, Neon direct et pooler, puis recette des permissions |
| Invitations | Qualification PostgreSQL avec HMAC, rotation et limites persistantes | Parcours de remise du lien et du code, intégration et recette |
| Composition | Chrome, Windows et PostgreSQL local avec reprise entre processus. DOCX réel avec PNG | Stockage temporaire cible, volume, reprise et droits avec les fournisseurs |
| PDF et WebP | Windows dans le candidat de qualification et chaîne Linux isolée sur le vrai planning | Moteur et ABI cibles, copie privée volumineuse, publication et cohérence des pixels |
| Cycle de vie et alertes | Tests de transitions, des refus, de l’idempotence et du stockage persistant fictif | Scénarios de la base commune, qualification du Cron et du fournisseur volontairement retenu |
| Secours et maintenance | Lecture seule V3 et reprise locale testées sur la référence précédente. Rôles et DDL 001 à 007 éprouvés localement | Secours sur lecteur compatible avec les événements V3 actuels et restauration complète sauvegarde après sauvegarde |

Le 13 décembre, le rejeu strict sur le menu réel avec PostgreSQL est passé de 8 495 ms pour la première préparation à 22 ms pour la reprise du reçu. Le verrou transactionnel par pièce protège aussi les demandes simultanées issues de deux pools. Un seul rendu démarre. La demande concurrente reçoit un refus temporaire et son rejeu récupère le reçu sans modifier l’échéance. Un échec du rendu libère le verrou pour une prochaine tentative. Le rejeu concurrent sur le vrai menu a pris 7,78 s pour le rendu et le dépôt, puis 18 ms pour relire le reçu. Le verrou global de persistance documentaire utilise désormais une clé distincte de celle d’Admin+ et du TOTP. Ne pas faire écrire avec les deux versions du verrou sur une même cible.

Chrome a vérifié la programmation depuis l’administration, son alerte et son acquittement, la visibilité publique aux bornes et les états programmé et expiré. L’hôte local en lecture seule sait relire l’événement `programmation`, le refuse à un lecteur anonyme et bloque les écritures, l’acquittement et le Cron. Les neuf alias et les retraits ont été vérifiés. Sélectionner et éprouver un lecteur compatible en lecture seule sur la cible avant la première écriture réelle.

La branche des sondes possède un commit propre, `f0af271`, consacré à la sonde Blob historique, à ses tests et à son parseur. La sonde a été retirée de la branche locale de référence. La branche de sauvegarde historique conserve huit anciens commits autour du déploiement, du CNAME et des visuels. Les branches auth et documents conservent leurs changements de travail non intégrés automatiquement. Les sept ports restent des candidats de référence. Le mode à trois processus ne satisfait pas le critère de base commune.

Le diagnostic du titre du coupon est reproductible dans le code. `LinkDoc` utilise le libellé statique fourni par la page, tandis que le téléchargement suit l’alias résolu par le catalogue. La projection écarte les documents qui possèdent déjà un alias afin de préserver les emplacements historiques. Le chantier fonctionnel doit faire remonter le titre publié de l’alias concerné, en conservant les libellés historiques spécifiques aux emplacements partagés et les garanties de restauration.

La chaîne Linux existante référence `GLIBC_2.38` dans `pdftocairo`, `libpoppler` et `cwebp`. Amazon Linux 2023 fournit glibc 2.34. La référence Vercel sur l’image de build indique Amazon Linux 2023. Ces constats imposent une construction compatible et un contrôle dans l’environnement cible avant sélection. Garder le banc Debian pour les mesures. Comparer une construction Cairo issue d’une source vérifiée à une construction PDFium sans JavaScript ni XFA si la couverture des avis reste insuffisante. Mesurer le bundle non compressé, les bibliothèques, le temps froid et sous concurrence, le coût des ressources et le nettoyage sur un essai borné. Aucun moteur n’est intégré au bundle applicatif. [Image de build Vercel](https://vercel.com/docs/builds/build-image) · [Outillage Amazon Linux](https://docs.aws.amazon.com/linux/al2023/ug/glibc-gcc-and-binutils.html) · [Construction PDFium](https://pdfium.googlesource.com/pdfium/+/main)

Le moteur et les budgets Linux sont une dépendance du planning volumineux. Neon A qualifie la connexion et les droits en place. Neon B qualifie le schéma et l’authentification applicative. Blob volumineux qualifie l’origine privée, le dépôt et la finalisation. L’environnement commun nécessite ensuite un catalogue et une authentification persistants partagés. Chaque preuve locale et distante conserve sa portée et son autorisation.

Le candidat local isolé partage une base PostgreSQL 18 et un catalogue entre Admin+, Direction et Responsable restauration. Le test vérifie les permissions, le TOTP, la reprise après un redémarrage de l’application et les neuf PDF historiques. Le lanceur commun aux deux DDL Neon B a été éprouvé localement. Le 14 décembre 2026, l’opératrice a confirmé les installations Admin+ et journal, le retrait des habilitations temporaires et les deux matrices sur connexions fraîches. Les campagnes fonctionnelles et la restauration gérée restent ouvertes. Le plan de clôture groupe les fenêtres Neon et Vercel, fixe leurs périmètres et donne les premières commandes. [Qualifications restantes](QUALIFICATIONS-RESTANTES.md)

### Candidat persistant et variantes Admin+

Le [lanceur local](DEMARRER-RECETTE-LOCALE.md) initialise une fois le conteneur PostgreSQL 18 et son volume dédiés. Better Auth, les clés de recette, les trois profils, le catalogue, les préparations PDF et les octets persistent. Le serveur n’écoute que sur la boucle locale. Le premier port choisi était réservé par Fetch. Le lanceur utilise désormais 4188, contrôlé après l’arrêt et la reprise du conteneur. Un build concurrent a aussi invalidé un fichier JavaScript pendant la capture Firefox. Le serveur lit désormais un instantané statique temporaire, distinct du volume de données et de `dist`. Les neuf documents et les visuels historiques utilisent les ressources originales. Le transport des fichiers dans ce banc est local. Le dépôt Blob direct, le transport mail, les contrôles fournisseurs et le retrait des sondes distantes conservent leurs validations distinctes.

La variante provisoire de restauration ouvre l’éditeur dans la modale centrée de la maquette 3. Le Centre de loisirs utilise les panneaux repliables de la maquette 4.1. Leur validation manuelle est prévue après le tableau de bord Admin+. Les règles de fermeture de l’éditeur pendant une mutation ou après une réponse incertaine sont conservées. La composition affiche la limite locale de 4 Mo par fichier et refuse les entrées hors limite avant envoi. Le scénario navigateur qui avait initialement utilisé un PDF de 5 Mo a été rejoué avec deux pages synthétiques distinctes sous cette limite, un menu réel et une annexe DOCX. La recette Blob garde son corpus volumineux distinct.

### Maintenance Admin+ — exigences du 14 décembre 2026

La page et le rapport sont réservés côté serveur à Admin+ avec TOTP. Ils exposent l’heure du contrôle, l’état de l’API observée, la répartition des octets connus sans double comptage, les marques de purge, les passages connus, la révision déployée lorsqu’elle est fournie et des actions classées. L’export JSON est une projection expurgée et ne transporte ni paramètres SQL, ni URL privée, ni données d’authentification.

À qualifier séparément : sondes bornées du site, de l’API, de Neon et de Blob, collecte des versions et avis, capacités réelles des sauvegardes base/fichiers/code, relevé de quota, historique des nettoyages et relance manuelle avec TOTP récent, aperçu du périmètre, réservation exclusive, action idempotente et audit. Préparer l’assistant d’intervention et le prompt Codex à partir d’un rapport expurgé. Une mise à jour passe par une revue, des tests et une autorisation de publication.

Proposition locale à valider avant activation : un seul passage quotidien regroupé, une marge de deux heures avant de considérer la preuve comme ancienne et des seuils de 80 % puis 90 % uniquement sur quota mesuré auprès du fournisseur. Le rapport teste les bornes, rejette les mesures simulées et garde la date du dernier contrôle authentique même après expiration. Sur les enveloppes Hobby historiquement relevées, 80 % et 90 % correspondent à 0,8 et 0,9 Go si le quota est toujours de 1 Go de stockage Blob. Surveiller séparément les transferts et les opérations, avec leurs périodes de comptabilisation propres. Les plafonds Neon et Vercel doivent être relevés dans les consoles avant activation. La cadence quotidienne donne une surveillance périodique et n’est pas assimilable à une alerte en temps réel. Réutiliser le transport fictif et la déduplication persistante validée sur Neon B. Ajouter après décision le paramétrage des destinataires, des événements et l’essai d’envoi, avec journal de remise et contrôle des limites. Inclure les échecs du site, de l’API, de Neon, d’une sauvegarde, d’une purge ou d’une publication, les mises à jour critiques, les vulnérabilités, les quotas et les échecs de remise. Une remontée d’échec de mail ne doit pas amorcer une boucle d’envoi. Les fréquences, seuils et politiques de sauvegarde dépendent des capacités, quotas et coûts constatés en recette. [Grille de recette graphique et fonctionnelle](RECETTE-ADMINISTRATION-MAQUETTES.md)

### Mesure du rendu sur Amazon Linux 2023

Le banc local utilise l’image AWS `amazonlinux:2023` épinglée à `sha256:9de81335e303741c2ec502a073ab4a4f8c81f0fca8c9e69331c60f93960d9072`. Il annonce glibc 2.34 et exécute Poppler 24.08.0-1.amzn2023.0.1, Cairo, Node 22.24.0, cwebp 1.2.4-1.amzn2023.0.6 et le binaire officiel QPDF 12.4.3. Les bibliothèques liées des RPM référencent aussi des symboles `GLIBC_2.35`. Le résultat établit une compatibilité avec cette image précise. Il ne prouve pas une compatibilité avec une glibc 2.34 générique. Le QPDF 10.6.3 du dépôt AWS n’offre pas les plafonds de parsing utilisés par le banc. [Outillage Amazon Linux](https://docs.aws.amazon.com/linux/al2023/ug/glibc-gcc-and-binutils.html) · [QPDF 12.4.3](https://github.com/QPDF/QPDF/releases/tag/v12.4.3)

Avec un CPU, 512 Mio, un système de fichiers en lecture seule et aucun réseau, le vrai planning a produit quatre WebP sans perte de 1 191 × 1 685 px, soit 4 258 044 octets. La validation a contrôlé 198 flux et 101 280 672 octets décompressés en 8,25 s. La chaîne complète a pris 42,39 s pour un pic cgroup de 140 435 456 octets. Le tableau d’allergènes a pris 1,84 s. Le premier passage avec QPDF et ses bibliothèques servis directement depuis le montage Windows s’est arrêté au budget de 50 s. Le passage réussi a chargé les mêmes binaires depuis le conteneur. Les documents temporaires du traitement sont nettoyés en fin de passage. Les essais négatifs AL2023 ont rendu les statuts attendus pour le plafond par flux, le volume cumulé et la durée. Dans le même cgroup avec un CPU et 512 Mio, un passage simultané du vrai planning et du tableau d’allergènes a pris respectivement 43,64 s et 3,23 s. Le pic agrégé était de 224 329 728 octets. La marge mesurée sur le budget de 50 s reste limitée. Ce passage concerne des fichiers distincts et ne caractérise pas le débit en charge sur Vercel. Un contrôle complémentaire a comparé les pixels RGBA du tableau d’allergènes entre le PNG Cairo et le WebP AL2023. Les 1 684 × 1 191 pixels sont identiques après décodage. Le WebP pèse 125 048 octets.

Empreinte SHA-256 de `pdftocairo` AWS `f7a899d601d0627fbcdc0cbf5bbe103821c6e815dbda540d6035ab447189fbae`, de QPDF 12.4.3 `9ac787a28597e8428289a12ba3fedafd74bdfb4b4da1be814722faf76f14f21b` et de cwebp AWS `a3b5366bd43723ba0bdeca2aca20c270921d7f6a157004c84186468c5dfd631c`. L’image de banc pèse 748 482 748 octets et comprend l’outillage de mesure, npm et les dépendances graphiques des RPM. Le poids du bundle final reste à mesurer. Dans le banc, les trois binaires et leurs bibliothèques liées représentent 75 fichiers et 52 496 640 octets. Les données Poppler, les polices et leur configuration ajoutent 19 240 271 octets, pour un total mesuré de 71 736 911 octets. Ce relevé exclut les dépendances chargées dynamiquement non observées, les notices de redistribution et le bundle applicatif.

AWS signale encore un correctif en attente pour la CVE-2026-93653 dans son paquet Poppler. Le rendu par Cairo évite le choix de Splash dans ce banc. Le lien avec une bibliothèque de parsing commune et le suivi de ses avis imposent une preuve de sécurité distincte. Garder la chaîne en banc isolé jusqu’au choix d’une construction maintenue et à la vérification des notices, du bundle, du runtime exact et du comportement sous charge. Aucun plafond n’a augmenté. [Avis AWS](https://explore.alas.aws.amazon.com/CVE-2026-93653.html) · [Avis Debian](https://security-tracker.debian.org/tracker/CVE-2026-93653)

### Périmètres des prochaines qualifications

- **Neon A clos le 13 décembre 2026.** Direct et pooler ont réussi sous 001, avec TLS vérifié, SCRAM-SHA-256-PLUS, contrôle des droits, annulation et absence des nouvelles fixtures en connexion fraîche. Aucun résidu historique portant la signature exacte n’a été trouvé. Les requêtes pooler avec et sans préparation ont passé le scénario prévu. Ne pas rejouer le palier A. [Preuves Neon A](RECETTE-NEON-SOCLES.md#clôture-du-palier-a--13-décembre-2026)
- **Neon B.** Projet jetable `familles-rurales-neon-b` créé manuellement. Les deux hôtes sont épinglés dans le prévol hors réseau B. Amorçage, migrations 001–007, parcours Better Auth sur les deux dialectes et restauration complète validés sur deux instances PostgreSQL 18.7 jetables. La matrice repasse après restauration. Le lanceur CMD d’amorçage direct est prêt. Son test sur une nouvelle instance locale vérifie le refus en lecture seule, la matrice avant et après COMMIT et le refus de rejeu. Amorçage distant clos après succès opérateur en direct, sans pooler. Le journal confirme le TLS vérifié, SCRAM-PLUS, le COMMIT et la matrice finale. Le premier passage CMD du 14 décembre a confirmé NOLOGIN et le COMMIT des valeurs jetables. La responsable confirme les deux rotations dans la console Neon. La responsable confirme la réactivation, les migrations 001–007, les refus intermédiaires, la matrice finale et sa relecture en connexion fraîche. Cette étape est close. La fenêtre pooler et Better Auth est autorisée. Le nouveau lanceur a validé localement le parcours à deux comptes, le nettoyage et la relecture depuis une connexion fraîche, ainsi que l’annulation intégrale sur donnée étrangère. Le passage opérateur est réussi sur le direct et le pooler, avec nettoyage de deux comptes et sept compteurs et absence confirmée en connexion fraîche. Qualification d’authentification close. Le lanceur groupé préparations et alertes est qualifié localement, avec retour en NOLOGIN sur échec d’accès et nettoyage vérifié sur connexions fraîches. La responsable confirme les deux nettoyages, l’absence de résidu en connexions fraîches et PASSAGE OK. Préparations et alertes techniques sur transport fictif clôturées. Les DDL Admin+ et journal ont été corrigés et qualifiés localement avec séparation des rôles et refus des droits excessifs. Leur exécution distante et la restauration gérée sur cible distincte gardent des autorisations séparées. Le nouveau lanceur a validé sur PostgreSQL 18 local le passage sous NOLOGIN, le refus d’accès compensé avant 001, la séquence 001–007 et la matrice relue après reconnexion. Le [dossier Neon B](RECETTE-NEON-SOCLES.md#palier-b-sur-une-cible-jetable) détaille les migrations épinglées, le montage à isoler, les contrôles de droits et le retrait. La matrice SQL en lecture seule a réussi sur PostgreSQL 18 local et rejeté trois écarts injectés. Le parcours Better Auth d’invitation, rotation, activation, connexion et récupération a aussi réussi avec Postgres.js et Kysely en boucle locale. Séparer l’autorisation d’amorçage de celles des migrations, des parcours applicatifs et du retrait. Le DDL Admin+ et le journal gardent leurs validations distinctes.
- **Blob volumineux.** Relever l’identité du store indépendant, les plafonds et le nombre d’opérations. Commencer par un dépôt synthétique vers une Preview protégée et réserver le vrai planning à l’autorisation qui le nomme. La [procédure Blob](RECETTE-BLOB-VOLUMINEUX.md) traite l’origine privée, l’interruption, les notifications, les publications et le nettoyage. Le banc PostgreSQL contient des fichiers temporaires bornés. L’articulation avec Blob privé doit être qualifiée avant de choisir la répartition des octets et des métadonnées sur la cible.
- **Vercel.** Le [dossier de Preview PDF](RECETTE-PDF-VERCEL.md) fixe le périmètre, la protection, les cinq appels de mesure, les budgets et le retrait. Confirmer l’artefact exact avant demande de publication. Prévoir un essai du Cron distinct avec la preuve d’accès, de rattrapage et des marges Hobby avant activation.

### Remise des invitations

Le parcours local émet un code à huit chiffres et un lien distinct à référence opaque, après contrôle des droits et de la fraîcheur de session. Le fragment du lien est retiré côté navigateur et le formulaire transmet la référence et le code par POST. La rotation invalide la remise précédente. Le titulaire choisit son mot de passe et se connecte ensuite. Better Auth et PostgreSQL 18 local ont vérifié le parcours et les refus. Chrome a contrôlé la présentation technique du formulaire avec un transport fictif. L’activation du mode exige la migration 005 déjà testée localement et une clé HMAC dédiée. Elle réserve le mécanisme historique à la récupération des comptes actifs. Le choix des deux canaux nominatifs, dont un authentifié ou en personne, reste à confirmer avant l’activation réelle. Aucun envoi automatique n’est prévu.

## Corrections de la recette métier

- La Direction a validé la direction graphique. Les travaux suivants portent sur les parcours. Le formulaire documentaire regroupe le choix du fichier, la prévisualisation privée, le brouillon, la publication immédiate et la programmation. Il réutilise les reçus du catalogue et les réservations existantes. L’état d’une étape incertaine préserve la même demande pour la reprise.
- La fermeture du 11 décembre apparaissait « En cours » parce que l’hôte était daté du 10. Les tests conservent cette horloge. Le candidat manuel utilise la date du système et des intitulés métier issus du site pour les neuf alias.
- Le centre de loisirs sépare Documents, Rubriques et Prévisualisation. Le classement des rubriques se fait par déplacement conditionnel. Les trois formulaires auparavant affichés ensemble sont désormais des parcours distincts.
- Le contrôle automatique a refusé la suppression des exigences de fraîcheur. Les protections serveur restent celles du jalon précédent. Le rapprochement du motif exact des refus de la recette manuelle reste à faire.
- Le dépôt personnel simple traite de vrais octets sur la boucle locale. Il reste à raccorder le dépôt de plus de 4 Mo et l’édition de dossiers à plusieurs fichiers et annexes. Conserver leurs protections de correspondance et de validation, puis qualifier les outils sur Vercel.

### Connexion et activation du candidat consolidé — 15 décembre 2026

Le premier accès Admin+ explique la confirmation de mot de passe requise par Better Auth, affiche un QR généré dans le navigateur et présente les codes de récupération après la vérification à six chiffres. Une tentative interrompue reprend avec une nouvelle association provisoire. Les connexions suivantes conservent le facteur confirmé. L’activation Direction et Responsable restauration conserve le code à huit chiffres, les 48 heures, l’usage unique, la rotation et les limites de tentatives. Une fois l’activation validée, le formulaire ouvre une session par le parcours habituel et affiche l’administration permise par le profil. Le serveur distingue un code expiré ou consommé après vérification de son empreinte.

Les essais utilisent des profils navigateur isolés et un conteneur PostgreSQL 18 jetable. Les quatre contrôles SQL et HTTP réussissent avec les dialectes testés, dont le contrôle des droits du profil restauration. Chrome et Firefox ont vérifié le parcours Admin+ à plusieurs tailles. Chrome a aussi vérifié le zoom natif à 200 % et l’accès direct après activation des deux profils. ESLint, le build Vite et la comparaison des neuf PDF publics réussissent. Le scan depuis un téléphone et la reprise avec le compte persistant restent à confirmer en recette manuelle. Le [guide de reprise](DEMARRER-RECETTE-LOCALE.md) détaille les étapes. Le volume du candidat n’a pas été modifié lors de la qualification.

Le lanceur de qualification Neon B contrôle toujours les versions déjà qualifiées. Le verrou npm et deux sources d’authentification du candidat ont changé. Le lanceur refuse donc ce candidat avant toute saisie de connexion. C’est le seul test en échec sur les 216 de la suite générale. Toute requalification de ces empreintes requiert un périmètre distinct.

## Fin de recette de la restauration scolaire — candidat local

La recette fonctionnelle manuelle de la restauration scolaire est validée. Les fonctionnalités testées sont satisfaisantes. La dernière retouche de clôture remplace les glyphes des boutons de déplacement par les icônes SVG de l’administration dans la modale commune de réorganisation.

Le retrait d’une publication place sa version en corbeille pour sept jours dans la même écriture du catalogue. Les autres publications, brouillons et programmations restent distincts. La version retirée revient en brouillon à la restauration lorsque cela ne remplace aucune saisie. L’expiration et l’annulation de programmation conservent leurs parcours propres.

Les nouveaux documents rejoignent la fin de leur espace et les remplacements gardent leur position. Les cartes des espaces dynamiques permettent de déplacer leurs publications avec des flèches dans une modale commune. L’agrandissement partagé s’adapte à la fenêtre et rend le focus à la fermeture.

Les notifications métier conservent le titre de la publication concernée et appliquent leur durée de vie par utilisateur. La lecture datée expire après trente jours et une notification non lue après quatre-vingt-dix jours. Le collecteur existant maintient les incidents de nettoyage actifs et conserve les incidents résolus pendant trente jours. Les alertes externes et l’exécution du cron fournisseur restent à qualifier. Les essais utilisent exclusivement des données synthétiques.

Points restant ouverts. Finaliser la politique de conservation des archives documentaires et décider séparément d’un éventuel passage de sept à trente jours pour la récupération de la version précédente. Qualifier à distance l’exécution automatique du nettoyage des notifications ainsi que les contrôles de santé des fournisseurs. Les autres qualifications techniques et distantes indiquées dans la feuille de route restent ouvertes.

Point de reprise. Attendre la validation du périmètre et des modalités de la recette du Centre de loisirs. [Commande et conditions de reprise](DEMARRER-RECETTE-LOCALE.md).

## Centre de loisirs — lot 01, corrections graphiques locales

Le Centre de loisirs et la restauration scolaire partagent les mêmes cartes documentaires et la même grille responsive. Le Centre de loisirs conserve ses actions de gestion d’espaces et l’ordre configuré des espaces personnalisés.

L’agrandissement commun dimensionne le cadre selon les proportions réelles des images. Pour un document de plusieurs pages, la page la plus large détermine la largeur du cadre et toutes les pages sont consultables par défilement vertical.

La responsable technique a validé manuellement les agrandissements publics et la présentation commune des deux pages d’administration.

## Centre de loisirs — lot 02, gestion unifiée des espaces

La modale « Gérer les espaces » présente ensemble les espaces standards et personnalisés. Le catalogue V3 reçoit une configuration JSON facultative pour l’ordre et la désactivation des espaces standards. Les espaces standards restent actifs en l’absence de configuration. Les dates de visibilité publique restent propres aux espaces personnalisés. La configuration ne nécessite pas de migration SQL.

La désactivation conserve les documents et leurs échéances. La suppression d’un espace personnalisé et les réaffectations facultatives sont enregistrées ensemble avec le contrôle de révision du catalogue. Voir la règle de corbeille ci-dessous.

Le bloc historique des inscriptions et tous ses liens restent visibles lorsque l’espace standard Inscriptions est inactif. Le coupon continue de relever exclusivement des documents administratifs.

La première présentation de la modale a été refusée. La refonte sépare le bandeau, la liste et le pied fixe. Les interrupteurs en ligne préparent les changements d’état, appliqués par le bouton Enregistrer. Les lignes et les commandes gardent leur alignement en largeur réduite. La validation graphique a été effectuée manuellement en clôture.

### Compatibilité et retour arrière du lot 02

Le lecteur courant accepte les catalogues V1 à V3 sans configuration des espaces. Après le premier enregistrement, le lecteur de `ab417ab` rejette le champ `espacesLoisirs` par `CATALOGUE_INVALIDE`. La diffusion documentaire renvoie alors HTTP 503. Retirer le champ ferait perdre l’ordre et les états et pourrait rouvrir l’accès à une publication masquée. Le format reste donc intact. Le lecteur du lot 02 antérieur à la refonte graphique accepte ce même catalogue et applique ses règles de diffusion.

Pour revenir sur la présentation après un enregistrement, utiliser le build statique compatible du lot 02 antérieur à la refonte, en conservant le serveur compatible et le catalogue le plus récent.

1. Après autorisation, mettre en pause les écritures et les traitements de maintenance le temps de la bascule. Relever la révision du catalogue et conserver une copie vérifiée de l’état courant et des fichiers référencés.
2. Basculer le build servi sur l’artefact statique de repli déjà qualifié. Conserver le serveur du lot 02 et ses réglages d’accès au stockage. Le lanceur local standard recompile les sources courantes, donc la bascule doit servir l’artefact choisi sans lancer cette recompilation.
3. Vérifier la révision conservée, l’ordre des espaces, une lecture publique autorisée, le refus d’accès à un document masqué et l’accès à une modification postérieure au premier enregistrement. Reprendre les écritures après ces contrôles.
4. Pour revenir à la nouvelle présentation, basculer de nouveau le seul artefact statique et reprendre le catalogue courant. La copie de sauvegarde sert de protection en cas d’incident de données. Le retour de présentation conserve ainsi les écritures effectuées pendant le repli.

Sur catalogue jetable, le lecteur de repli a relu une modification postérieure à la configuration et a continué à refuser la diffusion masquée. Le lecteur courant a ensuite relu une modification effectuée pendant le repli. Dans Chrome, la bascule entre les deux builds statiques a conservé le même catalogue et les mêmes règles publiques. La bascule du volume persistant reste réservée à une intervention expressément autorisée.

Le worktree candidat conserve l’archive statique de repli sous `REPLI-STATIQUE-LOT02.local` (ZIP exclu de Git par la règle `*.local`). Vérifier son SHA-256 `9BE505137C961A5110F8E14421F1817058194986E3191AEA42BCFB6A862C6B00` avant de l’extraire dans un nouveau dossier. Servir ce dossier avec le backend compatible et le catalogue courant. Archiver cette copie avec les artefacts du candidat avant une mise en production. La version de secours du backend compatible avec le catalogue courant et la qualification complète du retour arrière restent à réaliser.

#### Audit transversal des parcours documentaires

Le dépôt local partage désormais la règle de préparation des visuels. L’aperçu utilise le carrousel validé pour les visuels et un lien privé pour les fichiers destinés au téléchargement. La grille d’administration dimensionne toutes ses rangées à partir de la carte la plus haute. Les 237 tests de référence, les 7 scénarios du Centre de loisirs et les 2 tests de compatibilité ont réussi localement. Ces vérifications précèdent les contrôles de clôture ci-dessous. Voir [l’audit documentaire](AUDIT-DOCUMENTAIRE-LOT02.md) pour la matrice et les limites de qualification.

Le reclassement de l’espace dynamique « Inscriptions au centre de loisirs » est réalisé sur le candidat local et testé sur catalogue jetable. Les quatre espaces standards sont les mercredis, les vacances scolaires, l’ouverture vacances scolaires et les camps. Une ancienne occurrence conserve la clé `loisirs.inscriptions`, ses rattachements, son rang et son état. Son titre et sa période de diffusion sont modifiables. Une suppression enregistrée est conservée au redémarrage. Le coupon, le dossier d’inscription, la fiche sanitaire et le règlement intérieur relèvent des documents administratifs.

Au premier enregistrement explicite de la configuration où l’ancien espace est présent, `espacesLoisirs.inscriptions` contient ses paramètres. Après suppression, la valeur `null` conserve cette décision. Le lecteur du lot 02 antérieur au reclassement refuse ce champ. Le repli graphique peut servir l’archive statique qualifiée avec le backend qui comprend le reclassement et le catalogue le plus récent. La qualification du repli complet du backend reste ouverte. Aucune intervention sur le volume persistant n’a été effectuée.

Le reclassement a été validé manuellement en clôture. L’origine du nom ou du titre UUID signalé reste à confirmer. La relecture et la reprise avec un nom absent conservent le titre et affichent « Nom original indisponible ».

#### Suppression d’un espace personnalisé et corbeille

La confirmation intégrée prépare la suppression. Le bouton Enregistrer applique l’effacement de l’espace et le traitement des documents dans une seule écriture conditionnelle du catalogue. Les documents propres à un espace supprimé et leurs versions sont placés en corbeille. Les publications cessent immédiatement d’être accessibles et les programmations concernées sont annulées. Une version ou un document déjà en corbeille conserve son échéance. Pour un document partagé, seul le rattachement à l’espace supprimé est retiré. Les emplacements historiques et les documents administratifs gardent leurs versions et leurs états. La réaffectation avant suppression est facultative.

La restauration rend les contenus disponibles sous forme de brouillon ou de version à récupérer, sans recréer l’espace. La republication exige une destination. La fenêtre de sept jours pour les versions placées en corbeille est évaluée à partir de `corbeilleLe`. Le catalogue reste V3. Les lecteurs antérieurs à ce champ ne sont pas compatibles avec les catalogues qui le contiennent. L’archive statique de repli demeure utilisable avec le backend qui comprend ce champ. Le repli complet du backend reste ouvert.

La responsable technique a validé manuellement la présentation et les dimensions des cartes, l’activation et la réorganisation, la création et la suppression des espaces, le reclassement d’Inscriptions, la suppression d’un espace occupé, le visuel de la confirmation, l’import avec le nom et le titre corrects, l’aperçu WebP et l’ajout de plusieurs documents. Le symptôme UUID n’a pas été reproduit lors du dernier essai. La couverture des annexes Word reste automatisée. Voir [le rapport d’audit](AUDIT-DOCUMENTAIRE-LOT02.md).

Le candidat reprend les deux visuels de production de `6a76baa` pour janvier 2027. Le référentiel d’initialisation reprend leurs empreintes exactes. Sur un catalogue vierge, le site affiche ces visuels historiques. Une version dynamique déjà publiée reste prioritaire et un retrait reste masqué. Avant la bascule, contrôler les deux catégories du catalogue cible. Si une version active est obsolète, publier les fichiers de janvier conformément au parcours autorisé, avec conservation des versions existantes. Aucune réinitialisation de catalogue ou écriture dans le volume persistant n’est nécessaire pour intégrer les assets.

**Qualification obligatoire avant mise en production.** Valider un backend de secours lisant le catalogue courant, notamment `espacesLoisirs`, ses paramètres `inscriptions` et la date `corbeilleLe`. Le repli graphique ne change que les fichiers statiques et a été testé en consultation avec le backend courant. Pour un repli complet, figer temporairement les écritures et les nettoyages, protéger la révision courante et ses objets, puis qualifier sur copie le lecteur de secours et la reprise de service sur cette même révision. Contrôler les retraits, programmations, échéances de corbeille, associations, fichiers, autorisations, sessions et écritures postérieures à la mise à jour. La restauration d’une ancienne copie exige de réintégrer les changements intervenus depuis cette copie et de rejouer ces contrôles avant reprise. La procédure complète reste à qualifier.

**Clôture locale du Centre de loisirs.** Les 243 tests de référence (242 cas existants et un contrôle supplémentaire des menus), les 5 scénarios navigateur avec PostgreSQL jetable, les 7 scénarios navigateur du Centre de loisirs, les 2 vérifications du site public comparé au build de `6a76baa`, le test automatisé de composition avec annexe Word, les 4 contrôles de compatibilité et le scénario du repli graphique ont réussi. Lint, build et contrôle du diff ont réussi. La qualification du retour arrière complet reste obligatoire avant mise en production. Attendre la décision de la responsable technique avant le lot suivant.

## Finalisation ergonomique de la recette Admin+ — candidat local

La règle permanente de conservation du rendu historique est inscrite dans `AGENTS.md`. Les fermetures, les visuels des espaces de loisirs et leur aperçu reprennent `PlanningCarrousel`. Les PDF simples d’inscription prolongent la liste de liens historique. Les espaces personnalisés conservent leurs contenus lors d’un masquage. L’éditeur importe le fichier avant de demander les métadonnées. Chaque nouvelle sélection propose son nom sans la dernière extension. Le titre personnalisé se conserve ensuite jusqu’au choix d’un autre fichier. Le nom original est optionnel dans les métadonnées privées du fichier. Les anciens catalogues sont lisibles avec ce candidat. Un ancien lecteur strict ne doit pas servir un catalogue déjà enrichi de ce champ. Le mécanisme ne change ni le nom physique des objets, ni les liens historiques, ni les URL publiques.

Les documents ordinaires hors emplacement historique suppriment la seconde preuve pour Admin+ et Direction. Le contrôle de session, les droits serveur, l’origine, la confirmation explicite, la version, l’audit et la purge différée restent appliqués. La création, la réémission d’invitation et la désactivation d’un compte restauration ordinaire passent par la session métier valide lorsque l’activation à huit chiffres est configurée. La création ou la modification des accès Direction, le changement de profil et la récupération d’un compte actif gardent la preuve renforcée. Une session déjà compromise pourrait sinon créer un accès de niveau Direction, attribuer ce niveau ou détourner un compte actif. La voie minimale de simplification couvre les invitations restauration. Elle ne modifie pas les droits de l’Admin+, son facteur ni ses opérations techniques.

La cloche Admin+ inclut désormais les événements métier, auparavant filtrés côté serveur. Les notifications de programmation et d’entrée en vigueur restent distinctes. Les événements bruts restent disponibles dans le journal secondaire de maintenance Admin+. Le tableau de bord omet les écritures techniques intermédiaires. Le rapport affiche séparément le site, l’API, la base de données et le stockage. Les mesures fournisseur, l’état des mises à jour et sauvegardes et l’envoi e-mail restent à qualifier.

Les empreintes de `server/auth/comptes.js` et `server/auth/documentaire.js` ont été recalculées après les essais locaux. La campagne hors réseau et les essais PostgreSQL 18 jetables confirment l’invitation ordinaire et le refus de récupération active avec une preuve ancienne dans les deux dialectes testés. Cette révision n’a pas fait l’objet d’une qualification Neon ou Blob distante. [Grille et comparaison publique](RECETTE-ADMINISTRATION-MAQUETTES.md)


## Décision validée — gestion ordinaire des comptes sans nouvelle authentification

Cette décision remplace le maintien de la preuve récente décrit dans le passage de finalisation précédent. La gestion des comptes ordinaires, Direction comprise, vérifie la session métier et les droits dans la transaction. L’ajout et le nom d’affichage utilisent leur formulaire habituel. Le changement de profil, la réinitialisation, la réémission du code, la désactivation et la réactivation utilisent la confirmation simple existante. La corbeille conserve la confirmation simple pour un document hors emplacement historique.

Une réinitialisation ou une réactivation fait repasser le compte en invitation et révoque ses sessions avant d’émettre, dans la même transaction, un code à huit chiffres valable 48 heures et à usage unique. L’activation remplace le mot de passe si le compte en avait déjà un. Le nom d’affichage ne révoque pas les sessions. Les protections de connexion, du dernier compte de secours et des opérations propres à Admin+ restent en place. Le parcours à huit chiffres utilise la clé d’activation déjà configurée dans le candidat persistant. Les anciens formats de remise restent pris en charge dans les bancs historiques pour la lecture et les scénarios antérieurs. Aucun nouveau jeton de récupération à 30 minutes n’est émis pour réinitialiser un compte actif.

La modification des empreintes du lanceur Neon B concerne `activation-code.js`, `comptes.js`, `http.js` et le scénario `parcours-auth-neon-b.mjs`, qui attend désormais le code de réinitialisation. Les protections de vérification des empreintes et de la cible de nettoyage sont conservées. Aucune campagne distante n’a été lancée sur cette révision. [Reprise de la recette des comptes](RECETTE-ADMINISTRATION-MAQUETTES.md)

## Finalisation des autres espaces de l’administration — recette locale

La présentation générale des documents administratifs, des utilisateurs, du tableau de bord Admin+, de la corbeille et des notifications a été validée manuellement avant les retouches de ce lot. Les retouches locales portent sur la visibilité du mot de passe, les couleurs et les échéances de la corbeille, ainsi que l’affichage des notifications non lues. Le tableau de bord relit le catalogue à la réactivation de l’onglet et toutes les 30 secondes tant qu’il est visible, pour faire évoluer les compteurs aux échéances. Les documents administratifs conservent leurs liens et leurs emplacements historiques. Le coupon reste indépendant des publications du Centre de loisirs.

Les lectures de notifications sont propres au compte. Elles sont prises en compte dès confirmation du serveur. La corbeille conserve sa durée de sept jours, les droits et la suppression physique asynchrone. Les règles de nettoyage des notifications et les alertes techniques de maintenance continuent de s’appliquer. La présentation de Maintenance et les politiques de conservation documentaire restent hors périmètre.

### À traiter dans le futur lot Maintenance

- Remonter les actions recommandées et retirer l’affichage du journal technique récent en préservant la journalisation.
- Répartir les quatre blocs principaux sur deux colonnes et simplifier les informations de stockage.
- Finaliser les politiques de conservation et qualifier les contrôles techniques, les sauvegardes, les mises à jour et les alertes par e-mail.

La dernière exécution fournit 245 tests de référence réussis. Les deux navigateurs ont validé les retouches de connexion, de notifications et de corbeille. Les tests PostgreSQL jetables ont réussi après préparation des fixtures propres aux parcours documentaires, comptes et activation. Les huit routes publiques, seize liens historiques et neuf PDF restent conformes à la référence locale de `6a76baa`. Voir [le rapport de recette](RECETTE-ADMINISTRATION-MAQUETTES.md#finalisation-des-autres-espaces--compte-rendu-de-recette-locale).

La qualification complète du retour arrière du backend et la vérification des menus actifs du catalogue cible restent obligatoires avant la production. La responsable technique a validé entièrement la recette manuelle de l’administration courante. La clôture locale est autorisée.

## Qualification technique locale du retour arrière du backend

La bascule a été répétée entre les modules courants et les modules archivés de `c4cc8a2` sur PostgreSQL et stockage de test jetables. Le secours en lecture seule a servi les publications et pris en compte leurs échéances. Retraits, archives, corbeille datée, brouillon récent, espaces désactivés et supprimés, comptes, révocations, lectures et incident technique sont restés cohérents. La reprise des écritures a utilisé l’état courant. Une copie logique récente a également été restaurée et comparée sur la fixture.

Les 27 contrôles ciblés du nettoyage, du Cron, de la restauration et de l’inventaire ainsi que les deux essais PostgreSQL de file technique et de notifications ont réussi. L’initialisation simulée confirme les deux visuels de `6a76baa` et les sources historiques. Le build statique est intègre et ne monte aucune Function de production.

La **qualification distante du retour complet** reste obligatoire. Monter et éprouver deux artefacts sur une Preview protégée, confirmer le gel des anciennes instances, les opérations et la restauration Neon, le stockage Blob privé, le runtime PDF Vercel et les menus du catalogue cible. Préserver les données les plus récentes. La refonte de Maintenance et les nouvelles politiques de conservation restent hors périmètre. [Procédure et preuves locales](QUALIFICATION-RETOUR-BACKEND.md).


### Dossier opérationnel des qualifications distantes

Les prévols hors réseau sont regroupés et le document fixe l’ordre des dépendances, les preuves, les points d’arrêt, les autorisations et le nettoyage ciblé. Le prévol Blob vérifie désormais les deux corpus. Le relevé Neon expurgé peut être contrôlé hors réseau. Les campagnes Neon clôturées sont exclues de la nouvelle séquence.

La Preview est à attester avant d’assembler les Functions protégées et leur secours. Le store privé et l’endpoint d’authentification doivent être approuvés indépendamment. Les écritures résiduelles des anciennes instances constituent un critère d’arrêt. La qualification PDF précède le Blob volumineux. Les deux parcours de rôles Neon et la restauration gérée peuvent partager une fenêtre sur un enfant jetable avec accords distincts. La dernière répétition valide le gel et le retour de code puis vérifie les menus actifs du catalogue cible. [Séquence opérationnelle](QUALIFICATIONS-RESTANTES.md#feuille-de-route-opérationnelle-après-les-recettes-locales).

## Préparation locale des Functions et du gel Preview

Une Function Node et une configuration réservée à une Preview protégée sont préparées. Cibles et ports restent fermés jusqu’à leur attestation. Les tests de boucle locale ont vérifié le routage, la diffusion sans Neon et l’absence de repli après retrait. Le gel PostgreSQL borne les mutations par un verrou transactionnel et l’identité du déploiement sélectionné. Sur données jetables, la fermeture, le drainage, la reprise et le refus d’un autre déploiement du même SHA ont été exercés. Le repli et la restauration logique ont été rejoués.

Avant publication d’une Preview, sceller le runtime Auth strict sur la cible attestée, qualifier le poids de la Function, vérifier les protections et l’accès aux ressources historiques et démontrer la révocation des anciennes capacités directement chez les fournisseurs. Les dépôts déjà engagés restent à réconcilier avant de reprendre les écritures. Le volume persistant, la Maintenance Admin+ et les politiques de conservation restent hors intervention. [Montage, preuves et procédures](PREPARATION-PREVIEW-VERCEL.md).

## Audit local du 20 décembre — Auth, reprise des dépôts et prévol

Le montage Preview et le gel du lot précédent sont clos au commit `02ca4ed` après réussite des 249 tests. Le nouveau lot sépare la cible du SHA attesté, exclut les PDF statiques du build connecté, prépare la connexion Auth stricte et contrôle les preuves de reprise des dépôts. Les 255 tests, le lint, le build et le banc PostgreSQL TLS jetable réussissent. [Audit d’intégration et procédures restantes](AUDIT-PREVIEW-20-DECEMBRE.md).

La Preview et ses cibles restent fermées. Il faut confirmer les dépendances du runtime et leur marge, le pooler géré, la protection des anciens déploiements, la révocation des anciennes capacités Blob et la fin des envois engagés. Aucun changement de politique documentaire. Attendre validation avant le commit des nouveaux travaux.

### Clôture du 20 décembre et préparation du package Preview

- Lot Auth/SCRAM, gel et reprise et sécurisation du build clôturé par le commit local 4c9e592876fcf25c0e0c0b0ad4927380c0180f16. Les 255 tests de référence, le lint, le build et le contrôle de l’index ont réussi sur les fichiers exacts du commit.
- Préparation suivante en attente de validation locale. Verrou du pilote strict sous Node 22, import différé, garde de vérification des versions/exports et assemblage statique Preview contrôlé. Le build statique Preview vérifié contient 54 fichiers et 22 984 751 octets, sans PDF historiques ni fuite repérée. L’archive officielle postgres@4.3.0 manque au cache npm. L’installation propre, l’inventaire réel et la taille de l’artefact complet de la Function restent à démontrer. La cible de montage reste fermée.
- Build public préservé au niveau des octets, 63 fichiers identiques au build de clôture, dont les 9 PDF historiques. Paquet PDF existant qualifié localement pour sa structure et le démarrage des outils sous Amazon Linux 2023, 271 fichiers et 49 269 775 octets décompressés. Les notices finales, l’ABI effective Vercel et les mesures de conversion restent soumises à qualification.
- La première intervention se limite à l’attestation de Vercel Preview, Neon et Blob dans les tableaux de bord. Voir le [guide opérateur](GUIDE-ATTESTATION-PREVIEW.md) et les [qualifications restantes](QUALIFICATIONS-RESTANTES.md). Aucune opération distante sans autorisation. Les décisions sur la conservation des archives et le délai éventuel de récupération restent ouvertes.
