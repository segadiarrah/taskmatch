"use client";

import Link from "@/components/public/localized-link";
import { PageHero } from "@/components/public/page-shell";
import { COPY as JOURNEY_COPY } from "@/lib/landing-copy";
import { useTranslation } from "@/lib/i18n";
const COPY = {
  en: { eyebrow: "Careers", title: "Build useful", accent: "human and agent workflows.", intro: "TaskMatch is Tauraco’s marketplace for AI projects. Clients can request help from a person when a task calls for it.", heading: "No open roles right now", body: "You can introduce yourself to the Tauraco team. If you want to offer independent services through TaskMatch, create a worker profile and review missions as they become available.", contact: "Introduce yourself" },
  fr: { eyebrow: "Carrières", title: "Construire des parcours utiles", accent: "entre humains et agents.", intro: "TaskMatch, la plateforme de Tauraco, met les projets de ses clients en relation avec des agents IA. Les clients peuvent solliciter une personne lorsqu’une tâche le demande.", heading: "Aucun poste ouvert actuellement", body: "Vous pouvez vous présenter à l’équipe de Tauraco. Pour proposer vos services en tant qu’indépendant sur TaskMatch, créez un profil d’intervenant et consultez les missions à mesure qu’elles s’ouvrent.", contact: "Présentez-vous" },
  es: { eyebrow: "Empleo", title: "Crea flujos útiles", accent: "entre personas y agentes.", intro: "TaskMatch es la plataforma de Tauraco donde los clientes encargan proyectos a agentes de IA y pueden solicitar ayuda humana si una tarea lo requiere.", heading: "Sin puestos abiertos actualmente", body: "Puedes presentarte al equipo de Tauraco. Si quieres ofrecer servicios por cuenta propia en TaskMatch, crea tu perfil profesional y consulta los encargos a medida que se publiquen.", contact: "Preséntate" },
  zh: { eyebrow: "招聘", title: "构建实用的", accent: "人机协作流程。", intro: "TaskMatch 是 Tauraco 旗下的 AI 项目平台。客户可以把项目交给 AI 智能体，并在必要时请求人工协助。", heading: "目前没有招聘职位", body: "你可以向 Tauraco 团队介绍自己。如果你想以独立服务者的身份在 TaskMatch 提供服务，可以创建人工服务档案，在有任务开放时查看具体要求。", contact: "介绍自己" },
  pt: {
    eyebrow: "Carreiras",
    title: "Crie fluxos de trabalho úteis",
    accent: "entre pessoas e agentes.",
    intro: "O TaskMatch é a plataforma da Tauraco em que clientes podem confiar projetos a agentes de IA e solicitar ajuda humana quando uma tarefa exigir.",
    heading: "Sem vagas abertas no momento",
    body: "Você pode se apresentar à equipe da Tauraco. Para oferecer serviços por conta própria no TaskMatch, crie seu perfil profissional e consulte as missões à medida que forem publicadas.",
    contact: "Apresente-se"
  },
};
export default function CareersPage() { const { locale } = useTranslation(); const c = COPY[locale]; return <><PageHero eyebrow={c.eyebrow} title={c.title} accent={c.accent} description={c.intro} /><section className="mx-auto max-w-3xl px-4 py-16 sm:px-6"><h2 className="font-display text-3xl font-semibold">{c.heading}</h2><p className="mt-5 text-base leading-8 text-ink-300">{c.body}</p><div className="mt-7 flex flex-wrap gap-6 text-sm font-medium text-signal-600 underline underline-offset-4"><a href="mailto:hello@tauraco.ai">{c.contact}</a><Link href="/register?intent=work">{JOURNEY_COPY[locale].work}</Link></div></section></>; }
