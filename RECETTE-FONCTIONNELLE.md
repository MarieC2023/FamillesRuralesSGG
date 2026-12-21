# Suivi des validations fonctionnelles

La responsable a confirmé que la recette fonctionnelle locale est entièrement validée, y compris le dernier ajustement des fiches de l’équipe salariée. Le [rapport de basculement](RAPPORT-BASCULE-EQUIPE-ERGONOMIE.md) identifie le candidat en service et le [rapport directeur](FINALISATION.md) porte les qualifications techniques encore ouvertes. Le tableau ci-dessous conserve le plan et ses statuts historiques. Pour les évolutions futures, consigner la date, la preuve textuelle et le résultat de chaque contrôle touché.

La recette complète se fait d’abord avec Admin+. Les comptes Direction et Responsable restauration servent ensuite à vérifier les permissions effectives dans le même environnement. Les trois sessions utilisent des comptes distincts et les mêmes données persistantes. Une réinitialisation de la recette exige une demande explicite.

La qualification technique Neon A est close le 13 décembre 2026. Les deux transports ont prouvé la connexion stricte, l’annulation de la transaction et l’absence des fixtures couvertes. Sur Neon B, les migrations 001 à 007, le pooler, Better Auth et la persistance des préparations et alertes sont acquis. Les deux DDL Admin+ et journal sont installés avec matrices confirmées sur Neon B. Les essais fonctionnels Admin+ et journal, la restauration gérée, Blob volumineux et la Preview du moteur PDF restent ouverts. Le [candidat persistant local et les fenêtres restantes](QUALIFICATIONS-RESTANTES.md) documentent la preuve commune aux trois profils. La revue manuelle peut commencer avec Admin+ sur la base locale commune, puis se poursuivre avec Direction et Responsable restauration. [Preuves Neon A](RECETTE-NEON-SOCLES.md#clôture-du-palier-a--13-décembre-2026)

Pour chaque vue, ajouter le SHA du candidat, la date, la décision de la responsable, les critères vérifiés, les captures de référence, les tests et les limites acceptées. Conserver les notes d’écart entre les validations. Lorsqu’un composant commun change, indiquer les vues touchées et rejouer les contrôles des vues déjà validées avant de soumettre la correction.

| Ordre | Vue | Critère principal | Décision manuelle |
| ---: | --- | --- | --- |
| 1 | Connexion et compte | Connexion par identifiant, TOTP Admin+, expiration et reprise d’une action | À recetter |
| 2 | Structure de l’administration | Navigation, clavier, responsive et zoom réel à 200 % | À recetter |
| 3 | Tableau de bord | Compteurs, filtres, regroupements et accès rapides | À recetter |
| 4 | Restaurant scolaire | Remplacement du menu et des allergènes, projection des états, fermetures | À recetter |
| 5 | Centre de loisirs | Emplacements métier, ordre des pages, carrousels et agrandissement | À recetter |
| 6 | Documents administratifs | Quatre blocs, titre publié, source partagée, coupon temporaire PDF ou DOCX | À recetter |
| 7 | Éditeur commun | Brouillon, aperçu public, programmation en heure de Paris et expiration | À recetter |
| 8 | Corbeille | Restauration et disparition après suppression logique confirmée | À recetter |
| 9 | Utilisateurs | Invitation, désactivation, périmètre et confirmation ciblée | À recetter |
| 10 | Notifications | Événements réels, lien ouvrable et compteur après lecture | À recetter |
| 11 | Maintenance Admin+ | État, gravité et action proposée avec preuves disponibles | À recetter |
| 12 | Direction | Gestion de la structure et refus des fonctions techniques réservées | À recetter |
| 13 | Responsable restauration | Lecture, édition et refus hors catégories de restauration | À recetter |
| 14 | Site public global | Huit routes, visuels, seize liens, neuf PDF et remplacements volontaires | À recetter |

Exécuter séparément la conservation des contenus historiques sur un état initial et la propagation des changements volontaires. Comparer les documents historiques octet pour octet. Après une publication, contrôler le titre et le fichier de la version en cours, puis leur restauration. Un brouillon doit rester privé et un remplacement programmé doit prendre effet à son instant prévu.
