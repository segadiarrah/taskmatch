import type { ServerMessages } from "./types";

// The API replaces the provider's name by "payment service" in every detail,
// which is why some sentences appear here in that form.
export const paymentMessages: ServerMessages = {
  "Payout onboarding is not open yet": {
    fr: "L’ouverture des comptes de versement n’est pas encore active sur TaskMatch. Votre profil est bien enregistré et vous n’avez rien d’autre à faire pour l’instant : réessayez dans quelques jours.",
    es: "La apertura de cuentas de cobro aún no está activa en TaskMatch. Tu perfil está guardado y no tienes que hacer nada más por ahora: vuelve a intentarlo dentro de unos días.",
    pt: "A abertura de contas de recebimento ainda não está ativa na TaskMatch. O seu perfil está guardado e não precisa de fazer mais nada por agora: tente novamente dentro de alguns dias.",
    zh: "TaskMatch 尚未开放收款账户的开通。您的资料已保存，目前无需其他操作，请过几天再试。",
  },
  "The payout account request was not accepted": {
    fr: "Le prestataire de paiement n’a pas accepté l’ouverture de ce compte de versement. Vérifiez le pays indiqué dans votre profil, puis réessayez ou contactez l’assistance.",
    es: "El proveedor de pagos no ha aceptado la apertura de esta cuenta de cobro. Comprueba el país indicado en tu perfil y vuelve a intentarlo, o contacta con soporte.",
    pt: "O prestador de pagamentos não aceitou a abertura desta conta de recebimento. Verifique o país indicado no seu perfil e tente novamente, ou contacte o suporte.",
    zh: "支付服务商未接受此收款账户的开通申请。请核对资料中的国家或地区后重试，或联系支持团队。",
  },
  "Complete connected account creation first": {
    fr: "Configurez d’abord vos paiements : il n’y a pas encore de compte de versement à actualiser.",
    es: "Configura primero tus cobros: todavía no hay ninguna cuenta de cobro que actualizar.",
    pt: "Configure primeiro os seus recebimentos: ainda não há nenhuma conta de recebimento para atualizar.",
    zh: "请先设置收款：目前还没有可刷新的收款账户。",
  },
  "Create a worker profile before configuring payments": {
    fr: "Enregistrez d’abord votre profil d’intervenant, puis configurez vos paiements.",
    es: "Guarda primero tu perfil profesional y después configura tus cobros.",
    pt: "Guarde primeiro o seu perfil profissional e depois configure os seus recebimentos.",
    zh: "请先保存您的工作人员资料，再设置收款。",
  },
  "payment service Connect is not configured": {
    fr: "Les comptes de versement ne sont pas disponibles pour le moment.",
    es: "Las cuentas de cobro no están disponibles por el momento.",
    pt: "As contas de recebimento não estão disponíveis de momento.",
    zh: "收款账户暂时无法使用。",
  },
  "A connected account's country cannot be changed here": {
    fr: "Le pays d’un compte de versement ne peut pas être modifié ici. Contactez l’assistance pour le changer.",
    es: "El país de una cuenta de cobro no se puede cambiar aquí. Contacta con soporte para modificarlo.",
    pt: "O país de uma conta de recebimento não pode ser alterado aqui. Contacte o suporte para o alterar.",
    zh: "无法在此更改收款账户的国家或地区。如需更改，请联系支持团队。",
  },
  "Account creation requires operator reconciliation before retrying": {
    fr: "L’ouverture de votre compte de versement doit être vérifiée par notre équipe avant un nouvel essai. Contactez l’assistance.",
    es: "Nuestro equipo debe revisar la apertura de tu cuenta de cobro antes de un nuevo intento. Contacta con soporte.",
    pt: "A nossa equipa tem de verificar a abertura da sua conta de recebimento antes de uma nova tentativa. Contacte o suporte.",
    zh: "再次尝试前，我们的团队需要先核查您的收款账户开通情况。请联系支持团队。",
  },
  "Country is required to create a connected account": {
    fr: "Indiquez votre pays pour ouvrir un compte de versement.",
    es: "Indica tu país para abrir una cuenta de cobro.",
    pt: "Indique o seu país para abrir uma conta de recebimento.",
    zh: "请填写您所在的国家或地区，以开通收款账户。",
  },
  // What a funding or a payout reports while it is on hold.
  "payment service reports a refund or dispute. Work and transfers are blocked": {
    fr: "Le prestataire de paiement signale un remboursement ou un litige sur ce paiement. Le travail et les versements sont suspendus.",
    es: "El proveedor de pagos indica un reembolso o una disputa sobre este pago. El trabajo y las transferencias están suspendidos.",
    pt: "O prestador de pagamentos indica um reembolso ou uma disputa neste pagamento. O trabalho e as transferências estão suspensos.",
    zh: "支付服务商报告此笔付款存在退款或争议。相关工作和转账已暂停。",
  },
  "payment service reports a payment dispute. Work and new transfers are blocked; review the dispute in payment service": {
    fr: "Le prestataire de paiement signale un litige sur ce paiement. Le travail et les nouveaux versements sont suspendus le temps de son examen.",
    es: "El proveedor de pagos indica una disputa sobre este pago. El trabajo y las nuevas transferencias quedan suspendidos mientras se revisa.",
    pt: "O prestador de pagamentos indica uma disputa neste pagamento. O trabalho e as novas transferências ficam suspensos durante a análise.",
    zh: "支付服务商报告此笔付款存在争议。在审核期间，相关工作和新的转账已暂停。",
  },
  "A partial refund was made in payment service. Work and transfers are blocked for review": {
    fr: "Un remboursement partiel a été effectué. Le travail et les versements sont suspendus le temps d’une vérification.",
    es: "Se ha realizado un reembolso parcial. El trabajo y las transferencias quedan suspendidos mientras se revisa.",
    pt: "Foi efetuado um reembolso parcial. O trabalho e as transferências ficam suspensos durante a verificação.",
    zh: "已发生部分退款。在核查期间，相关工作和转账已暂停。",
  },
  "Payment received but the job changed. Review or refund it before work": {
    fr: "Le paiement a été reçu, mais le projet a changé depuis. Il doit être vérifié ou remboursé avant le début du travail.",
    es: "El pago se ha recibido, pero el proyecto ha cambiado desde entonces. Debe revisarse o reembolsarse antes de empezar el trabajo.",
    pt: "O pagamento foi recebido, mas o projeto mudou entretanto. Tem de ser verificado ou reembolsado antes de o trabalho começar.",
    zh: "已收到付款，但项目此后发生了变更。开始工作前需要核查或退款。",
  },
  "Payment was received but the mission changed; review or refund it": {
    fr: "Le paiement a été reçu, mais la mission a changé depuis. Il doit être vérifié ou remboursé.",
    es: "El pago se ha recibido, pero la misión ha cambiado desde entonces. Debe revisarse o reembolsarse.",
    pt: "O pagamento foi recebido, mas a missão mudou entretanto. Tem de ser verificado ou reembolsado.",
    zh: "已收到付款，但任务此后发生了变更。需要核查或退款。",
  },
  "payment service onboarding or payouts are not enabled for this account": {
    fr: "Les versements ne sont pas encore activés pour ce compte. Terminez la configuration de vos paiements pour recevoir ce versement.",
    es: "Los cobros aún no están activados para esta cuenta. Completa la configuración de tus cobros para recibir este pago.",
    pt: "Os recebimentos ainda não estão ativados para esta conta. Conclua a configuração dos seus recebimentos para receber este pagamento.",
    zh: "此账户尚未开通收款。请完成收款设置以接收这笔款项。",
  },
  "Cancel the active Checkout before changing this quote": {
    fr: "Un paiement est en cours pour ce devis. Annulez-le avant de modifier le devis.",
    es: "Hay un pago en curso para este presupuesto. Cancélalo antes de modificar el presupuesto.",
    pt: "Há um pagamento em curso para este orçamento. Cancele-o antes de alterar o orçamento.",
    zh: "此报价有一笔付款正在进行。请先取消该付款，再修改报价。",
  },
  "This payment requires review before another checkout": {
    fr: "Ce paiement doit être vérifié par notre équipe avant une nouvelle tentative. Contactez l’assistance.",
    es: "Nuestro equipo debe revisar este pago antes de un nuevo intento. Contacta con soporte.",
    pt: "A nossa equipa tem de verificar este pagamento antes de uma nova tentativa. Contacte o suporte.",
    zh: "再次付款前，我们的团队需要先核查这笔付款。请联系支持团队。",
  },
  "No unpaid checkout can be cancelled": {
    fr: "Il n’y a aucun paiement en attente à annuler.",
    es: "No hay ningún pago pendiente que cancelar.",
    pt: "Não há nenhum pagamento pendente para cancelar.",
    zh: "没有可取消的待付款项。",
  },
  "A verified payment service payment is required before work can proceed": {
    fr: "Le paiement doit être confirmé avant que le travail puisse commencer.",
    es: "El pago debe estar confirmado antes de que pueda empezar el trabajo.",
    pt: "O pagamento tem de estar confirmado antes de o trabalho poder começar.",
    zh: "付款确认后才能开始工作。",
  },
};
