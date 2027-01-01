# Recette locale — Maintenance Admin+

## Périmètre et état

La Maintenance Admin+ est accessible à l’Admin+ depuis l’administration existante. Les quatre indicateurs suivent les actions recommandées. Les quatre cartes consacrées aux mises à jour, sauvegardes, stockage et alertes utilisent les composants et la charte du site. L’export Markdown se trouve en bas de page. Le journal reste alimenté en arrière-plan.

La configuration des destinataires, du budget et des trois seuils est privée. La modification exige une session Admin+ fraîche, une origine valide et la révision courante. Deux modifications concurrentes aboutissent respectivement à un succès et à un conflit. Les adresses ne figurent ni dans le rapport général ni dans l’export. La jauge liée au budget compare les octets du catalogue au budget renseigné et l’affiche comme tel. La mesure physique du fournisseur est distincte.

## Réalisation locale

| Domaine | Comportement vérifié | Reste avant production |
| --- | --- | --- |
| Santé et conseils | Dédupliquer les actions par cause. Conserver des observations horodatées et exiger deux mesures espacées pour confirmer une panne ou un rétablissement. Les preuves anciennes expirent. | Attester chacune des sondes fournisseur, leur cadence et les droits. Prévoir une observation du site hébergée hors de Vercel. Disponibilité et conditions d’une offre sans surcoût à vérifier avec autorisation. |
| Mises à jour et sécurité | L’inventaire réel lit le manifeste et le verrou courant. Il affiche la version Node utilisée et conserve le relevé. Les avis ou mises à jour exigent une preuve datée et assortie à l’empreinte du verrou. | Raccorder les avis GitHub/Dependabot ou un relevé fournisseur autorisé. Vérifier la révision et la date de déploiement, les échéances de support et la fréquence opérationnelle. |
| Sauvegardes | Contrôle indépendant du catalogue et des sommes des objets, y compris les originaux et WebP des fiches masquées. La restauration logique sur PostgreSQL jetable vérifie aussi les paramètres privés et les observations. | Sélectionner une destination indépendante, ses limites et sa protection. Attester GitHub, les sauvegardes gérées Neon et les fichiers Blob sur les ressources de recette autorisées. Les dates fournisseur restent non vérifiées dans l’interface. |
| Stockage et archives | Ventilation des volumes et archives filtrables, source logique, quota et budget distingués. Le plan de nettoyage est en lecture seule. La fonction de test exige un plan en cours de validité et revérifie les marqueurs et ETags. | Qualifier le vrai quota, l’inventaire fournisseur et le résultat des suppressions. L’activation de la purge et d’un nettoyage manuel relèvera d’une autorisation distincte. |
| Alertes | Destinataires et catégories enregistrés dans PostgreSQL, réauthentification obligatoire, état de configuration et compteurs expurgés. La file technique existante a été rejouée avec le transport fictif. | Sélectionner et qualifier le transport et la cadence. Attester les rappels, le récapitulatif et les incidents de la supervision avant activation. Aucun fournisseur, compte externe ou e-mail réel ne participe à cette recette. |

La simulation de conservation propose les durées validées et limite la règle des publications expirées aux menus et plannings prévus. La durée applicable aux allergènes reste soumise à vérification réglementaire. Les documents administratifs ne font pas l’objet d’un retrait automatique au titre de cette simulation. Les durées actuellement exécutées par le moteur de nettoyage restent inchangées.

## Fichiers et dépendances

- Interface dédiée dans `src/admin/MaintenanceAdmin.jsx`, `ArchivesMaintenance.jsx`, `ParametresMaintenance.jsx`, `maintenance-admin.css` et `rapportMaintenance.js`. Les valeurs communes sont déclarées dans `shared/parametres-maintenance.js`.
- Routes et projections dans `maintenance-http.js`, `rapport-maintenance.js`, `politique-maintenance.js`, `controles-maintenance.js`, `parametres-maintenance.js`, `sauvegarde-maintenance.js`, `nettoyage-maintenance.js` et `conservation-documentaire.js` sous `server/documents`. Le montage partagé prend en charge les routes sans dupliquer l’authentification et le gel.
- La migration `db/migrations/008_parametres_maintenance.sql` crée deux tables dans `app_auth`, accorde des privilèges limités au rôle du service et utilise le journal existant. Les empreintes du lanceur historique ont été revérifiées. Celle de `server/auth/documentaire.js` a été actualisée en raison de la vérification de fraîcheur Admin+ dans ce contexte.
- Aucun ajout de dépendance. L’archive officielle `postgres@4.3.0` reste absente du cache. Les tests locaux ne qualifient ni l’installation propre de la Function ni son artefact serveur complet.

