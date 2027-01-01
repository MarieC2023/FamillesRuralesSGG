# Référentiel en vigueur de l’administration

Décisions validées le 12 décembre 2026. Pour développer ou recetter l’administration, appliquer ce référentiel, puis les spécifications d’écran et les propositions d’implémentation liées. Les anciennes règles conservées dans les documents datés retracent les décisions antérieures. La [ROADMAP](ROADMAP.md) porte les lots et le point de reprise.

| Domaine | Règle applicable |
| --- | --- |
| Accès | Trois profils prédéfinis et nominatifs. MANAGER gère exclusivement menus, allergènes et fermetures scolaires. ADMIN gère tous les documents et comptes MANAGER. ADMIN+ gère aussi comptes ADMIN et exploitation, avec TOTP et secours hors HTTP. L’accès métier est vérifié côté serveur, y compris agrégats, routes directes et opérations groupées. |
| Documents et rubriques | Conserver les catégories historiques pour la lecture et les neuf URL administratives. Autoriser des rubriques de loisirs dynamiques et saisonnières, ainsi que plusieurs associations à des blocs publics expressément autorisés. Masquer un bloc sans contenu publiable. Une suppression de référence n’efface jamais un fichier encore utilisé. |
| Formats et limites | PDF, JPEG (.jpg/.jpeg), PNG, WebP et DOCX selon catégorie et contrôle réel. Le dépôt par serveur et la lecture privée par plage sont bornés dans le code à 4 000 000 octets, et le profil image local à 24 mégapixels. Les autorisations de dépôt direct plafonnées à dix minutes et la limite technique de 60 Mo sont à qualifier par format, cumul et environnement. Elles ne valent pas une taille maximale garantie en recette ou en production. |
| Rendu | Séparer l’ordre des rubriques, celui des publications et celui des pages ou pièces. Page affichée et miniature suivent la sélection ordonnée. L’original PDF reste intact. Le téléchargement de l’original, s’il est autorisé, restitue exactement le fichier reçu. Aperçus privés, conversion WebP par preuve de correspondance et conservation des références sans duplication inutile. Aucun nouvel assemblage PDF pour l’ordre d’affichage. |
| Publication | Distinguer brouillon, en cours, programmée, expirée, retirée et corbeille. La visibilité respecte les dates avant le classement manuel. Dates saisies en Europe/Paris et stockées en UTC. Une modification préparatoire ne retire pas la version publique. |
| Ancienne version | Pendant sept jours à partir de la prise d’effet du remplacement. Pour un remplacement programmé, la borne est la date de prise d’effet, même si la maintenance traite le catalogue plus tard. Ancienne version privée, accessible aux habilités, récupération en brouillon avec pièces et ordre, puis publication explicite. Journaliser les deux actions, conserver plusieurs versions encore dans leur délai, protéger leurs références et libérer celles devenues inutiles à l’échéance. |
| Temporaire | Fin de visibilité à la date de fin. Éligibilité à la corbeille trente jours calendaires plus tard, en Europe/Paris. Convention validée : préserver l’heure locale, décaler de la durée du saut si cette heure n’existe pas et prendre la seconde occurrence lors d’un chevauchement. Le traitement effectif lance le délai de sept jours de corbeille. Une restauration expirée permet de reprendre en brouillon avant republication explicite. |
| Permanent | Aucun nettoyage automatique lié au rappel de validité. Confirmation après douze mois, avec date de vérification distincte du remplacement du fichier et préservation de ses liens. Le calcul civil utilise la convention Europe/Paris ci-dessus et retient le dernier jour de février si l’anniversaire du 29 février est absent. |
| Corbeille et purge | Sept jours à partir du placement effectif. Restauration dans le périmètre, refus après l’échéance. Suppression anticipée métier uniquement pour ADMIN/ADMIN+, avec confirmation, contrôle des références et journal. La relance technique ADMIN+ reste une opération distincte. Purge bornée par références, marqueurs, ETag et reprise idempotente. |
| Journal et stockage | Cinq activités métier pour ADMIN et ADMIN+ ; vue complète paginée ADMIN+, rétention métier de trois mois. Distinguer poids logique, octets uniques observés, récupérables et libérés, ainsi que les quotas fournisseur. Visibilité selon le rôle, état inconnu explicite, seuils 70/85/95/100 et marge cible 30 %. |
| Autonomie | Surveiller hors du site sa disponibilité, confirmer les alertes et leur résolution, publier un bilan périodique. E-mails techniques obligatoires avant livraison, récupération des comptes sans SMTP et rappels fonctionnels par e-mail toujours reportés. Copies techniques chiffrées au plus 30 jours, reprise hors interface, guides vérifiables et transmission sans assistant IA. |

