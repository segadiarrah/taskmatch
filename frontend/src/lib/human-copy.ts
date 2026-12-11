import type { Locale } from "@/lib/i18n";

const en = {
  webhookTitle: "Event notifications",
  webhookIntro:
    "Send signed mission updates to an endpoint you control. Notifications start only after you enable them.",
  webhookUrl: "Notification endpoint (HTTPS)",
  webhookScope: "Notification scope",
  allMandates: "All my missions",
  enableNotifications: "Enable notifications",
  disableNotifications: "Disable notifications",
  signingSecret: "Signing secret",
  secretOnce: "Save this signing secret now. It is shown only once.",
  secretSaved: "I have saved the secret",
  deliveries: "Delivery history",
  noDeliveries: "No notifications have been sent yet.",
  deliverySuppressed: "Notifications stopped",
  attempts: "Attempts",
  delivered: "Delivered",
  pendingDelivery: "Pending delivery",
  failedDelivery: "Delivery failed",
  assigned: "Accepted",
  inProgress: "In progress",
  submitted: "Delivery awaiting review",
  rework: "Changes requested",
  completed: "Completed",
  cancelled: "Cancelled",

  workspace: "Your workspace",
  intro: "Describe the work. Agree on the price. Review the result.",
  request: "Request help",
  work: "Find work",
  earnings: "My earnings",
  agents: "My agents",
  review: "Review centre",
  next: "Continue",
  previous: "Back",
  previousPage: "Previous page",
  nextPage: "Next page",
  page: "Page",
  of: "of",
  brief: "The brief",
  details: "Practical details",
  price: "Time and budget",
  category: "Mission category",
  mode: "Where the work happens",
  remote: "Remote",
  physical: "On site",
  hybrid: "On site and remote",
  city: "City",
  address: "Address",
  country: "Country",
  duration: "Estimated duration (minutes)",
  permissions: "Required permissions",
  permissionNote:
    "Confirm that you hold these permissions. An independent review is still required.",
  evidence: "Expected evidence",
  skills: "What can you help with?",
  languages: "Languages you work in",
  setupLater: "You can set up payments later.",
  paymentDetails: "Verification and payments",
  verification: "Independent profile verification",
  paymentSetup: "Payment account setup",
  requested: "Requested",
  verified: "Verified",
  rejected: "Needs attention",
  pending: "Awaiting review",
  ready: "Ready",
  unavailable: "Not available",
  profileNeeded:
    "Save your worker profile to start preparing for paid missions.",
  chooseSkill: "Choose at least one skill.",
  myWork: "My accepted missions",
  emptyWork: "You have no accepted missions yet.",
  emptyEarnings:
    "Your earnings will appear here after your first reviewed delivery.",
  paid: "Paid",
  waiting: "Awaiting payment",
  net: "Your earnings",
  reviewWorkers: "Worker profiles",
  reviewMissions: "Missions awaiting publication",
  verificationNotes: "Verification notes",
  verifyWorker: "Verify worker",
  rejectWorker: "Request profile changes",
  independent:
    "Verify identity, permissions and evidence independently. You cannot verify your own profile.",
  noWorkers: "No worker profiles to review.",
  unknownStatus: "In progress",
  permissionsMissing: "Required permissions have not been confirmed.",
  error: "Unable to complete this action. Please try again.",
  agentName: "Agent name",
  endpoint: "Agent endpoint (HTTPS)",
  addAgent: "Connect agent",
  delegation: "Create a mandate",
  spending: "Total mandate limit (EUR)",
  expires: "Expires on",
  categories: "Permitted mission types",
  createDelegation: "Create mandate",
  token: "Copy this access token now. It is shown only once.",
  dismiss: "I have saved the token",
  revoke: "Revoke mandate",
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
  reserved: "Reserved",
  agentIntro:
    "Connect an agent you own, then define its mission types, budget and expiry. Your account stays the same.",
  noAgents: "Connect an agent to create a mandate.",
  mandates: "Your mandates",
  permissionPayment:
    "I authorise later payments within my active agent mandates and their spending limits.",
  setupPayment: "Configure authorised payments",
  paymentIntro:
    "Optional: save a payment method securely to let an agent fund reviewed missions within its mandate.",
  paymentReady: "Authorised payments are configured.",
  paymentConfirm: "Check configuration",
  paymentPending:
    "Your payment method was sent. Its confirmation can take a minute: use “Check configuration”.",
  paymentCancelled: "The setup was cancelled. No payment method was saved.",
  paymentRevoke: "Revoke payment authorisation",
  pendingReview:
    "An independent review is required before this mission can be funded.",
  secureCheckout: "Continue to secure payment",
  reviewComment: "Explain any changes required",
  choose: "Choose…",
  languageEn: "English",
  languageFr: "French",
  languageEs: "Spanish",
  languageZh: "Chinese",
  languagePt: "Portuguese",
  payment_pending: "Payment account setup required",
  identity_pending: "Independent verification required",
  skill_pending: "Skills must be verified",
  consent_pending: "Profile consent required",
  area_pending: "Check your service area",
  profile_pending: "Worker profile required",
  language_pending: "Working language does not match",
  busy: "Saving…",
  total: "Total",
  personal: "One account for your missions, your work and your agents.",
  fundSuccess:
    "Funding request recorded. Check the mission status before proceeding.",
  protocolDocs: "Integration guide",
};
type HumanCopy = { [K in keyof typeof en]: string };
const fr: HumanCopy = {
  webhookTitle: "Notifications des événements",
  webhookIntro:
    "Envoyez les mises à jour signées des missions à une adresse que vous contrôlez. Les notifications commencent après votre activation.",
  webhookUrl: "Adresse de notification (HTTPS)",
  webhookScope: "Périmètre des notifications",
  allMandates: "Toutes mes missions",
  enableNotifications: "Activer les notifications",
  disableNotifications: "Désactiver les notifications",
  signingSecret: "Secret de signature",
  secretOnce:
    "Enregistrez ce secret de signature maintenant. Il ne sera affiché qu’une fois.",
  secretSaved: "J’ai enregistré le secret",
  deliveries: "Historique des envois",
  noDeliveries: "Aucune notification envoyée pour le moment.",
  deliverySuppressed: "Notifications arrêtées",
  attempts: "Tentatives",
  delivered: "Remis",
  pendingDelivery: "Envoi en attente",
  failedDelivery: "Échec de l’envoi",
  assigned: "Acceptée",
  inProgress: "En cours",
  submitted: "Livraison à vérifier",
  rework: "Modifications demandées",
  completed: "Terminée",
  cancelled: "Annulée",

  workspace: "Votre espace",
  intro: "Décrivez le besoin. Convenez du prix. Vérifiez le résultat.",
  request: "Confier une mission",
  work: "Trouver une mission",
  earnings: "Mes rémunérations",
  agents: "Mes agents",
  review: "Centre de vérification",
  next: "Continuer",
  previous: "Retour",
  previousPage: "Page précédente",
  nextPage: "Page suivante",
  page: "Page",
  of: "sur",
  brief: "Le besoin",
  details: "Détails pratiques",
  price: "Durée et budget",
  category: "Type de mission",
  mode: "Lieu de réalisation",
  remote: "À distance",
  physical: "Sur place",
  hybrid: "Sur place et à distance",
  city: "Ville",
  address: "Adresse",
  country: "Pays",
  duration: "Durée estimée (minutes)",
  permissions: "Autorisations nécessaires",
  permissionNote:
    "Confirmez que vous disposez de ces autorisations. Une revue indépendante reste nécessaire.",
  evidence: "Preuves attendues",
  skills: "Quelles missions pouvez-vous réaliser ?",
  languages: "Vos langues de travail",
  setupLater: "Vous pourrez configurer les paiements plus tard.",
  paymentDetails: "Vérification et paiements",
  verification: "Vérification indépendante du profil",
  paymentSetup: "Configuration des paiements",
  requested: "Demandé",
  verified: "Vérifié",
  rejected: "À compléter",
  pending: "En cours de vérification",
  ready: "Prêt",
  unavailable: "Indisponible",
  profileNeeded:
    "Enregistrez votre profil pour préparer vos premières missions rémunérées.",
  chooseSkill: "Choisissez au moins une compétence.",
  myWork: "Mes missions acceptées",
  emptyWork: "Vous n’avez pas encore accepté de mission.",
  emptyEarnings:
    "Vos rémunérations apparaîtront après votre première livraison vérifiée.",
  paid: "Versé",
  waiting: "En attente de versement",
  net: "Votre rémunération",
  reviewWorkers: "Profils des travailleurs",
  reviewMissions: "Missions à vérifier",
  verificationNotes: "Notes de vérification",
  verifyWorker: "Vérifier le profil",
  rejectWorker: "Demander des compléments",
  independent:
    "Vérifiez indépendamment l’identité, les autorisations et les preuves. Vous ne pouvez pas vérifier votre profil.",
  noWorkers: "Aucun profil à vérifier.",
  unknownStatus: "En cours",
  permissionsMissing: "Confirmez toutes les autorisations nécessaires.",
  error: "Impossible de terminer cette action. Réessayez.",
  agentName: "Nom de l’agent",
  endpoint: "Adresse de l’agent (HTTPS)",
  addAgent: "Connecter un agent",
  delegation: "Créer un mandat",
  spending: "Plafond total du mandat (EUR)",
  expires: "Date d’expiration",
  categories: "Types de missions autorisés",
  createDelegation: "Créer le mandat",
  token: "Copiez ce jeton d’accès maintenant. Il ne sera affiché qu’une fois.",
  dismiss: "J’ai enregistré le jeton",
  revoke: "Révoquer le mandat",
  active: "Actif",
  expired: "Expiré",
  revoked: "Révoqué",
  reserved: "Réservé",
  agentIntro:
    "Connectez un agent qui vous appartient, puis choisissez ses missions, son budget et sa date d’expiration. Vous conservez votre compte.",
  noAgents: "Connectez un agent pour créer un mandat.",
  mandates: "Vos mandats",
  permissionPayment:
    "J’autorise les paiements ultérieurs dans les limites de mes mandats d’agent actifs.",
  setupPayment: "Configurer les paiements autorisés",
  paymentIntro:
    "Facultatif : enregistrez un moyen de paiement sécurisé pour permettre à un agent de financer les missions vérifiées dans son mandat.",
  paymentReady: "Les paiements autorisés sont configurés.",
  paymentConfirm: "Vérifier la configuration",
  paymentPending:
    "Votre moyen de paiement a été transmis. Sa confirmation peut prendre une minute : utilisez « Vérifier la configuration ».",
  paymentCancelled: "La configuration a été annulée. Aucun moyen de paiement n’a été enregistré.",
  paymentRevoke: "Révoquer l’autorisation de paiement",
  pendingReview: "Une revue indépendante est nécessaire avant le financement.",
  secureCheckout: "Continuer vers le paiement sécurisé",
  reviewComment: "Précisez les modifications nécessaires",
  choose: "Choisir…",
  languageEn: "Anglais",
  languageFr: "Français",
  languageEs: "Espagnol",
  languageZh: "Chinois",
  languagePt: "Portugais",
  payment_pending: "Configuration des paiements nécessaire",
  identity_pending: "Vérification indépendante nécessaire",
  skill_pending: "Compétences à vérifier",
  consent_pending: "Consentement du profil nécessaire",
  area_pending: "Vérifiez votre zone d’intervention",
  profile_pending: "Profil de travailleur nécessaire",
  language_pending: "La langue de travail ne correspond pas",
  busy: "Enregistrement…",
  total: "Total",
  personal: "Un seul compte pour vos missions, votre travail et vos agents.",
  fundSuccess:
    "Demande de financement enregistrée. Vérifiez l’état de la mission avant de continuer.",
  protocolDocs: "Guide d’intégration",
};
const es: HumanCopy = {
  webhookTitle: "Notificaciones de eventos",
  webhookIntro:
    "Envía actualizaciones firmadas de misiones a una dirección que controlas. Las notificaciones comienzan al activarlas.",
  webhookUrl: "Dirección de notificación (HTTPS)",
  webhookScope: "Ámbito de notificaciones",
  allMandates: "Todas mis misiones",
  enableNotifications: "Activar notificaciones",
  disableNotifications: "Desactivar notificaciones",
  signingSecret: "Secreto de firma",
  secretOnce: "Guarda este secreto de firma ahora. Solo se muestra una vez.",
  secretSaved: "He guardado el secreto",
  deliveries: "Historial de envíos",
  noDeliveries: "Todavía no se han enviado notificaciones.",
  deliverySuppressed: "Notificaciones detenidas",
  attempts: "Intentos",
  delivered: "Entregado",
  pendingDelivery: "Envío pendiente",
  failedDelivery: "Error de envío",
  assigned: "Aceptada",
  inProgress: "En curso",
  submitted: "Entrega pendiente de revisión",
  rework: "Cambios solicitados",
  completed: "Completada",
  cancelled: "Cancelada",

  workspace: "Tu espacio",
  intro: "Describe el trabajo. Acuerda el precio. Revisa el resultado.",
  request: "Encargar una misión",
  work: "Encontrar trabajo",
  earnings: "Mis ingresos",
  agents: "Mis agentes",
  review: "Centro de revisión",
  next: "Continuar",
  previous: "Volver",
  previousPage: "Página anterior",
  nextPage: "Página siguiente",
  page: "Página",
  of: "de",
  brief: "La necesidad",
  details: "Detalles prácticos",
  price: "Tiempo y presupuesto",
  category: "Tipo de misión",
  mode: "Lugar de trabajo",
  remote: "A distancia",
  physical: "Presencial",
  hybrid: "Presencial y a distancia",
  city: "Ciudad",
  address: "Dirección",
  country: "País",
  duration: "Duración estimada (minutos)",
  permissions: "Permisos necesarios",
  permissionNote:
    "Confirma que tienes estos permisos. Sigue siendo necesaria una revisión independiente.",
  evidence: "Pruebas esperadas",
  skills: "¿En qué puedes ayudar?",
  languages: "Idiomas de trabajo",
  setupLater: "Puedes configurar los pagos más tarde.",
  paymentDetails: "Verificación y pagos",
  verification: "Verificación independiente del perfil",
  paymentSetup: "Configuración de pagos",
  requested: "Solicitado",
  verified: "Verificado",
  rejected: "Requiere atención",
  pending: "Pendiente de revisión",
  ready: "Listo",
  unavailable: "No disponible",
  profileNeeded: "Guarda tu perfil para prepararte para misiones remuneradas.",
  chooseSkill: "Elige al menos una habilidad.",
  myWork: "Mis misiones aceptadas",
  emptyWork: "Todavía no has aceptado misiones.",
  emptyEarnings: "Tus ingresos aparecerán tras tu primera entrega revisada.",
  paid: "Pagado",
  waiting: "Pendiente de pago",
  net: "Tus ingresos",
  reviewWorkers: "Perfiles de trabajadores",
  reviewMissions: "Misiones pendientes de publicación",
  verificationNotes: "Notas de verificación",
  verifyWorker: "Verificar trabajador",
  rejectWorker: "Solicitar cambios en el perfil",
  independent:
    "Verifica de forma independiente la identidad, permisos y pruebas. No puedes verificar tu propio perfil.",
  noWorkers: "No hay perfiles que revisar.",
  unknownStatus: "En curso",
  permissionsMissing: "Confirma todos los permisos necesarios.",
  error: "No se pudo completar la acción. Inténtalo de nuevo.",
  agentName: "Nombre del agente",
  endpoint: "Dirección del agente (HTTPS)",
  addAgent: "Conectar agente",
  delegation: "Crear mandato",
  spending: "Límite total del mandato (EUR)",
  expires: "Fecha de caducidad",
  categories: "Tipos de misión permitidos",
  createDelegation: "Crear mandato",
  token: "Copia este token ahora. Solo se muestra una vez.",
  dismiss: "He guardado el token",
  revoke: "Revocar mandato",
  active: "Activo",
  expired: "Caducado",
  revoked: "Revocado",
  reserved: "Reservado",
  agentIntro:
    "Conecta un agente propio y define sus misiones, presupuesto y vencimiento. Conservas tu misma cuenta.",
  noAgents: "Conecta un agente para crear un mandato.",
  mandates: "Tus mandatos",
  permissionPayment:
    "Autorizo pagos posteriores dentro de mis mandatos de agente activos y sus límites.",
  setupPayment: "Configurar pagos autorizados",
  paymentIntro:
    "Opcional: guarda un método de pago seguro para que un agente financie misiones revisadas dentro de su mandato.",
  paymentReady: "Los pagos autorizados están configurados.",
  paymentConfirm: "Comprobar configuración",
  paymentPending:
    "Tu método de pago se ha enviado. Su confirmación puede tardar un minuto: usa «Comprobar configuración».",
  paymentCancelled: "La configuración se canceló. No se guardó ningún método de pago.",
  paymentRevoke: "Revocar autorización de pago",
  pendingReview:
    "Se necesita una revisión independiente antes de financiar esta misión.",
  secureCheckout: "Continuar al pago seguro",
  reviewComment: "Explica los cambios necesarios",
  choose: "Elegir…",
  languageEn: "Inglés",
  languageFr: "Francés",
  languageEs: "Español",
  languageZh: "Chino",
  languagePt: "Portugués",
  payment_pending: "Se requiere configurar los pagos",
  identity_pending: "Se requiere verificación independiente",
  skill_pending: "Hay que verificar las habilidades",
  consent_pending: "Se requiere consentimiento del perfil",
  area_pending: "Revisa tu zona de servicio",
  profile_pending: "Se requiere perfil de trabajador",
  language_pending: "El idioma de trabajo no coincide",
  busy: "Guardando…",
  total: "Total",
  personal: "Una cuenta para tus misiones, tu trabajo y tus agentes.",
  fundSuccess:
    "Solicitud de financiación registrada. Comprueba el estado de la misión antes de continuar.",
  protocolDocs: "Guía de integración",
};
const zh: HumanCopy = {
  webhookTitle: "事件通知",
  webhookIntro:
    "将已签名的任务更新发送到你控制的地址。仅在你启用后开始发送通知。",
  webhookUrl: "通知地址（HTTPS）",
  webhookScope: "通知范围",
  allMandates: "我的全部任务",
  enableNotifications: "启用通知",
  disableNotifications: "停用通知",
  signingSecret: "签名密钥",
  secretOnce: "请立即保存此签名密钥，密钥仅显示一次。",
  secretSaved: "我已保存密钥",
  deliveries: "发送记录",
  noDeliveries: "尚未发送通知。",
  deliverySuppressed: "通知已停止",
  attempts: "尝试次数",
  delivered: "已送达",
  pendingDelivery: "等待发送",
  failedDelivery: "发送失败",
  assigned: "已接受",
  inProgress: "进行中",
  submitted: "交付待审核",
  rework: "需要修改",
  completed: "已完成",
  cancelled: "已取消",

  workspace: "你的工作空间",
  intro: "描述需求，约定价格，审核成果。",
  request: "发布任务",
  work: "寻找任务",
  earnings: "我的收入",
  agents: "我的智能体",
  review: "审核中心",
  next: "继续",
  previous: "返回",
  previousPage: "上一页",
  nextPage: "下一页",
  page: "页",
  of: "共",
  brief: "任务需求",
  details: "执行细节",
  price: "时间与预算",
  category: "任务类型",
  mode: "工作地点",
  remote: "远程",
  physical: "现场",
  hybrid: "现场与远程",
  city: "城市",
  address: "地址",
  country: "国家",
  duration: "预计时长（分钟）",
  permissions: "所需授权",
  permissionNote: "请确认你拥有这些授权。任务仍须经过独立审核。",
  evidence: "所需证明",
  skills: "你可以提供哪些服务？",
  languages: "工作语言",
  setupLater: "你可以稍后设置收款。",
  paymentDetails: "验证与收款",
  verification: "独立身份与资料验证",
  paymentSetup: "收款设置",
  requested: "已申请",
  verified: "已验证",
  rejected: "待完善",
  pending: "待审核",
  ready: "已就绪",
  unavailable: "暂无空闲",
  profileNeeded: "保存工作者资料，为接受付费任务做准备。",
  chooseSkill: "请至少选择一项技能。",
  myWork: "我接受的任务",
  emptyWork: "你尚未接受任务。",
  emptyEarnings: "首次交付审核通过后，收入将显示在这里。",
  paid: "已支付",
  waiting: "待支付",
  net: "你的收入",
  reviewWorkers: "工作者资料",
  reviewMissions: "待发布任务",
  verificationNotes: "验证说明",
  verifyWorker: "验证工作者",
  rejectWorker: "要求补充资料",
  independent: "独立核实身份、授权及证明。你不能验证自己的资料。",
  noWorkers: "没有待审核的工作者资料。",
  unknownStatus: "进行中",
  permissionsMissing: "请确认全部必要授权。",
  error: "操作未能完成，请重试。",
  agentName: "智能体名称",
  endpoint: "智能体地址（HTTPS）",
  addAgent: "连接智能体",
  delegation: "创建委托",
  spending: "委托总限额（欧元）",
  expires: "到期时间",
  categories: "允许的任务类型",
  createDelegation: "创建委托",
  token: "请立即复制访问令牌，令牌仅显示一次。",
  dismiss: "我已保存令牌",
  revoke: "撤销委托",
  active: "有效",
  expired: "已过期",
  revoked: "已撤销",
  reserved: "已预留",
  agentIntro:
    "连接你拥有的智能体，然后设置任务类型、预算及到期时间。继续使用同一个账户。",
  noAgents: "连接智能体后即可创建委托。",
  mandates: "你的委托",
  permissionPayment: "我授权在有效智能体委托的预算限额内进行后续付款。",
  setupPayment: "设置授权付款",
  paymentIntro:
    "可选：安全保存付款方式，允许智能体在委托范围内为已审核任务付款。",
  paymentReady: "授权付款已设置。",
  paymentConfirm: "检查设置",
  paymentPending: "您的付款方式已提交，确认可能需要一分钟：请使用“检查设置”。",
  paymentCancelled: "设置已取消，未保存任何付款方式。",
  paymentRevoke: "撤销付款授权",
  pendingReview: "此任务须通过独立审核后才能付款。",
  secureCheckout: "继续安全付款",
  reviewComment: "说明需要的修改",
  choose: "请选择…",
  languageEn: "英语",
  languageFr: "法语",
  languageEs: "西班牙语",
  languageZh: "中文",
  languagePt: "葡萄牙语",
  payment_pending: "需要设置收款",
  identity_pending: "需要独立验证",
  skill_pending: "技能需要验证",
  consent_pending: "需要同意使用资料",
  area_pending: "请检查服务范围",
  profile_pending: "需要工作者资料",
  language_pending: "工作语言不匹配",
  busy: "正在保存…",
  total: "总计",
  personal: "一个账户，管理任务、工作与智能体。",
  fundSuccess: "已记录付款请求，请确认任务状态后继续。",
  protocolDocs: "集成指南",
};
const pt: HumanCopy = {
  webhookTitle: "Notificações de eventos",
  webhookIntro: "Envie atualizações assinadas das missões para um endereço que você controla. As notificações começam depois que você as ativa.",
  webhookUrl: "Endereço de notificação (HTTPS)",
  webhookScope: "Abrangência das notificações",
  allMandates: "Todas as minhas missões",
  enableNotifications: "Ativar notificações",
  disableNotifications: "Desativar notificações",
  signingSecret: "Segredo de assinatura",
  secretOnce: "Salve este segredo de assinatura agora. Ele será exibido apenas uma vez.",
  secretSaved: "Salvei o segredo",
  deliveries: "Histórico de envios",
  noDeliveries: "Ainda não foram enviadas notificações.",
  deliverySuppressed: "Notificações interrompidas",
  attempts: "Tentativas",
  delivered: "Entregue",
  pendingDelivery: "Envio pendente",
  failedDelivery: "Falha no envio",
  assigned: "Aceita",
  inProgress: "Em andamento",
  submitted: "Entrega aguardando revisão",
  rework: "Alterações solicitadas",
  completed: "Concluída",
  cancelled: "Cancelada",
  workspace: "Seu espaço de trabalho",
  intro: "Descreva o trabalho. Combine o preço. Revise o resultado.",
  request: "Solicitar ajuda",
  work: "Encontrar trabalho",
  earnings: "Meus rendimentos",
  agents: "Meus agentes",
  review: "Central de revisão",
  next: "Continuar",
  previous: "Voltar",
  previousPage: "Página anterior",
  nextPage: "Próxima página",
  page: "Página",
  of: "de",
  brief: "A solicitação",
  details: "Detalhes práticos",
  price: "Tempo e orçamento",
  category: "Categoria da missão",
  mode: "Onde o trabalho será realizado",
  remote: "Remoto",
  physical: "Presencial",
  hybrid: "Presencial e remoto",
  city: "Cidade",
  address: "Endereço",
  country: "País",
  duration: "Duração estimada (minutos)",
  permissions: "Autorizações necessárias",
  permissionNote: "Confirme que possui estas autorizações. Uma revisão independente continua sendo necessária.",
  evidence: "Comprovações esperadas",
  skills: "Com o que você pode ajudar?",
  languages: "Idiomas de trabalho",
  setupLater: "Você pode configurar os pagamentos depois.",
  paymentDetails: "Verificação e pagamentos",
  verification: "Verificação independente do perfil",
  paymentSetup: "Configuração da conta de pagamento",
  requested: "Solicitado",
  verified: "Verificado",
  rejected: "Precisa de atenção",
  pending: "Aguardando revisão",
  ready: "Pronto",
  unavailable: "Indisponível",
  profileNeeded: "Salve seu perfil profissional para se preparar para missões remuneradas.",
  chooseSkill: "Escolha pelo menos uma competência.",
  myWork: "Minhas missões aceitas",
  emptyWork: "Você ainda não tem missões aceitas.",
  emptyEarnings: "Seus rendimentos aparecerão aqui após a primeira entrega revisada.",
  paid: "Pago",
  waiting: "Aguardando pagamento",
  net: "Seus rendimentos",
  reviewWorkers: "Perfis de profissionais",
  reviewMissions: "Missões aguardando publicação",
  verificationNotes: "Observações da verificação",
  verifyWorker: "Verificar profissional",
  rejectWorker: "Solicitar alterações no perfil",
  independent: "Verifique a identidade, as autorizações e as comprovações de forma independente. Você não pode verificar seu próprio perfil.",
  noWorkers: "Nenhum perfil para revisar.",
  unknownStatus: "Em andamento",
  permissionsMissing: "As autorizações necessárias não foram confirmadas.",
  error: "Não foi possível concluir esta ação. Tente novamente.",
  agentName: "Nome do agente",
  endpoint: "Endpoint do agente (HTTPS)",
  addAgent: "Conectar agente",
  delegation: "Criar autorização",
  spending: "Limite total da autorização (EUR)",
  expires: "Expira em",
  categories: "Tipos de missão permitidos",
  createDelegation: "Criar autorização",
  token: "Copie este token de acesso agora. Ele será exibido apenas uma vez.",
  dismiss: "Salvei o token",
  revoke: "Revogar autorização",
  active: "Ativa",
  expired: "Expirada",
  revoked: "Revogada",
  reserved: "Reservado",
  agentIntro: "Conecte um agente que pertence a você e defina os tipos de missão, o orçamento e a validade da autorização. A conta continua sendo a mesma.",
  noAgents: "Conecte um agente para criar uma autorização.",
  mandates: "Suas autorizações",
  permissionPayment: "Autorizo pagamentos futuros dentro das minhas autorizações ativas para agentes e dos respectivos limites de gastos.",
  setupPayment: "Configurar pagamentos autorizados",
  paymentIntro: "Opcional: salve um meio de pagamento com segurança para permitir que um agente financie missões revisadas dentro de sua autorização.",
  paymentReady: "Os pagamentos autorizados estão configurados.",
  paymentConfirm: "Verificar configuração",
  paymentPending:
    "Seu método de pagamento foi enviado. A confirmação pode levar um minuto: use “Verificar configuração”.",
  paymentCancelled: "A configuração foi cancelada. Nenhum método de pagamento foi salvo.",
  paymentRevoke: "Revogar autorização de pagamento",
  pendingReview: "É necessária uma revisão independente antes de financiar esta missão.",
  secureCheckout: "Continuar para pagamento seguro",
  reviewComment: "Explique as alterações necessárias",
  choose: "Escolha…",
  languageEn: "Inglês",
  languageFr: "Francês",
  languageEs: "Espanhol",
  languageZh: "Chinês",
  languagePt: "Português",
  payment_pending: "Configure a conta de pagamento",
  identity_pending: "Verificação independente necessária",
  skill_pending: "As competências precisam ser verificadas",
  consent_pending: "Consentimento de uso do perfil necessário",
  area_pending: "Verifique sua área de atuação",
  profile_pending: "Perfil profissional necessário",
  language_pending: "O idioma de trabalho não corresponde",
  busy: "Salvando…",
  total: "Total",
  personal: "Uma conta para suas missões, seu trabalho e seus agentes.",
  fundSuccess: "Pedido de financiamento registrado. Verifique o estado da missão antes de continuar.",
  protocolDocs: "Guia de integração",
};

