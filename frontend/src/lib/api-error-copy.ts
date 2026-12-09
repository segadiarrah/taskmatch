import type { Locale } from "@/lib/locales";
import { fieldLabels, serverMessages } from "@/lib/api-errors";

const copy = {
  "en": {
    "payment_mode": "This payment was created in a different payment mode.",
    "first_quote": "First-project eligibility changed. Refresh the quote and review the total before paying.",
    "first_pending": "Another payment is pending for this account. Complete or cancel it, then retry.",
    "first_capacity": "All remaining first-project places are reserved for payments in progress. Try again after they settle.",
    "expiry": "The payment service has not confirmed this checkout expired unpaid.",
    "request": "The request could not be completed. Please try again.",
    "network": "The connection failed. Check your connection and try again.",
    "auth": "Sign in again to continue.",
    "forbidden": "You do not have permission to perform this action.",
    "missing": "The requested item could not be found.",
    "conflict": "This item changed. Refresh its status before trying again.",
    "invalid": "Check the information entered and try again.",
    "unavailable": "The service is temporarily unavailable. Please try again.",
    "minimum": "Use at least {count} characters.",
    "maximum": "Use at most {count} characters.",
    "required": "This field is required.",
    "email": "Enter a valid email address.",
    "number": "Enter a valid number.",
    "payment_setup": "The responsible account must enable authorized payments first.",
    "quote": "A current approved quote is required before payment.",
    "prerequisites": "Complete and approve the prerequisite missions before starting this task.",
    "mandate": "The spending mandate is no longer active. Ask the account owner to review it.",
    "budget": "The payment exceeds the authorized mission budget.",
    "frozen": "The quote is already committed. Create separately quoted additional work.",
    "assignment": "No active assignment belongs to this worker.",
    "closed": "This task is not accepting new evidence.",
    "photo_size": "Each photo must be at most 10 MB.",
    "photo_limit": "This task already has 10 photos.",
    "photo_type": "Use a JPEG, PNG or WebP photo.",
    "photo_missing": "The private photo is unavailable or inaccessible.",
    "independent": "An independent publication review is required.",
    "confirmed": "Check the confirmed payment status before trying another payment.",
    "credentials": "The credentials do not match. Check your email and password.",
    "deadline": "The mission deadline has passed. Create a new mission with a future deadline.",
    "worker": "Create and verify a worker profile before accepting paid work.",
    "evidence": "Provide all the required evidence before submitting.",
    "identity": "Independent identity verification is required.",
    "refused": "This action could not be completed.",
    "detail": "{summary} Detail: {detail}",
    "minItemsOne": "Select at least one option.",
    "minItems": "Select at least {count} options.",
    "maxItems": "Select at most {count} options.",
    "greater": "Enter a value greater than {count}.",
    "greaterEqual": "Enter a value of at least {count}.",
    "less": "Enter a value below {count}.",
    "lessEqual": "Enter a value of at most {count}.",
    "date": "Enter a valid date.",
    "choice": "Choose one of the listed options.",
    "format": "This value is not in the expected format.",
    "url": "Enter a web address that starts with https://.",
    "unexpected": "This field is not accepted."
  },
  "fr": {
    "payment_mode": "Ce paiement a été créé dans un autre mode de paiement.",
    "first_quote": "Les conditions de la remise ont changé. Actualisez le devis et vérifiez le total avant de payer.",
    "first_pending": "Un autre paiement est en cours sur ce compte. Terminez-le ou annulez-le, puis réessayez.",
    "first_capacity": "Toutes les places restantes sont réservées pour des paiements en cours. Réessayez une fois ces paiements terminés.",
    "expiry": "Le service de paiement doit encore confirmer que cette session a expiré sans paiement.",
    "request": "La demande n’a pas pu aboutir. Réessayez.",
    "network": "La connexion a échoué. Vérifiez votre connexion et réessayez.",
    "auth": "Reconnectez-vous pour continuer.",
    "forbidden": "Vous n’avez pas l’autorisation d’effectuer cette action.",
    "missing": "L’élément demandé est introuvable.",
    "conflict": "Cet élément a changé. Actualisez son état avant de réessayer.",
    "invalid": "Vérifiez les informations saisies et réessayez.",
    "unavailable": "Le service est temporairement indisponible. Réessayez.",
    "minimum": "Utilisez au moins {count} caractères.",
    "maximum": "Utilisez au maximum {count} caractères.",
    "required": "Ce champ est obligatoire.",
    "email": "Saisissez une adresse e-mail valide.",
    "number": "Saisissez un nombre valide.",
    "payment_setup": "Le responsable du compte doit d’abord activer les paiements autorisés.",
    "quote": "Un devis approuvé et à jour est requis avant le paiement.",
    "prerequisites": "Terminez et approuvez les missions prérequises avant de démarrer cette tâche.",
    "mandate": "Le mandat de dépense n’est plus actif. Demandez au responsable de le vérifier.",
    "budget": "Le paiement dépasse le budget autorisé de la mission.",
    "frozen": "Le devis est déjà engagé. Créez un complément avec son propre devis.",
    "assignment": "Aucune affectation active n’appartient à cet intervenant.",
    "closed": "Cette tâche n’accepte pas de nouvelles preuves.",
    "photo_size": "Chaque photo doit faire au maximum 10 Mo.",
    "photo_limit": "Cette tâche contient déjà 10 photos.",
    "photo_type": "Utilisez une photo JPEG, PNG ou WebP.",
    "photo_missing": "La photo privée est indisponible ou inaccessible.",
    "independent": "Une revue indépendante est requise avant publication.",
    "confirmed": "Vérifiez l’état confirmé du paiement avant d’en tenter un autre.",
    "credentials": "Les identifiants ne correspondent pas. Vérifiez l’e-mail et le mot de passe.",
    "deadline": "L’échéance de la mission est dépassée. Créez une mission avec une nouvelle échéance.",
    "worker": "Créez et faites vérifier un profil intervenant avant d’accepter une mission rémunérée.",
    "evidence": "Fournissez toutes les preuves requises avant de soumettre le résultat.",
    "identity": "Une vérification d’identité indépendante est requise.",
    "refused": "Cette action n’a pas pu être effectuée.",
    "detail": "{summary} Détail : {detail}",
    "minItemsOne": "Sélectionnez au moins une option.",
    "minItems": "Sélectionnez au moins {count} options.",
    "maxItems": "Sélectionnez au plus {count} options.",
    "greater": "Saisissez une valeur supérieure à {count}.",
    "greaterEqual": "Saisissez une valeur d’au moins {count}.",
    "less": "Saisissez une valeur inférieure à {count}.",
    "lessEqual": "Saisissez une valeur d’au plus {count}.",
    "date": "Saisissez une date valide.",
    "choice": "Choisissez l’une des options proposées.",
    "format": "Le format de cette valeur n’est pas reconnu.",
    "url": "Saisissez une adresse web commençant par https://.",
    "unexpected": "Ce champ n’est pas accepté."
  },
  "es": {
    "payment_mode": "Este pago se creó en un modo de pago diferente.",
    "first_quote": "Han cambiado las condiciones del descuento. Actualiza el presupuesto y revisa el total antes de pagar.",
    "first_pending": "Hay otro pago pendiente en esta cuenta. Complétalo o cancélalo y vuelve a intentarlo.",
    "first_capacity": "Las plazas restantes están reservadas para pagos en curso. Vuelve a intentarlo cuando terminen.",
    "expiry": "El servicio de pago aún debe confirmar que esta sesión ha caducado sin que se haya realizado el pago.",
    "request": "No se pudo completar la solicitud. Inténtalo de nuevo.",
    "network": "La conexión falló. Revisa tu conexión e inténtalo de nuevo.",
    "auth": "Vuelve a iniciar sesión para continuar.",
    "forbidden": "No tienes permiso para realizar esta acción.",
    "missing": "No se encontró el elemento solicitado.",
    "conflict": "Este elemento ha cambiado. Actualiza su estado antes de reintentar.",
    "invalid": "Revisa la información introducida e inténtalo de nuevo.",
    "unavailable": "El servicio no está disponible temporalmente. Inténtalo de nuevo.",
    "minimum": "Usa al menos {count} caracteres.",
    "maximum": "Usa como máximo {count} caracteres.",
    "required": "Este campo es obligatorio.",
    "email": "Introduce una dirección de correo válida.",
    "number": "Introduce un número válido.",
    "payment_setup": "El responsable de la cuenta debe activar primero los pagos autorizados.",
    "quote": "Se necesita un presupuesto aprobado y vigente antes del pago.",
    "prerequisites": "Completa y aprueba las misiones previas antes de iniciar esta tarea.",
    "mandate": "La autorización de gasto ya no está activa. Pide al titular que la revise.",
    "budget": "El pago supera el presupuesto autorizado para la misión.",
    "frozen": "El presupuesto ya está comprometido. Crea trabajo adicional con su propio presupuesto.",
    "assignment": "Este trabajador no tiene una asignación activa.",
    "closed": "Esta tarea no acepta nuevas pruebas.",
    "photo_size": "Cada foto debe ocupar como máximo 10 MB.",
    "photo_limit": "Esta tarea ya tiene 10 fotos.",
    "photo_type": "Usa una foto JPEG, PNG o WebP.",
    "photo_missing": "La foto privada no está disponible o no es accesible.",
    "independent": "Se necesita una revisión independiente antes de publicar.",
    "confirmed": "Verifica el estado confirmado del pago antes de intentar otro.",
    "credentials": "Las credenciales no coinciden. Revisa el correo y la contraseña.",
    "deadline": "El plazo de la misión ha vencido. Crea una misión con un plazo futuro.",
    "worker": "Crea y verifica un perfil de trabajador antes de aceptar trabajo remunerado.",
    "evidence": "Aporta todas las pruebas necesarias antes de enviar el resultado.",
    "identity": "Se necesita una verificación de identidad independiente.",
    "refused": "No se ha podido realizar esta acción.",
    "detail": "{summary} Detalle: {detail}",
    "minItemsOne": "Selecciona al menos una opción.",
    "minItems": "Selecciona al menos {count} opciones.",
    "maxItems": "Selecciona como máximo {count} opciones.",
    "greater": "Introduce un valor superior a {count}.",
    "greaterEqual": "Introduce un valor de al menos {count}.",
    "less": "Introduce un valor inferior a {count}.",
    "lessEqual": "Introduce un valor de como máximo {count}.",
    "date": "Introduce una fecha válida.",
    "choice": "Elige una de las opciones disponibles.",
    "format": "El formato de este valor no es válido.",
    "url": "Introduce una dirección web que empiece por https://.",
    "unexpected": "Este campo no se admite."
  },
  "zh": {
    "payment_mode": "此付款是在另一种支付模式下创建的。",
    "first_quote": "首个项目优惠资格已发生变化。请刷新报价，核对总额后再付款。",
    "first_pending": "此账户还有一笔付款正在处理。请先完成或取消该笔付款，然后重试。",
    "first_capacity": "剩余的首个项目优惠名额均已为正在处理的付款预留。请在这些付款处理完毕后重试。",
    "expiry": "支付服务尚未确认此次结账已到期且未付款。",
    "request": "请求未能完成，请重试。",
    "network": "连接失败，请检查网络后重试。",
    "auth": "请重新登录后继续。",
    "forbidden": "你没有执行此操作的权限。",
    "missing": "未找到所请求的内容。",
    "conflict": "内容已发生变化，请刷新状态后重试。",
    "invalid": "请检查输入的信息后重试。",
    "unavailable": "服务暂时不可用，请重试。",
    "minimum": "请至少输入 {count} 个字符。",
    "maximum": "请最多输入 {count} 个字符。",
    "required": "此字段为必填项。",
    "email": "请输入有效的电子邮箱地址。",
    "number": "请输入有效的数字。",
    "payment_setup": "账户负责人须先启用授权付款。",
    "quote": "付款前需要有效且已批准的报价。",
    "prerequisites": "开始此任务前，请先完成并批准前置任务。",
    "mandate": "支出授权已失效，请联系账户负责人核查。",
    "budget": "付款超过任务的授权预算。",
    "frozen": "报价已锁定，请另行创建并报价追加工作。",
    "assignment": "此工作人员没有有效的任务分配。",
    "closed": "此任务暂不接受新证据。",
    "photo_size": "每张照片最多为 10 MB。",
    "photo_limit": "此任务已有 10 张照片。",
    "photo_type": "请使用 JPEG、PNG 或 WebP 照片。",
    "photo_missing": "私密照片不可用或无权访问。",
    "independent": "发布前需要独立审核。",
    "confirmed": "请先核查付款的确认状态，再尝试其他付款。",
    "credentials": "登录信息不匹配，请检查邮箱和密码。",
    "deadline": "任务已过期，请创建截止日期在未来的新任务。",
    "worker": "接受有偿任务前，请创建工作人员资料并完成验证。",
    "evidence": "提交前请提供所有必需的证据。",
    "identity": "需要独立身份验证。",
    "refused": "无法完成此操作。",
    "detail": "{summary}详情：{detail}",
    "minItemsOne": "请至少选择一项。",
    "minItems": "请至少选择 {count} 项。",
    "maxItems": "最多可选择 {count} 项。",
    "greater": "请输入大于 {count} 的数值。",
    "greaterEqual": "请输入不小于 {count} 的数值。",
    "less": "请输入小于 {count} 的数值。",
    "lessEqual": "请输入不大于 {count} 的数值。",
    "date": "请输入有效的日期。",
    "choice": "请从给出的选项中选择。",
    "format": "此值的格式不正确。",
    "url": "请输入以 https:// 开头的网址。",
    "unexpected": "不接受此字段。"
  },
  "pt": {
    "payment_mode": "Este pagamento foi criado noutro modo de pagamento.",
    "first_quote": "As condições do desconto mudaram. Atualize o orçamento e confirme o total antes de pagar.",
    "first_pending": "Há outro pagamento pendente nesta conta. Conclua-o ou cancele-o e tente novamente.",
    "first_capacity": "As vagas restantes estão reservadas para pagamentos em curso. Tente novamente quando esses pagamentos terminarem.",
    "expiry": "O serviço de pagamentos ainda tem de confirmar que esta sessão expirou sem pagamento.",
    "request": "Não foi possível concluir a solicitação. Tente novamente.",
    "network": "A conexão falhou. Verifique sua conexão e tente novamente.",
    "auth": "Entre novamente para continuar.",
    "forbidden": "Você não tem permissão para realizar esta ação.",
    "missing": "O item solicitado não foi encontrado.",
    "conflict": "Este item mudou. Atualize o estado antes de tentar novamente.",
    "invalid": "Verifique as informações inseridas e tente novamente.",
    "unavailable": "O serviço está temporariamente indisponível. Tente novamente.",
    "minimum": "Use pelo menos {count} caracteres.",
    "maximum": "Use no máximo {count} caracteres.",
    "required": "Este campo é obrigatório.",
    "email": "Informe um endereço de e-mail válido.",
    "number": "Informe um número válido.",
    "payment_setup": "A pessoa responsável pela conta deve ativar os pagamentos autorizados primeiro.",
    "quote": "É necessário um orçamento atual e aprovado antes do pagamento.",
    "prerequisites": "Conclua e aprove as missões prévias antes de iniciar esta tarefa.",
    "mandate": "A autorização de gastos não está mais ativa. Peça à pessoa responsável pela conta para revisá-la.",
    "budget": "O pagamento excede o orçamento autorizado da missão.",
    "frozen": "O orçamento já está comprometido. Crie um trabalho adicional com orçamento próprio.",
    "assignment": "Este profissional não possui uma atribuição ativa.",
    "closed": "Esta tarefa não aceita novas comprovações.",
    "photo_size": "Cada foto deve ter no máximo 10 MB.",
    "photo_limit": "Esta tarefa já tem 10 fotos.",
    "photo_type": "Use uma foto JPEG, PNG ou WebP.",
    "photo_missing": "A foto privada está indisponível ou inacessível.",
    "independent": "É necessária uma revisão independente antes da publicação.",
    "confirmed": "Verifique o estado confirmado do pagamento antes de tentar outro.",
    "credentials": "As credenciais não correspondem. Verifique o e-mail e a senha.",
    "deadline": "O prazo da missão terminou. Crie uma nova missão com um prazo futuro.",
    "worker": "Crie um perfil profissional e conclua sua verificação antes de aceitar trabalho remunerado.",
    "evidence": "Forneça todas as comprovações necessárias antes de enviar.",
    "identity": "É necessária uma verificação independente de identidade.",
    "refused": "Não foi possível realizar esta ação.",
    "detail": "{summary} Detalhe: {detail}",
    "minItemsOne": "Selecione pelo menos uma opção.",
    "minItems": "Selecione pelo menos {count} opções.",
    "maxItems": "Selecione no máximo {count} opções.",
    "greater": "Informe um valor superior a {count}.",
    "greaterEqual": "Informe um valor de pelo menos {count}.",
    "less": "Informe um valor inferior a {count}.",
    "lessEqual": "Informe um valor de no máximo {count}.",
    "date": "Informe uma data válida.",
    "choice": "Escolha uma das opções disponíveis.",
    "format": "O formato deste valor não é válido.",
    "url": "Informe um endereço web que comece com https://.",
    "unexpected": "Este campo não é aceito."
  }
} satisfies Record<Locale, Record<string, string>>;

