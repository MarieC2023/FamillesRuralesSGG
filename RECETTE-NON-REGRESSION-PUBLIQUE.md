# Référence publique et recette locale

Référence `main` `e81cfd707bda338e72d7347def6049582be23fc6`, extraite avec `git archive` et construite localement, sans déplacement de branche. Le build de référence transforme 186 modules. Conserver cette révision et les captures de référence. Les captures Chrome sur ce poste se trouvent dans `D:/Marie/FamillesRurales-reprise-locale/validation-publique-e81cfd7`.

Le restaurant scolaire utilise `menu.webp` et `allergenes.webp`. L’accueil de loisirs utilise `merc1.webp`, `merc2.webp`, `date.webp`, `vac1.webp`, `vac2.webp` et `vac3.webp`. Les cinq blocs affichent les vrais composants `PlanningCarrousel`. Les fermetures et les camps n’ont pas d’emplacement actif indépendant dans la révision de référence. Leur intégration visuelle demande un choix éditorial distinct.

## PDF historiques

| Fichier | Octets | Pages | SHA-256 |
| --- | ---: | ---: | --- |
| BulletinInscriptionCantine.pdf | 237163 | 1 | `b66e9d89b4c8c58a92955cf7604a39c2a0dbd13c9ea778cc34ac9f77798140af` |
| CouponInscription.pdf | 188746 | 1 | `747ad8430f5922125f32c886b243470a449faeb15d4c50fcb8e909100f24cbb8` |
| DossierInscription.pdf | 221569 | 2 | `850cad8a37db80507cdf1eab2dccc718e07b5a394c23957ca470625b17e74971` |
| DroitALimage.pdf | 712230 | 1 | `e527ee1055a10f26982f71ff965a4db742b4866fe38c483140dbfa82739dac97` |
| FicheSanitaire.pdf | 277282 | 1 | `5dadb4a88235d548b5be7df249ea52f463c05d91fce8c81336b2ac58caf1a3c9` |
| FormulaireAdhesionFamillesRurales.pdf | 308213 | 1 | `fb86b77e8b7676e865c5b2b75bd64b1e66839b7c9bf0e4824ee175c67ad190e3` |
| RegleDeVie.pdf | 857878 | 1 | `25dfd1ccc2ab8162d2cd2694d0f6a0942421805b876aac8f002a9f12f6385d3f` |
| ReglementInterieur.pdf | 1096800 | 2 | `2ea2544a747f18470e097e2e6a9de2d96dc3b9a0aa785676e2f77e84eec578f1` |
| ReglementInterieurCentre.pdf | 548524 | 7 | `76eff22b9bc349affec55fd6b43dfb3fd34448a0c69c9d323e7d3b0c3719ac56` |

QPDF a vérifié la structure des neuf fichiers. Le candidat de recette utilise les octets historiques pour tous les alias au démarrage. Les fixtures synthétiques sont réservées aux bancs automatisés. Les deux règlements de l’accueil de loisirs et du périscolaire utilisent le même fichier et le même alias documentaire.

| Page | Libellé de la référence | Fichier |
| --- | --- | --- |
| Accueil | Dossier d’inscription | DossierInscription.pdf |
| Accueil | Fiche sanitaire | FicheSanitaire.pdf |
| Accueil | Bulletin d’inscription cantine | BulletinInscriptionCantine.pdf |
| Accueil | Règlement intérieur | ReglementInterieur.pdf |
| Accueil de loisirs | 👉 Coupon d'inscription pour les Vacances de la Toussaint 📝 | CouponInscription.pdf |
| Accueil de loisirs | Dossier d’inscription | DossierInscription.pdf |
| Accueil de loisirs | Fiche sanitaire | FicheSanitaire.pdf |
| Accueil de loisirs | Règlement intérieur de l'accueil de loisirs | ReglementInterieurCentre.pdf |
| Périscolaire | Dossier d’inscription | DossierInscription.pdf |
| Périscolaire | Fiche sanitaire | FicheSanitaire.pdf |
| Périscolaire | Règlement intérieur de l'accueil périscolaire | ReglementInterieurCentre.pdf |
| Restaurant scolaire | Formulaire d'adhésion à l'association Familles Rurales | FormulaireAdhesionFamillesRurales.pdf |
| Restaurant scolaire | Bulletin d’inscription cantine | BulletinInscriptionCantine.pdf |
| Restaurant scolaire | Règlement intérieur | ReglementInterieur.pdf |
| Restaurant scolaire | Règles de vie | RegleDeVie.pdf |
| Restaurant scolaire | Droit à l'image | DroitALimage.pdf |

## Vérification récurrente

Construire la référence et le candidat dans deux dossiers distincts. Lancer `node --test tests/integration/verification-reference-publique.mjs` en configurant `FR_REFERENCE_PUBLIQUE` avec le `dist` de la référence, `FR_HARNAIS_CHROME` avec le harnais CDP local, `FR_CHROME_LOCAL` avec Chrome et `FR_CAPTURES_LOCALES` avec la destination. Faire un passage pour ordinateur, un avec `FR_VUE_TABLETTE=1` et un avec `FR_VUE_MOBILE=1`. Réserver `FR_TELECHARGEMENTS` à un dossier neuf sur le passage ordinateur. Le navigateur compare textes, titres, liens, navigation, images intrinsèques et interactions d’agrandissement. Il télécharge les fichiers via les liens et contrôle leur nom et leurs octets par rapport à la référence. Comparer les captures et vérifier manuellement Firefox, le zoom réel et la lecture des PDF.

