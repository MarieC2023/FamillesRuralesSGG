# Lot 02 — Conception technique

Conception validée le 06/12/2026. Les paramètres initiaux restent à éprouver en recette. La [feuille de route](ROADMAP.md) porte le périmètre et les décisions du projet. Les valeurs proposées et les vérifications à mener sont précisées dans le [plan de recette](RECETTE-LOT-02.md).

## 1. Architecture et frontières

React 19, Vite et React Router 7 restent le point d'entrée de toutes les pages. Le site existant conserve ses routes, ses métadonnées, le formulaire EmailJS et ses contenus permanents. Ajouter une arborescence /admin chargée à la demande, hors du routage automatique des pages publiques. Elle possède un layout, une page de connexion, les écrans de gestion et un client API de même origine. Le garde React pilote l'affichage. Chaque fonction privée vérifie elle-même la session et les droits.

| Zone | Organisation proposée |
|---|---|
| Frontend | Conserver les pages publiques dans `src/pages`. Ajouter `src/admin` pour les écrans privés et un service documentaire public réutilisable par les pages et composants existants. |
| Entrées HTTP | Vercel Functions Node.js sous `api/`, avec groupes public, administration et authentification. Modules de validation, autorisation, catalogue et stockage sous un répertoire serveur hors des points d'entrée et du graphe Vite. |
| Diffusion | La fonction publique lit le catalogue privé, décide de la visibilité avec l'heure du serveur puis transmet le flux du fichier autorisé. Elle fonctionne sans cookies, connexion PostgreSQL ni initialisation de Better Auth. |
| Administration | Les fonctions métier valident la session et les permissions, puis accèdent à Blob pour les documents. Le groupe authentification et comptes utilise Neon uniquement. |
| Maintenance | Un déclencheur quotidien orchestre deux nettoyages indépendants, l’un dans Blob et l’autre dans Neon. Le déclenchement exceptionnel et l’indicateur de suivi sont réservés à l’ADMIN+. |
| Routage | Réserver /api et les anciennes URL documentaires réécrites avant le fallback SPA actuel de `vercel.json`. Vérifier les routes inconnues, les navigations directes et les fichiers statiques en Preview. |

```mermaid
flowchart LR
    V["Visiteur"] --> P["SPA publique"]
    U["Responsable et administrateurs"] --> A["SPA /admin"]
    P --> FP["Functions publiques"]
    A --> FA["Functions administratives"]
    A --> AU["Better Auth et comptes"]
    FA --> AU
    FP --> B["Blob privé : catalogue et fichiers"]
    FA --> B
    AU --> N["Neon PostgreSQL : identité et sécurité"]
    T["Responsable technique en secours"] --> B
    C["Vercel Cron Jobs, quotidien"] --> M["Fonction de maintenance"]
    FA --> M
    M --> MB["Nettoyage Blob"] --> B
    M --> MN["Nettoyage Neon"] --> N
```

**Confirmé par la documentation.** Vercel peut exposer des fonctions depuis `api/` pour un projet Vite. Les variables `VITE_*` sont intégrées au client. Les secrets ne sont lus que par le serveur. L'ordre des règles réellement appliquées aux liens et aux actifs doit être vérifié avec la configuration du projet. [Vite sur Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Routage React Router 7.18.7](https://reactrouter.com/7.18.7/start/data/routing) · [Variables Vite](https://vite.dev/guide/env-and-mode) · [Réécritures Vercel](https://vercel.com/docs/routing/rewrites)

## 2. Données documentaires

Un store Blob privé par environnement. Le catalogue `catalogue/v1.json` est le seul état de publication faisant autorité. Les pièces utilisent des chemins opaques et immuables `fichiers/<uuid-document>/<uuid-fichier>` sans nom fourni par l'utilisateur. Une version de fichier reste disponible tant qu'un brouillon, une publication éditoriale encore conservée ou une corbeille non expirée la référence. Une publication retirée ou expirée peut être conservée pour modification ou republication explicite. Une version remplacée et devenue sans référence est éligible au nettoyage. Un remplacement ne conserve pas d'historique permanent.

| Entité | Champs et invariants proposés |
|---|---|
| Catalogue | `schemaVersion`, `revision` croissante, `updatedAt`, `documents`, `files`, `categoryRevisions`, `documentEvents`, `recentOperations`, `pendingUploads`, `garbage`, `maintenance`. Refus d'une version de schéma inconnue et validation des références avant écriture. |
| Document | UUID stable, catégorie, emplacement stable facultatif, rang manuel facultatif, version éditoriale, dates et identifiants d'acteurs, brouillon, publication courante, publication suivante, retrait et corbeille. Chaque emplacement fixe est unique. |
| Contenu / publication | Titre, alternative textuelle si image informative, référence de fichier. Une publication est une copie de ces champs avec `startAt` et `endAt` facultative. Une modification de brouillon seule ne modifie pas ce qui est public. |
| Fichier | UUID, propriétaire documentaire, chemin, type vérifié, taille, SHA-256, ETag et date de dépôt. Pas de donnée personnelle dans le nom du Blob. |
| Événement documentaire | Identifiant stable de l'action, acteur interne, type, cible, date UTC, catégorie et résultat métier. Les événements réussis sont inscrits dans la même écriture conditionnelle que la mutation. |
| Opération récente | Clé d'idempotence, acteur, type, empreinte de la demande, résultat minimal et échéance. Sert à reconnaître les doubles soumissions et les réponses perdues. |
| Corbeille / purge | `trashedAt`, date limite calculée, état éditorial précédent. `garbage` contient les chemins immuables marqués pour suppression, leur ETag connu, leur motif et leur date d'éligibilité. |
| Dépôt temporaire | `pendingUploads` lie un chemin réservé à une opération, une cible et une échéance. Chaque chemin est neuf. Un dépôt terminé n'est publiable qu'après validation et rattachement au catalogue. |
| État de maintenance | `maintenance` conserve le verrou de purge Blob à échéance, le curseur de contrôle des orphelins et les derniers résultats par périmètre. Neon conserve son état correspondant séparément. |