const messageCodes: Record<string, keyof typeof copy.en> = {
  "This payment was created in a different payment mode": "payment_mode",
  "First-project eligibility changed. Refresh the quote and review the total before paying": "first_quote",
  "Another payment is pending for this account. Complete or cancel it, then retry": "first_pending",
  "All remaining first-project places are reserved for payments in progress. Try again after they settle": "first_capacity",
  "The payment service has not confirmed this checkout expired unpaid": "expiry",
  "Human Task deadline has passed": "deadline",
  "Create and verify a worker profile before claiming paid work": "worker",
  "Required evidence is missing": "evidence",
  "Independent verification required": "identity",
  "Unavailable": "unavailable",
  "Not authenticated": "auth",
  "Could not validate credentials": "auth",
  "Expired": "auth",
  "Access denied": "forbidden",
  "Access denied to this task": "forbidden",
  "Forbidden": "forbidden",
  "Job not found": "missing",
  "Task not found": "missing",
  "Agent not found": "missing",
  "Human Task not found": "missing",
  "The responsible account must enable agent payments first": "payment_setup",
  "A current approved quote is required before payment": "quote",
  "Complete and approve the prerequisite missions before starting this task": "prerequisites",
  "The spending mandate is no longer active": "mandate",
  "Mission is outside the active spending mandate": "mandate",
  "Payment exceeds the authorized mission budget": "budget",
  "No active assignment owned by this worker": "assignment",
  "This task is not accepting evidence": "closed",
  "Each photo must be at most 10 MB": "photo_size",
  "This task already has 10 photos": "photo_limit",
  "Use a JPEG, PNG or WebP photo": "photo_type",
  "Photo evidence is unavailable": "photo_missing",
  "Photo evidence is not accessible to this account": "photo_missing",
  "Independent publication review is required": "independent",
  "Field required": "required",
  "Input should be a valid number": "number",
  "Input should be a valid integer": "number",
  "Invalid credentials": "credentials",
  "Incorrect email or password": "credentials",
};

