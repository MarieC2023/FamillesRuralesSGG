# Politique des alertes automatiques

La migration 011 ajoute une politique, les réservations d’envoi et l’historique des décisions. La file commence **suspendue**, sans plafond fournisseur attesté ni transport automatique. Les scripts historiques épinglés conservent leurs empreintes et leur périmètre fictif.

Dans Maintenance Admin+ ouvrir Configurer les alertes, puis Charger la politique d’envoi. Les valeurs initiales sont 10 messages par jour UTC, 100 par mois UTC et trois tentatives. Une attestation fournisseur valable est requise pour configurer les plafonds. Le nombre de tentatives reste limité à trois et peut être abaissé. La preuve fraîche est requise pour modifier ces valeurs ou reprendre. L’arrêt d’urgence est accessible immédiatement à la session Admin+ et inscrit une décision, y compris si un autre onglet vient d’enregistrer des réglages. Le transport automatique reste désactivé même quand la politique permet à une simulation de traiter sa file.

| Situation | Comportement |
| --- | --- |
| Incident répété | Même incident, catégorie et identifiant de destinataire donnent la même entrée. Le producteur futur doit définir un identifiant par épisode, sans donnée personnelle. |
| Temporaire | Délais de 15 puis 30 minutes. Ne jamais dépasser la limite de tentatives effective. |
| Rejet définitif | État terminal et aucun nouvel envoi de l’entrée. |
| Quota fournisseur | État distinct et pause de toutes les nouvelles réservations jusqu’au lendemain UTC, dans la limite des tentatives et des plafonds. Vérifier au pilote le cas d’un quota fournisseur qui se rétablit uniquement le mois suivant. |
| Résultat incertain | Consulter la remise précédente. Un état incertain diffère encore. Un état remis ou rejeté se réconcilie sans renvoyer. Un nouvel envoi exige la preuve d’absence et une tentative disponible. |
| Suspension | Relecture du même verrou avant l’effet externe. Un traitement réservé puis suspendu est annulé. Une opération déjà autorisée peut aller à son terme et reste à rapprocher. |
| Reprise | Les anciennes entrées ne déclenchent plus d’envoi. Une réservation au plus par dix minutes, au sein des plafonds UTC. Chaque réservation est comptée, y compris si le résultat reste inconnu ou si l’envoi est annulé. |

Le journal remonte les décisions et tentatives sans adresses. L’observation d’une remise dans une simulation ne prouve aucune livraison réelle. Avant un éventuel branchement, qualifier l’idempotence chez le fournisseur, le respect du signal d’annulation, la vérification d’une remise et le quota tenant compte des autres expéditeurs du compte. Prévoir des clés par environnement et distinguer l’acceptation applicative, l’acceptation fournisseur, la remise SMTP et la réception humaine. Aucun déclencheur ni transport automatique n’est raccordé.
