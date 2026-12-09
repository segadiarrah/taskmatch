import type { ServerMessages } from "./types";

// Sign-up, login, account links, profile, password and contact form.
export const accountMessages: ServerMessages = {
  "A user with this email already exists": {
    fr: "Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou demandez un nouveau mot de passe.",
    es: "Ya existe una cuenta con este correo. Inicia sesión o pide una contraseña nueva.",
    pt: "Já existe uma conta com este e-mail. Entre na sua conta ou peça uma nova senha.",
    zh: "此邮箱已注册。请登录，或申请重置密码。",
  },
  "Account is deactivated": {
    fr: "Votre compte est désactivé. Contactez l’assistance.",
    es: "Tu cuenta está desactivada. Contacta con soporte.",
    pt: "A sua conta está desativada. Contate a equipe de suporte.",
    zh: "您的账户已停用。请联系支持团队。",
  },
  "Full name cannot be blank": {
    fr: "Indiquez un nom : ce champ ne peut pas rester vide.",
    es: "Escribe un nombre: este campo no puede quedar vacío.",
    pt: "Indique um nome: este campo não pode ficar vazio.",
    zh: "请填写名称，此项不能为空。",
  },
  "Current password is incorrect": {
    fr: "Le mot de passe actuel est incorrect. Vérifiez-le ou utilisez « Mot de passe actuel oublié ? ».",
    es: "La contraseña actual no es correcta. Revísala o usa «¿Olvidaste tu contraseña actual?».",
    pt: "A senha atual está incorreta. Verifique-a ou use «Esqueceu a senha atual?».",
    zh: "当前密码不正确。请检查，或使用“忘记当前密码？”。",
  },
  "Choose a password different from the current one": {
    fr: "Choisissez un nouveau mot de passe différent de l’actuel.",
    es: "Elige una contraseña nueva distinta de la actual.",
    pt: "Escolha uma nova senha diferente da atual.",
    zh: "请设置一个与当前密码不同的新密码。",
  },
  "You can only update your own profile": {
    fr: "Vous ne pouvez modifier que votre propre profil.",
    es: "Solo puedes modificar tu propio perfil.",
    pt: "Só pode alterar o seu próprio perfil.",
    zh: "您只能修改自己的资料。",
  },
  "You can only view your own profile": {
    fr: "Vous ne pouvez consulter que votre propre profil.",
    es: "Solo puedes consultar tu propio perfil.",
    pt: "Só pode consultar o seu próprio perfil.",
    zh: "您只能查看自己的资料。",
  },
  "User not found": {
    fr: "Ce compte n’existe plus. Reconnectez-vous.",
    es: "Esta cuenta ya no existe. Vuelve a iniciar sesión.",
    pt: "Esta conta já não existe. Entre novamente.",
    zh: "此账户已不存在。请重新登录。",
  },
  "Account email delivery unavailable": {
    fr: "L’envoi de liens par e-mail est momentanément suspendu. Votre compte reste utilisable ; pour un accès perdu, contactez l’assistance.",
    es: "El envío de enlaces por correo está suspendido por ahora. Tu cuenta sigue siendo utilizable; si perdiste el acceso, contacta con soporte.",
    pt: "O envio de links por e-mail está suspenso de momento. A sua conta continua utilizável; se perdeu o acesso, contacte o suporte.",
    zh: "邮件链接暂停发送。您的账户仍可使用；如无法登录，请联系支持团队。",
  },
  "Invalid or expired account link": {
    fr: "Ce lien a expiré ou a déjà été utilisé. Demandez un nouveau lien.",
    es: "Este enlace ha caducado o ya se ha utilizado. Solicita un enlace nuevo.",
    pt: "Este link expirou ou já foi usado. Solicite um novo link.",
    zh: "此链接已过期或已使用。请申请新链接。",
  },
  "New password required": {
    fr: "Saisissez un nouveau mot de passe d’au moins 8 caractères.",
    es: "Escribe una contraseña nueva de al menos 8 caracteres.",
    pt: "Escreva uma nova senha com pelo menos 8 caracteres.",
    zh: "请输入至少 8 个字符的新密码。",
  },
  "Contact delivery is temporarily unavailable": {
    fr: "Le formulaire ne peut pas transmettre de message pour le moment. Écrivez-nous directement par e-mail.",
    es: "El formulario no puede transmitir mensajes en este momento. Escríbenos directamente por correo.",
    pt: "O formulário não consegue transmitir mensagens neste momento. Escreva-nos diretamente por e-mail.",
    zh: "表单暂时无法转发信息。请直接发送电子邮件联系我们。",
  },
  "Too many contact messages. Please try again later": {
    fr: "Trop de messages envoyés depuis cette adresse. Réessayez dans une heure.",
    es: "Demasiados mensajes enviados desde esta dirección. Vuelve a intentarlo dentro de una hora.",
    pt: "Demasiadas mensagens enviadas a partir deste endereço. Tente novamente dentro de uma hora.",
    zh: "此地址发送的信息过多。请一小时后再试。",
  },
  "Enter a single line of text": {
    fr: "Écrivez ce champ sur une seule ligne, sans retour à la ligne.",
    es: "Escribe este campo en una sola línea, sin saltos de línea.",
    pt: "Escreva este campo numa só linha, sem quebras de linha.",
    zh: "此项须写在一行内，不能换行。",
  },
};
