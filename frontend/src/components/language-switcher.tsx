"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { campaignFromQuery, parsePublicIntent } from "@/lib/public-intent";
import { useTranslation, LOCALES, type Locale } from "@/lib/i18n";

export function LanguageSwitcher({ publicPage = false }: { publicPage?: boolean }) {
  const { locale, setLocale, t } = useTranslation();
  const pathname = usePathname();
  const params = useSearchParams();
  const label = t("publicUi.selectLanguage");
  // The native form also works in the initial HTML. Carry only public campaign
  // and journey parameters into the address of the translated page.
  const intent = parsePublicIntent(params.get("intent"));
  const campaign = campaignFromQuery(params);
  const preserved: Record<string, string> = { ...campaign, ...(intent ? { intent } : {}) };
  // "ref" also identifies a voluntary invitation when measurement is enabled.
  if (campaign.referral && params.has("ref") && !params.has("referral")) {
    preserved.ref = campaign.referral;
    delete preserved.referral;
  } else {
    const invite = params.get("ref");
    if (invite && /^[\w-]{22}$/.test(invite)) preserved.ref = invite;
  }
  if (pathname === "/account-access") {
    preserved.action = params.get("action") === "verify" ? "verify" : "reset";
  }
  const select = (
    <select name="lang" aria-label={label} value={locale}
      onChange={event => {
        setLocale(event.target.value as Locale);
        if (pathname === "/account-access") {
          // A received link stays in component memory. Reloading would lose it.
          const query = new URLSearchParams({ ...preserved, lang: event.target.value });
          window.history.replaceState(window.history.state, "", pathname + "?" + query);
        } else if (publicPage) event.currentTarget.form?.requestSubmit();
      }}
      className="min-h-10 rounded-md border border-ink-700 bg-ink-900 px-3 py-1.5 text-xs font-medium text-ink-300 hover:border-ink-500">
      {LOCALES.map(option => <option key={option.value} value={option.value}>{option.native}</option>)}
    </select>
  );
  if (!publicPage) return select;
  return <form action={pathname} method="get" className="flex flex-wrap items-center gap-1">
    {Object.entries(preserved).map(([key, value]) => <input type="hidden" key={key} name={key} value={value} />)}
    {select}
    <noscript><button type="submit" className="rounded-md border border-ink-700 px-2 py-1 text-xs">{label}</button></noscript>
  </form>;
}
