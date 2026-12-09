import type { ServerMessages } from "./types";

export const workerMessages: ServerMessages = {
  "Offer already taken": {
    fr: "Un autre intervenant vient d’accepter cette mission. Choisissez-en une autre dans la liste.",
    es: "Otra persona acaba de aceptar esta misión. Elige otra de la lista.",
    pt: "Outro profissional acabou de aceitar esta missão. Escolha outra da lista.",
    zh: "另一位工作人员刚刚接受了此任务。请从列表中选择其他任务。",
  },
  "This task is not open for assignment": {
    fr: "Cette mission n’est plus proposée. Choisissez-en une autre dans la liste.",
    es: "Esta misión ya no está disponible. Elige otra de la lista.",
    pt: "Esta missão já não está disponível. Escolha outra da lista.",
    zh: "此任务已不再开放。请从列表中选择其他任务。",
  },
  "A requester cannot claim their own Human Task": {
    fr: "Vous ne pouvez pas accepter une mission que vous avez vous-même demandée.",
    es: "No puedes aceptar una misión que tú mismo has encargado.",
    pt: "Não pode aceitar uma missão que foi você a pedir.",
    zh: "您不能接受自己发布的任务。",
  },
  "Approved Human Task and verified human executor required": {
    fr: "Cette mission n’est pas encore publiée, ou votre profil d’intervenant n’est pas prêt. Vérifiez votre profil, puis choisissez une mission de la liste.",
    es: "Esta misión aún no está publicada o tu perfil profesional no está listo. Revisa tu perfil y elige una misión de la lista.",
    pt: "Esta missão ainda não foi publicada ou o seu perfil profissional não está pronto. Verifique o perfil e escolha uma missão da lista.",
    zh: "此任务尚未发布，或您的工作人员资料尚未就绪。请检查资料后从列表中选择任务。",
  },
  "Multiple historical human profiles require administrator consolidation": {
    fr: "Votre compte contient plusieurs anciens profils d’intervenant. Contactez l’assistance pour les regrouper.",
    es: "Tu cuenta tiene varios perfiles profesionales antiguos. Contacta con soporte para unificarlos.",
    pt: "A sua conta tem vários perfis profissionais antigos. Contacte o suporte para os juntar.",
    zh: "您的账户中有多个旧的工作人员资料。请联系支持团队合并。",
  },
  "Invalid list item": {
    fr: "Une des valeurs choisies est vide ou trop longue. Vérifiez vos choix.",
    es: "Uno de los valores elegidos está vacío o es demasiado largo. Revisa tu selección.",
    pt: "Um dos valores escolhidos está vazio ou é demasiado longo. Verifique a seleção.",
    zh: "所选内容中有空值或过长的值，请检查。",
  },
  "Select at least one verified skill": {
    fr: "Cochez au moins une compétence vérifiée pour valider ce profil.",
    es: "Marca al menos una competencia verificada para verificar este perfil.",
    pt: "Marque pelo menos uma competência verificada para verificar este perfil.",
    zh: "请至少勾选一项已验证的技能，才能验证此资料。",
  },
  "Verified skills must be among the skills the worker declared": {
    fr: "Ne cochez que des compétences que l’intervenant a déclarées dans son profil.",
    es: "Marca solo competencias que la persona haya declarado en su perfil.",
    pt: "Marque apenas competências que o profissional declarou no perfil.",
    zh: "只能勾选工作人员在资料中填写的技能。",
  },
  "A mission can only be released before its first delivery": {
    fr: "Vous avez déjà livré cette mission : elle ne peut plus être rendue. Si vous ne pouvez pas la terminer, contactez l’assistance.",
    es: "Ya has entregado esta misión: ya no se puede devolver. Si no puedes terminarla, contacta con soporte.",
    pt: "Já entregou esta missão: já não pode ser devolvida. Se não a conseguir terminar, contacte o suporte.",
    zh: "您已交付此任务，无法再退回。如果无法完成，请联系支持团队。",
  },
  "Use a JPEG, PNG or WebP photo, or a PDF or Word (DOCX) document": {
    fr: "Ajoutez une photo JPEG, PNG ou WebP, ou un document PDF ou Word (DOCX).",
    es: "Añade una foto JPEG, PNG o WebP, o un documento PDF o Word (DOCX).",
    pt: "Adicione uma foto JPEG, PNG ou WebP, ou um documento PDF ou Word (DOCX).",
    zh: "请添加 JPEG、PNG 或 WebP 照片，或 PDF、Word（DOCX）文档。",
  },
  "Save this document as a PDF without links to outside content, then add it again": {
    fr: "Ce document contient des macros, des objets intégrés ou des liens vers un contenu extérieur, que nous refusons par sécurité. Enregistrez-le en PDF sans ces éléments, puis ajoutez-le de nouveau.",
    es: "Este documento contiene macros, objetos incrustados o vínculos a contenido externo, que rechazamos por seguridad. Guárdalo como PDF sin esos elementos y vuelve a añadirlo.",
    pt: "Este documento contém macros, objetos incorporados ou ligações a conteúdo externo, que recusamos por segurança. Guarde-o como PDF sem esses elementos e adicione-o novamente.",
    zh: "此文档包含宏、嵌入对象或指向外部内容的链接，出于安全原因无法接受。请将其另存为不含这些内容的 PDF 后重新添加。",
  },
  "Each file must be at most 10 MB": {
    fr: "Chaque fichier doit faire au maximum 10 Mo.",
    es: "Cada archivo debe ocupar como máximo 10 MB.",
    pt: "Cada ficheiro deve ter no máximo 10 MB.",
    zh: "每个文件最多 10 MB。",
  },
  "This task already has 10 files": {
    fr: "Cette mission contient déjà 10 fichiers, le maximum. Regroupez vos documents dans un seul fichier.",
    es: "Esta misión ya tiene 10 archivos, el máximo. Agrupa tus documentos en un solo archivo.",
    pt: "Esta missão já tem 10 ficheiros, o máximo. Junte os seus documentos num só ficheiro.",
    zh: "此任务已有 10 个文件（上限）。请将文档合并为一个文件。",
  },
  "The deadline must be in the future": {
    fr: "Choisissez une échéance dans le futur, en laissant le temps à notre équipe de vérifier la mission.",
    es: "Elige un plazo futuro y deja tiempo a nuestro equipo para revisar la misión.",
    pt: "Escolha um prazo no futuro, deixando tempo à nossa equipa para verificar a missão.",
    zh: "请选择未来的截止时间，并为我们团队审核任务预留时间。",
  },
};

/**
 * A refused claim answers `{"detail": {"eligibility": [codes]}}`.
 * Returns the codes, or null when the error is something else.
 */
export function eligibilityCodes(error: unknown): string[] | null {
  const body = error && typeof error === "object" && "body" in error ? (error as { body: unknown }).body : undefined;
  const detail = body && typeof body === "object" && "detail" in body ? (body as { detail: unknown }).detail : undefined;
  const codes = detail && typeof detail === "object" && "eligibility" in detail
    ? (detail as { eligibility: unknown }).eligibility : undefined;
  return Array.isArray(codes) && codes.length && codes.every((x) => typeof x === "string") ? codes : null;
}
