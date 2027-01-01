# Recette manuelle locale commune

Utiliser le seul worktree `D:\Marie\FamillesRurales-candidat-consolide` sur `feature/candidat-consolide-local`. Docker Desktop doit être ouvert. Le candidat utilise l’image PostgreSQL 18 déjà en cache et le volume dédié `fr-candidat-commun-pg18`. Il vérifie l’identité du conteneur avant tout redémarrage. La base et le serveur écoutent uniquement sur `127.0.0.1`.

## Démarrer depuis CMD

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-candidat-consolide\scripts\recette\lancer-candidat-persistant.ps1"
```

Attendre `CANDIDAT PRET http://127.0.0.1:4188`. Laisser le terminal ouvert. Ouvrir [l’accueil local](http://127.0.0.1:4188/) et utiliser **Connexion** dans le bandeau. Une session établie ouvre [l’administration](http://127.0.0.1:4188/administration). L’activation d’un compte invité utilise le lien issu de l’application avec sa référence. Utiliser trois profils de navigateur si les trois sessions doivent rester ouvertes simultanément.

Les comptes sont exclusivement synthétiques. Le mot de passe initial des trois comptes est `Mot de passe fictif du lot 04`.

| Ordre | Profil | Identifiant |
| --- | --- | --- |
| 1 | Admin+ | `fixture_admin_plus` |
| 2 | Direction | `fixture_direction` |
| 3 | Responsable restauration | `fixture_restauration` |

### Première connexion Admin+

1. Confirmer le même mot de passe, puis sélectionner **Configurer la double authentification**.
2. Scanner le QR avec une application d’authentification, sous un nom distinct tel que « Familles Rurales — recette locale ». Choisir le mode basé sur le temps si l’application le demande. Le panneau **Impossible de scanner le QR code ?** donne accès à la clé manuelle et à sa copie volontaire.
3. Saisir le code à six chiffres. Après sa validation, conserver les codes de récupération de recette séparément, puis ouvrir le tableau de bord.

Si une configuration a été interrompue avant validation, fermer la modale et cliquer de nouveau sur **Connexion**. Confirmer le mot de passe, scanner le nouveau QR et retirer l’ancienne entrée provisoire du téléphone si elle avait été ajoutée. Une configuration déjà confirmée est conservée. Les accès suivants demandent directement le code à six chiffres. Les paramètres locaux de chiffrement et le facteur confirmé persistent dans le volume.

Éviter toute capture montrant le QR, la clé ou les codes de récupération.

### Activation Direction et Responsable restauration

Ouvrir le lien d’invitation, saisir le code à huit chiffres remis par l’administration et choisir un mot de passe personnel. Le code expire après 48 heures ou après la première activation, et une nouvelle invitation remplace la précédente. Le formulaire ouvre l’administration selon les droits du compte dès que la connexion est confirmée. Si seule l’activation a abouti, utiliser **Retour au site pour vous connecter**, puis **Connexion** avec l’identifiant remis. Les connexions suivantes utilisent l’identifiant et le mot de passe.

## Arrêter et reprendre

