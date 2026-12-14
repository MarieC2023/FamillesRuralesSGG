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

Au premier accès Admin+, renseigner à nouveau le mot de passe quand le formulaire de configuration du second facteur l’affiche. Ajouter manuellement la clé affichée dans une application TOTP, sous un nom distinct tel que « Familles Rurales — recette locale », puis saisir le code à six chiffres. Choisir le mode TOTP basé sur le temps. Conserver les codes de récupération de recette séparément. Éviter les captures et rapports contenant la clé ou les codes. Cette clé synthétique reste valable au redémarrage, car les paramètres locaux de chiffrement et la configuration TOTP restent dans le volume. Une modification de compte effectuée pendant la recette est conservée.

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
