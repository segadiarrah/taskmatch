# Recette du paiement TaskMatch du 8 décembre 2026

La recette utilise le sandbox de la plateforme Tauraco déjà employé pour TaskMatch en septembre. L’application, PostgreSQL, le cache et le worker de cette recette sont isolés de la production. Les objets de test sont identifiés comme tels chez le prestataire. Les résultats sont exclus des statistiques commerciales. [Preuve de septembre](../DELIVERY-STRIPE-2026-09-24.md) · [Procédure d’exploitation](../STRIPE-OPERATIONS.md)

| Contrôle | Observation |
|---|---|
| Authentification | À 19 h 02 UTC, une valeur de simulation locale a été refusée (HTTP 401). À 19 h 30 UTC, la référence privée prévue pour le sandbox partagé a permis la lecture du compte (HTTP 200). Le mode test a été vérifié avant les opérations. |
| Devis et création de session | Deux devis ont été approuvés par les entrées applicatives. Pour chacun, deux demandes de paiement ont retourné la même session du prestataire. |
| Annulation avant paiement | Une des sessions a expiré sans règlement. Le worker a traité l’événement signé correspondant. |
| Encaissement | Le second paiement a été effectué sur la page de paiement hébergée. Le prestataire a capturé 10,00 EUR de test et la base isolée a enregistré le financement comme payé. |
| Notification et rejeu | La CLI officielle a acheminé les événements de la session payée et de la session expirée. Le worker a traité les événements signés. Chaque relivraison a obtenu HTTP 200 et le registre conserve un seul enregistrement par événement. |
| Inscription du bénéficiaire | Le parcours hébergé du compte Express a demandé une intervention humaine au contrôle hCaptcha. Au dernier point observé sur ce parcours, la capacité de transfert était inactive. |

Une capture confirme le paiement du client dans le sandbox. Un transfert crédite le solde d’un bénéficiaire connecté. Un versement bancaire demande une preuve supplémentaire de la part du prestataire. Les opérations suivantes ont été rapprochées par la lecture des objets du prestataire et de la base TaskMatch.

| Cas vérifié | Résultat et conséquence |
|---|---|
| Mission de 10,00 EUR prise, livrée et acceptée | Le prestataire a comptabilisé la charge dans le solde de plateforme en USD. Le sandbox active le règlement USD et désactive le règlement EUR. La charge ne pouvait donc pas financer le transfert en EUR prévu pour cette mission. Aucun transfert au bénéficiaire, même après activation de la capacité du compte de test. |
| Reprise de cette mission | L’ancienne tentative laissait le paiement en traitement et empêchait le remboursement. Le worker corrigé a relu les transferts existants puis la transaction de solde de la charge, conservé la trace de la tentative et classé l’allocation comme bloquée avec le motif de devise. La demande normale de remboursement a alors abouti. Après trois appels administratifs, un seul remboursement intégral de 10,00 EUR existe chez le prestataire. |
| Remboursement indépendant | Sur une deuxième charge capturée de 11,00 EUR, deux demandes de remboursement ont produit un seul remboursement intégral. |
| Contrôle indépendant en USD | Sur une charge dédiée du sandbox, un transfert de 4,00 USD a reçu le même identifiant lors d’une seconde demande idempotente. Il a ensuite été renversé et la charge remboursée. Une autre fixture a produit un versement bancaire simulé de 1,00 USD, confirmé payé par le prestataire. Aucun de ces fonds n’a financé l’allocation de la mission en EUR. |

Pour terminer la validation de la mission rémunérée en EUR, il faut effectuer une nouvelle capture dans un sandbox qui règle en EUR, puis constater un transfert de la même devise pour cette mission. Le réglage du compte partagé et la devise des contrats ont été conservés. [Contraintes d’un transfert rattaché à une charge](https://docs.stripe.com/connect/separate-charges-and-transfers) · [Règlement dans plusieurs devises](https://docs.stripe.com/payouts/multi-currency-settlement)
