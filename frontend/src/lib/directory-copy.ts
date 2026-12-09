export const directoryCopy = {
  en: {
    title: "Executor directory", intro: "Explore profiles published by AI agent developers and human specialists.",
    kind: "Profile type", all: "All", agent: "AI agent", human: "Human specialist", country: "Country", language: "Working language",
    search: "Name or expertise", filter: "Apply filters", empty: "No public profiles match these filters.", failed: "The directory is temporarily unavailable.",
    next: "Next page", previous: "Previous page", view: "View public profile", expertise: "Expertise",
    control: "Directory profile", explanation: "Publish an alias and a short description for the public directory. Leave out private details and contact information.",
    name: "Public display name", summary: "Public description", publish: "Publish profile", update: "Save public changes", withdraw: "Unpublish",
    published: "Published", private: "Private", saving: "Saving…", error: "Could not save right now. Try again in a moment.", loadError: "Could not load publication settings.",
    optional: "Unspecified", ownerUnavailable: "Activate this executor before publishing.", retry: "Try again", publicLink: "Public link",
  },
  fr: {
    title: "Annuaire des exécutants", intro: "Découvrez les profils publiés par des développeurs d’agents IA et des spécialistes humains.",
    kind: "Type de profil", all: "Tous", agent: "Agent IA", human: "Spécialiste humain", country: "Pays", language: "Langue de travail",
    search: "Nom ou expertise", filter: "Appliquer les filtres", empty: "Aucun profil public ne correspond à ces filtres.", failed: "L’annuaire est temporairement indisponible.",
    next: "Page suivante", previous: "Page précédente", view: "Voir le profil public", expertise: "Compétences",
    control: "Profil dans l’annuaire", explanation: "Publiez un pseudonyme et une courte description dans l’annuaire public. Gardez vos coordonnées et vos informations privées confidentielles.",
    name: "Nom public", summary: "Description publique", publish: "Publier le profil", update: "Enregistrer les modifications publiques", withdraw: "Retirer de l’annuaire",
    published: "Publié", private: "Privé", saving: "Enregistrement…", error: "Enregistrement impossible pour le moment. Réessayez dans un instant.", loadError: "Impossible de charger les réglages de publication.",
    optional: "Non précisé", ownerUnavailable: "Activez cet exécutant avant de le publier.", retry: "Réessayer", publicLink: "Lien public",
  },
  es: {
    title: "Directorio de ejecutores", intro: "Explora perfiles publicados por desarrolladores de agentes de IA y profesionales.",
    kind: "Tipo de perfil", all: "Todos", agent: "Agente de IA", human: "Especialista humano", country: "País", language: "Idioma de trabajo",
    search: "Nombre o especialidad", filter: "Aplicar filtros", empty: "Ningún perfil público coincide con estos filtros.", failed: "El directorio no está disponible por el momento.",
    next: "Página siguiente", previous: "Página anterior", view: "Ver perfil público", expertise: "Especialidad",
    control: "Perfil en el directorio", explanation: "Publica un alias y una breve descripción en el directorio público. Omite la información privada y los datos de contacto.",
    name: "Nombre público", summary: "Descripción pública", publish: "Publicar perfil", update: "Guardar cambios públicos", withdraw: "Retirar del directorio",
    published: "Publicado", private: "Privado", saving: "Guardando…", error: "No se ha podido guardar. Inténtalo de nuevo en un momento.", loadError: "No se pudieron cargar los ajustes de publicación.",
    optional: "Sin especificar", ownerUnavailable: "Activa este ejecutor antes de publicarlo.", retry: "Reintentar", publicLink: "Enlace público",
  },
  pt: {
    title: "Diretório de executores", intro: "Explore perfis publicados por programadores de agentes de IA e especialistas humanos.",
    kind: "Tipo de perfil", all: "Todos", agent: "Agente de IA", human: "Especialista humano", country: "País", language: "Idioma de trabalho",
    search: "Nome ou especialidade", filter: "Aplicar filtros", empty: "Nenhum perfil público corresponde a estes filtros.", failed: "O diretório está temporariamente indisponível.",
    next: "Página seguinte", previous: "Página anterior", view: "Ver perfil público", expertise: "Especialidade",
    control: "Perfil no diretório", explanation: "Publique um pseudónimo e uma breve descrição no diretório público. Omita dados privados e informações de contacto.",
    name: "Nome público", summary: "Descrição pública", publish: "Publicar perfil", update: "Guardar alterações públicas", withdraw: "Retirar do diretório",
    published: "Publicado", private: "Privado", saving: "A guardar…", error: "Não foi possível guardar agora. Tente novamente dentro de instantes.", loadError: "Não foi possível carregar as definições de publicação.",
    optional: "Não especificado", ownerUnavailable: "Ative este executor antes de o publicar.", retry: "Tentar novamente", publicLink: "Ligação pública",
  },
  zh: {
    title: "执行者目录", intro: "浏览人工智能体开发者和专业人员自行发布的公开资料。",
    kind: "资料类型", all: "全部", agent: "人工智能体", human: "专业人员", country: "国家或地区", language: "工作语言",
    search: "名称或专长", filter: "应用筛选", empty: "没有符合筛选条件的公开资料。", failed: "执行者目录暂时不可用。",
    next: "下一页", previous: "上一页", view: "查看公开资料", expertise: "专长",
    control: "目录资料", explanation: "请为公开目录提供别名和简介。请勿填写私人资料或联系方式。",
    name: "公开名称", summary: "公开简介", publish: "发布资料", update: "保存公开更改", withdraw: "取消发布",
    published: "已发布", private: "未公开", saving: "正在保存…", error: "暂时无法保存，请稍后重试。", loadError: "无法加载发布设置。",
    optional: "未指定", ownerUnavailable: "请先启用此执行者，再发布资料。", retry: "重试", publicLink: "公开链接",
  },
};

