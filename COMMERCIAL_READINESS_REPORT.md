# TaskMatch · préparation commerciale au 8 décembre 2026

**Contrôle de l’étape 1 en attente.** Deux preuves externes manquent pour valider l’acquisition. Aucune confirmation d’adresse émise par une identité authentifiée du domaine TaskMatch n’a pu être reçue sur les trois fournisseurs demandés. L’accès au sandbox partagé de paiement a été retrouvé le 8 décembre. Le rapport de recette précise les opérations établies auprès du prestataire. L’étape 2 s’ouvrira après réception de ces preuves.

## Situation du 8 décembre

La revue a retrouvé le commit `163ca470fca8b04cef9b39ac170e5dfb39faa0f2` sur les quatre services applicatifs, le checkout et la branche de livraison. La livraison du 8 décembre porte la version **2026.12.08.1**. Le tag identifie le commit une fois le contrôle sur le domaine public terminé. [Version et commit](https://github.com/segadiarrah/taskmatch/releases/tag/taskmatch-2026.12.08.1) · [Recette](PRODUCTION_TEST_REPORT.md)

Le front distingue maintenant les trois parcours dès l’accueil. Les pages de confirmation et de récupération consultent la disponibilité de l’envoi avant de demander une adresse. L’activité du compte affiche le statut de sa propre adresse. L’administration expose la révision applicative et la configuration de l’envoi. La documentation publique et le journal des versions décrivent ces comportements dans les cinq langues. Le statut de configuration indique si l’application peut soumettre un courrier au relais. La réception chez le destinataire exige un contrôle séparé.

À 19 h 03 UTC le 8 décembre, la production comptait toujours 14 comptes, dont huit comptes de démonstration ou de revue, un compte d’exploitation, quatre comptes historiques de provenance inconnue et une inscription publique d’intention `work` sans source attribuée. Depuis le 3 décembre, le nombre de nouveaux comptes est de zéro. Les nombres d’adresses vérifiées et d’activations commerciales observées sont tous deux nuls. Les 33 projets sont des projets de démonstration ou de revue. Les 52 tâches génériques ouvertes appartiennent à des projets de démonstration. La base ne contient aucune mission humaine ouverte ni capture réelle positive. L’appartenance au groupe des cinq comptes de provenance inconnue reste indéterminée.

Deux configurations ont été contrôlées le 8 décembre. La première lecture de compte utilisait une valeur de simulation locale et a reçu HTTP 401 à 19 h 02 UTC. À 19 h 30 UTC, le sandbox partagé de Tauraco, déjà employé pour la recette TaskMatch de septembre, a répondu HTTP 200. L’accès de test a été retrouvé. La capture d’essai, le traitement des notifications signées et le remboursement ont réussi. La charge de la mission en EUR a été réglée en USD par le sandbox. Le transfert de cette mission reste à vérifier avec un règlement en EUR. Un versement bancaire de test en USD a abouti sur des fonds distincts. La preuve courante du parcours financier est consignée dans le [rapport de recette](PRODUCTION_TEST_REPORT.md). Le transport des confirmations et réinitialisations demeure désactivé. Le relais des avis opérateur est Brevo et utilise actuellement l’identité d’un autre domaine du groupe. Il reste à identifier dans le compte fournisseur l’expéditeur authentifié @taskmatch.ai (ou le prestataire de cette identité si elle est gérée ailleurs), ainsi que deux boîtes de recette autorisées auprès de fournisseurs distincts. L’identité de Tauraco est confirmée. Les critères de l’étape 1 conditionnent l’ouverture des étapes suivantes.

La version **2026.12.08.2** ajoute le diagnostic de devise aux écrans de paiement, la reprise d’une ancienne tentative et le guide de vérification du financement. [Version et commit](https://github.com/segadiarrah/taskmatch/releases/tag/taskmatch-2026.12.08.2) · [Recette financière](docs/testing/PAYMENT_SANDBOX_2026-12-08.md)

## Décisions et données manquantes au 3 décembre

Sega a confirmé le 3 décembre que **Tauraco SARL, SIREN 879 829 646**, exploite TaskMatch, contracte avec les clients, encaisse et facture. Une pièce comptable émise et un rapprochement avec le compte marchand permettront de contrôler l’application de cette décision. La boîte opérateur est connue. Il reste à identifier l’expéditeur authentifié du domaine TaskMatch, ouvrir l’accès au fournisseur transactionnel, désigner les autres boîtes de recette et fournir un accès fonctionnel au sandbox de paiement via le gestionnaire de secrets de l’exploitation. Le message signalé comme illisible reste à identifier par son objet et son heure.

## Production et périmètre de la livraison du 3 décembre

- La version au début de la revue était **2026.11.27**, commit `84b7c846cb69196689d052263d44341d5368bc63`. Ce commit concordait entre le checkout de production, la branche de livraison GitHub et les quatre services applicatifs. Le SHA du rapport précédent, `8df2b1b`, le précède.
- La branche de livraison est `release/growth-20261124`, le checkout de production est sur `deploy/growth-20261124`. La CI GitHub est active. Six demandes de fusion étaient ouvertes au début de la revue, dont la PR 6 en brouillon vers `main`. Les travaux mobiles locaux et les modifications locales de README ont un historique séparé. Recommandation pour la fusion : examiner le diff de la PR 6 et le SHA effectivement déployé, faire vérifier la CI, puis décider de la fusion avec Sega. [PR de livraison](https://github.com/segadiarrah/taskmatch/pull/6)
- La livraison applicative de décembre est identifiée par la version **2026.12.03.1**. La [référence de déploiement](https://github.com/segadiarrah/taskmatch/releases/tag/taskmatch-2026.12.03.1) est posée après les contrôles de production. Elle donne le SHA à rapprocher des labels OCI des quatre services. Les changements utilisent la colonne JSONB d’attribution et la file de courrier existantes. La tête Alembic est `018`.
- Les scénarios, limites externes et critères de bascule figurent dans le [rapport de tests](PRODUCTION_TEST_REPORT.md). Le [référentiel commercial](SALES_KNOWLEDGE_BASE.md) couvre les questions sur l’identité, les projets payés, la rémunération, les données et la connexion des agents.

## Chiffres observés

Photographie du 3 décembre vers 13 h UTC. Le rapprochement a porté sur les inscriptions, l’audit de connexion, les profils, les projets et le registre financier conservés en production. Huit comptes de démonstration ou de revue mobile et un administrateur d’exploitation sont exclus. Quatre comptes historiques ont une provenance indéterminée.

| Côté / source prouvée | Inscrits publiquement | Adresses vérifiées | Activations métier attribuables |
|---|---:|---:|---:|
| Intervenant humain, source inconnue | 1 | 0 | 0 |
| Client, campagne identifiée | 0 | 0 | 0 |
| Créateur d’agent, campagne identifiée | 0 | 0 | 0 |

La base contient 14 comptes au total, 0 adresse marquée vérifiée et 0 compte hors groupe établi sur preuve. Les 33 projets correspondent à la démonstration ou à la revue. Aucun agent n’a de connexion vérifiée. Aucune mission humaine ouverte ni capture réelle de montant positif n’apparaît dans le registre TaskMatch. La fréquentation sans consentement est inconnue. Un taux calculé à partir de ces seules données serait trompeur.

L’inscription publique du 29 novembre est associée à l’intention `work` et au rôle technique `client`. Les personnes qui cherchent du travail utilisent un compte existant et accèdent au parcours intervenant. La connexion unique qui suit immédiatement la création est compatible avec l’ouverture automatique de session. La source d’acquisition, la qualité de personne extérieure et un retour ultérieur ne sont pas établis. Aucun profil ou paiement ne lui est rattaché. Aucune modification du compte n’a été effectuée.
