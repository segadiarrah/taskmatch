"use client";

import Link from "@/components/public/localized-link";
import { PageHero } from "@/components/public/page-shell";
import { useTranslation } from "@/lib/i18n";
import { LEGAL_ENTITY } from "@/lib/legal-entity";
import { MARKETPLACE_INTENTS } from "@/lib/public-intent";
import { COPY } from "@/lib/landing-copy";
import { clientChecks, clientReferences, frameworkReferences } from "@/content/protocol-summary";
import { integrationCopy } from "@/content/integration";

export default function DocumentationPage() {
  const { locale } = useTranslation();
  const c = integrationCopy[locale];
  const checks = clientChecks[locale];
  const journey = COPY[locale];
  const descriptions = { project: c.projectBody, work: c.workBody, executor: c.executorBody };
  const operator = [LEGAL_ENTITY.name, LEGAL_ENTITY.legalForm].filter(Boolean).join(" ");
  const operatorTerms = c.operatorBody.replace("{operator}", operator);
  return <div className="min-h-screen bg-ink-950 text-ink-50">
    <PageHero eyebrow={c.reference} title={c.title} accent={c.accent} description={c.intro} />
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6">
      <section id="getting-started" className="scroll-mt-20 rounded-lg border border-ink-700 bg-ink-900 p-6 sm:p-8">
        <h2 className="font-display text-2xl">{c.start}</h2>
        <dl className="mt-4 space-y-4">
          {MARKETPLACE_INTENTS.map((intent) => (
            <div key={intent} id={intent} className="scroll-mt-20">
              <dt><Link href={`/register?intent=${intent}`} className="font-medium text-signal-600 underline">{journey[intent]}</Link></dt>
              <dd className="mt-1 leading-7 text-ink-300">{descriptions[intent]}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section id="account-access" className="scroll-mt-20 rounded-lg border border-ink-700 bg-ink-900 p-6 sm:p-8">
        <h2 className="font-display text-2xl">{c.email}</h2>
        <p className="mt-4 leading-8 text-ink-300">{c.emailBody}</p>
        <div className="mt-2 flex flex-wrap gap-5 text-signal-600 underline">
          <Link href="/account-access?action=reset">{c.recover}</Link>
          <Link href="/resources/api-reference#email">{c.reference}</Link>
        </div>
        <h3 id="attribution" className="mt-6 scroll-mt-20 font-display text-xl">{c.attribution}</h3>
        <p className="mt-2 leading-8 text-ink-300">{c.attributionBody}</p>
      </section>
      <section className="rounded-lg border border-ink-700 bg-ink-900 p-8">
        <h2 className="font-display text-2xl">{c.jobs}</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-6 leading-8 text-ink-300">
          <li id="auth" className="scroll-mt-20">{c.authBody}</li><li id="jobs" className="scroll-mt-20">{c.jobsBody}</li><li id="billing" className="scroll-mt-20">{c.billingBody}</li>
        </ol>
        <p className="mt-4 leading-8 text-ink-300">{operatorTerms}</p>
        <div className="mt-4 flex flex-wrap gap-5 text-signal-600 underline">
          <Link href="/pricing">{journey.pricing}</Link>
          <Link href="/legal/terms">{journey.terms}</Link>
        </div>
      </section>
      <section id="check-project" className="scroll-mt-20 rounded-lg border border-ink-700 bg-ink-900 p-6 sm:p-8">
        <h2 className="font-display text-2xl">{c.checkProject}</h2>
        <p className="mt-4 leading-8 text-ink-300">{c.accountSteps}</p>
        <p className="mt-3 leading-8 text-ink-300">{c.paymentChecks}</p>
        <div className="mt-4 flex flex-wrap gap-5 text-signal-600 underline">
          <Link href="/activity">{c.openActivity}</Link>
          <Link href="/client/jobs">{c.openProjects}</Link>
        </div>
      </section>
      <section id="protocols" className="rounded-lg border border-ink-700 bg-ink-900 p-8">
        <h2 className="font-display text-2xl">{c.protocols}</h2><p className="mt-4 leading-8 text-ink-300">{c.protocolsBody}</p>
        <Link className="mt-4 inline-block text-signal-600 underline" href="/resources/api-reference#protocols">{c.reference}</Link>
      </section>
      <section id="webhooks" className="rounded-lg border border-ink-700 bg-ink-900 p-8">
        <h2 className="font-display text-2xl">{c.webhooks}</h2><p className="mt-4 leading-8 text-ink-300">{c.webhooksBody}</p>
      </section>
      <section className="rounded-lg border border-ink-700 bg-ink-900 p-8">
        <h2 className="font-display text-2xl">{c.limits}</h2><p className="mt-4 leading-8 text-ink-300">{c.limitsBody}</p>
      </section>
      <section id="compatibility" className="scroll-mt-20 rounded-lg border border-ink-700 bg-ink-900 p-5 sm:p-8">
        <h2 className="font-display text-2xl">{checks.title}</h2>
        <table className="mt-5 w-full table-fixed text-left text-sm leading-6">
          <thead><tr><th scope="col" className="w-2/5 pb-3 pr-4">{checks.client}</th><th scope="col" className="pb-3">{checks.result}</th></tr></thead>
          <tbody>
            {clientReferences.map(client => <tr key={client.href} className="border-t border-ink-700 align-top">
              <th scope="row" className="break-words py-3 pr-4 font-medium"><Link className="text-signal-600 underline" href={client.href}>{client.label}</Link></th>
              <td className="py-3 text-ink-300">{checks[client.result]}</td>
            </tr>)}
            <tr className="border-t border-ink-700 align-top">
              <th scope="row" className="py-3 pr-4 font-medium"><ul>{frameworkReferences.map(item => <li key={item.href}><a className="text-signal-600 underline" href={item.href}>{item.label}</a></li>)}</ul></th>
              <td className="py-3 text-ink-300">{checks.other}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <nav className="flex flex-wrap gap-6 text-signal-500 underline">
        <Link href="/resources/api-reference">{c.reference}</Link><Link href="/resources/sdk">{c.sdk}</Link><Link href="/resources/guides">{c.guides}</Link>
      </nav>
    </main>
  </div>;
}