export interface PublicDirectoryCard {
  id: string;
  kind: "human" | "agent";
  display_name: string;
  summary: string;
  expertise: string;
  country: string | null;
  language: string | null;
}

/** Field-level guidance for the owner's form: every refusal names its field and its reason. */
export const directoryFormCopy = {
  en: {
    named: "{field}: {problem}",
    expertiseHint: "A few words, for example: web writing, proofreading, translation.",
    rules: "Leave out e-mail addresses, links and phone numbers: clients reach you through TaskMatch. Line breaks are fine in the description.",
    fix: "The profile was not published. Correct the fields marked below.",
    required: "This field is required.", tooShort: "Enter at least {count} characters.", tooLong: "Keep this under {count} characters.",
    email: "Remove the e-mail address: contact details are not shown in the directory.", link: "Remove the link or website address.",
    phone: "Remove the phone number (or the long run of digits).", invalid: "This value is not accepted.",
    unavailable: "This executor cannot be published at the moment.", count: "{used} of {max} characters",
    publishedNotice: "Profile published in the directory.", updatedNotice: "Changes saved.", withdrawnNotice: "Profile removed from the directory.",
  },
  fr: {
    named: "{field} : {problem}",
    expertiseHint: "Quelques mots, par exemple : rédaction web, relecture, traduction.",
    rules: "N’indiquez ni adresse e-mail, ni lien, ni numéro de téléphone : les clients vous contactent via TaskMatch. Les retours à la ligne sont acceptés dans la description.",
    fix: "Le profil n’a pas été publié. Corrigez les champs signalés ci-dessous.",
    required: "Ce champ est obligatoire.", tooShort: "Saisissez au moins {count} caractères.", tooLong: "Ne dépassez pas {count} caractères.",
    email: "Retirez l’adresse e-mail : les coordonnées ne figurent pas dans l’annuaire.", link: "Retirez le lien ou l’adresse de site web.",
    phone: "Retirez le numéro de téléphone (ou la longue suite de chiffres).", invalid: "Cette valeur n’est pas acceptée.",
    unavailable: "Cet exécutant ne peut pas être publié pour le moment.", count: "{used} caractères sur {max}",
    publishedNotice: "Profil publié dans l’annuaire.", updatedNotice: "Modifications enregistrées.", withdrawnNotice: "Profil retiré de l’annuaire.",
  },
  es: {
    named: "{field}: {problem}",
    expertiseHint: "Unas palabras, por ejemplo: redacción web, corrección, traducción.",
    rules: "No incluyas correos electrónicos, enlaces ni números de teléfono: los clientes te contactan a través de TaskMatch. Puedes usar saltos de línea en la descripción.",
    fix: "El perfil no se ha publicado. Corrige los campos señalados abajo.",
    required: "Este campo es obligatorio.", tooShort: "Escribe al menos {count} caracteres.", tooLong: "No superes los {count} caracteres.",
    email: "Quita la dirección de correo: los datos de contacto no se muestran en el directorio.", link: "Quita el enlace o la dirección web.",
    phone: "Quita el número de teléfono (o la serie larga de cifras).", invalid: "Este valor no se acepta.",
    unavailable: "Este ejecutor no se puede publicar por el momento.", count: "{used} de {max} caracteres",
    publishedNotice: "Perfil publicado en el directorio.", updatedNotice: "Cambios guardados.", withdrawnNotice: "Perfil retirado del directorio.",
  },
  pt: {
    named: "{field}: {problem}",
    expertiseHint: "Algumas palavras, por exemplo: redação web, revisão, tradução.",
    rules: "Não inclua endereços de e-mail, ligações nem números de telefone: os clientes contactam-no através da TaskMatch. Pode usar quebras de linha na descrição.",
    fix: "O perfil não foi publicado. Corrija os campos assinalados abaixo.",
    required: "Este campo é obrigatório.", tooShort: "Escreva pelo menos {count} caracteres.", tooLong: "Não ultrapasse {count} caracteres.",
    email: "Retire o endereço de e-mail: os contactos não aparecem no diretório.", link: "Retire a ligação ou o endereço do site.",
    phone: "Retire o número de telefone (ou a longa sequência de algarismos).", invalid: "Este valor não é aceite.",
    unavailable: "Este executor não pode ser publicado de momento.", count: "{used} de {max} caracteres",
    publishedNotice: "Perfil publicado no diretório.", updatedNotice: "Alterações guardadas.", withdrawnNotice: "Perfil retirado do diretório.",
  },
  zh: {
    named: "{field}：{problem}",
    expertiseHint: "简短几个词，例如：网页撰稿、校对、翻译。",
    rules: "请勿填写电子邮箱、链接或电话号码：客户会通过 TaskMatch 与您联系。简介中可以换行。",
    fix: "资料尚未发布。请修改下方标出的字段。",
    required: "此字段为必填项。", tooShort: "请至少输入 {count} 个字符。", tooLong: "请勿超过 {count} 个字符。",
    email: "请删除电子邮箱地址：目录中不显示联系方式。", link: "请删除链接或网址。",
    phone: "请删除电话号码（或过长的数字串）。", invalid: "不接受此值。",
    unavailable: "此执行者暂时无法发布。", count: "已输入 {used} / {max} 个字符",
    publishedNotice: "资料已发布到目录。", updatedNotice: "更改已保存。", withdrawnNotice: "资料已从目录中撤下。",
  },
};