const settlementCurrencyError: Record<Locale, string> = {
  en: "The charge settled in a different currency from the payout. Review the settlement currency before retrying.",
  fr: "Le paiement a été réglé dans une devise différente de celle du versement. Vérifiez la devise de règlement avant de réessayer.",
  zh: "这笔交易的结算币种与转账币种不同。请核对结算币种后再重试。",
  es: "El cobro se liquidó en una moneda distinta de la prevista para el pago al beneficiario. Comprueba la moneda de liquidación antes de volver a intentarlo.",
  pt: "A cobrança foi liquidada em uma moeda diferente da prevista para o repasse. Confira a moeda de liquidação antes de tentar novamente.",
};

/** Payment records can also contain free-form diagnostics. Only translate a recognized reason. */
export function knownPayoutError(message: string, locale: Locale): string | undefined {
  return message === settlementCurrencyError.en ? settlementCurrencyError[locale] : undefined;
}

type ServerIssue = { type?: unknown; msg?: unknown; ctx?: unknown };

/** A sentence the server sends in English: the one in the table, or none. */
function knownSentence(message: string, locale: Exclude<Locale, "en">): string | undefined {
  const c = copy[locale];
  const sentence = message.replace(/^Value error, /, "").replace(/\.$/, "");
  const code = messageCodes[sentence];
  if (code) return c[code];
  const translated = serverMessages[sentence]?.[locale];
  if (translated) return translated;
  const count = (pattern: RegExp, key: keyof typeof copy.en) => {
    const found = pattern.exec(sentence);
    return found ? c[key].replace("{count}", found[1]) : undefined;
  };
  return count(/^String should have at least (\d+) characters?$/, "minimum")
    ?? count(/^String should have at most (\d+) characters?$/, "maximum")
    ?? (/^List should have at least 1 item/.test(sentence) ? c.minItemsOne : undefined)
    ?? count(/^List should have at least (\d+) items?/, "minItems")
    ?? count(/^List should have at most (\d+) items?/, "maxItems")
    ?? count(/^Input should be greater than or equal to (-?[\d.]+)$/, "greaterEqual")
    ?? count(/^Input should be greater than (-?[\d.]+)$/, "greater")
    ?? count(/^Input should be less than or equal to (-?[\d.]+)$/, "lessEqual")
    ?? count(/^Input should be less than (-?[\d.]+)$/, "less")
    ?? (/^value is not a valid email address/i.test(sentence) ? c.email : undefined)
    ?? (/^Input should be a valid (?:date|datetime|time)/.test(sentence) ? c.date : undefined)
    ?? (/^Input should be (?:'|"|a valid (?:enumeration|literal))/.test(sentence) ? c.choice : undefined)
    ?? (/^(?:Input should be a valid URL|URL scheme should be)/.test(sentence) ? c.url : undefined)
    ?? (/^String should match pattern/.test(sentence) ? c.format : undefined)
    ?? (/^Extra inputs are not permitted$/.test(sentence) ? c.unexpected : undefined);
}

/**
 * The original server body stays on ApiError for diagnostics; visible prose is localized.
 *
 * A sentence without a translation is never replaced by "try again": a refusal
 * that will repeat identically is shown as a refusal, with the server's own
 * reason, so the person can act on it.
 */
export function localizeApiError(message: string, locale: Locale, status?: number): string {
  if (locale === "en") return message.replace(/^Value error, /, "");
  const payoutError = knownPayoutError(message, locale);
  if (payoutError) return payoutError;
  const c = copy[locale];
  const known = knownSentence(message, locale);
  if (known) return known;
  const request = /^Request failed: (\d+)$/.exec(message);
  const code = request ? Number(request[1]) : status;
  const summary = code === 401 ? c.auth : code === 403 ? c.forbidden : code === 404 ? c.missing : code === 409 ? c.conflict
    : code === 422 ? c.invalid : code !== undefined && code >= 500 ? c.unavailable : code !== undefined && code >= 400 ? c.refused : c.request;
  if (request || !message.trim() || (code !== undefined && code >= 500)) return summary;
  const refusal = code === undefined || code === 409 || code === 422 ? c.refused : summary;
  return c.detail.replace("{summary}", refusal).replace("{detail}", message.replace(/^Value error, /, ""));
}

/** One validation issue of a 422 body, preferring the machine-readable type over the English text. */
export function localizeValidationIssue(issue: ServerIssue, locale: Locale): string {
  const message = typeof issue.msg === "string" ? issue.msg : "";
  if (locale === "en") return message.replace(/^Value error, /, "") || copy.en.invalid;
  const c = copy[locale];
  const ctx = issue.ctx && typeof issue.ctx === "object" ? issue.ctx as Record<string, unknown> : {};
  const count = (key: keyof typeof copy.en, value: unknown) =>
    typeof value === "number" || typeof value === "string" ? c[key].replace("{count}", String(value)) : undefined;
  const byType: Record<string, string | undefined> = {
    missing: c.required,
    string_too_short: count("minimum", ctx.min_length),
    string_too_long: count("maximum", ctx.max_length),
    too_short: ctx.min_length === 1 ? c.minItemsOne : count("minItems", ctx.min_length),
    too_long: count("maxItems", ctx.max_length),
    greater_than: count("greater", ctx.gt),
    greater_than_equal: count("greaterEqual", ctx.ge),
    less_than: count("less", ctx.lt),
    less_than_equal: count("lessEqual", ctx.le),
    int_parsing: c.number, float_parsing: c.number, decimal_parsing: c.number, int_type: c.number, float_type: c.number,
    datetime_parsing: c.date, datetime_from_date_parsing: c.date, date_parsing: c.date, date_from_datetime_parsing: c.date,
    enum: c.choice, literal_error: c.choice, string_pattern_mismatch: c.format,
    url_parsing: c.url, url_scheme: c.url, extra_forbidden: c.unexpected,
  };
  const typed = typeof issue.type === "string" ? byType[issue.type] : undefined;
  return (message && knownSentence(message, locale)) ?? typed
    ?? (message ? c.detail.replace("{summary}", c.format).replace("{detail}", message.replace(/^Value error, /, "")) : c.invalid);
}

/** The label a form shows for a request field, when one is known. */
export function fieldLabel(field: string, locale: Locale): string {
  return fieldLabels[field]?.[locale] ?? field;
}

export function networkError(locale: Locale): string { return copy[locale].network; }

/** Customer-facing payment diagnostics use the service role rather than its vendor. */
export function localizePaymentError(message: string, locale: Locale): string {
  return localizeApiError(message.replace(/stripe/gi, "payment service"), locale);
}