```json
{
  "schemaVersion": 1,
  "revision": 42,
  "updatedAt": "2026-12-06T09:00:00Z",
  "categoryRevisions": { "restauration.menus": 3 },
  "documents": {
    "f5287d57-f666-4da5-8d75-4747db902d4b": {
      "category": "restauration.menus",
      "slot": null,
      "version": 4,
      "manualRank": null,
      "draft": null,
      "current": {
        "title": "Menu de la semaine",
        "altText": null,
        "fileId": "fba58f9e-618b-4910-905f-cd745aa4572c",
        "startAt": "2026-12-07T06:00:00Z",
        "endAt": "2026-12-12T00:00:00Z"
      },
      "next": null,
      "withdrawnAt": null,
      "trash": null,
      "createdBy": "utilisateur-exemple",
      "updatedBy": "utilisateur-exemple",
      "createdAt": "2026-12-06T08:45:00Z",
      "updatedAt": "2026-12-06T09:00:00Z"
    }
  },
  "files": {
    "fba58f9e-618b-4910-905f-cd745aa4572c": {
      "documentId": "f5287d57-f666-4da5-8d75-4747db902d4b",
      "pathname": "fichiers/f5287d57-f666-4da5-8d75-4747db902d4b/fba58f9e-618b-4910-905f-cd745aa4572c",
      "sizeBytes": 128640,
      "mediaType": "application/pdf",
      "sha256": "<empreinte calculée sur le fichier>",
      "etag": "<ETag renvoyé par Blob>",
      "createdAt": "2026-12-06T08:46:00Z"
    }
  },
  "documentEvents": [],
  "recentOperations": [],
  "pendingUploads": {},
  "garbage": [],
  "maintenance": { "lastSuccessfulAt": null, "lastAttemptAt": null, "scanCursor": null, "lock": null }
}
```

```mermaid
erDiagram
    CATALOGUE ||--o{ DOCUMENT : reference
    DOCUMENT ||--o{ CONTENU : "brouillon, courant, suivant"
    DOCUMENT ||--o{ FICHIER : possede
    FICHIER ||--o{ CONTENU : supporte
    CATALOGUE ||--o{ EVENEMENT_DOCUMENTAIRE : consigne
    DOCUMENT ||--o| CORBEILLE : "conserve temporairement"
    CATALOGUE ||--o{ DEPOT_TEMPORAIRE : enregistre
    CATALOGUE ||--o{ SUPPRESSION_EN_ATTENTE : suit
    CATALOGUE ||--|| ETAT_MAINTENANCE_BLOB : conserve
```

| Famille | Catégories ou emplacements |
|---|---|
| Restauration | `restauration.menus`, `restauration.allergenes`, `restauration.fermetures`, `restauration.vacances`, `restauration.autres`. |
| Centre de loisirs | `loisirs.mercredis`, `loisirs.vacances`, `loisirs.ouvertures`, `loisirs.inscriptions`, `loisirs.ponctuel`, `loisirs.camps`. |
| Administratif | `administratif`, avec neuf emplacements fixes listés dans le plan de recette. Un emplacement peut être affiché sur plusieurs pages sans duplication de document. |

Le classement se fait par catégorie. Les éléments avec rang manuel passent en premier, par rang croissant. Les autres sont triés par début de publication décroissant puis UUID. Le réordonnancement est limité à une catégorie et utilise sa révision. Pour le passage d'une famille à une autre, la proposition V1 est de retirer l'ancienne publication et de publier dans la nouvelle famille avec les droits correspondants. Les emplacements administratifs fixes gardent leur identifiant.

## 3. Publication, concurrence et conservation

```mermaid
stateDiagram-v2
    [*] --> Brouillon
    Brouillon --> Programmee : début futur
    Brouillon --> Publiee : maintenant
    Programmee --> Publiee : début atteint
    Publiee --> Expiree : fin atteinte
    Programmee --> Depubliee : retrait
    Publiee --> Depubliee : retrait
    Expiree --> Brouillon : modifier ou republier
    Depubliee --> Brouillon : modifier ou republier
    Brouillon --> Corbeille : supprimer
    Programmee --> Corbeille : supprimer
    Publiee --> Corbeille : supprimer
    Expiree --> Corbeille : supprimer
    Depubliee --> Corbeille : supprimer
    Corbeille --> EtatRecalcule : restaurer avant échéance
    Corbeille --> CorbeilleExpiree : délai de restauration écoulé
    CorbeilleExpiree --> Purgee : purge physique
```