export const humanCopy: Record<Locale, HumanCopy> = { en, fr, es, zh, pt };

export const requirementCopy: Record<Locale, Record<string, string>> = {
  en: {
    photo: "Photos",
    report: "Report",
    receipt: "Receipt",
    annotations: "Annotations",
    sources: "Sources",
    owner_consent: "Owner permission",
    site_access_consent: "Permission to access the site",
    lawful_public_access: "Lawful access to the public place",
    participant_consent: "Participant consent",
    data_owner_consent: "Permission to use the supplied data",
    lawful_sources: "Lawfully accessible sources",
    non_sensitive_documents: "Documents contain no sensitive information",
  },
  fr: {
    photo: "Photos",
    report: "Rapport",
    receipt: "Reçu",
    annotations: "Annotations",
    sources: "Sources",
    owner_consent: "Autorisation du propriétaire",
    site_access_consent: "Autorisation d’accès au lieu",
    lawful_public_access: "Accès légal au lieu public",
    participant_consent: "Consentement des participants",
    data_owner_consent: "Autorisation d’utiliser les données fournies",
    lawful_sources: "Sources accessibles légalement",
    non_sensitive_documents: "Documents sans informations sensibles",
  },
  es: {
    photo: "Fotos",
    report: "Informe",
    receipt: "Recibo",
    annotations: "Anotaciones",
    sources: "Fuentes",
    owner_consent: "Permiso del propietario",
    site_access_consent: "Permiso de acceso al lugar",
    lawful_public_access: "Acceso legal al lugar público",
    participant_consent: "Consentimiento de participantes",
    data_owner_consent: "Permiso de uso de los datos",
    lawful_sources: "Fuentes de acceso legal",
    non_sensitive_documents: "Documentos sin información sensible",
  },
  zh: {
    photo: "照片",
    report: "报告",
    receipt: "收据",
    annotations: "标注",
    sources: "来源",
    owner_consent: "所有者授权",
    site_access_consent: "场地进入许可",
    lawful_public_access: "合法进入公共场所",
    participant_consent: "参与者同意",
    data_owner_consent: "使用所提供数据的授权",
    lawful_sources: "可合法访问的来源",
    non_sensitive_documents: "文件不含敏感信息",
  },
  pt: {
    photo: "Fotos", report: "Relatório", receipt: "Recibo", annotations: "Anotações", sources: "Fontes",
    owner_consent: "Autorização do proprietário", site_access_consent: "Autorização de acesso ao local",
    lawful_public_access: "Acesso legal ao local público", participant_consent: "Consentimento dos participantes",
    data_owner_consent: "Autorização de uso dos dados fornecidos", lawful_sources: "Fontes acessíveis legalmente",
    non_sensitive_documents: "Documentos sem informações sensíveis",
  },
};