## Vérifications et captures

- Tests navigateur Maintenance sur Chrome et Firefox à 1440, 768, 390 et 320 px. Les parcours vérifient l’ordre et la grille des vues, les détails, l’export expurgé, la fermeture clavier, le clic extérieur, la conservation de la saisie lors du refus d’abandon, la configuration et la réauthentification. Les résultats d’API injectés dans ces tests isolent l’interface. La campagne PostgreSQL couvre le serveur et les données de bout en bout.
- [Page complète Chrome](</C:/Users/Elden/AppData/Local/Temp/fr-captures-maintenance-admin-plus-4b0765ca2ed34d5ab22526de36fc58f8/chrome-maintenance-page-complete.png>) · [Page Firefox à 390 px](</C:/Users/Elden/AppData/Local/Temp/fr-captures-maintenance-admin-plus-4b0765ca2ed34d5ab22526de36fc58f8/firefox-maintenance-390.png>) · [Modale d’alertes Firefox](</C:/Users/Elden/AppData/Local/Temp/fr-captures-maintenance-admin-plus-4b0765ca2ed34d5ab22526de36fc58f8/firefox-maintenance-alertes-390.png>) · [Inventaire Chrome](</C:/Users/Elden/AppData/Local/Temp/fr-captures-maintenance-admin-plus-4b0765ca2ed34d5ab22526de36fc58f8/chrome-maintenance-inventaire-390.png>).
- La [qualification transversale](RAPPORT-INTEGRATION-MAINTENANCE-EQUIPE.md) détaille les assertions du banc jetable, la copie logique, les autorisations et le secours. Le [relevé de l’interface](</C:/Users/Elden/AppData/Local/Temp/fr-releve-interface-maintenance-admin-plus.md>) contient les commandes de recette et les tentatives.

## Recette manuelle proposée

Après autorisation d’installer la migration locale, suivre [la procédure de reprise](DEMARRER-RECETTE-LOCALE.md#reprise-des-lots-équipe-et-maintenance-sur-une-base-déjà-créée).

1. Ouvrir Maintenance en Admin+. Vérifier l’ordre des blocs, la date du relevé, les tailles de la grille et la navigation clavier à 1440 et 390 px. Confirmer l’absence de l’ancien journal dans la page.
2. Actualiser le rapport, vérifier les services et l’inventaire des versions. Distinguer une source non vérifiée d’un résultat négatif. Vérifier que les statuts externes et la sauvegarde fournisseur restent non confirmés.
3. Vérifier le volume des portraits avant et après ajout d’une photo d’essai, la ventilation de l’inventaire et les filtres d’archives. L’inventaire ne doit retirer aucun objet.
4. Enregistrer un budget et des catégories d’alerte pour une adresse de test. Vérifier le TOTP lorsque la session est ancienne, la persistance après actualisation et la protection d’une saisie modifiée. Le transport est indisponible.
5. Exporter le Markdown et vérifier les valeurs et dates affichées ainsi que l’absence d’adresses, secrets et données d’utilisateur. Tester que Direction et Responsable restauration ne voient pas la page et qu’un accès direct est refusé.

## Activation dans la recette persistante autorisée

Une deuxième sauvegarde de 83 146 634 octets a été relue intégralement avec pg_restore avant application de la migration 008. Son SHA-256 est `a6c9da5406dba5868a910ae2d721cf93d424fcae1d447ae04148e5b04ca94aa9`. La migration a créé les deux tables privées attendues et les droits ont été vérifiés. Le rôle service lit les paramètres et peut modifier les colonnes prévues, sans droit de suppression, et le rôle de préparation ne peut pas les lire. Aucune autre migration n’a été appliquée.

Le candidat répond sur [la recette locale](http://127.0.0.1:4188/). Les accès anonymes au rapport et aux paramètres répondent 403. Les parcours authentifiés ont été couverts sur PostgreSQL jetable et par les scénarios Chrome et Firefox. La prochaine étape est la recette manuelle dans le candidat persistant. Les sauvegardes opérateur restent privées et distinctes d’une sauvegarde fournisseur. L’envoi réel, les contrôles fournisseurs et le nettoyage actif restent soumis à qualification et à autorisation.