- **Dates.** Enregistrer les instants UTC et afficher l'heure Europe/Paris. Début inclus, fin exclue, avec `endAt > startAt` si une fin existe. En cas d'heure locale inexistante au changement d'heure, demander une autre heure. Pour une heure ambiguë, demander le décalage. Le serveur fixe « maintenant » et calcule les états à chaque lecture. Aucun ordonnanceur n'est nécessaire pour publier et expirer.
- **Révision publiée.** Une seule publication suivante est autorisée par document. Une nouvelle programmation remplace explicitement la programmation existante après confirmation. La version actuelle reste visible selon ses dates jusqu'au début de la suivante. Dès son début, la suivante remplace définitivement l'ancienne, même si elle expire ensuite. Un retrait ou une mise en corbeille masque immédiatement tout le document et stoppe sa programmation publique jusqu'à une action autorisée. Une modification peut être enregistrée comme brouillon ou publiée après prévisualisation.
- **Corbeille.** Conserver la publication et les dates initiales et interdire la restauration dès `trashedAt + 168 h`, même si les octets sont encore présents. Avant ce seuil, la restauration recalcule la visibilité et respecte le retrait antérieur. L'écran indique si l'opération rend immédiatement le fichier public. Le passage quotidien supprime physiquement les éléments éligibles.
- **Journal.** Actions sur les pièces dans Blob, actions sur les comptes et événements de sécurité utiles dans Neon. Les opérations sur les comptes écrivent leur événement dans la transaction PostgreSQL correspondante. Le journal global ADMIN+ et ADMIN réunit à la lecture les actions métier des deux sources, avec tri UTC et identifiant stable. Le flux de sécurité détaillé reste réservé à l'ADMIN+. Afficher les entrées pendant trois mois calendaires, avec échéance UTC et dernier jour du mois si nécessaire. Au-delà, exclure de toute lecture métier et purger physiquement avec le traitement quotidien de chaque source. Aucun mot de passe, code, identifiant de session, IP brute ni contenu de fichier dans ce journal. Si une source est indisponible, signaler une vue partielle.
- **Sélection multiple.** L'interface ajoute plusieurs fichiers à sa file. La V1 limite à deux les envois simultanés par session, avec un fichier par requête et un résultat par ligne. La file d'interface respecte ce plafond. Côté serveur, la réservation conditionnelle du catalogue borne aussi les envois actifs de la session en cas d'onglets multiples. La durée d'une prise d'envoi est bornée par le délai de la requête. À son terme, libérer la capacité d'envoi sans anticiper le seuil de 24 h de nettoyage de l'objet abandonné. La publication groupée travaille par lots homogènes avec une seule écriture du catalogue et un succès ou un rejet commun au lot. Le brouillon d'un fichier valide reste récupérable si un autre fichier échoue.
- **Écriture conditionnelle.** Lire `catalogue/v1.json` à l'origine avec son ETag. Vérifier session, périmètre, révision métier et idempotence. Valider le fichier avant de référencer son chemin. Écrire le catalogue, les références et l'événement en une seule écriture `ifMatch`. Pour une concurrence sur le même document ou le même tri, retourner 409 et faire recharger l'état. Pour des mutations indépendantes, relire et revalider une fois avant de retenter. Une réponse incertaine exige une lecture de la clé d'opération avant tout nouvel envoi. Réserver la clé à un acteur et une empreinte, pendant 24 h, durée technique proposée pour les clés d'idempotence. Ensuite, relire l'état et confirmer une nouvelle intention avec sa révision. Pour la création, conserver le même UUID de document lors d'une relance.
- **Dépôts et versions.** Réserver par écriture conditionnelle un chemin immuable avant le téléversement. Le rattachement exige une réservation valide, l'état de la version attendu et un fichier validé. Après 24 h, un dépôt abandonné devient éligible et une relance crée un chemin neuf. Les objets apparus après un délai d'attente ou sans rattachement sont recherchés par parcours paginé et ne deviennent éligibles qu'au moins 24 h après leur dépôt. Une version remplacée devient éligible dès qu'aucune révision éditoriale conservée ne la référence. Une fois la publication suivante entrée en vigueur, normaliser la publication courante selon cette règle, sans réactiver l'ancienne version.