## Application et anciennes règles

- Le préfixe générique `restauration.` n’accorde plus de droit à MANAGER. Les autres catégories restent lisibles selon leur audience publique et administrables par la direction.
- Le stockage de la version remplacée pendant sept jours est validé. La préservation ne dépend ni de la date de dépôt ni de l’heure de passage de la purge.
- Trente jours Europe/Paris remplacent toute interprétation en 720 heures. Le délai de corbeille court depuis le placement réalisé, indépendamment de la date d’éligibilité.
- Les restrictions initiales limitant toute suppression anticipée à une purge technique, et le report de toutes les notifications par e-mail, sont supersédés par la distinction métier/technique ci-dessus.
- Les trois ordres sont des ordres d’affichage. Les pièces ne sont pas réécrites pour réaliser ce classement.

## Statut et portes

Les décisions fonctionnelles ci-dessus sont validées. Les mécanismes de schéma, de rendu fiable et de reprise sont documentés dans la [conception technique](CONCEPTION-TECHNIQUE.md). Les écrans, critères et niveaux de preuve sont dans la [recette](RECETTE-LOT-02.md#consolidation-des-écrans-et-recette). Le site public déployé reste statique. Le socle V1/V2, l’authentification, les tests locaux et le candidat graphique ne préjugent pas de la recette connectée. Le palier A Neon, le palier B, la Preview Blob, l’activation distante et la direction graphique sont des validations séparées.

## Administration et preuve de recette

La connexion s’ouvre depuis « Connexion », après « Contact » dans le Header public. La fermeture conserve la page et la position. La connexion confirmée par le serveur ouvre l’espace du rôle. Le départ volontaire de l’administration vers le site peut conserver la session. La déconnexion ramène au site public. Le logo transparent et le bandeau bleu « Espace de gestion » sont retenus, avec menu fixe sur ordinateur, commande d’ouverture sur écran étroit et fermeture clavier. La recette graphique vérifie Chrome et Firefox à 100 % et 200 % et les largeurs de référence. Les tests locaux sur doubles et l’accord graphique ne remplacent pas la recette fournisseur.

## Identité commune et parcours d’administration

L’administration réutilise la charte du site, ses composants et ses variables CSS. Les interfaces de gestion utilisent des surfaces issues de cette charte sans fond blanc pur. Les fichiers importés sont présentés avec leurs couleurs d’origine. Les titres, actions, états actifs, contrastes et focus restent lisibles sur chaque format.

Les documents s’ouvrent depuis une liste filtrable. L’ajout, la modification et le classement s’activent à la demande. La corbeille a son écran dédié, limité à la récupération et à la suppression autorisées. La suppression anticipée requiert une confirmation et une session récente vérifiée côté serveur. Les utilisateurs sont affichés avant le formulaire d’invitation, qui s’ouvre sur demande.

Le titre sert de libellé accessible par défaut. Les alternatives spécifiques existantes sont conservées. Les tableaux d’allergènes et les documents convertis en images peuvent nécessiter une restitution structurée distincte. Un titre seul ne transmet pas les cellules d’un tableau. Les trois catégories de restauration de la V1 sont Menus, Allergènes et Fermetures. Les catégories historiques restent dans le catalogue. Leur éventuelle migration relève d’un passage explicite et tracé.
