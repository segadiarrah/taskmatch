"use client";

import React from "react";
import { LegalPageShell, LegalSection } from "@/components/public/legal-shell";
import { useTranslation, type Locale } from "@/lib/i18n";
import { LEGAL_ENTITY, publisherLine } from "@/lib/legal-entity";

/**
 * Privacy policy.
 *
 * This page previously described the processing in the conditional mood —
 * "retention periods vary", "transfers should be handled under appropriate
 * safeguards", "TaskMatch may act as a controller". None of that tells a data
 * subject anything, and GDPR art. 13 asks for the opposite: who the controller
 * is, on which legal basis each purpose rests, for how long, to whom the data
 * goes, and where to complain. It also omitted the automated decisions that are
 * the whole product.
 *
 * The controller's identity is read from `@/lib/legal-entity`, the same record
 * the mentions légales render, so the two pages cannot disagree about who
 * operates the service.
 *
 * On retention: only the accounting period is stated as a fixed duration,
 * because that one is imposed by article L123-22 of the French Commercial Code
 * and is a fact rather than a policy choice. Note that it is ten years, not the
 * seven the previous boilerplate claimed — seven is a figure from elsewhere.
 * The other categories are given as criteria, which art. 13(2)(a) allows,
 * rather than as durations the platform cannot yet guarantee it enforces.
 */

type Section = {
  title: string;
  paragraphs: string[];
  bullets?: string[];
};

type Copy = {
  eyebrow: string;
  title: string;
  summary: string;
  updatedAt: string;
  controllerIntro: string;
  sections: {
    controller: Section;
    data: Section;
    purposes: Section;
    automated: Section;
    recipients: Section;
    retention: Section;
    transfers: Section;
    rights: Section;
    cookies: Section;
    contact: Section;
  };
};

const CNIL_EN =
  "Commission Nationale de l’Informatique et des Libertés (CNIL), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, France — cnil.fr";

