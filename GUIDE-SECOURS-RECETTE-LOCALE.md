# Secours public de la recette locale

En cas d’indisponibilité des fonctions de gestion, le candidat peut servir le catalogue courant et les derniers contenus effectivement publiés en lecture seule. La reprise utilise le même routeur et le même catalogue JSON. Elle ne requiert ni conversion ni migration SQL.

## Conditions d’activation

- Confirmer l’identité du conteneur PostgreSQL existant, du volume `fr-candidat-commun-pg18` et du worktree de recette validé.
- Arrêter proprement le serveur principal avec Ctrl+C dans sa console. Attendre la fin de ses requêtes et vérifier que le port 4188 est libre. Laisser PostgreSQL actif.
- Lancer une instance unique. Ne pas utiliser un ancien lecteur du catalogue. Ce mécanisme fonctionne tant que le serveur local, PostgreSQL et les fichiers existants restent disponibles.
- Conserver les données et le matériel de preuve. Le secours conserve les brouillons sans les publier et ne déclenche aucune initialisation.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-equipe-ergonomie-isolee\scripts\recette\lancer-candidat-persistant.ps1" -RecetteExistante -SecoursLectureSeule
```

Attendre `CANDIDAT SECOURS PUBLIC PRET http://127.0.0.1:4188`. Vérifier l’accueil, Équipe, Bénévoles et un document public. L’administration doit indiquer son indisponibilité temporaire et proposer un lien vers l’accueil. Les appels AJAX d’un onglet de gestion précédemment ouvert sont également refusés. Les routes publiques appliquent toujours les règles de publication et de masquage.

## Rétablissement

Arrêter le secours avec Ctrl+C. Vérifier que le port 4188 est libre, que la cible PostgreSQL est la même et que le candidat principal sait lire le catalogue courant. Démarrer en mode normal.

```bat
powershell.exe -NoProfile -File "D:\Marie\FamillesRurales-equipe-ergonomie-isolee\scripts\recette\lancer-candidat-persistant.ps1" -RecetteExistante
```

Attendre `CANDIDAT PRET http://127.0.0.1:4188`. Vérifier la disponibilité publique et l’accueil de la gestion. Les écritures reprennent après rétablissement du candidat principal et selon les permissions existantes. Aucune restauration du volume persistant n’est nécessaire.

## Garanties et limites

L’hôte HTTP accepte seulement GET et HEAD et ferme l’accès aux API privées. Le routeur documentaire est en lecture seule et le client PostgreSQL de cette instance ouvre ses transactions en lecture seule. Cette instance ne configure ni Better Auth, ni composition documentaire, ni client de Maintenance. Le serveur ne peut garantir que ses propres accès. La présence d’une autre instance écrivant encore sur le même volume invalide la procédure de repli.

Le secours dépend du catalogue et du stockage local. Il ne couvre ni une panne de PostgreSQL, ni l’indisponibilité des fichiers du volume, ni une régression du lecteur courant. L’ancien backend strict ne figure plus dans la procédure de repli. La qualification distante de Vercel Preview et de Blob demeure distincte.

Le lot final de pérennisation doit conserver ce guide, le lanceur, le worktree qui sait lire le catalogue courant et les preuves de sauvegarde et de retour arrière. Avant un nettoyage, vérifier leur emplacement et tester le relancement depuis la copie destinée à rester.