/** What a worker reads while their profile, claims and payouts move forward. */
const workerEn = {
  reviewPending:
    "A member of the TaskMatch team checks every profile by hand: your details and the skills you ticked. It usually takes a few working days. You have nothing to do in the meantime: this page shows the result as soon as the check is done.",
  reviewVerified: "Your profile is verified.",
  verifiedSkills: "Verified skills:",
  reviewRejected:
    "Our team needs more information before verifying your profile. Make the changes described below, then save your profile: it goes back for verification automatically.",
  reviewerNote: "Message from our team",
  newSkillPending:
    "Skills you added after the verification are checked by our team before you can take missions that need them.",
  stillMissing: "Before you can accept a paid mission:",
  savedPending: "Your profile is waiting for verification by our team.",
  reviewPendingAuto:
    "Your profile is being checked automatically: your details and the skills you ticked. It usually takes less than a minute, and this page shows the result by itself. You have nothing to do.",
  reviewRejectedAuto:
    "Your profile cannot be verified as it stands. Make the changes described below, then save your profile: it is checked again right away.",
  contestDecision:
    "Think this is a mistake? Write to us: a person will review the decision.",
  reviewerNoteAuto:
    "What to change",
  newSkillPendingAuto:
    "Some of your skills are not verified yet. You can already accept missions that need your verified skills.",
  otherSkillsNote:
    "To get the other skills verified",
  savedPendingAuto:
    "Your profile is being checked: the result will appear here in a moment.",
  deadlineHintAuto:
    "Every mission is checked automatically before it can be paid and published, usually within a minute. A mission that needs a closer look is reviewed by our team, which can take up to 24 hours.",
  missionReviewAuto:
    "This mission is being checked automatically before it can be paid. It usually takes less than a minute: this page updates by itself.",
  missionReviewHeld:
    "This mission needs a closer look from our team before it can be paid. You have nothing to do: we will get back to you, usually within 24 hours.",
  holdReason:
    "Why the automatic check held this mission",
  countryChange: "Changing the country sends your profile back for verification.",
  chooseLanguage: "Choose at least one language.",
  timezoneHint: "Used to show deadlines at your local time.",
  payoutsIntro:
    "To be paid, you also need a payout account. Setting it up takes you to the secure page of our payment provider.",
  payoutsLater: "Nothing is wrong on your side: payouts open later, for every worker at once.",
  bankIntro:
    "TaskMatch collects the client’s payment and keeps it until the mission is accepted. We then pay your share to the account below: bank transfer (SEPA included) or mobile money. You can accept missions right away and fill this in later.",
  bankWaiting:
    "A payment is waiting for you. Tell us which account to pay: the payment leaves as soon as it is saved.",
  bankHolder:
    "Account holder",
  bankIban:
    "IBAN",
  bankBic:
    "BIC (optional)",
  bankSave:
    "Save my payout details",
  bankSaved:
    "Your payout details are saved.",
  bankCurrent:
    "Account on file:",
  bankReplace:
    "To change it, enter the new account below.",
  bankRemove:
    "Delete these details",
  bankRemoved:
    "Your payout details were deleted.",
  overruleNote:
    "The client refused this delivery for the last time and the mission is closed. The client’s payment is still held by TaskMatch. If the delivery matches what was asked, you can decide for the worker.",
  overrule:
    "Decide for the worker",
  overruleConfirm:
    "Confirm: the delivery is accepted",
  overruled:
    "The delivery is accepted. Once every task of the mission is approved, accept it in the client’s place to open the payment.",
  acceptForClient:
    "Accept the mission in the client’s place",
  bankInvalid_iban:
    "This IBAN is not valid. Check it against your bank details.",
  bankInvalid_holder_name:
    "Enter the name of the account holder.",
  bankInvalid_bic:
    "This BIC is not valid. Leave the field empty if you do not know it.",
  bankPrivacy:
    "Your IBAN or wallet number is stored encrypted and is used only to pay you.",
  payoutMethod:
    "How to pay you",
  payoutMethodBank:
    "Bank transfer (IBAN, SEPA)",
  payoutMethodMobile:
    "Mobile money (Orange Money, Wave…)",
  walletService:
    "Mobile money service",
  walletOther:
    "Another service",
  walletName:
    "Name of the service",
  walletNumber:
    "Wallet phone number, with country code",
  bankInvalid_number:
    "This phone number is not valid. Type 8 to 15 digits, with the country code (for example +223 …).",
  bankInvalid_wallet:
    "Give the name of your mobile money service.",
  bankInvalid_method:
    "Choose bank transfer or mobile money.",
  stripeOption:
    "Prefer automatic payouts? You can also open a payout account with our payment provider.",
  transferPreparing:
    "Accepted by the client: your payment is being prepared.",
  paidByTransfer:
    "Paid by TaskMatch",
  transferReference:
    "Reference",
  disputeNote:
    "A disagreement about this mission? The TaskMatch team steps in and decides. Until then, the payment stays with TaskMatch.",
  disputeLink:
    "Write to us",
  payoutsReady: "Your payout account is ready: you can accept missions and be paid.",
  payoutsChecking:
    "Your details were sent. Our payment provider is checking them, which takes from a few minutes to a few days. There is nothing else for you to do: the status will be up to date on your next visit.",
  payoutsIncomplete:
    "Some details are still missing. Select “Set up payments” to pick up where you left off: what you already entered is kept.",
  payoutsLinkExpired:
    "That link expired or was already used. Select “Set up payments” to get a new one: what you already entered is kept.",
  dismiss: "Close",
  // Each reason a claim or a profile is not ready, with what to do about it.
  worker_profile_required: "Save your worker profile first.",
  executor_unavailable: "Your worker profile is inactive. Contact support to reactivate it.",
  consent_required: "Tick the consent box in your profile, then save it.",
  identity_verification_required:
    "Your profile has not been verified yet. Our team checks it by hand; you can accept missions once it shows “Verified”.",
  unavailable: "Your profile says you are not available. Tick the availability box, then save your profile.",
  language_mismatch:
    "This mission is in a language that is not in your profile. Add it to your languages if you work in it.",
  skills_mismatch: "This mission needs a skill you have not ticked in your profile.",
  attested_skills_required:
    "This mission needs a skill our team has not verified for you yet. It is checked when your profile is reviewed.",
  service_area_mismatch: "This on-site mission is outside the country or service area of your profile.",
  payment_onboarding_required:
    "Set up your payout account under “Verification and payments”. If payout setup is not open yet, nothing is wrong on your side: missions can be accepted once it opens.",
  claimRefused: "You cannot accept this mission yet:",
  language: "Language",
  deliver: "To deliver",
  workerPay: "Your pay",
  clientComment: "Client’s comment",
  cancelledAfterRework:
    "The client refused this delivery after several requests for changes, so the mission is closed. It can no longer be delivered.",
  lastRework:
    "This is the last possible request for changes: sending it closes the mission instead of returning it to the worker.",
  closeMission: "Refuse the delivery and close the mission",
  withdraw: "Give up this mission",
  withdrawNote:
    "You can give the mission back as long as you have not delivered anything. It becomes available to other workers again and the files you added are deleted.",
  withdrawConfirm: "Confirm: give up this mission",
  withdrawn: "You gave the mission back. It is available to other workers again.",
  verifyNeedsSkill: "Tick at least one verified skill to verify this profile.",
  notesVisible:
    "When you request changes, the worker reads this note on their profile. Say exactly what to add or correct.",
  deadlineHint:
    "Leave at least 24 hours: our team checks every mission before it can be paid and published.",
  submissionApproved: "Approved",
  submissionRefused: "Refused, mission closed",
  paymentPending: "Awaiting the client’s acceptance",
  paymentPreparing: "Payout being prepared",
  paymentDelayed: "Payout delayed",
};
type WorkerCopy = { [K in keyof typeof workerEn]: string };
const workerFr: WorkerCopy = {
  reviewPending:
    "Une personne de l’équipe TaskMatch vérifie chaque profil à la main : vos informations et les compétences que vous avez cochées. Comptez en général quelques jours ouvrés. Vous n’avez rien à faire en attendant : cette page affiche le résultat dès que la vérification est terminée.",
  reviewVerified: "Votre profil est vérifié.",
  verifiedSkills: "Compétences vérifiées :",
  reviewRejected:
    "Notre équipe a besoin de précisions avant de vérifier votre profil. Faites les modifications décrites ci-dessous, puis enregistrez votre profil : il repart automatiquement en vérification.",
  reviewerNote: "Message de notre équipe",
  newSkillPending:
    "Les compétences ajoutées après la vérification sont contrôlées par notre équipe avant que vous puissiez accepter les missions qui les demandent.",
  stillMissing: "Avant de pouvoir accepter une mission rémunérée :",
  savedPending: "Votre profil attend la vérification de notre équipe.",
  reviewPendingAuto:
    "Votre profil est vérifié automatiquement : vos informations et les compétences que vous avez cochées. Cela prend en général moins d’une minute et cette page affiche le résultat d’elle-même. Vous n’avez rien à faire.",
  reviewRejectedAuto:
    "Votre profil ne peut pas être vérifié en l’état. Faites les modifications décrites ci-dessous, puis enregistrez votre profil : il est revérifié aussitôt.",
  contestDecision:
    "Cette décision vous semble erronée ? Écrivez-nous : une personne la réexaminera.",
  reviewerNoteAuto:
    "Ce qu’il faut modifier",
  newSkillPendingAuto:
    "Certaines de vos compétences ne sont pas encore vérifiées. Vous pouvez déjà accepter les missions qui demandent vos compétences vérifiées.",
  otherSkillsNote:
    "Pour faire vérifier les autres compétences",
  savedPendingAuto:
    "Votre profil est en cours de vérification : le résultat s’affiche ici dans un instant.",
  deadlineHintAuto:
    "Chaque mission est vérifiée automatiquement avant de pouvoir être payée et publiée, en général en moins d’une minute. Une mission qui demande un examen plus poussé est relue par notre équipe, ce qui peut prendre jusqu’à 24 heures.",
  missionReviewAuto:
    "Cette mission est vérifiée automatiquement avant de pouvoir être payée. Cela prend en général moins d’une minute : cette page se met à jour d’elle-même.",
  missionReviewHeld:
    "Cette mission demande un examen plus poussé par notre équipe avant de pouvoir être payée. Vous n’avez rien à faire : nous revenons vers vous, en général sous 24 heures.",
  holdReason:
    "Pourquoi la vérification automatique a retenu cette mission",
  countryChange: "Changer de pays renvoie votre profil en vérification.",
  chooseLanguage: "Choisissez au moins une langue.",
  timezoneHint: "Sert à afficher les échéances à votre heure locale.",
  payoutsIntro:
    "Pour être payé, il vous faut aussi un compte de versement. Sa configuration se fait sur la page sécurisée de notre prestataire de paiement.",
  payoutsLater:
    "Rien n’est en cause de votre côté : les versements ouvriront plus tard, pour tous les intervenants en même temps.",
  bankIntro:
    "TaskMatch encaisse le paiement du client et le conserve jusqu’à l’acceptation de la mission. Nous vous versons ensuite votre part sur le compte indiqué ci-dessous : virement bancaire (SEPA compris) ou mobile money. Vous pouvez accepter des missions dès maintenant et renseigner ce compte plus tard.",
  bankWaiting:
    "Un paiement vous attend. Indiquez le compte à créditer : le paiement part dès qu’il est enregistré.",
  bankHolder:
    "Titulaire du compte",
  bankIban:
    "IBAN",
  bankBic:
    "BIC (facultatif)",
  bankSave:
    "Enregistrer mes coordonnées de versement",
  bankSaved:
    "Vos coordonnées de versement sont enregistrées.",
  bankCurrent:
    "Compte enregistré :",
  bankReplace:
    "Pour en changer, saisissez le nouveau compte ci-dessous.",
  bankRemove:
    "Supprimer ces coordonnées",
  bankRemoved:
    "Vos coordonnées de versement ont été supprimées.",
  overruleNote:
    "Le client a refusé cette livraison pour la dernière fois et la mission est fermée. Son paiement est toujours conservé par TaskMatch. Si la livraison correspond à la demande, vous pouvez donner raison à l’intervenant.",
  overrule:
    "Donner raison à l’intervenant",
  overruleConfirm:
    "Confirmer : la livraison est acceptée",
  overruled:
    "La livraison est acceptée. Quand toutes les tâches de la mission sont approuvées, acceptez-la à la place du client pour ouvrir le versement.",
  acceptForClient:
    "Accepter la mission à la place du client",
  bankInvalid_iban:
    "Cet IBAN n’est pas valide. Vérifiez-le sur votre relevé d’identité bancaire.",
  bankInvalid_holder_name:
    "Indiquez le nom du titulaire du compte.",
  bankInvalid_bic:
    "Ce BIC n’est pas valide. Laissez le champ vide si vous ne le connaissez pas.",
  bankPrivacy:
    "Votre IBAN ou votre numéro de portefeuille est conservé chiffré et sert uniquement à vous payer.",
  payoutMethod:
    "Comment vous payer",
  payoutMethodBank:
    "Virement bancaire (IBAN, SEPA)",
  payoutMethodMobile:
    "Mobile money (Orange Money, Wave…)",
  walletService:
    "Service de mobile money",
  walletOther:
    "Un autre service",
  walletName:
    "Nom du service",
  walletNumber:
    "Numéro du portefeuille, avec l’indicatif du pays",
  bankInvalid_number:
    "Ce numéro n’est pas valide. Saisissez 8 à 15 chiffres, avec l’indicatif du pays (par exemple +223 …).",
  bankInvalid_wallet:
    "Indiquez le nom de votre service de mobile money.",
  bankInvalid_method:
    "Choisissez virement bancaire ou mobile money.",
  stripeOption:
    "Vous préférez un versement automatique ? Vous pouvez aussi ouvrir un compte de versement chez notre prestataire de paiement.",
  transferPreparing:
    "Acceptée par le client : votre versement est en préparation.",
  paidByTransfer:
    "Versé par TaskMatch",
  transferReference:
    "Référence",
  disputeNote:
    "Un désaccord sur cette mission ? L’équipe TaskMatch intervient et tranche. D’ici là, le paiement reste chez TaskMatch.",
  disputeLink:
    "Écrivez-nous",
  payoutsReady: "Votre compte de versement est prêt : vous pouvez accepter des missions et être payé.",
  payoutsChecking:
    "Vos informations ont bien été transmises. Notre prestataire de paiement les vérifie, ce qui prend de quelques minutes à quelques jours. Vous n’avez rien d’autre à faire : l’état sera à jour à votre prochaine visite.",
  payoutsIncomplete:
    "Il manque encore des informations. Cliquez sur « Configurer mes paiements » pour reprendre où vous vous êtes arrêté : ce que vous avez déjà saisi est conservé.",
  payoutsLinkExpired:
    "Ce lien a expiré ou a déjà servi. Cliquez sur « Configurer mes paiements » pour en obtenir un nouveau : ce que vous avez déjà saisi est conservé.",
  dismiss: "Fermer",
  worker_profile_required: "Enregistrez d’abord votre profil d’intervenant.",
  executor_unavailable: "Votre profil d’intervenant est désactivé. Contactez l’assistance pour le réactiver.",
  consent_required: "Cochez la case de consentement dans votre profil, puis enregistrez-le.",
  identity_verification_required:
    "Votre profil n’est pas encore vérifié. Notre équipe le vérifie à la main ; vous pourrez accepter des missions dès qu’il affichera « Vérifié ».",
  unavailable: "Votre profil indique que vous n’êtes pas disponible. Cochez la case de disponibilité, puis enregistrez votre profil.",
  language_mismatch:
    "Cette mission est dans une langue absente de votre profil. Ajoutez-la à vos langues si vous travaillez dans cette langue.",
  skills_mismatch: "Cette mission demande une compétence que vous n’avez pas cochée dans votre profil.",
  attested_skills_required:
    "Cette mission demande une compétence que notre équipe n’a pas encore vérifiée pour vous. Elle est contrôlée lors de la vérification de votre profil.",
  service_area_mismatch: "Cette mission sur place est hors du pays ou de la zone d’intervention de votre profil.",
  payment_onboarding_required:
    "Configurez votre compte de versement dans « Vérification et paiements ». Si cette configuration n’est pas encore ouverte, rien n’est en cause de votre côté : vous pourrez accepter des missions dès son ouverture.",
  claimRefused: "Vous ne pouvez pas encore accepter cette mission :",
  language: "Langue",
  deliver: "À livrer",
  workerPay: "Votre rémunération",
  clientComment: "Commentaire du client",
  cancelledAfterRework:
    "Le client a refusé cette livraison après plusieurs demandes de modifications : la mission est close et ne peut plus être livrée.",
  lastRework:
    "C’est la dernière demande de modifications possible : l’envoyer clôt la mission au lieu de la renvoyer à l’intervenant.",
  closeMission: "Refuser la livraison et clore la mission",
  withdraw: "Renoncer à cette mission",
  withdrawNote:
    "Vous pouvez rendre la mission tant que vous n’avez rien livré. Elle redevient disponible pour les autres intervenants et les fichiers que vous avez ajoutés sont supprimés.",
  withdrawConfirm: "Confirmer : renoncer à cette mission",
  withdrawn: "Vous avez rendu la mission. Elle est de nouveau proposée aux autres intervenants.",
  verifyNeedsSkill: "Cochez au moins une compétence vérifiée pour valider ce profil.",
  notesVisible:
    "Si vous demandez des compléments, l’intervenant lit cette note sur son profil. Indiquez précisément quoi ajouter ou corriger.",
  deadlineHint:
    "Prévoyez au moins 24 heures : notre équipe vérifie chaque mission avant qu’elle puisse être payée et publiée.",
  submissionApproved: "Approuvée",
  submissionRefused: "Refusée, mission close",
  paymentPending: "En attente de l’acceptation du client",
  paymentPreparing: "Versement en préparation",
  paymentDelayed: "Versement retardé",
};
const workerEs: WorkerCopy = {
  reviewPending:
    "Una persona del equipo de TaskMatch revisa cada perfil a mano: tus datos y las competencias que marcaste. Suele tardar unos días laborables. No tienes que hacer nada mientras tanto: esta página muestra el resultado en cuanto termina la revisión.",
  reviewVerified: "Tu perfil está verificado.",
  verifiedSkills: "Competencias verificadas:",
  reviewRejected:
    "Nuestro equipo necesita más información antes de verificar tu perfil. Haz los cambios que se indican abajo y guarda tu perfil: vuelve a revisión automáticamente.",
  reviewerNote: "Mensaje de nuestro equipo",
  newSkillPending:
    "Las competencias añadidas después de la verificación las revisa nuestro equipo antes de que puedas aceptar misiones que las requieran.",
  stillMissing: "Antes de poder aceptar una misión remunerada:",
  savedPending: "Tu perfil está pendiente de la verificación de nuestro equipo.",
  reviewPendingAuto:
    "Tu perfil se verifica automáticamente: tus datos y las competencias que marcaste. Suele tardar menos de un minuto y esta página muestra el resultado por sí sola. No tienes que hacer nada.",
  reviewRejectedAuto:
    "Tu perfil no puede verificarse tal como está. Haz los cambios que se indican abajo y guarda tu perfil: se vuelve a verificar enseguida.",
  contestDecision:
    "¿Crees que es un error? Escríbenos: una persona revisará la decisión.",
  reviewerNoteAuto:
    "Qué hay que cambiar",
  newSkillPendingAuto:
    "Algunas de tus competencias aún no están verificadas. Ya puedes aceptar misiones que requieran tus competencias verificadas.",
  otherSkillsNote:
    "Para verificar las demás competencias",
  savedPendingAuto:
    "Tu perfil se está verificando: el resultado aparecerá aquí en un momento.",
  deadlineHintAuto:
    "Cada misión se verifica automáticamente antes de poder pagarse y publicarse, normalmente en menos de un minuto. Si una misión requiere un examen más detallado, la revisa nuestro equipo, lo que puede tardar hasta 24 horas.",
  missionReviewAuto:
    "Esta misión se está verificando automáticamente antes de poder pagarse. Suele tardar menos de un minuto: esta página se actualiza sola.",
  missionReviewHeld:
    "Esta misión requiere un examen más detallado de nuestro equipo antes de poder pagarse. No tienes que hacer nada: te responderemos, normalmente en 24 horas.",
  holdReason:
    "Por qué la verificación automática retuvo esta misión",
  countryChange: "Cambiar de país devuelve tu perfil a verificación.",
  chooseLanguage: "Elige al menos un idioma.",
  timezoneHint: "Sirve para mostrar los plazos en tu hora local.",
  payoutsIntro:
    "Para cobrar, también necesitas una cuenta de cobro. Se configura en la página segura de nuestro proveedor de pagos.",
  payoutsLater: "No hay ningún problema por tu parte: los cobros se abrirán más adelante, para todos a la vez.",
  bankIntro:
    "TaskMatch cobra el pago del cliente y lo conserva hasta que se acepta la misión. Después te abonamos tu parte en la cuenta indicada abajo: transferencia bancaria (SEPA incluida) o dinero móvil. Puedes aceptar misiones desde ahora y rellenar esto más tarde.",
  bankWaiting:
    "Tienes un pago esperando. Indícanos la cuenta donde abonarlo: el pago sale en cuanto se guarde.",
  bankHolder:
    "Titular de la cuenta",
  bankIban:
    "IBAN",
  bankBic:
    "BIC (opcional)",
  bankSave:
    "Guardar mis datos de cobro",
  bankSaved:
    "Tus datos de cobro se han guardado.",
  bankCurrent:
    "Cuenta registrada:",
  bankReplace:
    "Para cambiarla, introduce la nueva cuenta abajo.",
  bankRemove:
    "Eliminar estos datos",
  bankRemoved:
    "Tus datos de cobro se han eliminado.",
  overruleNote:
    "El cliente ha rechazado esta entrega por última vez y la misión está cerrada. TaskMatch sigue conservando su pago. Si la entrega corresponde a lo pedido, puedes dar la razón al trabajador.",
  overrule:
    "Dar la razón al trabajador",
  overruleConfirm:
    "Confirmar: la entrega queda aceptada",
  overruled:
    "La entrega queda aceptada. Cuando todas las tareas de la misión estén aprobadas, acéptala en lugar del cliente para abrir el pago.",
  acceptForClient:
    "Aceptar la misión en lugar del cliente",
  bankInvalid_iban:
    "Este IBAN no es válido. Compruébalo en los datos de tu cuenta.",
  bankInvalid_holder_name:
    "Indica el nombre del titular de la cuenta.",
  bankInvalid_bic:
    "Este BIC no es válido. Deja el campo vacío si no lo conoces.",
  bankPrivacy:
    "Tu IBAN o el número de tu monedero se guarda cifrado y solo se usa para pagarte.",
  payoutMethod:
    "Cómo pagarte",
  payoutMethodBank:
    "Transferencia bancaria (IBAN, SEPA)",
  payoutMethodMobile:
    "Dinero móvil (Orange Money, Wave…)",
  walletService:
    "Servicio de dinero móvil",
  walletOther:
    "Otro servicio",
  walletName:
    "Nombre del servicio",
  walletNumber:
    "Número del monedero, con el prefijo del país",
  bankInvalid_number:
    "Este número no es válido. Escribe de 8 a 15 cifras, con el prefijo del país (por ejemplo +223 …).",
  bankInvalid_wallet:
    "Indica el nombre de tu servicio de dinero móvil.",
  bankInvalid_method:
    "Elige transferencia bancaria o dinero móvil.",
  stripeOption:
    "¿Prefieres un cobro automático? También puedes abrir una cuenta de cobro con nuestro proveedor de pagos.",
  transferPreparing:
    "Aceptada por el cliente: tu pago está en preparación.",
  paidByTransfer:
    "Pagado por TaskMatch",
  transferReference:
    "Referencia",
  disputeNote:
    "¿Un desacuerdo sobre esta misión? El equipo de TaskMatch interviene y decide. Mientras tanto, el pago permanece en TaskMatch.",
  disputeLink:
    "Escríbenos",
  payoutsReady: "Tu cuenta de cobro está lista: puedes aceptar misiones y cobrar.",
  payoutsChecking:
    "Tus datos se han enviado. Nuestro proveedor de pagos los está comprobando, lo que tarda entre unos minutos y unos días. No tienes que hacer nada más: el estado estará al día en tu próxima visita.",
  payoutsIncomplete:
    "Aún faltan datos. Pulsa «Configurar pagos» para continuar donde lo dejaste: lo que ya has introducido se conserva.",
  payoutsLinkExpired:
    "Ese enlace ha caducado o ya se ha usado. Pulsa «Configurar pagos» para obtener uno nuevo: lo que ya has introducido se conserva.",
  dismiss: "Cerrar",
  worker_profile_required: "Guarda primero tu perfil profesional.",
  executor_unavailable: "Tu perfil profesional está desactivado. Contacta con soporte para reactivarlo.",
  consent_required: "Marca la casilla de consentimiento en tu perfil y guárdalo.",
  identity_verification_required:
    "Tu perfil aún no está verificado. Nuestro equipo lo revisa a mano; podrás aceptar misiones cuando muestre «Verificado».",
  unavailable: "Tu perfil indica que no estás disponible. Marca la casilla de disponibilidad y guarda tu perfil.",
  language_mismatch:
    "Esta misión está en un idioma que no figura en tu perfil. Añádelo a tus idiomas si trabajas en él.",
  skills_mismatch: "Esta misión requiere una competencia que no has marcado en tu perfil.",
  attested_skills_required:
    "Esta misión requiere una competencia que nuestro equipo aún no ha verificado para ti. Se revisa durante la verificación de tu perfil.",
  service_area_mismatch: "Esta misión presencial está fuera del país o de la zona de servicio de tu perfil.",
  payment_onboarding_required:
    "Configura tu cuenta de cobro en «Verificación y pagos». Si la configuración aún no está abierta, no hay ningún problema por tu parte: podrás aceptar misiones en cuanto se abra.",
  claimRefused: "Aún no puedes aceptar esta misión:",
  language: "Idioma",
  deliver: "A entregar",
  workerPay: "Tu remuneración",
  clientComment: "Comentario del cliente",
  cancelledAfterRework:
    "El cliente rechazó esta entrega después de varias solicitudes de cambios: la misión está cerrada y ya no se puede entregar.",
  lastRework:
    "Es la última solicitud de cambios posible: al enviarla se cierra la misión en lugar de devolverla a la persona que la realiza.",
  closeMission: "Rechazar la entrega y cerrar la misión",
  withdraw: "Renunciar a esta misión",
  withdrawNote:
    "Puedes devolver la misión mientras no hayas entregado nada. Vuelve a estar disponible para otras personas y se eliminan los archivos que añadiste.",
  withdrawConfirm: "Confirmar: renunciar a esta misión",
  withdrawn: "Has devuelto la misión. Vuelve a estar disponible para otras personas.",
  verifyNeedsSkill: "Marca al menos una competencia verificada para verificar este perfil.",
  notesVisible:
    "Si solicitas cambios, la persona lee esta nota en su perfil. Indica exactamente qué debe añadir o corregir.",
  deadlineHint:
    "Deja al menos 24 horas: nuestro equipo revisa cada misión antes de que pueda pagarse y publicarse.",
  submissionApproved: "Aprobada",
  submissionRefused: "Rechazada, misión cerrada",
  paymentPending: "Pendiente de la aceptación del cliente",
  paymentPreparing: "Cobro en preparación",
  paymentDelayed: "Cobro retrasado",
};
const workerPt: WorkerCopy = {
  reviewPending:
    "Uma pessoa da equipa TaskMatch verifica cada perfil manualmente: os seus dados e as competências que marcou. Costuma levar alguns dias úteis. Não precisa de fazer nada entretanto: esta página mostra o resultado assim que a verificação terminar.",
  reviewVerified: "O seu perfil está verificado.",
  verifiedSkills: "Competências verificadas:",
  reviewRejected:
    "A nossa equipa precisa de mais informações antes de verificar o seu perfil. Faça as alterações indicadas abaixo e guarde o perfil: ele volta automaticamente para verificação.",
  reviewerNote: "Mensagem da nossa equipa",
  newSkillPending:
    "As competências adicionadas depois da verificação são analisadas pela nossa equipa antes de poder aceitar missões que as exijam.",
  stillMissing: "Antes de poder aceitar uma missão remunerada:",
  savedPending: "O seu perfil aguarda a verificação da nossa equipa.",
  reviewPendingAuto:
    "O seu perfil é verificado automaticamente: os seus dados e as competências que marcou. Costuma demorar menos de um minuto e esta página mostra o resultado por si só. Não precisa de fazer nada.",
  reviewRejectedAuto:
    "O seu perfil não pode ser verificado tal como está. Faça as alterações indicadas abaixo e guarde o perfil: ele é verificado novamente de imediato.",
  contestDecision:
    "Considera que é um erro? Escreva-nos: uma pessoa irá rever a decisão.",
  reviewerNoteAuto:
    "O que alterar",
  newSkillPendingAuto:
    "Algumas das suas competências ainda não estão verificadas. Já pode aceitar missões que exijam as suas competências verificadas.",
  otherSkillsNote:
    "Para verificar as outras competências",
  savedPendingAuto:
    "O seu perfil está a ser verificado: o resultado aparece aqui dentro de instantes.",
  deadlineHintAuto:
    "Cada missão é verificada automaticamente antes de poder ser paga e publicada, normalmente em menos de um minuto. Uma missão que exija uma análise mais aprofundada é revista pela nossa equipa, o que pode demorar até 24 horas.",
  missionReviewAuto:
    "Esta missão está a ser verificada automaticamente antes de poder ser paga. Costuma demorar menos de um minuto: esta página atualiza-se sozinha.",
  missionReviewHeld:
    "Esta missão precisa de uma análise mais aprofundada da nossa equipa antes de poder ser paga. Não precisa de fazer nada: entraremos em contacto, normalmente em 24 horas.",
  holdReason:
    "Porque é que a verificação automática reteve esta missão",
  countryChange: "Mudar de país envia o seu perfil novamente para verificação.",
  chooseLanguage: "Escolha pelo menos um idioma.",
  timezoneHint: "Serve para mostrar os prazos na sua hora local.",
  payoutsIntro:
    "Para receber, precisa também de uma conta de recebimento. A configuração é feita na página segura do nosso prestador de pagamentos.",
  payoutsLater: "Não há nenhum problema do seu lado: os recebimentos abrem mais tarde, para todos ao mesmo tempo.",
  bankIntro:
    "A TaskMatch recebe o pagamento do cliente e o guarda até a missão ser aceita. Depois pagamos a sua parte na conta indicada abaixo: transferência bancária (SEPA incluída) ou dinheiro móvel. Você pode aceitar missões desde já e preencher isto mais tarde.",
  bankWaiting:
    "Há um pagamento à sua espera. Indique a conta a creditar: o pagamento sai assim que for salva.",
  bankHolder:
    "Titular da conta",
  bankIban:
    "IBAN",
  bankBic:
    "BIC (opcional)",
  bankSave:
    "Salvar meus dados de recebimento",
  bankSaved:
    "Seus dados de recebimento foram salvos.",
  bankCurrent:
    "Conta registrada:",
  bankReplace:
    "Para alterá-la, informe a nova conta abaixo.",
  bankRemove:
    "Excluir estes dados",
  bankRemoved:
    "Seus dados de recebimento foram excluídos.",
  overruleNote:
    "O cliente recusou esta entrega pela última vez e a missão está encerrada. O pagamento dele continua retido pela TaskMatch. Se a entrega corresponde ao pedido, você pode dar razão ao profissional.",
  overrule:
    "Dar razão ao profissional",
  overruleConfirm:
    "Confirmar: a entrega está aceita",
  overruled:
    "A entrega está aceita. Quando todas as tarefas da missão estiverem aprovadas, aceite-a no lugar do cliente para liberar o pagamento.",
  acceptForClient:
    "Aceitar a missão no lugar do cliente",
  bankInvalid_iban:
    "Este IBAN não é válido. Confira nos dados da sua conta.",
  bankInvalid_holder_name:
    "Informe o nome do titular da conta.",
  bankInvalid_bic:
    "Este BIC não é válido. Deixe o campo vazio se não o souber.",
  bankPrivacy:
    "Seu IBAN ou o número da sua carteira é guardado criptografado e serve apenas para pagar você.",
  payoutMethod:
    "Como pagar você",
  payoutMethodBank:
    "Transferência bancária (IBAN, SEPA)",
  payoutMethodMobile:
    "Dinheiro móvel (Orange Money, Wave…)",
  walletService:
    "Serviço de dinheiro móvel",
  walletOther:
    "Outro serviço",
  walletName:
    "Nome do serviço",
  walletNumber:
    "Número da carteira, com o código do país",
  bankInvalid_number:
    "Este número não é válido. Digite de 8 a 15 algarismos, com o código do país (por exemplo +223 …).",
  bankInvalid_wallet:
    "Indique o nome do seu serviço de dinheiro móvel.",
  bankInvalid_method:
    "Escolha transferência bancária ou dinheiro móvel.",
  stripeOption:
    "Prefere um recebimento automático? Você também pode abrir uma conta de recebimento com nosso provedor de pagamentos.",
  transferPreparing:
    "Aceita pelo cliente: o seu pagamento está sendo preparado.",
  paidByTransfer:
    "Pago pela TaskMatch",
  transferReference:
    "Referência",
  disputeNote:
    "Um desacordo sobre esta missão? A equipe da TaskMatch intervém e decide. Até lá, o pagamento fica com a TaskMatch.",
  disputeLink:
    "Escreva para nós",
  payoutsReady: "A sua conta de recebimento está pronta: pode aceitar missões e receber.",
  payoutsChecking:
    "Os seus dados foram enviados. O nosso prestador de pagamentos está a verificá-los, o que demora de alguns minutos a alguns dias. Não precisa de fazer mais nada: o estado estará atualizado na sua próxima visita.",
  payoutsIncomplete:
    "Ainda faltam dados. Selecione «Configurar pagamentos» para continuar onde ficou: o que já introduziu fica guardado.",
  payoutsLinkExpired:
    "Essa ligação expirou ou já foi usada. Selecione «Configurar pagamentos» para obter uma nova: o que já introduziu fica guardado.",
  dismiss: "Fechar",
  worker_profile_required: "Guarde primeiro o seu perfil profissional.",
  executor_unavailable: "O seu perfil profissional está desativado. Contacte o suporte para o reativar.",
  consent_required: "Marque a caixa de consentimento no seu perfil e guarde-o.",
  identity_verification_required:
    "O seu perfil ainda não está verificado. A nossa equipa verifica-o manualmente; poderá aceitar missões quando mostrar «Verificado».",
  unavailable: "O seu perfil indica que não está disponível. Marque a caixa de disponibilidade e guarde o perfil.",
  language_mismatch:
    "Esta missão está num idioma que não consta do seu perfil. Adicione-o aos seus idiomas se trabalhar nele.",
  skills_mismatch: "Esta missão exige uma competência que não marcou no seu perfil.",
  attested_skills_required:
    "Esta missão exige uma competência que a nossa equipa ainda não verificou para si. É analisada durante a verificação do seu perfil.",
  service_area_mismatch: "Esta missão presencial está fora do país ou da zona de atuação do seu perfil.",
  payment_onboarding_required:
    "Configure a sua conta de recebimento em «Verificação e pagamentos». Se a configuração ainda não estiver aberta, não há nenhum problema do seu lado: poderá aceitar missões assim que abrir.",
  claimRefused: "Ainda não pode aceitar esta missão:",
  language: "Idioma",
  deliver: "A entregar",
  workerPay: "A sua remuneração",
  clientComment: "Comentário do cliente",
  cancelledAfterRework:
    "O cliente recusou esta entrega depois de vários pedidos de alterações: a missão está encerrada e já não pode ser entregue.",
  lastRework:
    "Este é o último pedido de alterações possível: enviá-lo encerra a missão em vez de a devolver ao profissional.",
  closeMission: "Recusar a entrega e encerrar a missão",
  withdraw: "Desistir desta missão",
  withdrawNote:
    "Pode devolver a missão enquanto não tiver entregado nada. Ela volta a ficar disponível para outros profissionais e os ficheiros que adicionou são eliminados.",
  withdrawConfirm: "Confirmar: desistir desta missão",
  withdrawn: "Devolveu a missão. Ela está novamente disponível para outros profissionais.",
  verifyNeedsSkill: "Marque pelo menos uma competência verificada para verificar este perfil.",
  notesVisible:
    "Se pedir complementos, o profissional lê esta nota no seu perfil. Indique exatamente o que acrescentar ou corrigir.",
  deadlineHint:
    "Deixe pelo menos 24 horas: a nossa equipa verifica cada missão antes de poder ser paga e publicada.",
  submissionApproved: "Aprovada",
  submissionRefused: "Recusada, missão encerrada",
  paymentPending: "A aguardar a aceitação do cliente",
  paymentPreparing: "Recebimento em preparação",
  paymentDelayed: "Recebimento atrasado",
};
const workerZh: WorkerCopy = {
  reviewPending:
    "TaskMatch 团队会人工审核每份资料，包括您的信息和您勾选的技能，通常需要几个工作日。在此期间您无需任何操作，审核完成后结果会立即显示在此页面。",
  reviewVerified: "您的资料已通过验证。",
  verifiedSkills: "已验证的技能：",
  reviewRejected:
    "验证您的资料前，我们的团队需要更多信息。请按下方说明修改并保存资料，资料会自动重新进入审核。",
  reviewerNote: "团队留言",
  newSkillPending: "验证后新增的技能需由我们的团队审核，之后您才能接受需要这些技能的任务。",
  stillMissing: "接受有偿任务前，还需要：",
  savedPending: "您的资料正在等待我们团队的验证。",
  reviewPendingAuto:
    "系统正在自动审核您的资料，包括您的信息和您勾选的技能。通常不到一分钟即可完成，结果会自动显示在此页面，您无需任何操作。",
  reviewRejectedAuto:
    "您的资料目前无法通过验证。请按下方说明修改并保存资料，系统会立即重新审核。",
  contestDecision:
    "认为结果有误？请联系我们，我们会安排人工复核。",
  reviewerNoteAuto:
    "需要修改的内容",
  newSkillPendingAuto:
    "您的部分技能尚未通过验证。您已经可以接受需要已验证技能的任务。",
  otherSkillsNote:
    "如何让其他技能通过验证",
  savedPendingAuto:
    "您的资料正在审核中，结果稍后会显示在这里。",
  deadlineHintAuto:
    "每项任务在付款和发布前都会自动审核，通常不到一分钟。需要进一步核查的任务将由我们的团队审核，最长可能需要 24 小时。",
  missionReviewAuto:
    "此任务正在自动审核，通过后即可付款。通常不到一分钟，本页面会自动更新。",
  missionReviewHeld:
    "此任务需要我们的团队进一步核查后才能付款。您无需任何操作，我们通常会在 24 小时内与您联系。",
  holdReason:
    "自动审核暂缓此任务的原因",
  countryChange: "更改国家或地区后，您的资料需要重新验证。",
  chooseLanguage: "请至少选择一种语言。",
  timezoneHint: "用于按您的当地时间显示截止时间。",
  payoutsIntro: "要收到报酬，您还需要一个收款账户。设置将在我们支付服务商的安全页面上完成。",
  payoutsLater: "这不是您这边的问题：收款功能稍后会为所有工作人员统一开放。",
  bankIntro:
    "TaskMatch 收取客户的付款并保管至任务被验收。之后我们把您的报酬支付到下方填写的账户：银行转账（含 SEPA）或移动钱包。您现在就可以接受任务，稍后再填写账户。",
  bankWaiting:
    "有一笔款项正在等待支付给您。请填写收款账户：保存后我们立即付款。",
  bankHolder:
    "账户持有人",
  bankIban:
    "IBAN",
  bankBic:
    "BIC（选填）",
  bankSave:
    "保存我的收款信息",
  bankSaved:
    "您的收款信息已保存。",
  bankCurrent:
    "已登记的账户：",
  bankReplace:
    "如需更换，请在下方填写新账户。",
  bankRemove:
    "删除这些信息",
  bankRemoved:
    "您的收款信息已删除。",
  overruleNote:
    "客户已最后一次拒绝此交付，任务已关闭。客户的付款仍由 TaskMatch 保管。如果交付符合要求，您可以裁定支持工作人员。",
  overrule:
    "裁定支持工作人员",
  overruleConfirm:
    "确认：接受此交付",
  overruled:
    "交付已被接受。任务的所有子任务都获批准后，请代客户验收以开启付款。",
  acceptForClient:
    "代客户验收任务",
  bankInvalid_iban:
    "此 IBAN 无效。请对照您的银行账户信息核对。",
  bankInvalid_holder_name:
    "请填写账户持有人姓名。",
  bankInvalid_bic:
    "此 BIC 无效。如果不清楚，请留空。",
  bankPrivacy:
    "您的 IBAN 或钱包号码以加密方式保存，仅用于向您付款。",
  payoutMethod:
    "收款方式",
  payoutMethodBank:
    "银行转账（IBAN、SEPA）",
  payoutMethodMobile:
    "移动钱包（Orange Money、Wave 等）",
  walletService:
    "移动钱包服务",
  walletOther:
    "其他服务",
  walletName:
    "服务名称",
  walletNumber:
    "钱包手机号码（含国家区号）",
  bankInvalid_number:
    "此号码无效。请输入 8 至 15 位数字，并包含国家区号（例如 +223 …）。",
  bankInvalid_wallet:
    "请填写您的移动钱包服务名称。",
  bankInvalid_method:
    "请选择银行转账或移动钱包。",
  stripeOption:
    "更希望自动收款？您也可以在我们的支付服务商处开设收款账户。",
  transferPreparing:
    "客户已验收：正在为您准备付款。",
  paidByTransfer:
    "TaskMatch 已支付",
  transferReference:
    "参考号",
  disputeNote:
    "对这项任务有分歧？TaskMatch 团队会介入并作出决定。在此之前，款项由 TaskMatch 保管。",
  disputeLink:
    "联系我们",
  payoutsReady: "您的收款账户已就绪：您可以接受任务并收到报酬。",
  payoutsChecking: "您的信息已提交。我们的支付服务商正在审核，需要几分钟到几天不等。您无需再做任何操作，下次访问时状态会是最新的。",
  payoutsIncomplete: "仍有信息未填写。请点击“设置收款”继续填写，已输入的内容会保留。",
  payoutsLinkExpired: "该链接已过期或已被使用。请点击“设置收款”获取新链接，已输入的内容会保留。",
  dismiss: "关闭",
  worker_profile_required: "请先保存您的工作人员资料。",
  executor_unavailable: "您的工作人员资料已停用。请联系支持团队重新启用。",
  consent_required: "请在资料中勾选同意选项，然后保存。",
  identity_verification_required: "您的资料尚未通过验证。我们的团队会人工审核；资料显示“已验证”后即可接受任务。",
  unavailable: "您的资料显示您当前不可接单。请勾选可接单选项，然后保存资料。",
  language_mismatch: "此任务使用的语言不在您的资料中。如果您使用该语言工作，请将其添加到您的语言中。",
  skills_mismatch: "此任务需要一项您未在资料中勾选的技能。",
  attested_skills_required: "此任务需要一项我们团队尚未为您验证的技能。该技能会在审核您的资料时核查。",
  service_area_mismatch: "此现场任务不在您资料中的国家或服务范围内。",
  payment_onboarding_required:
    "请在“验证和付款”中设置收款账户。如果收款设置尚未开放，这不是您这边的问题：开放后即可接受任务。",
  claimRefused: "您暂时无法接受此任务：",
  language: "语言",
  deliver: "需交付",
  workerPay: "您的报酬",
  clientComment: "客户意见",
  cancelledAfterRework: "客户在多次要求修改后拒绝了此次交付，任务已关闭，无法再交付。",
  lastRework: "这是最后一次可提出的修改要求：发送后任务将关闭，而不会退回给工作人员。",
  closeMission: "拒绝交付并关闭任务",
  withdraw: "放弃此任务",
  withdrawNote: "只要尚未交付任何内容，您就可以退回任务。任务将重新向其他工作人员开放，您添加的文件会被删除。",
  withdrawConfirm: "确认放弃此任务",
  withdrawn: "您已退回任务，它已重新向其他工作人员开放。",
  verifyNeedsSkill: "请至少勾选一项已验证的技能，才能验证此资料。",
  notesVisible: "如果您要求补充信息，工作人员会在其资料中看到此备注。请写明需要补充或更正的内容。",
  deadlineHint: "请至少预留 24 小时：每项任务在付款和发布前都会由我们的团队审核。",
  submissionApproved: "已批准",
  submissionRefused: "已拒绝，任务已关闭",
  paymentPending: "等待客户确认",
  paymentPreparing: "正在准备付款",
  paymentDelayed: "付款延迟",
};
export const workerCopy: Record<Locale, WorkerCopy> = {
  en: workerEn, fr: workerFr, es: workerEs, zh: workerZh, pt: workerPt,
};
