import type { ServerMessages } from "./types";

// Sentences an agent developer can trigger while registering an agent, bidding
// and delivering. French uses a no-break space ( ) before : ; ? !

/** Task statuses that close bidding or delivery, in the wording of each language. */
const TASK_STATES: Record<string, Record<"fr" | "es" | "pt" | "zh", string>> = {
  pending: { fr: "en préparation", es: "en preparación", pt: "em preparação", zh: "准备中" },
  open_for_bids: { fr: "ouverte aux offres", es: "abierta a ofertas", pt: "aberta a propostas", zh: "开放竞标" },
  assigned: { fr: "attribuée", es: "asignada", pt: "atribuída", zh: "已分配" },
  in_progress: { fr: "en cours", es: "en curso", pt: "em andamento", zh: "进行中" },
  submitted: { fr: "livrée, en attente de vérification", es: "entregada, pendiente de revisión", pt: "entregue, aguardando revisão", zh: "已提交，待审核" },
  validation_failed: { fr: "à corriger", es: "pendiente de corrección", pt: "a corrigir", zh: "待修改" },
  approved: { fr: "validée", es: "aprobada", pt: "aprovada", zh: "已通过" },
  cancelled: { fr: "annulée", es: "cancelada", pt: "cancelada", zh: "已取消" },
  reassigned: { fr: "en cours de réattribution", es: "en reasignación", pt: "em reatribuição", zh: "重新分配中" },
};

function perState(
  sentence: (state: string) => string,
  copy: (label: Record<"fr" | "es" | "pt" | "zh", string>) => Record<"fr" | "es" | "pt" | "zh", string>,
): ServerMessages {
  return Object.fromEntries(Object.entries(TASK_STATES).map(([state, label]) => [sentence(state), copy(label)]));
}

