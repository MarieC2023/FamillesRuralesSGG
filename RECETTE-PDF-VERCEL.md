# Qualification du moteur PDF sous Vercel

Dossier de décision. La mesure locale AL2023 constitue la référence de comparaison. La Preview et les essais distants restent à autoriser séparément. Le site et les candidats existants continuent de servir leurs périmètres respectifs.

## Preview proposée

- Worktree de préparation indépendant et branche proposée `feature/qualification-pdf-vercel`. Projet Vercel Hobby dédié, sans liaison avec le dépôt public du site ni partage de variables. Déploiement Preview protégé, alias et URL unique relevés dans le tableau de bord, runtime Node 22 et région d’exécution `fra1` à confirmer.
- Périmètre exact de l’artefact à figer avant demande de publication. Une fonction Node de mesure et son entrée protégée, le validateur et la liste fermée de fixtures synthétiques internes, les binaires Linux de QPDF, Cairo/Poppler et WebP, leurs dépendances effectivement chargées, les polices et notices applicables. Aucune saisie de PDF arbitraire, aucun formulaire de dépôt et aucun accès à la production, à Neon, à Blob ou à un service de mail.
- Dans la Preview, accepter exclusivement une requête POST de la même origine sur l’alias approuvé, par l’opérateur authentifié à la protection Vercel. Refuser les URL de redirection, les autres méthodes, les entrées absentes de la liste de fixtures et les appels répétés sur une instance encore occupée. Vérifier la protection hors session sur les URL et chemins réellement servis, y compris les ressources. Garder les exceptions de protection fermées.
- Fixer le manifeste avant toute exécution. Indiquer SHA du code, empreintes SHA-256 des fichiers Linux, versions RPM et sources, architecture, ABI, notices, modèle de redistribution applicable et poids non compressé de la fonction complète. L’empreinte des fichiers chargés doit correspondre à ce qui a été approuvé. Le relevé local compte 71 736 911 octets pour les binaires, bibliothèques liées, polices et données Poppler. Le paquet réel dépend du chargement dynamique et du build. [Image de build](https://vercel.com/docs/builds/build-image) · [Limites de la fonction](https://vercel.com/docs/functions/limitations)

L’image de build AL2023 et le banc local AL2023 ne suffisent pas à établir l’ABI du runtime. Vérifier sur l’instance exécutante `process.versions.node`, la région, les versions et le chargement effectif des binaires. Le banc local utilise QPDF 12.4.3 avec ses plafonds de parsing et un paquet Poppler pour lequel l’avis Splash AWS reste ouvert. Cairo a rendu les fixtures du banc. Avant d’accepter des fichiers non maîtrisés, vérifier les avis et les composants de parsing communs, ainsi que l’intégrité et les notices de l’artefact retenu. [Avis AWS](https://explore.alas.aws.amazon.com/CVE-2026-93653.html) · [Notes QPDF](https://qpdf.readthedocs.io/en/stable/release-notes.html)

## Budget et mesures

Une seule fenêtre d’essai, un seul opérateur et au plus cinq appels de mesure autorisés. Le compteur local à une instance ne constitue pas un plafond global en environnement serverless. La protection de la Preview, une fenêtre courte et le retrait en fin de fenêtre bornent l’accès. Relever les compteurs avant et après. Arrêter dès qu’une autre source d’appels apparaît ou que la marge Hobby approuvée ne peut plus être vérifiée.

| Appel | Mesure attendue |
| --- | --- |
| Prévol et petit PDF froid | Démarrage, runtime, région, empreintes, consommation et dimensions. |
| PDF synthétique multipage de référence | Validation QPDF, volumes original et décompressé, temps par phase, quatre pages et intégrité des sorties. |
| PDF synthétique multipage sur instance chaude | Rejeu du même profil et comparaison des temps et de la mémoire. |
| Deux fixtures concurrentes dans le banc de la fonction | Arrêt ou admission selon le budget, mesure agrégée, séparation des dossiers temporaires. |
| Dépassement contrôlé sur une fixture synthétique | Diagnostic constant, enfant arrêté et répertoire temporaire supprimé. |

Conserver le budget de 50 s pour la chaîne, 512 Mio pour le groupe lorsqu’un confinement vérifiable est disponible, 4 pages, 16 000 000 octets en entrée, 32 000 000 octets par flux et 128 000 000 octets décompressés en cumul. Aucun appel n’augmente les plafonds. Mesurer Node, QPDF, Cairo et WebP ensemble. Lire le compteur cgroup v1 ou v2 rattaché à l’exécution si son périmètre et ses unités sont vérifiables. Un échantillonnage des RSS via `/proc` peut fournir un relevé partiel lorsque GNU time est absent. Il peut manquer un pic ou compter deux fois la mémoire partagée. Si le confinement ou le pic agrégé ne peut pas être attesté, relever cette limite et suspendre la qualification finale. [Limites Vercel Functions](https://vercel.com/docs/functions/limitations)

**Arrêt immédiat** en cas d’empreinte, région, origine ou protection inattendue, de dépendance manquante, de sortie incohérente, d’excès de durée ou d’espace, ou si un enfant ou un dossier temporaire reste actif. Examiner les logs expurgés et conserver les résultats, y compris les échecs. Les données de la vraie association sont exclues de ce premier passage.

Le 13 décembre, le banc AL2023 a aussi remplacé le moteur par un processus de rendu fictif qui attendait au-delà du budget. Le validateur a renvoyé `BUDGET_DUREE`. L’enfant a été vérifié arrêté et le dossier temporaire du rendu absent. Cette preuve locale s’ajoute à la mesure du vrai planning et au contrôle des pixels d’allergènes. Le mécanisme équivalent reste à éprouver dans le runtime cible.

## Accords et retrait

1. Autoriser séparément la création du projet isolé, le déploiement automatique de la seule branche de mesure et les opérations de retrait. Relire le périmètre exact et les empreintes avant publication.
2. Autoriser les seuls appels listés après contrôle du commit déployé, des Build Logs, de l’environnement Preview et du refus hors session. Relever les interventions, résultats et compteurs de la fenêtre.
3. Fermer l’accès à la mesure et retirer la Preview sur l’autorisation correspondante. Vérifier le retrait des URL et l’absence de tâche ou d’intégration active. Une validation de ce banc ne vaut ni sélection finale du moteur ni validation du dépôt Blob volumineux.