Le tableau public utilise une projection par catégorie visuelle. Un ancien visuel reste visible jusqu’à un remplacement admissible. Une panne du catalogue et un retrait volontaire sont distincts. Après la première activation, le champ V3 optionnel `visuelsPublics` conserve cette décision à travers les purges. Avant toute activation distante, qualifier un point de secours en lecture seule qui lit cette variante V3. Les anciens lecteurs V3 peuvent refuser un catalogue contenant ce champ.

Lors de la bascule, vérifier que les neuf documents administratifs existants et tous les autres documents migrés sont disponibles et validés, avant le retrait effectif des accès statiques. Conserver les protections des alias dynamiques et les critères de mise en production liés à GitHub Pages et au dépôt public.

## Résultats locaux du 12 décembre 2026

Les 152 tests automatisés passent, dont les 150 contrôles précédemment validés. ESLint, Vite et le contrôle du build passent. Chrome a comparé huit routes à trois largeurs, vérifié l’agrandissement et téléchargé les 16 liens historiques depuis le candidat. Les 16 téléchargements étaient identiques aux originaux. L’actualisation depuis le bloc Périscolaire a servi les nouveaux octets sur les trois pages. Le test HTTP a vérifié la confidentialité de l’aperçu, l’absence de déplacement par l’API, les autres alias et la récupération de la version commune. Chrome a aussi vérifié le remplacement du menu par un WebP et sa disparition au retrait. Firefox a chargé les carrousels sur les deux pages concernées et ouvert leurs agrandissements. La campagne Firefox complète, le zoom réel à 200 % et la lecture visuelle de chacun des neuf PDF restent à vérifier.

Le test de gestion des comptes maintient la session active, vieillit sa preuve et obtient 403 pour l’invitation, l’émission d’un code et la désactivation. Avec la preuve fraîche, ces actions aboutissent. Les règles de rôle et de fraîcheur sont conservées. Le refus documentaire de suppression définitive avec une preuve ancienne reste couvert par les tests de liaison de session. Les motifs de l’essai manuel passé et le diagnostic côté serveur restent à confirmer.

## Vérification après clôture de Neon A

Chrome a comparé le build du worktree de qualification à la référence `e81cfd7` sur ordinateur, tablette et mobile. Les huit routes, les visuels et les agrandissements attendus passent aux trois largeurs. Les seize téléchargements historiques sont identiques aux originaux. Les trois téléchargements du document partagé actualisé ont également passé. Le vérificateur de build confirme les neuf PDF statiques à l’identique, la suppression des sondes et l’absence de repli SPA des API.

## Rejeu du 13 décembre 2026

Le worktree isolé `FamillesRurales-documents-locaux` a été comparé à la même référence publique. Chrome a rejoué les huit routes aux trois largeurs, les 16 téléchargements d’origine et la propagation de la mise à jour du Périscolaire. Firefox a chargé les huit routes et vérifié les deux agrandissements et, avec des hôtes temporaires distincts, les sessions Direction et Responsable restauration ainsi que le refus d’accès de ce dernier à l’API des comptes.

Un profil Firefox jetable a appliqué le zoom par son API native d’onglet. La largeur CSS a été divisée par deux, sans débordement horizontal du restaurant scolaire, et le carrousel est resté agrandissable. Le passage à 200 % est ciblé sur cette page, avec une capture dans `D:/Marie/FamillesRurales-reprise-locale/validation-publique-1213`.

## Recette personnelle

Le lanceur préserve les fichiers historiques et utilise les validateurs réels locaux. Les données d’administration sont fictives. Les opérations restent en mémoire et sont perdues au redémarrage. Vérifier depuis Périscolaire le dossier d’inscription, puis sa prévisualisation privée, sa publication, les trois téléchargements et la récupération de la version précédente. Utiliser uniquement des fichiers adaptés à la recette. Vérifier la connexion dans la même fenêtre. Pour les opérations sensibles, se reconnecter juste avant l’essai. Le banc local impose une preuve récente de 60 secondes pour les mutations de comptes et la suppression définitive, distincte de l’expiration de la session.

Le PDF de menu signalé a été accepté par les validateurs réels et déposé sur un hôte personnel isolé sans date de publication. Le banc automatisé de démonstration a reproduit `TYPE_FICHIER_INVALIDE` avec ce même PDF, car son validateur synthétique n’accepte que le PDF de fixture. L’hôte de l’essai manuel initial reste à confirmer. Un PDF seul demeure téléchargeable dans le parcours documentaire et sa prévisualisation est privée. Le remplacement d’un visuel historique demande une image ou des pages WebP validées.

Les fonctions de retrait et corbeille sont masquées dans l’éditeur d’un emplacement administratif fixe. La suppression des documents historiques via les autres parcours et la politique d’expiration de ces emplacements restent à arbitrer avant activation distante. Ne pas reprendre les recettes connectées sans validation du candidat et autorisation distincte.