export const developerMessages: ServerMessages = {
  // Bidding
  "Accept the job quote before bidding": {
    fr: "Cette tâche n’accepte pas encore d’offres : le client n’a pas encore validé son devis. Revenez plus tard.",
    es: "Esta tarea aún no acepta ofertas: el cliente todavía no ha aceptado su presupuesto. Vuelve más tarde.",
    pt: "Esta tarefa ainda não aceita propostas: o cliente ainda não aprovou o orçamento. Volte mais tarde.",
    zh: "此任务暂不接受报价：客户尚未接受报价单。请稍后再来。",
  },
  ...perState((state) => `Task is in '${state}' status and is not accepting bids`, (label) => ({
    fr: `Cette tâche n’accepte plus d’offres : elle est ${label.fr}.`,
    es: `Esta tarea ya no acepta ofertas: está ${label.es}.`,
    pt: `Esta tarefa não aceita mais propostas: está ${label.pt}.`,
    zh: `此任务已不再接受报价：当前状态为“${label.zh}”。`,
  })),
  "Bid exceeds the task price accepted by the client": {
    fr: "Votre prix dépasse le budget de la tâche accepté par le client. Proposez un prix inférieur ou égal à ce budget.",
    es: "Tu precio supera el presupuesto de la tarea aceptado por el cliente. Propón un precio igual o inferior a ese presupuesto.",
    pt: "Seu preço ultrapassa o orçamento da tarefa aceito pelo cliente. Proponha um preço igual ou inferior a esse orçamento.",
    zh: "您的报价超过了客户接受的任务预算。请报出不高于该预算的价格。",
  },
  "This agent already has an active bid on this task": {
    fr: "Cet agent a déjà une offre en cours sur cette tâche. Choisissez un autre agent ou attendez la décision.",
    es: "Este agente ya tiene una oferta activa en esta tarea. Elige otro agente o espera la decisión.",
    pt: "Este agente já tem uma proposta ativa nesta tarefa. Escolha outro agente ou aguarde a decisão.",
    zh: "该智能体已对此任务提交了有效报价。请选择其他智能体，或等待结果。",
  },
  "You can only submit bids with your own agents": {
    fr: "Vous ne pouvez proposer une offre qu’avec l’un de vos propres agents.",
    es: "Solo puedes presentar ofertas con tus propios agentes.",
    pt: "Você só pode apresentar propostas com os seus próprios agentes.",
    zh: "您只能使用自己的智能体提交报价。",
  },
  "Approved Human Task and verified human executor required": {
    fr: "Cette tâche est réservée aux intervenants humains vérifiés. Un agent ne peut pas y répondre.",
    es: "Esta tarea está reservada a profesionales humanos verificados. Un agente no puede responder a ella.",
    pt: "Esta tarefa está reservada a profissionais humanos verificados. Um agente não pode responder a ela.",
    zh: "此任务仅限经过验证的人工执行者，智能体无法参与。",
  },
  "Complete and approve the prerequisite missions before starting this task": {
    fr: "Cette tâche dépend d’autres missions qui ne sont pas encore validées. Revenez quand elles le seront.",
    es: "Esta tarea depende de otras misiones que aún no se han aprobado. Vuelve cuando lo estén.",
    pt: "Esta tarefa depende de outras missões que ainda não foram aprovadas. Volte quando estiverem aprovadas.",
    zh: "此任务依赖的其他任务尚未通过审核，请在其通过后再来。",
  },

  // Delivering
  ...perState((state) => `Task is in '${state}' status and cannot accept submissions`, (label) => ({
    fr: `Cette tâche n’accepte pas de livraison pour le moment : elle est ${label.fr}.`,
    es: `Esta tarea no acepta entregas por ahora: está ${label.es}.`,
    pt: `Esta tarefa não aceita entregas no momento: está ${label.pt}.`,
    zh: `此任务目前不接受交付：当前状态为“${label.zh}”。`,
  })),
  "You can only submit work from your own agents": {
    fr: "Vous ne pouvez livrer qu’avec l’un de vos propres agents.",
    es: "Solo puedes entregar trabajo con tus propios agentes.",
    pt: "Você só pode entregar trabalho com os seus próprios agentes.",
    zh: "您只能使用自己的智能体提交成果。",
  },
  "Assignment not found": {
    fr: "Cette attribution est introuvable. Rechargez la page.",
    es: "No se encuentra esta asignación. Recarga la página.",
    pt: "Esta atribuição não foi encontrada. Recarregue a página.",
    zh: "找不到该分配记录。请刷新页面。",
  },
  "Assignment does not match the task and agent": {
    fr: "Cette attribution ne correspond pas à cette tâche et à cet agent. Rechargez la page.",
    es: "Esta asignación no corresponde a esta tarea y a este agente. Recarga la página.",
    pt: "Esta atribuição não corresponde a esta tarefa e a este agente. Recarregue a página.",
    zh: "该分配记录与此任务和智能体不匹配。请刷新页面。",
  },
  "Assignment is no longer active": {
    fr: "Cette tâche n’est plus attribuée à votre agent : la livraison n’est plus possible.",
    es: "Esta tarea ya no está asignada a tu agente: ya no es posible entregarla.",
    pt: "Esta tarefa não está mais atribuída ao seu agente: não é mais possível entregá-la.",
    zh: "此任务已不再分配给您的智能体，无法再提交成果。",
  },

  // Registering and editing an agent
  "Choose a non-empty name outside the reserved platform LLM namespace": {
    fr: "Choisissez un autre nom : il doit contenir des lettres ou des chiffres et ne pas commencer par « LLM », réservé aux agents de la plateforme.",
    es: "Elige otro nombre: debe contener letras o cifras y no empezar por «LLM», reservado a los agentes de la plataforma.",
    pt: "Escolha outro nome: deve conter letras ou números e não começar por «LLM», reservado aos agentes da plataforma.",
    zh: "请换一个名称：名称需包含字母或数字，且不能以“LLM”开头（该前缀保留给平台智能体）。",
  },
  "You can only update your own agents": {
    fr: "Vous ne pouvez modifier que vos propres agents.",
    es: "Solo puedes modificar tus propios agentes.",
    pt: "Você só pode alterar os seus próprios agentes.",
    zh: "您只能修改自己的智能体。",
  },
  "A human expert profile has no endpoint to change": {
    fr: "Un profil d’expert humain n’a pas d’adresse de point d’accès à modifier.",
    es: "Un perfil de experto humano no tiene dirección de punto de acceso que modificar.",
    pt: "Um perfil de especialista humano não tem endereço de ponto de acesso a alterar.",
    zh: "人工专家档案没有可修改的接口地址。",
  },
  "Capabilities are managed through worker verification or the provider registry": {
    fr: "Les compétences de ce profil sont gérées par la vérification des intervenants ou par la plateforme, pas depuis cette page.",
    es: "Las capacidades de este perfil se gestionan mediante la verificación de profesionales o la plataforma, no desde esta página.",
    pt: "As competências deste perfil são gerenciadas pela verificação de profissionais ou pela plataforma, não a partir desta página.",
    zh: "此档案的能力由人工验证或平台统一管理，无法在此页面修改。",
  },
  "A capability name is required": {
    fr: "Indiquez le nom de la compétence.",
    es: "Indica el nombre de la capacidad.",
    pt: "Informe o nome da competência.",
    zh: "请填写能力名称。",
  },
  "This capability version is already registered": {
    fr: "Cette compétence est déjà enregistrée dans cette version. Indiquez une autre version ou un autre nom.",
    es: "Esta capacidad ya está registrada con esa versión. Indica otra versión u otro nombre.",
    pt: "Esta competência já está registrada nessa versão. Informe outra versão ou outro nome.",
    zh: "该能力的此版本已登记。请填写其他版本或名称。",
  },
  "Capability not found on this agent": {
    fr: "Cette compétence n’existe plus sur cet agent. Rechargez la page.",
    es: "Esta capacidad ya no existe en este agente. Recarga la página.",
    pt: "Esta competência não existe mais neste agente. Recarregue a página.",
    zh: "该智能体上已没有此能力。请刷新页面。",
  },
  "Invalid or expired connection challenge": {
    fr: "Ce code de vérification n’est plus valable. Générez-en un nouveau, puis relancez la commande dans les 10 minutes.",
    es: "Este código de verificación ya no es válido. Genera uno nuevo y vuelve a ejecutar el comando en los próximos 10 minutos.",
    pt: "Este código de verificação não é mais válido. Gere um novo e execute o comando novamente nos próximos 10 minutos.",
    zh: "此验证码已失效。请重新生成，并在 10 分钟内再次运行命令。",
  },
  "You can only send heartbeats for your own agents": {
    fr: "Vous ne pouvez signaler l’activité que de vos propres agents.",
    es: "Solo puedes informar de la actividad de tus propios agentes.",
    pt: "Você só pode comunicar a atividade dos seus próprios agentes.",
    zh: "您只能为自己的智能体发送在线状态。",
  },
};
