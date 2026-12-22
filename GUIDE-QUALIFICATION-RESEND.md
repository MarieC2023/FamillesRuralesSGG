# Qualification du transport Resend

Le périmètre actuel est un envoi isolé sur Preview attestée, avec une seule adresse autorisée. Les essais locaux utilisent un transport simulé. Le suivi fournisseur, les alertes automatiques, le récapitulatif périodique et toute activation en production appartiennent à des fenêtres distinctes. Voir le [rapport directeur](FINALISATION.md).

La préparation concerne un seul essai sur une Preview protégée. L’envoi et la livraison seront qualifiés après autorisation. Aucun accès Resend, DNS, envoi ni changement Vercel n’a été effectué pendant cette préparation.

La Maintenance locale et la composition PDF locale sont validées sur le candidat consolidé. Le transport Resend reste désactivé sur le candidat local et sa qualification viendra après l’attestation de la Preview protégée. Se reporter au [plan opérateur](PLAN-QUALIFICATION-DISTANTE-OPERATEUR.md) avant toute opération externe.

## Essai sans domaine propre

La variante du 22 décembre utilise `onboarding@resend.dev`. Resend ne délivre depuis cette adresse qu’à l’adresse du compte Resend qui émet. Le code de test accepte cet expéditeur dans une Preview de recette autorisée et limite la livraison au destinataire configuré. Le [rapport A à H](RAPPORT-QUALIFICATION-A-H.md#resend-sans-domaine-propre) précise les variables, la confirmation préalable et la fermeture du test. La procédure avec domaine vérifié qui suit concerne un autre périmètre, notamment les destinataires multiples. [Règle Resend](https://resend.com/docs/guides/neon-integration)

## Liste opérateur avant de commencer

1. Confirmer l’accord pour créer le compte et utiliser un domaine déjà contrôlé par l’association. Identifier la personne qui peut se connecter au gestionnaire DNS. En l’absence de domaine utilisable sans achat, arrêter et demander une décision.
2. Préparer l’adresse d’envoi sur le sous-domaine de recette, une boîte destinataire de test contrôlée par l’association et un accès Admin+ à la Preview protégée. Ne transmettre aucune clé dans un échange.
3. Sur la page de tarification officielle, vérifier au moment de la souscription que l’offre est gratuite et que la limite quotidienne, la limite mensuelle, le nombre de domaines et les règles de comptage couvrent l’essai. Conserver la date du contrôle. Tout supplément, achat ou dépassement prévu exige un accord.
4. Suivre ensuite les trois phases ci-dessous. Le voyant « transport non configuré » du candidat local est attendu. Le transport vérifie explicitement `APP_ENV=recette`, `VERCEL_ENV=preview` et les quatre valeurs serveur du tableau.

## Préparer le compte et le domaine

1. Après accord, créer un compte Resend au nom de l’association. Activer la protection du compte et conserver ses accès auprès du responsable habilité. Sélectionner l’offre Free et contrôler l’écran de souscription avant de confirmer. L’offre documente 100 e-mails transactionnels par jour UTC, 3 000 par mois et jusqu’à trois domaines vérifiés. Les e-mails reçus et les destinataires multiples comptent dans le quota. Un quota atteint retourne une erreur 429. Si une option payante ou l’achat d’un domaine est proposé, arrêter et demander une décision. [Offres et tarifs](https://resend.com/pricing) · [Quotas officiels](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
2. Vérifier que l’association contrôle déjà un domaine. Dans Resend, ouvrir **Domains** et ajouter de préférence un sous-domaine réservé à la recette. Dans l’interface de l’hébergeur DNS du domaine, ajouter les enregistrements d’envoi affichés par Resend pour ce sous-domaine (SPF/retour de messagerie et DKIM selon les valeurs affichées). Préserver les enregistrements de la messagerie existante. Attendre **Verified** avant de choisir l’adresse d’envoi. Faire valider les valeurs par la personne responsable du domaine, en particulier si un enregistrement SPF existe déjà. [Domaines vérifiés](https://resend.com/docs/dashboard/domains/introduction)
3. Ouvrir **API Keys**, créer une clé dédiée à la recette, choisir le droit **Sending access** et, lorsque disponible, limiter la clé au domaine du test. La placer directement dans la configuration serveur de la Preview ou dans un gestionnaire de secrets approuvé. Révoquer la clé si elle est copiée dans un ticket, un dépôt, un rapport ou un échange. [Permissions des clés](https://resend.com/docs/api-reference/api-keys/create-api-key)

## Connecter la Preview après autorisation

| Variable serveur | Valeur attendue |
| --- | --- |
| `FR_MAINTENANCE_MAIL_TEST` | `autorise` uniquement pendant la fenêtre de test |
| `FR_MAINTENANCE_RESEND_KEY` | Clé d’envoi sensible, dédiée à la recette |
| `FR_MAINTENANCE_MAIL_EXPEDITEUR` | Adresse seule sur le sous-domaine vérifié |
| `FR_MAINTENANCE_MAIL_DESTINATAIRE` | Une seule boîte de recette expressément autorisée |

Appliquer ces variables à la seule branche de Preview attestée. Garder la clé côté serveur, sans préfixe `VITE_`, et hors des journaux, captures et exports. Garder le suivi de clic et d’ouverture désactivé pour ce test. Ajouter exactement le même destinataire aux paramètres d’alertes. Utiliser uniquement une Preview protégée, avec une identité de déploiement attestée et un Admin+ disposant d’une preuve d’accès récente. [Variables Preview dans Vercel](https://vercel.com/docs/environment-variables#preview-environment-variables)

## Qualifier un envoi et sa livraison

1. Demander l’accord pour l’envoi à la boîte de recette. Pour simuler un résultat fournisseur, Resend propose des adresses de test. Elles ne démontrent pas la réception dans une vraie boîte. Les simulations consomment du quota. [Adresses de test Resend](https://resend.com/docs/dashboard/emails/send-test-emails)
2. Depuis **Maintenance**, puis **Alertes par e-mail**, ouvrir le test, saisir le destinataire autorisé et confirmer une fois. Le message « accepté par le prestataire » valide seulement l’acceptation HTTP. En cas de retour incertain, examiner le tableau Resend avant toute nouvelle tentative.
3. Dans **Emails** chez Resend, vérifier l’événement de livraison et l’heure. Puis ouvrir la boîte de recette et vérifier la présence du message, y compris dans les indésirables. Relever uniquement l’heure, l’environnement et le résultat. Un événement `email.delivered` atteste l’acceptation par le serveur de messagerie du destinataire. [Événements Resend](https://resend.com/docs/webhooks/event-types)
4. Désactiver `FR_MAINTENANCE_MAIL_TEST`, retirer ou révoquer la clé de test selon la durée autorisée et consigner le résultat. Une modification Vercel et son redéploiement de Preview sont des gestes distincts soumis à accord.

## Critère de clôture de la qualification de l’envoi

La Preview indique l’acceptation, Resend indique la remise et la boîte de recette contient le message. Si l’un des trois éléments manque, consigner le statut sans relancer avant d’avoir identifié la cause. Une fois la preuve conservée, fermer la fenêtre de test. L’envoi réel reste à autoriser.

## Alertes automatiques

Restent à qualifier ensemble la file d’attente persistante, l’idempotence par événement, la reprise des erreurs transitoires, l’arrêt sur rejet définitif ou quota, la protection des destinataires, le contrôle d’usage et le rapprochement des événements de livraison. Documenter la règle de rétention, les variables propres à la production, le plafond d’envoi et la procédure d’arrêt. Le bouton de test actuel ne lance aucun traitement automatique.