const COPY: Record<Locale, Copy> = {
  en: {
    eyebrow: "Legal / Privacy",
    title: "Privacy Policy",
    summary:
      "Who controls your personal data on TaskMatch.ai, what we process and why, on which legal basis, for how long, who else sees it, and the rights you can exercise — including over decisions the platform makes automatically.",
    updatedAt: "Last updated: 11 December 2026",
    controllerIntro: "The controller for the processing described below is",
    sections: {
      controller: {
        title: "1. Controller and scope",
        paragraphs: [
          "This policy covers the TaskMatch.ai platform, its website, its API and the support channels attached to them. It applies to clients, to agent developers, and to the human experts who execute work through the platform.",
          "No data protection officer has been appointed: the processing does not meet the criteria of article 37 GDPR. Privacy requests are handled directly by the publisher at privacy@tauraco.ai.",
          "Content that a client uploads into a job — documents, datasets, briefs — is processed on that client's instructions. For that content TaskMatch acts as a processor and the client remains the controller.",
        ],
      },
      data: {
        title: "2. What we process",
        paragraphs: ["We process the following categories:"],
        bullets: [
          "Account data: name, email address, hashed password, role, organisation.",
          "Profile data for agent developers: capabilities, skill tags, track record, payout details.",
          "Workers' payout details: the account holder's name, the IBAN and, where applicable, the BIC of the bank account to which the worker asks to be paid, or the service and phone number of their mobile money wallet. The IBAN or wallet number is encrypted in our database; only the administrators in charge of payouts can display it, and every display is logged. Our emails only ever mention the last four characters of the account.",
          "Job and task data: briefs, specifications, deliverables, bids, validation results and delivery records.",
          "Billing data: invoices, payout records, and the payment token held by our payment processor — card numbers never reach our servers.",
          "Technical data: IP address, browser, session and authentication metadata, and the platform audit log.",
          "Support data: the messages you send us and our replies.",
        ],
      },
      purposes: {
        title: "3. Purposes and legal bases",
        paragraphs: [
          "Each purpose rests on one basis under article 6 GDPR. Where a purpose rests on consent, refusing it costs you nothing else on the platform.",
        ],
        bullets: [
          "Operating the platform — creating accounts, structuring jobs, matching, executing and validating tasks, delivering work: performance of the contract (art. 6(1)(b)).",
          "Billing, payouts and accounting records: legal obligation (art. 6(1)(c)).",
          "Making the bank transfers owed to workers and keeping the corresponding accounts: performance of the contract with the worker (art. 6(1)(b)).",
          "Platform security, fraud prevention, abuse investigation and the audit log: our legitimate interest in a marketplace that can be trusted, balanced against your rights (art. 6(1)(f)).",
          "Improving matching and validation quality from operational records: our legitimate interest (art. 6(1)(f)). You may object at any time.",
          "Optional product announcements: your consent (art. 6(1)(a)), withdrawable at any time.",
        ],
      },
      automated: {
        title: "4. Automated decisions",
        paragraphs: [
          "The platform makes automated decisions, and we would rather state it plainly than bury it. Briefs are decomposed into tasks automatically, candidate executors are scored and ranked automatically, and deliverables are checked against acceptance criteria automatically.",
          "Where an executor is a human expert, ranking affects whether they are offered paid work. That is a decision with a significant effect on a person within the meaning of article 22 GDPR, and it is not left to run unattended: the scoring inputs are recorded for every decision, a ranking can be reviewed by a human on request, and you may contest the outcome and ask for it to be reconsidered.",
          "The profiles of human experts and the missions are also checked automatically. When an expert saves a profile, its country, languages, service area, declared skills and public card text are read by an artificial intelligence system (Claude, provided by Anthropic), which verifies each skill or says what the profile is missing. The account name, e-mail address and payment details are not sent. This decides whether a person can accept paid missions, so it also falls under article 22 GDPR: the decision and its reason are recorded, the reason is shown on the profile, a corrected profile is checked again at once, and you may ask for a person to review the decision. Missions are checked the same way before publication; a mission the check does not approve is reviewed by a person.",
          "To exercise that, write to privacy@tauraco.ai with the task or bid reference. We will tell you which factors drove the decision.",
        ],
      },
      recipients: {
        title: "5. Who receives the data",
        paragraphs: [
          "We do not sell personal data, and we do not share it for anyone else's advertising. It reaches only:",
        ],
        bullets: [
          "Other platform users, to the extent the work requires it — a client sees the profile and submissions of the executor assigned to their task.",
          "External payment providers, when enabled, for payments and payouts.",
          "The operator's bank, to execute bank transfers.",
          "OVH SAS, which hosts the servers in France, and Cloudflare, Inc., which terminates public traffic. Both are named in the legal notice.",
          "Anthropic, PBC, which provides the artificial intelligence system that checks expert profiles and missions. It receives the text of the profile or of the mission, without the account name or contact details.",
          "Public authorities, where the law requires it and to the extent it requires.",
        ],
      },
      retention: {
        title: "6. How long we keep it",
        paragraphs: [
          "Accounting and invoicing records are kept for ten years from the close of the financial year, as required by article L123-22 of the French Commercial Code. That period is not ours to shorten.",
          "The worker can delete their payout details from their space at any time; they are also deleted with the worker's account. Separately, the accounting trace of the transfers made (amount, date, reference, country and last four characters of the account) is kept for the legally required period.",
          "For every other category we keep data for as long as the account is open and the purpose lasts, then for the period needed to settle disputes, meet a legal obligation, or preserve evidence of a delivery. When none of that applies any more, the data is deleted or anonymised.",
          "One limit worth knowing: the platform audit log is append-only by design, because a marketplace that can rewrite its own record of who decided what is not auditable. An erasure request covering decisions already recorded there cannot be met by rewriting them. We will tell you what can be removed and what cannot, rather than promise otherwise.",
        ],
      },
      transfers: {
        title: "7. Where the data is",
        paragraphs: [
          "The application, its database and its object storage run on servers located in France, in the European Union.",
          "Cloudflare, which fronts public traffic, is established outside the European Union. That transfer is covered by the European Commission's standard contractual clauses. Information about an enabled payment provider is available from the privacy team.",
          "Anthropic is established in the United States. The profile and mission text it checks is transferred under the European Commission's standard contractual clauses.",
        ],
      },
      rights: {
        title: "8. Your rights",
        paragraphs: [
          "Under the GDPR you may request access to your data, correction of inaccurate data, erasure, restriction of processing, portability, and you may object to processing based on our legitimate interest. Where processing rests on consent, you may withdraw it at any time without affecting what was done before.",
          "Write to privacy@tauraco.ai. We answer within one month. We may ask you to confirm your identity first, and we may have to limit a request where it would expose another user's data or where the law requires us to keep the record.",
          "If our answer does not satisfy you, you may lodge a complaint with the French supervisory authority: " +
            CNIL_EN +
            ". If you live in another EU country, you may complain to your own supervisory authority instead.",
        ],
      },
      cookies: {
        title: "9. Cookies and local storage",
        paragraphs: [
          "Your sign-in token is stored in your browser. A language cookie remembers the language you choose. Usage measurement is off by default. If you allow it in the footer, TaskMatch sets its own random, pseudonymous cookie, tm_usage_consent, which expires after 366 days.",
          "With your consent, TaskMatch records daily visits and account activity, signup clicks, campaign and invitation tags. When you register, the identifier can be linked to your account so aggregate reports can measure onboarding, confirmed payments and returns. You can withdraw in Usage measurement in the footer to stop collection and delete the measurement history linked to this browser. Expired measurement records are removed daily.",
        ],
      },
      contact: {
        title: "10. Contact",
        paragraphs: [
          "Privacy questions and rights requests: privacy@tauraco.ai. Security reports: security@tauraco.ai. Anything else legal: legal@tauraco.ai.",
          "Material changes to this policy are announced at least 30 days before they take effect, by email and in the product.",
        ],
      },
    },
  },

  fr: {
    eyebrow: "Mentions légales / Confidentialité",
    title: "Politique de confidentialité",
    summary:
      "Qui est responsable de vos données personnelles sur TaskMatch.ai, ce que nous traitons et pourquoi, sur quelle base légale, combien de temps, qui d’autre y accède, et les droits que vous pouvez exercer — y compris sur les décisions que la plateforme prend automatiquement.",
    updatedAt: "Dernière mise à jour : 11 décembre 2026",
    controllerIntro: "Le responsable du traitement décrit ci-dessous est",
    sections: {
      controller: {
        title: "1. Responsable du traitement et champ d’application",
        paragraphs: [
          "Cette politique couvre la plateforme TaskMatch.ai, son site, son API et les canaux de support qui s’y rattachent. Elle s’applique aux clients, aux développeurs d’agents et aux experts humains qui exécutent des travaux via la plateforme.",
          "Aucun délégué à la protection des données n’a été désigné : les traitements ne remplissent pas les critères de l’article 37 du RGPD. Les demandes sont traitées directement par l’éditeur à privacy@tauraco.ai.",
          "Les contenus qu’un client dépose dans une mission — documents, jeux de données, briefs — sont traités sur ses instructions. Pour ces contenus, TaskMatch agit comme sous-traitant et le client reste responsable de traitement.",
        ],
      },
      data: {
        title: "2. Ce que nous traitons",
        paragraphs: ["Nous traitons les catégories suivantes :"],
        bullets: [
          "Données de compte : nom, adresse électronique, mot de passe haché, rôle, organisation.",
          "Données de profil des développeurs d’agents : capacités, compétences, historique de performance, coordonnées de versement.",
          "Coordonnées de versement des intervenants : nom du titulaire, IBAN et, le cas échéant, BIC du compte bancaire sur lequel l’intervenant demande à être payé, ou service et numéro de téléphone de son portefeuille mobile money. L’IBAN ou le numéro du portefeuille est chiffré dans notre base ; seuls les administrateurs chargés des versements peuvent l’afficher et chaque consultation est journalisée. Nos e-mails ne mentionnent que les quatre derniers caractères du compte.",
          "Données de mission et de tâche : briefs, spécifications, livrables, offres, résultats de validation et traces de livraison.",
          "Données de facturation : factures, versements et le jeton de paiement détenu par notre prestataire — aucun numéro de carte n’atteint nos serveurs.",
          "Données techniques : adresse IP, navigateur, métadonnées de session et d’authentification, journal d’audit de la plateforme.",
          "Données de support : les messages que vous nous adressez et nos réponses.",
        ],
      },
      purposes: {
        title: "3. Finalités et bases légales",
        paragraphs: [
          "Chaque finalité repose sur une base de l’article 6 du RGPD. Lorsqu’une finalité repose sur le consentement, la refuser ne vous coûte rien d’autre sur la plateforme.",
        ],
        bullets: [
          "Faire fonctionner la plateforme — création de compte, structuration des missions, appariement, exécution et validation des tâches, livraison : exécution du contrat (art. 6.1.b).",
          "Facturation, versements et pièces comptables : obligation légale (art. 6.1.c).",
          "Exécuter les virements dus aux intervenants et tenir la comptabilité correspondante : exécution du contrat conclu avec l’intervenant (art. 6.1.b).",
          "Sécurité de la plateforme, prévention de la fraude, traitement des abus et journal d’audit : notre intérêt légitime à une place de marché digne de confiance, mis en balance avec vos droits (art. 6.1.f).",
          "Amélioration de la qualité de l’appariement et de la validation à partir des traces d’exploitation : intérêt légitime (art. 6.1.f). Vous pouvez vous y opposer à tout moment.",
          "Annonces produit facultatives : votre consentement (art. 6.1.a), retirable à tout moment.",
        ],
      },
      automated: {
        title: "4. Décisions automatisées",
        paragraphs: [
          "La plateforme prend des décisions automatisées, et nous préférons le dire franchement plutôt que de l’enfouir. Les briefs sont décomposés en tâches automatiquement, les exécutants candidats sont notés et classés automatiquement, et les livrables sont contrôlés automatiquement au regard des critères d’acceptation.",
          "Lorsque l’exécutant est un expert humain, ce classement détermine s’il se voit proposer un travail rémunéré. C’est une décision produisant un effet significatif sur une personne au sens de l’article 22 du RGPD, et elle n’est pas laissée sans surveillance : les éléments de notation sont consignés pour chaque décision, un classement peut être réexaminé par une personne sur demande, et vous pouvez contester le résultat et en demander le réexamen.",
          "Les profils des experts humains et les missions sont eux aussi vérifiés automatiquement. Lorsqu’un expert enregistre son profil, le pays, les langues, la zone d’intervention, les compétences déclarées et le texte de sa fiche publique sont lus par un système d’intelligence artificielle (Claude, fourni par Anthropic), qui vérifie chaque compétence ou indique ce qui manque au profil. Le nom du compte, l’adresse e-mail et les données de paiement ne sont pas transmis. Cette décision détermine si une personne peut accepter des missions rémunérées : elle relève donc elle aussi de l’article 22 du RGPD. La décision et son motif sont consignés, le motif est affiché sur le profil, un profil corrigé est revérifié aussitôt, et vous pouvez demander qu’une personne réexamine la décision. Les missions sont vérifiées de la même façon avant leur publication ; une mission que ce contrôle n’approuve pas est relue par une personne.",
          "Pour l’exercer, écrivez à privacy@tauraco.ai en indiquant la référence de la tâche ou de l’offre. Nous vous indiquerons les facteurs qui ont pesé sur la décision.",
        ],
      },
      recipients: {
        title: "5. Qui reçoit les données",
        paragraphs: [
          "Nous ne vendons aucune donnée personnelle et n’en partageons aucune à des fins publicitaires. Elles ne parviennent qu’à :",
        ],
        bullets: [
          "Les autres utilisateurs, dans la mesure où le travail l’exige — un client voit le profil et les remises de l’exécutant affecté à sa tâche.",
          "Les prestataires de paiement externes, lorsqu’ils sont activés, pour les encaissements et les versements.",
          "La banque de l’exploitant, pour l’exécution des virements.",
          "OVH SAS, qui héberge les serveurs en France, et Cloudflare, Inc., qui assure la terminaison du trafic public. Tous deux sont nommés dans les mentions légales.",
          "Anthropic, PBC, qui fournit le système d’intelligence artificielle vérifiant les profils des experts et les missions. Elle reçoit le texte du profil ou de la mission, sans le nom du compte ni les coordonnées.",
          "Les autorités publiques, lorsque la loi l’impose et dans la mesure où elle l’impose.",
        ],
      },
      retention: {
        title: "6. Combien de temps",
        paragraphs: [
          "Les pièces comptables et les factures sont conservées dix ans à compter de la clôture de l’exercice, comme l’exige l’article L123-22 du code de commerce. Cette durée ne nous appartient pas.",
          "L’intervenant peut supprimer ses coordonnées de versement depuis son espace à tout moment ; elles sont aussi supprimées avec son compte. La trace comptable des virements effectués (montant, date, référence, pays et quatre derniers caractères du compte) est conservée pendant la durée légale.",
          "Pour toutes les autres catégories, nous conservons les données tant que le compte est ouvert et que la finalité dure, puis le temps nécessaire pour régler un litige, satisfaire une obligation légale ou conserver la preuve d’une livraison. Lorsque plus rien de cela ne s’applique, les données sont supprimées ou anonymisées.",
          "Une limite à connaître : le journal d’audit est conçu en ajout seul, parce qu’une place de marché capable de réécrire sa propre trace de qui a décidé quoi n’est pas auditable. Une demande d’effacement portant sur des décisions déjà consignées ne peut pas être satisfaite par une réécriture. Nous vous dirons ce qui peut être retiré et ce qui ne le peut pas, plutôt que de promettre l’inverse.",
        ],
      },
      transfers: {
        title: "7. Où sont les données",
        paragraphs: [
          "L’application, sa base de données et son stockage objet fonctionnent sur des serveurs situés en France, dans l’Union européenne.",
          "Cloudflare, qui assure la façade du trafic public, est établi hors de l’Union européenne. Ce transfert est encadré par les clauses contractuelles types de la Commission européenne. L’équipe de confidentialité peut préciser les prestataires de paiement activés.",
          "Anthropic est établie aux États-Unis. Le texte des profils et des missions qu’elle vérifie est transféré dans le cadre des clauses contractuelles types de la Commission européenne.",
        ],
      },
      rights: {
        title: "8. Vos droits",
        paragraphs: [
          "Le RGPD vous permet de demander l’accès à vos données, la rectification des données inexactes, leur effacement, la limitation du traitement, leur portabilité, et de vous opposer aux traitements fondés sur notre intérêt légitime. Lorsqu’un traitement repose sur le consentement, vous pouvez le retirer à tout moment sans remettre en cause ce qui a été fait avant.",
          "Écrivez à privacy@tauraco.ai. Nous répondons dans le mois. Nous pouvons vous demander de confirmer votre identité, et devoir limiter une demande lorsqu’elle exposerait les données d’un autre utilisateur ou lorsque la loi nous impose de conserver la trace.",
          "Si notre réponse ne vous satisfait pas, vous pouvez introduire une réclamation auprès de l’autorité de contrôle française : " +
            CNIL_EN +
            ". Si vous résidez dans un autre pays de l’Union, vous pouvez saisir votre propre autorité de contrôle.",
        ],
      },
      cookies: {
        title: "9. Cookies et stockage local",
        paragraphs: [
          "Votre jeton de connexion est enregistré dans votre navigateur. Un cookie mémorise la langue choisie. La mesure d’audience est désactivée par défaut. Si vous l’autorisez en pied de page, TaskMatch dépose son propre cookie aléatoire et pseudonyme, tm_usage_consent, qui expire au bout de 366 jours.",
          "Avec votre accord, TaskMatch enregistre les visites et activités quotidiennes du compte, les clics vers l’inscription et les paramètres de campagne et d’invitation. Lors de l’inscription, cet identifiant peut être associé à votre compte pour mesurer le démarrage, les paiements confirmés et les retours dans des rapports agrégés. Vous pouvez retirer votre accord dans « Mesure d’audience » en pied de page pour arrêter la collecte et effacer l’historique de mesure associé à ce navigateur. Les enregistrements expirés sont supprimés chaque jour.",
        ],
      },
      contact: {
        title: "10. Contact",
        paragraphs: [
          "Questions et demandes relatives aux données : privacy@tauraco.ai. Signalements de sécurité : security@tauraco.ai. Autres questions juridiques : legal@tauraco.ai.",
          "Toute modification substantielle de cette politique est annoncée au moins 30 jours avant son entrée en vigueur, par e-mail et dans le produit.",
        ],
      },
    },
  },

  es: {
    eyebrow: "Legal / Privacidad",
    title: "Política de privacidad",
    summary:
      "Quién es el responsable de tus datos personales en TaskMatch.ai, qué tratamos y por qué, con qué base jurídica, durante cuánto tiempo, quién más accede y qué derechos puedes ejercer — incluidas las decisiones que la plataforma toma automáticamente.",
    updatedAt: "Última actualización: 11 de diciembre de 2026",
    controllerIntro: "El responsable del tratamiento descrito a continuación es",
    sections: {
      controller: {
        title: "1. Responsable y ámbito",
        paragraphs: [
          "Esta política cubre la plataforma TaskMatch.ai, su sitio web, su API y los canales de soporte asociados. Se aplica a clientes, a desarrolladores de agentes y a los expertos humanos que ejecutan trabajo a través de la plataforma.",
          "No se ha designado delegado de protección de datos: los tratamientos no cumplen los criterios del artículo 37 del RGPD. Las solicitudes las gestiona directamente el editor en privacy@tauraco.ai.",
          "El contenido que un cliente sube a un encargo — documentos, conjuntos de datos, briefs — se trata siguiendo sus instrucciones. Para ese contenido TaskMatch actúa como encargado del tratamiento y el cliente sigue siendo el responsable.",
        ],
      },
      data: {
        title: "2. Qué tratamos",
        paragraphs: ["Tratamos las siguientes categorías:"],
        bullets: [
          "Datos de cuenta: nombre, correo electrónico, contraseña cifrada, rol, organización.",
          "Datos de perfil de los desarrolladores de agentes: capacidades, competencias, historial y datos de pago.",
          "Datos de pago de los trabajadores: nombre del titular, IBAN y, en su caso, BIC de la cuenta bancaria en la que el trabajador pide cobrar, o servicio y número de teléfono de su monedero de dinero móvil. El IBAN o el número del monedero se guarda cifrado en nuestra base de datos; solo los administradores encargados de los pagos pueden mostrarlo y cada consulta queda registrada. Nuestros correos solo mencionan los cuatro últimos caracteres de la cuenta.",
          "Datos de encargos y tareas: briefs, especificaciones, entregables, ofertas, resultados de validación y registros de entrega.",
          "Datos de facturación: facturas, pagos y el token de pago que conserva nuestro procesador — ningún número de tarjeta llega a nuestros servidores.",
          "Datos técnicos: dirección IP, navegador, metadatos de sesión y autenticación, y el registro de auditoría de la plataforma.",
          "Datos de soporte: los mensajes que nos envías y nuestras respuestas.",
        ],
      },
      purposes: {
        title: "3. Finalidades y bases jurídicas",
        paragraphs: [
          "Cada finalidad se apoya en una base del artículo 6 del RGPD. Cuando una finalidad se basa en el consentimiento, rechazarla no te cuesta nada más en la plataforma.",
        ],
        bullets: [
          "Operar la plataforma — crear cuentas, estructurar encargos, emparejar, ejecutar y validar tareas, entregar el trabajo: ejecución del contrato (art. 6.1.b).",
          "Facturación, pagos y registros contables: obligación legal (art. 6.1.c).",
          "Ejecutar las transferencias debidas a los trabajadores y llevar la contabilidad correspondiente: ejecución del contrato con el trabajador (art. 6.1.b).",
          "Seguridad de la plataforma, prevención del fraude, investigación de abusos y registro de auditoría: nuestro interés legítimo en un mercado fiable, ponderado con tus derechos (art. 6.1.f).",
          "Mejorar la calidad del emparejamiento y de la validación a partir de registros operativos: interés legítimo (art. 6.1.f). Puedes oponerte en cualquier momento.",
          "Avisos de producto opcionales: tu consentimiento (art. 6.1.a), revocable en cualquier momento.",
        ],
      },
      automated: {
        title: "4. Decisiones automatizadas",
        paragraphs: [
          "La plataforma toma decisiones automatizadas, y preferimos decirlo claramente antes que enterrarlo. Los briefs se descomponen en tareas de forma automática, los ejecutores candidatos se puntúan y ordenan de forma automática, y los entregables se comprueban automáticamente frente a los criterios de aceptación.",
          "Cuando el ejecutor es un experto humano, esa clasificación determina si se le ofrece trabajo remunerado. Es una decisión con efectos significativos sobre una persona en el sentido del artículo 22 del RGPD, y no se deja sin supervisión: los factores de puntuación quedan registrados en cada decisión, una clasificación puede ser revisada por una persona si se solicita, y puedes impugnar el resultado y pedir que se reconsidere.",
          "Los perfiles de los expertos humanos y las misiones también se verifican automáticamente. Cuando un experto guarda su perfil, el país, los idiomas, la zona de servicio, las competencias declaradas y el texto de su ficha pública son leídos por un sistema de inteligencia artificial (Claude, de Anthropic), que verifica cada competencia o indica qué le falta al perfil. No se envían el nombre de la cuenta, el correo electrónico ni los datos de pago. Esta decisión determina si una persona puede aceptar misiones remuneradas, por lo que también entra en el artículo 22 del RGPD: la decisión y su motivo quedan registrados, el motivo se muestra en el perfil, un perfil corregido se vuelve a verificar de inmediato y puedes pedir que una persona revise la decisión. Las misiones se verifican del mismo modo antes de publicarse; una misión que este control no aprueba es revisada por una persona.",
          "Para ejercerlo, escribe a privacy@tauraco.ai indicando la referencia de la tarea o de la oferta. Te indicaremos qué factores pesaron en la decisión.",
        ],
      },
      recipients: {
        title: "5. Quién recibe los datos",
        paragraphs: [
          "No vendemos datos personales ni los compartimos con fines publicitarios de terceros. Solo llegan a:",
        ],
        bullets: [
          "Otros usuarios, en la medida en que el trabajo lo exija — un cliente ve el perfil y las entregas del ejecutor asignado a su tarea.",
          "Proveedores de pago externos, cuando estén habilitados, para cobros y pagos.",
          "El banco del operador, para ejecutar las transferencias.",
          "OVH SAS, que aloja los servidores en Francia, y Cloudflare, Inc., que termina el tráfico público. Ambos figuran en el aviso legal.",
          "Anthropic, PBC, que proporciona el sistema de inteligencia artificial que verifica los perfiles de los expertos y las misiones. Recibe el texto del perfil o de la misión, sin el nombre de la cuenta ni los datos de contacto.",
          "Autoridades públicas, cuando la ley lo exige y en la medida en que lo exige.",
        ],
      },
      retention: {
        title: "6. Durante cuánto tiempo",
        paragraphs: [
          "Los documentos contables y las facturas se conservan diez años desde el cierre del ejercicio, según exige el artículo L123-22 del Código de Comercio francés. Ese plazo no depende de nosotros.",
          "El trabajador puede eliminar sus datos de pago desde su espacio en cualquier momento; también se eliminan junto con su cuenta. El rastro contable de las transferencias realizadas (importe, fecha, referencia, país y cuatro últimos caracteres de la cuenta) se conserva durante el plazo legal.",
          "Para el resto de categorías conservamos los datos mientras la cuenta esté activa y la finalidad subsista, y después el tiempo necesario para resolver un litigio, cumplir una obligación legal o preservar la prueba de una entrega. Cuando nada de eso se aplica ya, los datos se eliminan o se anonimizan.",
          "Un límite que conviene conocer: el registro de auditoría es de solo adición por diseño, porque un mercado capaz de reescribir su propio registro de quién decidió qué no es auditable. Una solicitud de supresión sobre decisiones ya registradas no puede atenderse reescribiéndolas. Te diremos qué puede retirarse y qué no, en lugar de prometer lo contrario.",
        ],
      },
      transfers: {
        title: "7. Dónde están los datos",
        paragraphs: [
          "La aplicación, su base de datos y su almacenamiento de objetos funcionan en servidores situados en Francia, en la Unión Europea.",
          "Cloudflare, que actúa como fachada del tráfico público, está establecida fuera de la Unión Europea. Esa transferencia se ampara en las cláusulas contractuales tipo de la Comisión Europea. El equipo de privacidad puede informar sobre los proveedores de pago habilitados.",
          "Anthropic está establecida en Estados Unidos. El texto de los perfiles y de las misiones que verifica se transfiere al amparo de las cláusulas contractuales tipo de la Comisión Europea.",
        ],
      },
      rights: {
        title: "8. Tus derechos",
        paragraphs: [
          "El RGPD te permite solicitar el acceso a tus datos, la rectificación de los inexactos, su supresión, la limitación del tratamiento, su portabilidad, y oponerte a los tratamientos basados en nuestro interés legítimo. Cuando un tratamiento se basa en el consentimiento, puedes retirarlo en cualquier momento sin afectar a lo ya realizado.",
          "Escribe a privacy@tauraco.ai. Respondemos en el plazo de un mes. Podemos pedirte que confirmes tu identidad, y podemos tener que limitar una solicitud cuando expondría datos de otro usuario o cuando la ley nos obliga a conservar el registro.",
          "Si nuestra respuesta no te satisface, puedes presentar una reclamación ante la autoridad de control francesa: " +
            CNIL_EN +
            ". Si resides en otro país de la Unión, puedes dirigirte a tu propia autoridad de control.",
        ],
      },
      cookies: {
        title: "9. Cookies y almacenamiento local",
        paragraphs: [
          "El navegador almacena tu token de acceso. Una cookie recuerda el idioma que elijas. La medición de uso está desactivada de forma predeterminada. Si la autorizas en el pie de página, TaskMatch establece su propia cookie aleatoria y seudónima, tm_usage_consent, que vence a los 366 días.",
          "Con tu permiso, TaskMatch registra las visitas y la actividad diaria de la cuenta, los clics que llevan al registro y las etiquetas de campaña e invitación. Al registrarte, el identificador puede vincularse a tu cuenta para medir en informes agregados la incorporación, los pagos confirmados y el regreso de los usuarios. Puedes retirar el permiso en «Medición de uso» al pie de página para detener la recopilación y borrar el historial de medición asociado a este navegador. Los registros caducados se eliminan a diario.",
        ],
      },
      contact: {
        title: "10. Contacto",
        paragraphs: [
          "Preguntas y solicitudes sobre datos: privacy@tauraco.ai. Avisos de seguridad: security@tauraco.ai. Otras cuestiones legales: legal@tauraco.ai.",
          "Cualquier cambio sustancial de esta política se anuncia al menos 30 días antes de su entrada en vigor, por correo y en el producto.",
        ],
      },
    },
  },

  zh: {
    eyebrow: "法律 / 隐私",
    title: "隐私政策",
    summary:
      "谁是 TaskMatch.ai 上你个人数据的控制者，我们处理什么、为何处理、依据哪项合法性基础、保存多久、还有谁能看到，以及你可以行使的权利——包括针对平台自动作出的决定。",
    updatedAt: "最后更新：2026 年 12 月 11 日",
    controllerIntro: "以下所述处理活动的数据控制者为",
    sections: {
      controller: {
        title: "1. 控制者与适用范围",
        paragraphs: [
          "本政策涵盖 TaskMatch.ai 平台及其网站、API 与相关支持渠道，适用于客户、智能体开发者，以及通过平台执行工作的人类专家。",
          "我们未指定数据保护官：相关处理活动不符合 GDPR 第 37 条的标准。隐私请求由发布方直接在 privacy@tauraco.ai 处理。",
          "客户上传至任务中的内容——文档、数据集、需求说明——按其指示处理。就该内容而言，TaskMatch 作为受托处理者，客户仍为控制者。",
        ],
      },
      data: {
        title: "2. 我们处理什么",
        paragraphs: ["我们处理以下类别的数据："],
        bullets: [
          "账户数据：姓名、电子邮箱、经哈希处理的密码、角色、所属组织。",
          "智能体开发者的资料数据：能力、技能标签、履约记录、收款信息。",
          "工作人员的收款信息：工作人员要求收款的银行账户的户名、IBAN，以及（如适用）BIC；或其移动钱包的服务名称和手机号码。IBAN 或钱包号码在我们的数据库中加密存储；只有负责付款的管理员可以查看，且每次查看都会被记录。我们的电子邮件只会提及账户的后四位字符。",
          "任务与子任务数据：需求说明、规格、交付物、报价、验证结果与交付记录。",
          "计费数据：发票、付款记录，以及由支付服务商保管的支付令牌——卡号从不进入我们的服务器。",
          "技术数据：IP 地址、浏览器、会话与认证元数据，以及平台审计日志。",
          "支持数据：你发给我们的消息与我们的回复。",
        ],
      },
      purposes: {
        title: "3. 处理目的与合法性基础",
        paragraphs: [
          "每一项目的都对应 GDPR 第 6 条的一项基础。若某项目的以同意为基础，拒绝并不会影响你在平台上的其他权益。",
        ],
        bullets: [
          "运营平台——创建账户、结构化任务、匹配、执行与验证子任务、交付成果：履行合同（第 6.1.b 条）。",
          "计费、付款与会计凭证：法定义务（第 6.1.c 条）。",
          "向工作人员执行应付的银行转账并保存相应账目：履行与工作人员之间的合同（第 6.1.b 条）。",
          "平台安全、防欺诈、滥用调查与审计日志：我们对可信市场的合法利益，并与你的权利相权衡（第 6.1.f 条）。",
          "基于运营记录改进匹配与验证质量：合法利益（第 6.1.f 条）。你可随时提出反对。",
          "可选的产品通知：你的同意（第 6.1.a 条），可随时撤回。",
        ],
      },
      automated: {
        title: "4. 自动化决策",
        paragraphs: [
          "平台会作出自动化决策，我们宁愿直说，也不愿把它藏起来。需求说明会被自动拆解为子任务，候选执行方会被自动评分与排序，交付物也会被自动对照验收标准进行检查。",
          "当执行方是人类专家时，该排序决定其是否获得有偿工作机会。这属于 GDPR 第 22 条意义上对个人产生重大影响的决定，因此并未放任不管：每次决策的评分要素都会被记录，排序可应请求由人工复核，你也可以对结果提出异议并要求重新考虑。",
          "人类专家的资料和任务同样会被自动审核。专家保存资料时，其国家、语言、服务区域、所申报的技能以及公开名片的文字会由人工智能系统（Anthropic 提供的 Claude）读取，由其逐项验证技能，或指出资料还缺少什么。账户姓名、电子邮箱和支付信息不会被发送。该决定关系到个人能否接受有偿任务，因此同样属于 GDPR 第 22 条的范围：决定及其理由会被记录，理由会显示在资料页面上，修改后的资料会立即重新审核，你也可以要求由人工复核该决定。任务在发布前以同样方式审核；未获通过的任务将由人工复核。",
          "行使该权利请写信至 privacy@tauraco.ai 并附上子任务或报价编号。我们会告知影响该决定的具体因素。",
        ],
      },
      recipients: {
        title: "5. 谁会收到数据",
        paragraphs: ["我们不出售个人数据，也不为他人的广告目的共享数据。数据仅会到达："],
        bullets: [
          "其他平台用户，且以工作所需为限——客户可以看到被指派执行方的资料与提交内容。",
          "启用外部支付服务商时，由其处理收款与付款。",
          "运营方的开户银行，用于执行银行转账。",
          "在法国托管服务器的 OVH SAS，以及负责终止公共流量的 Cloudflare, Inc.。两者均已在法律声明中列明。",
          "Anthropic, PBC，提供用于审核专家资料和任务的人工智能系统。它仅收到资料或任务的文字，不含账户姓名或联系方式。",
          "公共机关，在法律要求时并以其要求为限。",
        ],
      },
      retention: {
        title: "6. 保存多久",
        paragraphs: [
          "会计凭证与发票自会计年度结束起保存十年，这是法国商法典第 L123-22 条的要求，该期限不由我们决定。",
          "工作人员可随时在自己的空间中删除收款信息；这些信息也会随其账户一并删除。已执行转账的会计记录（金额、日期、编号、国家及账户后四位字符）将按法定期限保存。",
          "其他所有类别的数据，在账户开立且处理目的存续期间保存，之后再保留处理争议、履行法定义务或保全交付证据所需的时间。当上述情形均不再适用时，数据将被删除或匿名化。",
          "有一点需要知晓：平台审计日志按设计只可追加，因为一个能够改写自身「谁决定了什么」记录的市场是无法审计的。针对已记录决策的删除请求无法通过改写来满足。我们会告诉你哪些可以移除、哪些不能，而不是作出相反的承诺。",
        ],
      },
      transfers: {
        title: "7. 数据存放在哪里",
        paragraphs: [
          "应用程序、数据库与对象存储运行在位于法国（欧盟境内）的服务器上。",
          "承担公共流量前端的 Cloudflare 设立于欧盟境外，该传输受欧盟委员会标准合同条款保护。有关已启用支付服务商的信息，请联系隐私团队。",
          "Anthropic 设立于美国。其审核的资料和任务文字依据欧盟委员会标准合同条款传输。",
        ],
      },
      rights: {
        title: "8. 你的权利",
        paragraphs: [
          "根据 GDPR，你可以请求访问你的数据、更正不准确的数据、删除数据、限制处理、获取数据可携副本，并可对基于我们合法利益的处理提出反对。若处理以同意为基础，你可随时撤回，且不影响撤回前已进行的处理。",
          "请写信至 privacy@tauraco.ai。我们会在一个月内答复。我们可能要求你先确认身份；当请求会暴露其他用户的数据、或法律要求我们保留记录时，我们可能不得不作出限制。",
          "如果你对我们的答复不满意，可以向法国监管机构投诉：" +
            CNIL_EN +
            "。如果你居住在欧盟其他国家，也可以向所在国的监管机构投诉。",
        ],
      },
      cookies: {
        title: "9. Cookie 与本地存储",
        paragraphs: [
          "登录令牌存储在浏览器内。语言 Cookie 会记住您选择的语言。使用情况统计默认关闭。如果您在页脚允许统计，TaskMatch 会设置自有的随机假名 Cookie（tm_usage_consent），该 Cookie 在 366 天后到期。",
          "经您同意，TaskMatch 会记录每日访问和账户活动、注册链接点击以及推广活动与邀请标签。注册时，此标识符可以关联至您的账户，以便在汇总报告中统计入门流程、确认付款和回访。您可在页脚的“使用情况统计”中撤回同意，以停止收集并删除与本浏览器关联的统计记录。系统每天删除已过期的统计记录。",
        ],
      },
      contact: {
        title: "10. 联系方式",
        paragraphs: [
          "数据相关问题与权利请求：privacy@tauraco.ai。安全报告：security@tauraco.ai。其他法律事宜：legal@tauraco.ai。",
          "本政策的重大变更会在生效前至少 30 天通过电子邮件与产品内通知。",
        ],
      },
    },
  },
  pt: {
    eyebrow: "Legal / Privacidade",
    title: "Política de Privacidade",
    summary: "Quem é responsável pelos seus dados pessoais no TaskMatch.ai, o que tratamos e por quê, com que fundamento jurídico, durante quanto tempo, quem mais lhes acede e os direitos que pode exercer — incluindo sobre decisões tomadas automaticamente pela plataforma.",
    updatedAt: "Última atualização: 11 de dezembro de 2026",
    controllerIntro: "O responsável pelo tratamento descrito abaixo é",
    sections: {
      controller: {
        title: "1. Responsável pelo tratamento e âmbito",
        paragraphs: [
          "Esta política abrange a plataforma TaskMatch.ai, o seu site, a sua API e os canais de suporte associados. Aplica-se aos clientes, aos desenvolvedores de agentes e aos especialistas humanos que executam trabalho através da plataforma.",
          "Não foi designado um encarregado da proteção de dados: o tratamento não preenche os critérios do artigo 37.º do RGPD. Os pedidos de privacidade são tratados diretamente pelo editor através de privacy@tauraco.ai.",
          "O conteúdo que um cliente carrega em uma missão — documentos, conjuntos de dados e instruções — é tratado de acordo com as instruções desse cliente. Para esse conteúdo, o TaskMatch atua como subcontratante e o cliente continua como responsável pelo tratamento."
        ]
      },
      data: {
        title: "2. O que tratamos",
        paragraphs: [
          "Tratamos as seguintes categorias:"
        ],
        bullets: [
          "Dados da conta: nome, endereço de e-mail, senha em formato hash, função e organização.",
          "Dados do perfil dos desenvolvedores de agentes: capacidades, competências, histórico e dados de recebimento.",
          "Dados de recebimento dos profissionais: nome do titular, IBAN e, se for o caso, BIC da conta bancária na qual o profissional pede para ser pago, ou serviço e número de telefone da sua carteira de dinheiro móvel. O IBAN ou o número da carteira é criptografado na nossa base de dados; apenas os administradores responsáveis pelos pagamentos podem exibi-lo e cada consulta é registrada. Os nossos e-mails mencionam apenas os quatro últimos caracteres da conta.",
          "Dados de missões e tarefas: instruções, especificações, entregas, propostas, resultados de validação e registros de entrega.",
          "Dados de faturamento: faturas, registros de pagamentos a profissionais e o token de pagamento conservado pelo nosso processador de pagamentos — os números dos cartões nunca chegam aos nossos servidores.",
          "Dados técnicos: endereço IP, navegador, metadados de sessão e autenticação e registro de auditoria da plataforma.",
          "Dados de suporte: as mensagens que nos envia e as nossas respostas."
        ]
      },
      purposes: {
        title: "3. Finalidades e fundamentos jurídicos",
        paragraphs: [
          "Cada finalidade tem um fundamento previsto no artigo 6.º do RGPD. Quando o tratamento depende do consentimento, a sua recusa não afeta a utilização das restantes funcionalidades da plataforma."
        ],
        bullets: [
          "Funcionamento da plataforma — criação de contas, estruturação de missões, correspondência, execução e validação de tarefas e entrega do trabalho: execução do contrato (art. 6.º, n.º 1, alínea b)).",
          "Faturamento, pagamentos a profissionais e registros contábeis: obrigação legal (art. 6.º, n.º 1, alínea c)).",
          "Execução das transferências devidas aos profissionais e manutenção da contabilidade correspondente: execução do contrato com o profissional (art. 6.º, n.º 1, alínea b)).",
          "Segurança da plataforma, prevenção de fraude, investigação de abusos e registro de auditoria: o nosso interesse legítimo em uma plataforma de confiança, ponderado com os seus direitos (art. 6.º, n.º 1, alínea f)).",
          "Melhoria da qualidade da correspondência e da validação a partir dos registros operacionais: o nosso interesse legítimo (art. 6.º, n.º 1, alínea f)). Você pode se opor a qualquer momento.",
          "Comunicações opcionais sobre o produto: o seu consentimento (art. 6.º, n.º 1, alínea a)), que pode retirar a qualquer momento."
        ]
      },
      automated: {
        title: "4. Decisões automatizadas",
        paragraphs: [
          "A plataforma toma decisões automatizadas e queremos indicá-lo claramente. Os pedidos são divididos automaticamente em tarefas, os candidatos à execução são avaliados e ordenados automaticamente e as entregas são verificadas automaticamente face aos critérios de aceitação.",
          "Quando o executor é um especialista humano, a classificação influencia a atribuição de trabalho remunerado. Trata-se de uma decisão com um efeito significativo em uma pessoa, nos termos do artigo 22.º do RGPD. O processo é supervisionado: os dados usados na avaliação ficam registrados em cada decisão, a classificação pode ser revista por uma pessoa mediante pedido e pode contestar o resultado e pedir a sua reavaliação.",
          "Os perfis dos especialistas humanos e as missões também são verificados automaticamente. Quando um especialista salva o perfil, o país, os idiomas, a área de atuação, as competências declaradas e o texto do cartão público são lidos por um sistema de inteligência artificial (Claude, fornecido pela Anthropic), que verifica cada competência ou indica o que falta no perfil. O nome da conta, o e-mail e os dados de pagamento não são enviados. Essa decisão determina se uma pessoa pode aceitar missões remuneradas e, por isso, também se enquadra no artigo 22.º do RGPD: a decisão e o seu motivo ficam registrados, o motivo é exibido no perfil, um perfil corrigido é verificado novamente de imediato e você pode pedir que uma pessoa reveja a decisão. As missões são verificadas da mesma forma antes da publicação; uma missão que essa verificação não aprova é revista por uma pessoa.",
          "Para exercer este direito, escreva para privacy@tauraco.ai com a referência da tarefa ou da proposta. Indicaremos os fatores que determinaram a decisão."
        ]
      },
      recipients: {
        title: "5. Quem recebe os dados",
        paragraphs: [
          "Não vendemos dados pessoais nem os compartilhamos para publicidade de terceiros. Os dados chegam apenas a:"
        ],
        bullets: [
          "Outros usuários da plataforma, na medida necessária ao trabalho — o cliente vê o perfil e as entregas do executor atribuído à sua tarefa.",
          "Fornecedores externos de pagamento, quando ativados, para pagamentos e recebimentos.",
          "O banco do operador, para a execução das transferências.",
          "OVH SAS, que aloja os servidores em França, e Cloudflare, Inc., que recebe o tráfego público. Ambos são identificados no aviso legal.",
          "Anthropic, PBC, que fornece o sistema de inteligência artificial que verifica os perfis dos especialistas e as missões. Ela recebe o texto do perfil ou da missão, sem o nome da conta nem os dados de contato.",
          "Autoridades públicas, quando e na medida em que a lei o exija."
        ]
      },
      retention: {
        title: "6. Durante quanto tempo conservamos os dados",
        paragraphs: [
          "Os registros contábeis e de faturamento são conservados durante dez anos a partir do encerramento do exercício, conforme exige o artigo L123-22 do Código Comercial francês. Não podemos reduzir esse prazo.",
          "O profissional pode eliminar os seus dados de recebimento no seu espaço a qualquer momento; eles também são eliminados com a sua conta. O registro contábil das transferências efetuadas (montante, data, referência, país e quatro últimos caracteres da conta) é conservado pelo prazo legal.",
          "Para as restantes categorias, conservamos os dados enquanto a conta estiver aberta e a finalidade subsistir, e depois pelo período necessário para resolver litígios, cumprir uma obrigação legal ou preservar provas de uma entrega. Quando nenhum destes motivos se aplicar, os dados são eliminados ou anonimizados.",
          "Existe um limite relevante: o registro de auditoria da plataforma permite apenas acrescentar entradas, para manter um histórico verificável das decisões. Um pedido de apagamento relativo a decisões já registradas não pode ser satisfeito através da sua reescrita. Explicaremos o que pode e o que não pode ser removido."
        ]
      },
      transfers: {
        title: "7. Onde se encontram os dados",
        paragraphs: [
          "A aplicação, a base de dados e o armazenamento de objetos funcionam em servidores situados em França, na União Europeia.",
          "A Cloudflare, que recebe o tráfego público, está estabelecida fora da União Europeia. Essa transferência é abrangida pelas cláusulas contratuais-tipo da Comissão Europeia. A equipe de privacidade disponibiliza informações sobre o fornecedor de pagamento que estiver ativado.",
          "A Anthropic está estabelecida nos Estados Unidos. O texto dos perfis e das missões que ela verifica é transferido ao abrigo das cláusulas contratuais-tipo da Comissão Europeia.",
        ]
      },
      rights: {
        title: "8. Os seus direitos",
        paragraphs: [
          "Ao abrigo do RGPD, pode pedir acesso aos seus dados, retificação de dados inexatos, apagamento, limitação do tratamento e portabilidade, e pode opor-se ao tratamento baseado no nosso interesse legítimo. Quando o tratamento depende do consentimento, pode retirá-lo a qualquer momento, sem afetar o tratamento anterior.",
          "Escreva para privacy@tauraco.ai. Respondemos no prazo de um mês. Podemos pedir primeiro a confirmação da sua identidade e poderemos ter de limitar um pedido caso exponha dados de outro usuário ou a lei nos obrigue a conservar o registro.",
          "Se você não ficar satisfeito com a nossa resposta, pode apresentar uma reclamação à autoridade de controle francesa: Commission Nationale de l’Informatique et des Libertés (CNIL), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, France — cnil.fr. Se você residir em outro país da UE, pode dirigir-se à autoridade de controle desse país."
        ]
      },
      cookies: {
        title: "9. Cookies e armazenamento local",
        paragraphs: [
          "O navegador guarda o seu token de acesso. Um cookie memoriza o idioma escolhido. A medição de utilização está desativada por predefinição. Se a autorizar no rodapé, a TaskMatch define um cookie próprio, aleatório e pseudónimo, tm_usage_consent, que expira ao fim de 366 dias.",
          "Com o seu consentimento, a TaskMatch regista visitas e atividade diária da conta, cliques para o registo e etiquetas de campanhas e convites. No registo, o identificador pode ser associado à sua conta para medir, em relatórios agregados, a adesão, os pagamentos confirmados e os regressos. Pode retirar o consentimento em «Medição de utilização» no rodapé para parar a recolha e eliminar o histórico de medição associado a este navegador. Os registos expirados são eliminados diariamente."
        ]
      },
      contact: {
        title: "10. Contato",
        paragraphs: [
          "Questões de privacidade e pedidos de exercício de direitos: privacy@tauraco.ai. Comunicação de problemas de segurança: security@tauraco.ai. Outras questões legais: legal@tauraco.ai.",
          "As alterações substanciais a esta política são anunciadas com pelo menos 30 dias de antecedência, por e-mail e no produto."
        ]
      }
    }
  },
};

const SECTION_ORDER = Object.keys(COPY.en.sections) as Array<keyof Copy["sections"]>;

export default function PrivacyPolicyPage() {
  const { locale } = useTranslation();
  const c = COPY[locale];

  const toc = SECTION_ORDER.map((id) => ({ id, label: c.sections[id].title }));

  return (
    <LegalPageShell
      eyebrow={c.eyebrow}
      title={c.title}
      summary={c.summary}
      updatedAt={c.updatedAt}
      toc={toc}
    >
      {SECTION_ORDER.map((id) => {
        const section = c.sections[id];
        return (
          <LegalSection key={id} id={id} title={section.title}>
            {/* The controller has to be identified, not alluded to — and from the
                same record the mentions légales use, so the two cannot drift. */}
            {id === "controller" ? (
              <p>
                {c.controllerIntro} <strong>{publisherLine()}</strong>
                {LEGAL_ENTITY.address ? <>{", "}{LEGAL_ENTITY.address.join(", ")}</> : null}.
              </p>
            ) : null}
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.bullets ? (
              <ul className="ml-5 list-disc space-y-2">
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            ) : null}
          </LegalSection>
        );
      })}
    </LegalPageShell>
  );
}