**Confirmé par Vercel.** Blob prend en charge les écritures conditionnelles par ETag. La lecture privée avec `get(..., { useCache: false })` vise la dernière écriture et consomme du Fast Origin Transfer. Les écritures et suppressions de plusieurs objets n'offrent ici aucune atomicité globale. Le catalogue est le point de bascule de visibilité. Tester dans la version du SDK retenue la combinaison avec le mode privé, le format de l'ETag et la résolution après délai dépassé. [Écritures conditionnelles](https://vercel.com/docs/vercel-blob#conditional-writes) · [Lectures cohérentes](https://vercel.com/changelog/vercel-blob-now-supports-consistent-reads-on-private-storage) · [SDK Blob](https://vercel.com/docs/vercel-blob/using-blob-sdk)

## 4. Contrats HTTP

| Route proposée | Contrôle et résultat |
|---|---|
| `GET /api/public/documents?categories=…` | Catégories reconnues uniquement. Lecture du catalogue à l'origine, une heure de référence par requête. DTO public avec ID, titre, catégorie, type, alternative, dates utiles et lien de diffusion. Aucun acteur, chemin Blob ni brouillon. |
| `GET, HEAD /api/public/documents/:id/fichier` | Revérifie publication et dates pour chaque requête, y compris par alias et éventuelle plage. Fichier invisible ou inconnu → 404. Fichier visible manquant ou store indisponible → 503. Le flux reste servi par la fonction. |
| `POST /api/auth/sign-in/username`, `POST /api/auth/two-factor/verify-totp`, `POST /api/auth/sign-out`, `GET /api/auth/get-session` | Points d'entrée Better Auth autorisés. Accepter les seuls corps attendus, limiter les tentatives avant hachage et normaliser les erreurs publiques. Vérifier les chemins exacts de la version retenue. |
| `POST /api/auth/two-factor/enable` | Enrôlement ADMIN+ uniquement depuis une session provisoire délivrée pour ce parcours et après contrôle du mot de passe, suivi de la vérification TOTP. Les opérations usuelles de désactivation et d'appareil de confiance sont fermées. |
| `POST /api/auth/recuperation/consommer` | Jeton à usage unique et nouveau mot de passe saisis par le titulaire. Aucune lecture du catalogue. |
| `GET, POST /api/admin/documents` | Liste filtrée au périmètre ou création d'un brouillon. Métadonnées strictement validées et précondition de création. |
| `GET, PATCH /api/admin/documents/:id`, `POST /api/admin/documents/:id/fichier` | Lire ou éditer le brouillon, ou déposer un nouveau fichier. Contrôle du document et de sa catégorie, version attendue, autorisation vérifiée à chaque opération. |
| `GET /api/admin/documents/:id/previsualisation` | Lire la version de brouillon ou publiée expressément demandée. Visibilité privée, session actuelle et périmètre nécessaires. |
| `POST /api/admin/documents/actions`, `PUT /api/admin/categories/:id/ordre` | Publier, programmer, retirer, mettre en corbeille, restaurer ou réordonner selon la matrice. Une version attendue par cible. |
| `GET /api/admin/corbeille` | Lecture dans le périmètre. Les éléments expirés ne sont plus restaurables. |
| `GET /api/admin/maintenance`, `POST /api/admin/maintenance/purge` | Indicateurs et relance exceptionnelle réservés à l'ADMIN+. La relance exige une réauthentification récente et les contrôles d'origine et CSRF. Les paramètres client ne choisissent ni cible, ni chemin, ni échéance. |
| `GET /api/maintenance/cron` | Déclencheur Vercel réservé au secret serveur et à l'environnement attendu. La fonction déclenche les deux nettoyages, sans consulter de session applicative. Réponse sans cache ni redirection. |
| `GET, POST /api/admin/comptes`, `PATCH /api/admin/comptes/:id`, `POST /api/admin/comptes/:id/recuperation` | Liste et gestion des comptes autorisés. Corps strict, contrôle de la cible et de la transition, aucune route d'administration générique exposée par Better Auth. |
| `GET /api/admin/journal` | Pagination bornée, tri date et ID, filtres whitelistés. |

Pour les réponses publiques et privées contrôlées, appliquer `Cache-Control: no-store` et vérifier qu'aucun cache CDN ou navigateur ne court-circuite la fonction. Mettre en cache côté Blob uniquement les octets immuables derrière l'autorisation. Aucun lien direct signé ou public de Blob dans les réponses documentaires. Une requête déjà autorisée et en cours de transmission ou une copie déjà téléchargée ne peuvent être rappelées. Un nouvel accès autorisé après le retrait doit échouer.

Les entrées utilisent un format annoncé et validé, des tailles bornées et des UUID stricts. Sur les routes d'écriture de l'application, vérifier l'origine autorisée et une protection CSRF adaptée aux formulaires et requêtes de même origine. Refuser les redirections externes et les requêtes multi-origines. Garder les contrôles d'origine et CSRF natifs de Better Auth. Pour les erreurs renvoyées à l'utilisateur, retourner un code stable, une référence de requête et des champs invalides seulement si utiles. HTTP 400 requête non conforme, 401 session absente, 403 droits insuffisants sur une action, 404 cible absente ou hors périmètre, 409 conflit, 413 taille dépassée, 415 type refusé, 422 données incohérentes, 429 limitation et 503 dépendance indisponible. Les logs techniques filtrent en-têtes d'autorisation, cookies, corps, jetons et données personnelles.

**Limites confirmées.** La taille de requête standard des Vercel Functions est 4,5 MB et la limite de réponse exclut les réponses streamées. Les plafonds initiaux validés sont de 4 000 000 octets par pièce et 24 mégapixels par image. La marge entre le plafond applicatif et la limite Vercel couvre l'enveloppe multipart. Vérifier ces valeurs sur les pièces réelles et réévaluer si nécessaire après recette. Formats PDF, JPEG, PNG et WebP. Vérifier le format détecté et le décodage, les dimensions, le caractère structurellement valide du PDF, ainsi que l'absence de contenu actif ou incorporé selon la politique retenue en recette. Prévisualiser en contexte isolé et servir le PDF en téléchargement contrôlé. Pas de HTML, SVG ou fichier Word. Les formulaires destinés à être téléchargés restent des modèles vierges. L'espace documentaire ne collecte pas les dossiers remplis, signatures ou données de santé. Un contrôle complet associe la signature, le décodage et la politique de contenu. La méthode de validation effective et le traitement des PDF chiffrés ou mal formés sont à éprouver avant publication. [Limites Vercel Functions](https://vercel.com/docs/functions/limitations) · [Diffusion Blob privée](https://vercel.com/docs/vercel-blob/private-storage) · [Sécurité Better Auth](https://better-auth.com/docs/reference/security)

## 5. Identité, permissions et sécurité

Better Auth est exécuté par les fonctions Vercel avec son adaptateur PostgreSQL officiel et `pg.Pool`, via la connexion Neon mutualisée et TLS. Migrations revues et tests via connexion directe et rôle distinct. L'identité et la sécurité seules résident dans Neon. Rôle d'exécution limité aux accès nécessaires, sans droits DDL ni de gestion de branche. Une configuration de schéma explicite ou un `search_path` fixé au rôle en base est à tester avec PgBouncer. Aucun état de session SQL persistant requis.

| Stockage PostgreSQL | Relations et contraintes |
|---|---|
| Tables Better Auth | `user` 1–N `session` et `account`, et table `verification` selon le schéma généré. Un compte credential par utilisateur. Champs du plugin identifiant et table du TOTP d'après la version épinglée. |
| Profil de sécurité | 1–1 avec `user`. Identifiant canonique unique, rôle unique parmi SUPER_ADMIN, ADMIN et MANAGER, état invité/actif/désactivé, et état d'enrôlement si applicable. Utiliser le champ `username` unique généré comme identifiant canonique pour éviter un second référentiel. |
| Jetons de récupération | N–1 vers le titulaire, lien avec l'initiateur, but, empreinte de jeton, expiration, consommation. Un seul jeton actif par compte et par but. Une nouvelle émission invalide la précédente dans la même transaction. |
| Compteurs persistants | Clé HMAC par dimension, liste bornée des horodatages admis et échéance indexée. Aucune IP ou chaîne utilisateur brute dans la table. |
| Journal de sécurité | Acteur, action, cible, date, résultat et ID d'opération, avec index date. Traçabilité de création, désactivation, changement de rôle, récupération et révocation. |
| État de maintenance Neon | Ligne propre au nettoyage de sécurité, avec propriétaire de la prise de traitement, échéance, dernier passage terminé et résultat synthétique. Les sessions, jetons, compteurs, vérifications et événements ont des échéances et des index adaptés au nettoyage. |

```mermaid
erDiagram
    USER ||--|| PROFIL_SECURITE : possede
    USER ||--o{ SESSION : ouvre
    USER ||--|| ACCOUNT_CREDENTIAL : authentifie
    USER ||--o| SECOND_FACTEUR : protege
    USER ||--o{ RECUPERATION : "peut recevoir"
    USER ||--o{ EVENEMENT_SECURITE : "peut initier"
    ETAT_MAINTENANCE_NEON ||..o{ SESSION : nettoie
    ETAT_MAINTENANCE_NEON ||..o{ RECUPERATION : nettoie
```

| Action | ADMIN+ | ADMIN | MANAGER |
|---|---|---|---|
| Lire ou gérer des documents, prévisualiser, publier, programmer, retirer, trier, corbeille et restauration avant échéance | Toutes familles | Toutes familles | Restauration scolaire uniquement |
| Créer, désactiver ou récupérer un compte MANAGER | Oui | Oui, cible MANAGER exclusivement | Refus |
| Créer ou gérer un compte ADMIN | Oui, création supplémentaire après validation technique | Refus | Refus |
| Modifier le rôle d'autrui | Oui pour les transitions ADMIN/MANAGER autorisées, avec révocation | Refus | Refus |
| Modifier ou récupérer ADMIN+ | Parcours technique de la propriétaire, avec TOTP | Refus | Refus |
| Consulter le journal des actions | Oui | Oui | Refus |
| Consulter l'état de maintenance ou relancer exceptionnellement la purge | Oui | Refus | Refus |
| Reprise technique ou retrait d'urgence hors application | Propriétaire des comptes techniques | Refus | Refus |

Le serveur dérive l'acteur de sa session et la catégorie d'un document existant du catalogue. Revalider toutes les cibles d'un lot, y compris réordonnancement, restauration, prévisualisation et téléchargement. Ne jamais afficher les comptes hors périmètre et protéger les actions contre un changement de méthode HTTP ou un accès direct. Le MANAGER ne peut pas créer un fichier destiné à une autre famille. L'ADMIN ne peut ni modifier son propre rôle ni toucher un ADMIN+. Une opération admin déjà engagée vers Blob fait l'objet d'une vérification de session juste avant l'écriture. Une révocation doit bloquer tout nouvel appel après sa validation. Une écriture réseau déjà engagée peut se terminer, et son identifiant sert à la réconciliation. Pour la récurrence des droits, charger session et profil actuels et désactiver le cache de cookies de session. La durée maximale d'une session est de huit heures depuis son ouverture. Désactiver le renouvellement glissant et l'option « se souvenir ». Vérifier l'échéance sur le serveur à chaque appel, indépendamment de la purge physique et de la présence du cookie. Réauthentification récente pour la relance manuelle de purge et la gestion sensible de comptes.

**Connexion et récupération.** Autoriser uniquement les routes Better Auth nécessaires par une liste explicite des méthodes et chemins, doublée par la désactivation de l'auto-inscription, de la connexion par e-mail et des routes génériques inutilisées. Le plugin identifiant s'appuie sur le moteur e-mail/mot de passe. Si le schéma impose une adresse, réserver un identifiant interne unique non distribuable sans collecter d'adresse réelle. L'ADMIN+ crée l'ADMIN, qui crée ses MANAGER. Le compte invité reçoit un jeton remis hors application après vérification de l'identité. Le titulaire saisit le mot de passe. Pour récupérer un ADMIN ou un MANAGER, appliquer la même hiérarchie. Générer un jeton aléatoire à forte entropie, conserver son empreinte et appliquer la validité initiale validée de 30 minutes. Éviter les jetons en paramètres HTTP, notamment dans les logs et référents. Verrouiller le compte et le jeton, vérifier l'état et la date, enregistrer le nouveau hachage compatible Better Auth, consommer le jeton, révoquer les sessions et journaliser en une transaction. Valider en recette l'interface prise en charge pour cette transaction et la cohérence avec le schéma généré. Des appels API successifs qui laisseraient un état partiel ne satisfont pas le critère.

**TOTP ADMIN+.** Utiliser le plugin deux facteurs. Session d'enrôlement à périmètre minimal jusqu'à vérification du premier code. Aucune route métier pour l'ADMIN+ tant que le serveur ne peut pas attester la vérification pour la session. Pas d'appareil de confiance. Codes de secours à usage unique conservés hors ligne et utilisables seulement dans le parcours de secours avec réauthentification et réenrôlement avant reprise des accès métier. La propriétaire vérifie son accès indépendant à Vercel et Neon, révoque les sessions, renouvelle les codes et réenrôle le TOTP si nécessaire. Vérifier la combinaison username, TOTP, cookies intermédiaires, enrôlement et chemins d'administration directs dans la version retenue.

**Limitation avant hachage.** Une règle WAF Hobby couvrant les chemins de connexion, de vérification de code et de consommation de jeton, après vérification des conditions de correspondance. Compteurs persistants par identifiant canonique et par IP de confiance, identifiant pseudonymisé et dimensionnés aussi pour les identifiants inconnus. Admettre les tentatives avant hachage avec des fenêtres glissantes, une horloge serveur et des structures bornées. Par dimension, verrouiller la clé, retirer les horodatages hors fenêtre et ajouter l'essai seulement s'il reste de la marge sur les deux dimensions dans la transaction. Un essai refusé ne prolonge pas le blocage. Purger les enregistrements après leur dernière échéance. Ordre fixe des dimensions dans la transaction. Seuils initiaux validés pour la connexion, cinq tentatives en quinze minutes par identifiant et vingt en cinq minutes par IP. Retenir des seuils TOTP distincts à éprouver en recette. Limiter les tailles avant de créer des clés, limiter la cardinalité et éliminer les fenêtres expirées. Sur panne Neon, refuser la connexion avec erreur contrôlée. Aucune opération Blob dans ce parcours. L'observation en recette couvre les IP partagées et les invocations qui atteignent la fonction.

**Documenté et à confirmer.** Better Auth documente son adaptateur, les tables, les hooks, la révocation de session, l'identifiant et le TOTP. Les règles métier, les transactions de récupération, le double verrouillage des chemins et la preuve de vérification du TOTP sont à valider dans la version retenue. Neon documente PgBouncer. PostgreSQL documente le caractère atomique de l'UPSERT. Vercel documente une seule règle de limitation WAF par projet Hobby et ses en-têtes IP. [Adaptateur PostgreSQL](https://better-auth.com/docs/adapters/postgresql) · [Schéma](https://better-auth.com/docs/concepts/database) · [Identifiant](https://better-auth.com/docs/plugins/username) · [TOTP](https://better-auth.com/docs/plugins/2fa) · [Options](https://better-auth.com/docs/reference/options) · [Hooks](https://better-auth.com/docs/concepts/hooks) · [Sessions](https://better-auth.com/docs/concepts/session-management) · [Administration](https://better-auth.com/docs/plugins/admin) · [Pool Neon](https://neon.com/docs/connect/connection-pooling) · [UPSERT PostgreSQL 18](https://www.postgresql.org/docs/18/sql-insert.html) · [WAF](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [En-têtes Vercel](https://vercel.com/docs/headers/request-headers)

## 6. Purge quotidienne

**Choix retenu sous réserve de recette.** Programmer un seul Vercel Cron Job, à l'horaire initial validé `0 2 * * *`. Vercel Hobby autorise 100 tâches par projet, chacune au plus une fois par jour. Pour cet horaire UTC, l'appel peut arriver entre 02 h 00 et 02 h 59 UTC. Les quotas et la durée sont ceux des Vercel Functions. La livraison est au mieux, avec appels manqués ou dupliqués, et Vercel ne relance pas une invocation en échec. La documentation annonce une future migration de Cron Jobs vers Schedules, sans date de retrait indiquée dans la page consultée. Vérifier à nouveau l'offre et le service avant activation. [Disponibilité, précision et tarification](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing) · [Planification UTC](https://vercel.com/docs/schedules/cron-jobs) · [Gestion et livraison](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)

**Authentification et recette.** Vercel envoie `Authorization: Bearer <CRON_SECRET>`. Comparer au secret aléatoire du déploiement, sans le journaliser et avant tout accès à Blob ou Neon. Refuser l'appel entier si le secret ou la configuration commune manque, ou si l'hôte attendu et l'environnement de déploiement ne concordent pas. Chaque traitement valide ensuite son propre identifiant de store ou de base, configuré côté serveur. Un échec de ce contrôle n'arrête que le traitement concerné. Les paramètres, l'agent utilisateur et les en-têtes d'information du cron n'accordent aucun droit. La rotation dépend du déploiement et un retour arrière peut rétablir un ancien secret et une ancienne planification. Vérifier leur état et limiter l'accès aux anciennes URL de déploiement. La route manuelle ADMIN+ emploie la même logique métier avec son contrôle de session, sans exposer le secret du cron.

Vercel programme les tâches pour le déploiement qui sert la production du projet, et aucune exécution automatique ne démarre sur une Preview ordinaire. En Preview, rejouer l'appel technique avec un secret propre à la recette autorisée et utiliser le bouton ADMIN+ pour vérifier le contrôle manuel. Vérifier le véritable déclenchement sur un projet Vercel de test isolé, avec son propre déploiement de type Production et des données synthétiques, uniquement après autorisation. Ce déploiement de test ne reçoit aucune configuration de la production du site. [Démarrage et périmètre du cron](https://vercel.com/docs/schedules/cron-jobs/quickstart) · [Secrets, rotations et retours arrière](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)

| Traitement | Données et déroulement |
|---|---|
| Blob | Dépublier de fait par les règles de lecture dès l'échéance. Retirer du catalogue les corbeilles expirées, entrées de journal échues, clés d'idempotence expirées et réservations abandonnées. Normaliser les versions remplacées et rechercher les objets orphelins avec une pagination bornée. Sous contrôle d'ETag, enregistrer dans `garbage` les chemins devenus sans référence et les rendre inéligibles à tout rattachement. Revérifier les références de la révision actuelle, puis supprimer par chemin immuable et ETag lorsqu'il est connu. Confirmer le résultat au catalogue. Un objet déjà absent est un succès et une incohérence d'ETag reste à réconcilier. |
| Neon | Supprimer par lots transactionnels indexés les entrées échues du journal de sécurité, sessions, jetons de récupération expirés ou consommés, compteurs, enregistrements Better Auth de vérification temporaire et traces techniques temporaires échues. Respecter les dates de validité par type, les relations et le schéma effectivement généré. Conserver comptes, mots de passe et secrets TOTP actifs. Chaque suppression revérifie l'échéance dans la transaction afin de préserver les enregistrements encore valides. |

**Reprise et concurrence.** Lancer les deux traitements avec budgets propres et résultats indépendants. Une erreur ou une configuration manquante d'une source n'empêche pas l'autre de progresser si elle est correctement isolée. Borner par nombre de lignes ou objets, pages et temps, avec arrêt avant la limite de la fonction et estimation mesurée en recette. Sérialiser les exécutions par traitement avec un verrou à échéance acquis atomiquement, par ETag pour Blob et par transaction pour Neon. Utiliser un identifiant de propriétaire et vérifier le verrou sur la prise du lot et l'enregistrement de sa progression. Les écritures métier restent protégées par leur ETag ou transaction. Une suppression Blob déjà engagée demeure sûre si le verrou expire, car le chemin marqué est immuable et définitivement interdit de rattachement. Chaque passage traite les éléments échus jusqu'à son heure de référence, y compris les jours manqués, sans filtre sur la date du précédent passage. Prioriser les échéances anciennes et reprendre les suppressions en attente après interruption. Persister le curseur du contrôle d'orphelins, redémarrer son balayage s'il est invalide et alterner les familles de travaux afin d'éviter l'accumulation. La relance manuelle suit les mêmes bornes, verrouillages et règles d'éligibilité.

**Suivi minimal.** Enregistrer séparément les dernières tentatives, les derniers passages terminés avec succès, une indication de retard ou de lots restants et les erreurs synthétiques. Un passage borné avec reste à traiter est un état partiel. Une source inaccessible ne doit pas faire passer l'autre en échec. L'écran ADMIN+ affiche les deux dates, l'état et un avertissement si un dernier succès remonte à 48 h ou davantage, ou si aucun succès n'est enregistré au bout de 48 h après la mise en service. Distinguer une source inaccessible d'un traitement simplement en retard. Le seuil initial validé de 48 h sera testé en recette. Une panne peut rendre la date d'une source momentanément indisponible. Les logs Vercel servent au diagnostic sans trace de secret ni de contenu. Le prochain passage planifié reprend le travail automatiquement et aucune purge manuelle régulière n'est requise.

## 7. Exploitation et reprise

| Environnement | Sources et accès |
|---|---|
| Local | Jeux synthétiques et doubles de test. L'usage des ressources de recette dépend d'une configuration explicite. |
| Preview | Projet Neon de recette indépendant, store Blob privé de recette et secrets distincts, jamais de copie de production. Variables de Preview à portée de branche ou de projet. Prévoir des comptes de test distincts de l'accès Vercel à la Preview. |
| Production | `main`, projet Neon de production, store Blob privé de production. L'application accepte l'origine canonique explicitement définie. Cookies limités à l'hôte. Secrets individuels au projet/environnement, aucun secret en variable d'équipe partagée ni à préfixe `VITE_`. |

La séparation entre fonctions d'un même environnement est une frontière de code. Un jeton de stockage privilégié ou une compromission du runtime reste un risque dans cet environnement. Privilégier OIDC pour Blob seulement si le fournisseur refuse les accès croisés par environnement. La présence d'un attribut d'environnement dans le jeton ne suffit pas à démontrer ce refus. Sur un même projet, prévoir à défaut des jetons spécifiques à chaque store, injectés explicitement dans le seul environnement concerné, avec toute liaison OIDC croisée désactivée. Si les tests réfutent les deux options, soumettre à arbitrage deux projets Vercel indépendants, sous réserve de gratuité et de Preview exploitable.

Chaque groupe vérifie sa propre configuration serveur avant les opérations qu'il exécute. Le groupe public vérifie l'environnement et le store attendu sans dépendre de la configuration Neon. L'authentification vérifie l'environnement, le projet Neon et l'origine sans initialiser Blob. Les identifiants publics des ressources ne donnent aucun droit. La recette doit vérifier la portée effective des jetons Blob et des comptes SQL et l'impossibilité d'obtenir les secrets de production depuis les anciens déploiements de recette. Évaluer la protection Standard Hobby pour les URL techniques et l'accès de la responsable à la recette. Les domaines de production publics restent accessibles. La protection native de branche Neon est payante. Sur Free, gérer ce risque par séparation des projets, droits DDL séparés, restriction des accès console et sauvegardes testées. Ce risque reste à revoir avant la production. [OIDC Blob](https://vercel.com/changelog/vercel-private-blob-is-now-generally-available) · [Attributs OIDC](https://vercel.com/docs/oidc/reference) · [Variables Vercel](https://vercel.com/docs/environment-variables) · [Variables sensibles](https://vercel.com/docs/environment-variables/sensitive-environment-variables) · [Protection Vercel](https://vercel.com/docs/deployment-protection) · [Branches Neon](https://neon.com/docs/manage/branches) · [Offres Neon](https://neon.com/docs/introduction/plans)

**Copie technique du catalogue.** Conserver hors plateforme un instantané JSON cohérent lu à l'origine, identifié par environnement, date UTC, version de schéma, révision et empreinte. Conserver les emplacements et métadonnées éditoriales nécessaires, les retraits et les références courantes utiles au diagnostic. Exclure les octets des pièces, les contenus en corbeille, les journaux, les réservations, les verrous, les curseurs, les clés d'idempotence et les secrets. L'association conserve les originaux et peut les téléverser à nouveau. La reprise ne garantit pas de récupérer un fichier perdu.

**Reprise exceptionnelle du catalogue.** Depuis un accès technique autorisé, vérifier environnement, schéma, intégrité, exhaustivité et empreinte de la copie puis préparer un candidat hors diffusion. Partir du catalogue vivant lorsqu'il est fiable et respecter les décisions plus récentes, les retraits, les purges et les dates. Toute référence publique conservée doit correspondre à un fichier du store actuel dont l'existence et l'intégrité sont vérifiées et dont l'état éditorial récent est établi. Retirer la référence publique si la pièce manque, a été supprimée, est marquée pour suppression ou si l'état récent est inconnu. S'il n'existe aucun état récent fiable, reprendre les métadonnées en brouillons sans rattacher les anciens chemins. Un titulaire autorisé devra téléverser à nouveau l'original et confirmer la publication. Vérifier les liens publics sur la cible isolée puis appliquer le candidat par écriture conditionnelle après autorisation. En cas d'échec, conserver le catalogue courant intact ou maintenir la diffusion des pièces gérées indisponible jusqu'à une reprise valide.

**Copie technique PostgreSQL.** Export cohérent du schéma et des données d'identité nécessaires via connexion directe, vers une copie chiffrée hors plateforme. Limiter la copie aux tables et champs nécessaires, exclure les données de session, compteurs, jetons, vérifications temporaires et journaux. Prévoir un réenrôlement TOTP si les facteurs ne sont pas repris. Vérifier la fenêtre et la portée de restauration de Neon Free au moment de la recette. Les mécanismes de restauration du fournisseur peuvent contenir un état antérieur aux purges. Restreindre leur accès et supprimer toute donnée échue avant la remise en service. [Pool Neon](https://neon.com/docs/connect/connection-pooling) · [Restauration Neon](https://neon.com/docs/postgres/backup-restore/branch-restore) · [pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html) · [pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html)

**Protection et rotation des copies.** Chiffrer avant stockage, réserver l'accès à la responsable technique, conserver les clés séparément et séparer physiquement ou logiquement recette et production. La durée maximale initiale validée est de 30 jours à compter de la création de la copie, avec des délais plus courts si la nature des données l'exige. Éprouver en recette la rotation automatisée sur un emplacement associatif approuvé. Publier une copie comme exploitable uniquement après contrôle de format, d'empreinte et de fin d'export. Conserver la dernière copie valide dans sa durée autorisée lorsqu'une nouvelle copie échoue. Fixer la cadence et la perte maximale acceptable selon le support disponible.

**Reprise exceptionnelle de l'identité.** Restaurer sur une cible isolée avec accès applicatifs fermés. Vérifier les comptes et rôles contre le dernier état approuvé. Si l'état courant est inconnu, laisser les comptes concernés désactivés jusqu'à validation. Révoquer les sessions et jetons, écarter les vérifications temporaires, compteurs et journaux échus s'ils réapparaissent dans une restauration fournisseur. Réenrôler l'ADMIN+ selon la procédure de secours avant la reprise. Utiliser les secrets courants. Confirmer les refus d'accès attendus avant toute reconnexion. L'historique des journaux absent de la source encore disponible n'est pas récupérable à partir de ces copies techniques.

| Défaillance | Comportement prévu |
|---|---|
| Neon lent, suspendu ou indisponible | Connexion et écritures privées refusées proprement. Les fonctions publiques continuent de lire Blob et de respecter les retraits. Mesurer le réveil Neon et traiter les délais en interface. |
| Blob indisponible ou quota atteint | HTTP 503 pour les pièces gérées et message « documents temporairement indisponibles ». Préserver les autres sections et documents encore statiques. Aucun retour automatique à un contenu potentiellement retiré. |
| Catalogue invalide ou plage de révision inattendue | Refuser la diffusion des données incohérentes, conserver le diagnostic et reprendre sur correction revue. Pour les erreurs locales à une seule pièce, isoler la pièce si les droits du catalogue peuvent être vérifiés. |
| Retrait urgent pendant une panne Neon | Procédure hors application réservée à la propriétaire des comptes techniques. Lire Blob, choisir la cible, produire un aperçu du changement puis appliquer uniquement le retrait par ETag, consigner le motif et vérifier le lien public. Aucun accès de secours HTTP sans authentification. Si Blob est lui-même inaccessible, le parcours contrôlé échoue fermé. |
| Conflit, timeout ou coupure en cours d'envoi | L'interface conserve le brouillon et indique l'état inconnu si nécessaire. Relecture de l'opération puis relance avec la même clé. Les fichiers privés abandonnés passent par le nettoyage. |

**Quotas.** Mesurer séparément invocations, CPU, transfert Blob, Fast Origin Transfer, Fast Data Transfer, stockage et opérations simples/avancées. En première estimation, une lecture du catalogue par liste et par téléchargement, plus les lectures des fichiers, écritures et travaux périodiques. Compter une invocation quotidienne programmée, les appels supplémentaires effectivement reçus, les lectures et écritures du catalogue, les listes et suppressions Blob, ainsi que l'activité CPU et la consommation de calcul et de transfert Neon. Mesurer aussi le cas du rattrapage. Grouper les demandes de listes par page. Vérifier le modèle de facturation avec des compteurs mesurés et la marge validée de 30 % au minimum sur chaque enveloppe avant migration. Les ordres de grandeur du lot 01 ne prouvent pas que les limites seront suffisantes. Confirmer périodiquement les conditions de Vercel Hobby et les quotas sans hypothèse d'enveloppe supplémentaire via un second projet. [Tarifs et limites Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing)

## 8. Déploiement progressif et retour arrière

Migrer en recette par famille, avec inventaire des pièces, tailles, routes et liens directs, puis un import initial revu par la responsable. Associer les liens /docs à des identifiants stables et les faire passer par la fonction au moment où les fichiers statiques correspondants sortent du déploiement courant. Mesurer le rendu et adapter les composants existants pour PDF et images. Contrôler chaque famille avec les critères de recette avant de passer à la suivante.

Recenser les URL directes des anciens déploiements et les URL d'assets déjà exposées. Le retrait sur une URL gérée ne modifie pas ces anciennes copies. Avant bascule, vérifier les protections et l'accès direct aux anciens déploiements, y compris les alias. Un ancien artefact contenant des fichiers déjà publics peut nécessiter un traitement manuel autorisé. Préparer une version de repli qui conserve les contrôles d'accès aux pièces déjà migrées. Le retour arrière peut désactiver l'administration ou revenir à un binaire compatible avec le catalogue en cours. Un retour à des fichiers statiques réouvrant une publication retirée est exclu. Reprendre les données séparément selon la procédure ci-dessus et vérifier que le cron reste cohérent avec le déploiement actif.

La conception se termine par la validation fonctionnelle des maquettes et des choix proposés. Les réglages, schémas générés, opérations cloud et tests sur ressources réelles sont à réaliser dans les lots suivants avec autorisation. Le [plan de recette](RECETTE-LOT-02.md) fixe les preuves attendues.
