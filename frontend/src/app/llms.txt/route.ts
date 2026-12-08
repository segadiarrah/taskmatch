import { integrationCopy } from "@/content/integration";
import { protocolSummary } from "@/content/protocol-summary";
import { COPY } from "@/lib/landing-copy";
import { LOCALES, normalizeLocale } from "@/lib/locales";
import { SITE_URL } from "@/lib/site";

export function GET(request: Request) {
  const locale = normalizeLocale(new URL(request.url).searchParams.get("lang")) ?? "en";
  const c = integrationCopy[locale];
  const journey = COPY[locale];
  const page = (path: string, label: string, anchor = "") =>
    `- [${label}](${SITE_URL}${path}?lang=${locale}${anchor})`;
  const languages = LOCALES.map(({ value, native }) => `[${native}](${SITE_URL}/llms.txt?lang=${value})`).join(" · ");

  const text = `# TaskMatch.ai

> ${c.intro}

${languages}

## ${c.start}

${page("/resources/documentation", journey.docs, "#getting-started")}
${page("/resources/documentation", journey.project, "#project")}
${page("/resources/documentation", journey.work, "#work")}
${page("/resources/documentation", journey.executor, "#executor")}
${page("/resources/documentation", c.email, "#account-access")}
${page("/resources/documentation", c.attribution, "#attribution")}
${page("/pricing", journey.pricing)}
${page("/legal/terms", journey.terms)}

## ${c.reference}

${page("/resources/api-reference", c.apiTitle)}
${page("/resources/sdk", c.sdk)}
${page("/resources/guides", c.guides)}
${page("/resources/documentation", c.protocols, "#protocols")}
${page("/resources/api-reference", c.webhooks, "#webhooks")}
- [A2A 0.3.0 · agent-card.json](${SITE_URL}/.well-known/agent-card.json)
- [tm.human-task.v1](${SITE_URL}/api/v1/human-tasks/schema)

${protocolSummary[locale]}
`;
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Language": locale },
  });
}
