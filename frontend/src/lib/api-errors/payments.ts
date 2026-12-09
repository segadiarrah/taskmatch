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
};
