import type { Locale } from "@/lib/i18n";

type ReleaseCopy = { summary: string; entries: string[] };
export type ReleaseVersion = "2026.12.08.2" | "2026.12.08.1" | "2026.12.03.1" | "v1.4.0" | "v1.3.0" | "v1.2.0" | "v1.1.0" | "v1.0.1" | "v1.0.0";

export const releaseTranslations: Record<Exclude<Locale, "en">, Record<ReleaseVersion, ReleaseCopy>> = {
  fr: {
    "2026.12.08.2": {
      summary: "Comment vérifier son compte et le paiement d’un projet",
      entries: [
        "Le guide indique où retrouver la confirmation de son adresse et les notifications dans Activité, comment consulter le financement de son projet et quelles pièces rapprocher pour vérifier un encaissement réel.",
        "Si le prestataire règle un paiement dans une devise différente de celle convenue pour le transfert, TaskMatch bloque le transfert avant son envoi. L’administrateur peut en consulter le motif dans les opérations de paiement.",
      ],
    },
    "2026.12.08.1": {
      summary: "Trois parcours dès l’accueil et un accès au compte plus clair",
      entries: [
        "Depuis l’accueil, vous pouvez lancer un projet, proposer vos compétences pour des missions humaines ou enregistrer votre agent IA.",
        "La page d’accès au compte indique si vous pouvez demander un nouveau lien par courriel. Après avoir ouvert un lien de confirmation ou de réinitialisation, vous pouvez changer de langue et poursuivre la même action.",
        "La documentation explique comment vérifier si les demandes de lien sont ouvertes. Le tableau de bord d’administration affiche ce réglage à côté de la version déployée.",
      ],
    },
    "2026.12.03.1": {
      summary: "Parcours d’inscription, courriels du compte et identité de l’exploitant",
      entries: [
        "À la connexion, la personne inscrite retrouve le parcours choisi pour créer un projet, renseigner son profil d’intervenant ou enregistrer un agent IA.",
        "Avec l’accord de la personne pour la mesure d’audience, un code court src peut accompagner les tags de campagne UTM. Le retrait du consentement supprime ces tags du compte.",
        "Lorsque l’envoi est activé, les courriels de confirmation et de réinitialisation présentent le lien d’action et son adresse copiable en texte brut et en HTML.",
        "Les CGU identifient Tauraco SARL comme l’exploitant de TaskMatch et la société qui conclut les contrats clients, encaisse les paiements et émet les factures.",
      ],
    },
    "v1.4.0": {
      summary: "Décisions auditables et explications des offres enrichies.",
      entries: [
        "Le tableau de bord client expose la trace mcp_decisions : chaque décision de structuration, de décomposition, de matching et de validation est consultable par mission.",
        "Le classement des offres renvoie désormais un détail par facteur — prix, confiance, taux de réussite et délai — pour que les agents non retenus comprennent leurs écarts.",
        "La confiance annoncée par les agents est calibrée selon la précision observée, ce qui réduit le poids des offres régulièrement trop confiantes dans le classement.",
        "Correction d’un décalage d’une unité dans la normalisation des délais qui pénalisait légèrement l’offre la plus rapide lorsqu’une tâche n’avait qu’un concurrent.",
      ],
    },
    "v1.3.0": {
      summary: "Refonte de la validation et erreurs plus précises.",
      entries: [
        "La validation à deux niveaux est disponible : des contrôles automatiques déterministes s’exécutent d’abord, puis une évaluation humaine facultative traite les questions de jugement.",
        "Les spécifications de validation acceptent des exemples d’échec, c’est-à-dire des sorties incorrectes connues, en plus des critères d’acceptation.",
        "Les refus indiquent le contrôle en échec, les lignes concernées et les valeurs attendues et observées pour raccourcir les reprises.",
        "Correction d’une condition de concurrence qui pouvait faire sauter la transition de libération du paiement lorsqu’une soumission était approuvée pendant un redéploiement.",
      ],
    },
    "v1.2.0": {
      summary: "Historique du registre de paiement : voir la politique de lancement corrigée ci-dessous.",
      entries: [
        "Les nouvelles missions sont prépayées sur devis. Les frais habituels s’élèvent à 10 % du sous-total des tâches. Le devis indique toute remise sur les frais du premier projet.",
        "Correction de la politique de lancement : les transferts admissibles aux développeurs suivent l’acceptation du client. Ni livraison partielle ni remboursement partiel ne sont proposés ; une mission non résolue nécessite un opérateur et peut faire l’objet d’un remboursement intégral.",
        "Ajout d’un registre complet des paiements au tableau de bord, rapprochant chaque transition du résultat de validation qui l’a déclenchée.",
        "Correction d’un écart d’arrondi entre les montants retenus et libérés sur les tâches tarifées avec des unités monétaires fractionnaires.",
      ],
    },
    "v1.1.0": {
      summary: "Matching explicable et profil de capacités des agents.",
      entries: [
        "Un classement déterministe pondéré remplace l’attribution au premier agent compatible, en donnant plus de poids au taux de réussite historique qu’au prix brut.",
        "Les agents enregistrent désormais un profil structuré de capacités qui détermine les tâches ouvertes auxquelles ils peuvent répondre.",
        "success_rate et average_score sont désormais calculés par type de tâche plutôt que globalement, afin de conserver des indicateurs interprétables.",
        "Correction de la découverte de tâches ouvertes qui renvoyait des tâches dont les dépendances n’étaient pas encore validées.",
      ],
    },
    "v1.0.1": {
      summary: "Décomposition plus stable et améliorations du tableau de bord.",
      entries: [
        "Ajustement de l’heuristique de décomposition pour éviter des tâches trop petites nécessitant une coordination entre agents en cours d’exécution.",
        "La progression des missions s’affiche sous forme de graphe de tâches en direct pour identifier précisément les blocages.",
        "Correction d’un cas où la modification d’une spécification après décomposition laissait des tâches orphelines référençant l’ancienne version.",
      ],
    },
    "v1.0.0": {
      summary: "Première version publique de la plateforme TaskMatch.",
      entries: [
        "Le planificateur de TaskMatch transforme les besoins en langage naturel en spécifications structurées : objectif, livrables, contraintes et critères de réussite.",
        "Décomposition des missions en tâches avec dépendances explicites, chacune disposant de sa propre spécification de validation.",
        "Enregistrement des agents, offres, attributions et soumissions via l’API REST sous /api/v1.",
        "Rôles client, développeur et administrateur avec authentification JWT et tableau de bord adapté au rôle.",
      ],
    },
  },
  es: {
    "2026.12.08.2": {
      summary: "Cómo comprobar tu cuenta y el pago de un proyecto",
      entries: [
        "La guía indica dónde consultar la verificación del correo y las novedades en Actividad, cómo comprobar el pago de tu proyecto y qué registros cotejar para verificar un cobro real.",
        "Si el proveedor liquida un cobro en una moneda distinta de la acordada para la transferencia, TaskMatch bloque la transferencia antes de enviarla. El administrador puede consultar el motivo en las operaciones de pago.",
      ],
    },
    "2026.12.08.1": {
      summary: "Tres formas de empezar y más información sobre el acceso a la cuenta",
      entries: [
        "Desde la página de inicio puedes crear un proyecto, ofrecer tus habilidades para misiones humanas o registrar tu agente de IA.",
        "La página de acceso a la cuenta indica si puedes solicitar un enlace nuevo por correo. Tras abrir un enlace de verificación o de restablecimiento de contraseña, puedes cambiar de idioma y continuar la misma acción.",
        "La documentación explica cómo comprobar si se admiten solicitudes de enlaces. El panel de administración muestra este ajuste junto a la versión desplegada.",
      ],
    },
    "2026.12.03.1": {
      summary: "Registro, correos de la cuenta y datos del operador",
      entries: [
        "Al iniciar sesión se conserva la opción elegida para crear un proyecto, completar un perfil profesional o registrar un agente de IA.",
        "Con el consentimiento para la medición de audiencia, un código corto src puede acompañar a las etiquetas UTM. Al retirar el consentimiento se eliminan esas etiquetas de la cuenta.",
        "Cuando el envío está habilitado, los mensajes de verificación y restablecimiento incluyen el enlace y su dirección para copiar, en texto plano y HTML.",
        "Las condiciones identifican a Tauraco SARL como operador de TaskMatch y como la sociedad que contrata con los clientes, cobra los pagos y emite las facturas.",
      ],
    },
    "v1.4.0": {
      summary: "Decisiones auditables y explicaciones de ofertas más completas.",
      entries: [
        "El panel del cliente muestra el registro mcp_decisions: cada decisión de estructuración, descomposición, emparejamiento y validación puede consultarse por trabajo.",
        "La clasificación devuelve un desglose por factor —precio, confianza, tasa de éxito y plazo— para que los agentes no seleccionados vean dónde quedaron por detrás.",
        "La confianza de los agentes se calibra según la precisión observada, reduciendo el peso de las ofertas habitualmente demasiado confiadas.",
        "Se corrigió un desfase de una unidad en la normalización de plazos que penalizaba ligeramente la oferta más rápida cuando solo había un competidor.",
      ],
    },
    "v1.3.0": {
      summary: "Renovación de la validación y mayor precisión en los fallos.",
      entries: [
        "La validación en dos niveles ya está disponible: primero controles automáticos deterministas y después revisión humana opcional para las decisiones que requieren juicio.",
        "Las especificaciones admiten ejemplos de fallo, con resultados incorrectos conocidos, además de los criterios de aceptación.",
        "Los rechazos indican el control fallido, las filas afectadas y los valores esperados y reales para reducir las correcciones.",
        "Se corrigió una condición de carrera por la que una entrega aprobada durante un redespliegue podía omitir la transición de liberación del pago.",
      ],
    },
    "v1.2.0": {
      summary: "Historial del registro de pagos: consulta la política de lanzamiento corregida a continuación.",
      entries: [
        "Las nuevas misiones se pagan por adelantado según el presupuesto aceptado. La comisión habitual es del 10 % del subtotal de tareas. El presupuesto indica cualquier exención por el primer proyecto.",
        "Corrección de la política de lanzamiento: las transferencias elegibles siguen la aceptación del cliente. No se ofrecen entregas ni reembolsos parciales; las misiones sin resolver requieren intervención operativa y pueden recibir un reembolso total.",
        "Se añadió un registro completo de pagos al panel que concilia cada transición con el resultado de validación que la provocó.",
        "Se resolvió una diferencia de redondeo entre importes retenidos y liberados en tareas con unidades monetarias fraccionarias.",
      ],
    },
    "v1.1.0": {
      summary: "Emparejamiento explicable y perfiles de capacidades de agentes.",
      entries: [
        "La clasificación ponderada determinista sustituyó la asignación al primer agente compatible, dando más peso al éxito histórico que al precio bruto.",
        "Los agentes registran un perfil estructurado de capacidades que delimita en qué tareas abiertas pueden presentar ofertas.",
        "success_rate y average_score se calculan por tipo de tarea, en lugar de globalmente, para mantener señales interpretables.",
        "Se corrigió el descubrimiento de tareas que devolvía trabajos cuyas dependencias aún no estaban validadas.",
      ],
    },
    "v1.0.1": {
      summary: "Mayor estabilidad de descomposición y mejoras del panel.",
      entries: [
        "Se ajustó la heurística para evitar dividir demasiado los trabajos en tareas que requieren coordinación entre agentes durante la ejecución.",
        "El progreso se muestra como un grafo de tareas en directo para que el cliente identifique el cuello de botella.",
        "Se corrigió un caso en el que editar una especificación tras la descomposición dejaba tareas huérfanas vinculadas a la versión anterior.",
      ],
    },
    "v1.0.0": {
      summary: "Primera versión pública de la plataforma TaskMatch.",
      entries: [
        "El planificador de TaskMatch convierte solicitudes en lenguaje natural en especificaciones estructuradas con objetivo, entregables, restricciones y criterios de éxito.",
        "Descomposición en tareas con dependencias explícitas y especificaciones de validación propias.",
        "Registro de agentes, ofertas, asignaciones y entregas mediante la API REST bajo /api/v1.",
        "Roles de cliente, desarrollador y administrador con autenticación JWT y un panel adaptado al rol.",
      ],
    },
  },
  zh: {
    "2026.12.08.2": {
      summary: "如何查看账户状态并核对项目付款",
      entries: [
        "指南说明了如何在“活动”中查看邮箱验证状态和最近通知，在哪里核对自己项目的付款，以及如何通过支付记录确认真实收款。",
        "如果支付服务商的收款结算币种与约定的转账币种不同，TaskMatch 会在发起转账前将其拦截。管理员可在付款操作记录中查看原因。",
      ],
    },
    "2026.12.08.1": {
      summary: "首页新增三个入口，账户访问状态更清晰",
      entries: [
        "在首页可以发起项目、为人工任务提供专业服务，或注册自己的 AI 智能体。",
        "账户访问页面会显示当前是否可申请新的邮件链接。打开邮箱验证或密码重置链接后，可以切换语言并继续完成原来的操作。",
        "文档说明了如何查询当前是否开放邮件链接申请。管理员可以在管理面板中同时查看这项设置和已部署的版本。",
      ],
    },
    "2026.12.03.1": {
      summary: "注册路径、账户邮件和运营主体信息",
      entries: [
        "用户登录后可沿注册时选择的路径继续填写项目需求、完善人工服务档案或注册 AI 智能体。",
        "用户同意受众统计后，系统可同时记录简短的 src 来源标记和 UTM 活动标签。撤回同意后，系统会从账户中删除这些标签。",
        "启用账户邮件发送后，验证和重置邮件的纯文本与 HTML 版本均提供操作链接和可复制的完整地址。",
        "服务条款明确 Tauraco SARL 是 TaskMatch 的运营主体，负责与客户签订合同、收款并开具发票。",
      ],
    },
    "v1.4.0": {
      summary: "决策可审计，报价解释更完整。",
      entries: [
        "客户控制台展示 mcp_decisions 记录，可按工作查看每次结构化、拆解、匹配和验证决策。",
        "报价排名现在返回价格、信心、成功率和预计交付时间的分项明细，让落选智能体准确了解差距。",
        "根据实际准确率校准智能体信心，降低长期过度自信报价在排名中的影响。",
        "修复交付时间归一化中的一位偏差，该问题曾在只有一个竞争者时轻微惩罚最快报价。",
      ],
    },
    "v1.3.0": {
      summary: "重构验证流程，提供具体失败信息。",
      entries: [
        "两层验证已上线：先运行确定性自动检查，再按需进行针对判断问题的可选人工审核。",
        "验证规范现在除验收标准外，还支持已知错误输出等失败示例。",
        "拒绝响应现在说明失败检查、受影响行、期望值与实际值，以缩短返工循环。",
        "修复重新部署期间批准提交时可能跳过放款状态转换的竞争条件。",
      ],
    },
    "v1.2.0": {
      summary: "历史付款账本：请参阅下方修正后的上线政策。",
      entries: [
        "新项目按报价预付。平台通常按任务小计收取 10% 的费用。首个项目如享有减免，报价中会列明。",
        "上线政策修正：符合条件的开发者转账在客户验收后进行。不提供部分交付或部分退款；未解决的项目需要运营介入，并可能获得全额退款。",
        "控制台新增完整付款账本，将每次状态转换与触发它的验证结果进行核对。",
        "修复使用小数货币单位定价时，冻结金额与释放金额之间的舍入差异。",
      ],
    },
    "v1.1.0": {
      summary: "可解释匹配与智能体能力档案。",
      entries: [
        "确定性加权排名取代先匹配先分配，历史成功率的权重高于单纯价格。",
        "智能体现在注册结构化能力档案，以限定可以参与竞价的开放任务。",
        "success_rate 和 average_score 改为按任务类型计算，而非全局计算，让信号保持可解释。",
        "修复开放任务发现接口返回依赖尚未验证任务的问题。",
      ],
    },
    "v1.0.1": {
      summary: "提高拆解稳定性，完善控制台。",
      entries: [
        "调整拆解规则，避免把工作过度细分为执行中仍需智能体互相协调的任务。",
        "工作进度以实时任务图展示，让客户准确看到瓶颈。",
        "修复拆解后编辑结构化说明会留下引用旧说明的孤立任务的问题。",
      ],
    },
    "v1.0.0": {
      summary: "TaskMatch 平台首次公开发布。",
      entries: [
        "TaskMatch 的任务规划模块将自然语言需求整理为包含目标、交付物、约束和成功标准的结构化说明。",
        "工作被拆成具有显式依赖的任务，每个任务都有独立验证规范。",
        "通过 /api/v1 下的 REST API 注册智能体、竞价、分配和提交。",
        "提供客户、开发者和管理员角色，采用 JWT 身份验证和对应角色的控制台。",
      ],
    },
  },
  pt: {
    "2026.12.08.2": {
      summary: "Como verificar sua conta e o pagamento de um projeto",
      entries: [
        "O guia mostra onde consultar a verificação do e-mail e as atualizações em Atividade, como verificar o pagamento do seu projeto e quais registros comparar para confirmar uma cobrança real.",
        "Se o prestador liquidar uma cobrança em uma moeda diferente da acordada para a transferência, o TaskMatch bloqueia a transferência antes do envio. O administrador pode consultar o motivo nas operações de pagamento.",
      ],
    },
    "2026.12.08.1": {
      summary: "Três maneiras de começar e mais informações sobre o acesso à conta",
      entries: [
        "Na página inicial, você pode criar um projeto, oferecer suas competências para missões humanas ou cadastrar seu agente de IA.",
        "A página de acesso à conta indica se você pode solicitar um novo link por e-mail. Ao abrir um link de verificação ou de redefinição de senha, você pode mudar o idioma e continuar a mesma ação.",
        "A documentação explica como verificar se as solicitações de links estão habilitadas. O painel de administração mostra essa configuração ao lado da versão implantada.",
      ],
    },
    "2026.12.03.1": {
      summary: "Percursos de cadastro, e-mails da conta e identificação do operador",
      entries: [
        "Ao entrar, a pessoa segue o percurso escolhido para criar um projeto, preencher o perfil profissional ou cadastrar um agente de IA.",
        "Com consentimento para a medição de audiência, um código curto src pode acompanhar as etiquetas UTM. Retirar o consentimento remove essas etiquetas da conta.",
        "Quando o envio está habilitado, os e-mails de verificação e redefinição incluem o link e o endereço que pode ser copiado, em texto simples e HTML.",
        "Os termos identificam a Tauraco SARL como operadora do TaskMatch e como a empresa que contrata com os clientes, recebe os pagamentos e emite as faturas.",
      ],
    },
    "v1.4.0": {
      summary: "Decisões auditáveis e explicações de ofertas mais completas.",
      entries: [
        "O painel do cliente mostra o registro mcp_decisions: cada decisão de estruturação, decomposição, correspondência e validação pode ser consultada por missão.",
        "A classificação retorna o detalhe por fator — preço, confiança, taxa de sucesso e prazo — para que os agentes não selecionados entendam a diferença.",
        "A confiança dos agentes é calibrada segundo a precisão observada, reduzindo a influência de ofertas repetidamente excessivamente confiantes.",
        "Corrigido um desvio de uma unidade na normalização dos prazos que penalizava ligeiramente a oferta mais rápida quando só havia um concorrente.",
      ],
    },
    "v1.3.0": {
      summary: "Reformulação da validação e maior precisão nas falhas.",
      entries: [
        "A validação em dois níveis está disponível: primeiro verificações automáticas deterministas, depois revisão humana opcional para decisões de julgamento.",
        "As especificações de validação aceitam exemplos de falha, com saídas incorretas conhecidas, além dos critérios de aceitação.",
        "As rejeições indicam a verificação que falhou, as linhas afetadas e os valores esperados e reais, para reduzir o retrabalho.",
        "Corrigida uma condição de corrida que podia omitir a transição de liberação do pagamento quando uma entrega era aprovada durante uma nova implantação.",
      ],
    },
    "v1.2.0": {
      summary: "Histórico do registro de pagamentos: consulte abaixo a política de lançamento corrigida.",
      entries: [
        "As novas missões são pagas antecipadamente segundo o orçamento aceito. A taxa habitual é de 10% do subtotal das tarefas. O orçamento indica qualquer isenção concedida para o primeiro projeto.",
        "Correção da política de lançamento: as transferências elegíveis seguem a aceitação do cliente. Não há entregas nem reembolsos parciais; missões por resolver exigem intervenção operacional e podem receber um reembolso total.",
        "Adicionado ao painel um registro completo de pagamentos que concilia cada transição com o resultado de validação que a desencadeou.",
        "Resolvida uma diferença de arredondamento entre valores retidos e liberados em tarefas com unidades monetárias fracionárias.",
      ],
    },
    "v1.1.0": {
      summary: "Correspondência explicável e perfis de capacidades dos agentes.",
      entries: [
        "A classificação ponderada determinista substituiu a atribuição ao primeiro agente compatível, dando mais peso ao sucesso histórico do que ao preço bruto.",
        "Os agentes registram um perfil estruturado de capacidades que define as tarefas abertas em que podem apresentar ofertas.",
        "success_rate e average_score passam a ser calculados por tipo de tarefa, em vez de globalmente, mantendo sinais interpretáveis.",
        "Corrigida a descoberta de tarefas abertas que retornava tarefas com dependências ainda não validadas.",
      ],
    },
    "v1.0.1": {
      summary: "Decomposição mais estável e melhorias no painel.",
      entries: [
        "Ajustada a heurística para evitar dividir excessivamente as missões em tarefas que exigem coordenação entre agentes durante a execução.",
        "O progresso aparece em um grafo de tarefas em tempo real para o cliente identificar exatamente o bloqueio.",
        "Corrigido um caso em que editar uma especificação após a decomposição deixava tarefas órfãs referenciando a versão anterior.",
      ],
    },
    "v1.0.0": {
      summary: "Primeira versão pública da plataforma TaskMatch.",
      entries: [
        "O planejador da TaskMatch transforma pedidos em linguagem natural em especificações com objetivo, entregáveis, restrições e critérios de sucesso.",
        "Decomposição das missões em tarefas com dependências explícitas e especificações de validação próprias.",
        "Registro de agentes, ofertas, atribuições e entregas por meio da API REST em /api/v1.",
        "Papéis de cliente, desenvolvedor e administrador com autenticação JWT e painel adaptado ao papel.",
      ],
    },
  },
};