Dans le terminal du candidat, appuyer sur **Ctrl+C** pour arrêter le serveur HTTP. Pour arrêter aussi la base locale, exécuter ensuite dans CMD la commande suivante.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-candidat-consolide\scripts\recette\lancer-candidat-persistant.ps1" -Arreter
```

Relancer la commande de démarrage pour reprendre les mêmes comptes, invitations, brouillons, fichiers, publications et éléments de corbeille. L’application sert un instantané statique local pour rester stable pendant les builds de qualification. Le démarrage réutilise le volume et ne rejoue pas les migrations lorsque le conteneur dédié existe. Si la page est déjà servie par le terminal officiel, utiliser ce terminal. Le lanceur refuse de recompiler ou d’arrêter la base tant que le port Web est occupé. Un volume préexistant sans conteneur correspondant ou une initialisation incomplète provoque un arrêt. Relever le statut du lanceur pour permettre une reprise en conservant le volume. La persistance locale n’équivaut pas à une sauvegarde externe.

## Ce qui peut être testé

| Disponible localement | Portée et limites |
| --- | --- |
| Better Auth, TOTP, invitations 48 h et à usage unique, réauthentification, révocation, permissions | PostgreSQL 18 et comptes fictifs, avec le vrai moteur d’authentification. Aucun accès Neon. |
| Catalogue documentaire, octets, historique, publication immédiate ou programmée, expiration et corbeille | Base et catalogue communs aux trois profils, écritures conditionnelles et lecture à l’origine du stockage local. Les neuf PDF historiques sont initialisés à partir de `public/docs`. Les anciens visuels proviennent des ressources originales du site. |
| Import PDF et images, composition multipage, ordre et annexes PDF ou DOCX | Disponible lorsque le terminal indique `CANDIDAT COMPOSITION VALIDATEURS_LOCAUX`. Utilise QPDF et le moteur PDF Windows déjà qualifiés ainsi que sharp dans le prototype existant. Si les outils sont absents, le candidat ne propose que le validateur de la fixture PDF. |
| Journal des comptes et notifications métier | Les événements de comptes proviennent du registre PostgreSQL local. Le lecteur de qualification est local. Les contrôles Neon B sur le lecteur dédié, la restauration et les accès opérateur restent à réaliser. |
| Maintenance Admin+ | Rafraîchissement, export expurgé, répartition des octets connus et marqueurs de nettoyage. L’API locale peut attester sa réponse. Les états des fournisseurs, leurs quotas, sauvegardes et mesures physiques restent non vérifiés. |

Le stockage PostgreSQL des octets remplace Blob dans ce banc. Les dépôts directs Blob et leurs callbacks, le Cron fournisseur, la restauration gérée, les sondes externes, les alertes par courriel et la relance manuelle technique ne sont pas raccordés. Aucun courriel réel n’est envoyé. Le bouton de purge des documents de la corbeille, dans les droits existants, reste distinct de la relance technique.

Commencer par le tableau de bord Admin+, la connexion et les droits. Suivre ensuite la grille par vue et répéter les scénarios utiles avec Direction et Responsable restauration. [Références et captures](RECETTE-ADMINISTRATION-MAQUETTES.md)

## Reprise des lots Équipe et Maintenance sur une base déjà créée

Un retour `503 EQUIPE_NON_INITIALISEE` sur `/api/documents/equipe` indique que le catalogue de cette recette n'a pas reçu les huit fiches historiques. Le lanceur ordinaire ne transforme pas le catalogue existant. L'équipe n'exige aucune migration SQL. La Maintenance utilise pour sa configuration privée la migration additive 008, distincte de l'initialisation des portraits.

Toute écriture sur le volume persistant exige une autorisation séparée. Après accord, garder Docker Desktop ouvert, fermer le serveur HTTP par Ctrl+C et conserver le conteneur et le volume actuels. Utiliser uniquement le worktree candidat. Une copie logique privée contrôlée du catalogue et des objets est recommandée avant intervention. Ne pas publier de copie ni les informations de connexion.

1. Initialisation de l'équipe existante, depuis CMD.

   ```bat
   powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-candidat-consolide\scripts\recette\lancer-candidat-persistant.ps1" -InitialiserEquipe
   ```

   Attendre `EQUIPE_HISTORIQUE_INITIALISEE` ou `EQUIPE_DEJA_INITIALISEE`. Les fiches historiques sont successivement chargées dans le catalogue connu, avec leurs originaux privés et leur version WebP. La diffusion s'ouvre après contrôle du lot complet. Une relance conserve les modifications, masquages et suppressions postérieurs. Arrêter si le conteneur, le volume, le port, la version de données ou les outils d'images ne correspondent pas aux attentes.

2. Installer la migration Maintenance, si cette action a également été autorisée.

   ```bat
   powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-candidat-consolide\scripts\recette\lancer-candidat-persistant.ps1" -InstallerMaintenance
   ```

   Attendre `MAINTENANCE_MIGRATION_APPLIQUEE` ou `MAINTENANCE_MIGRATION_DEJA_APPLIQUEE`. Un schéma partiel déclenche un arrêt. Les tables existantes de comptes, sessions, journal et catalogue restent en place.

3. Relancer le candidat avec sa commande habituelle, puis vérifier `CANDIDAT PORTRAITS OPTIMISEUR_LOCAL`. Ouvrir la page publique et l'espace Équipe salariée avec Admin+ et Direction. Contrôler les huit fiches, leurs photos et l'ordre, ainsi que l'absence de réapparition des retraits après rechargement. Réaliser séparément la recette Maintenance. L'environnement local ne déclare aucun fournisseur externe, e-mail ou nouvelle purge actifs.
