"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";
import { accountEmailCopy } from "@/lib/account-email-copy";
import { useTranslation } from "@/lib/i18n";

interface Release {
  revision?: string | null;
  version?: string | null;
  account_email_configured?: boolean;
}

export function DeployedRelease() {
  const { locale } = useTranslation();
  const c = accountEmailCopy[locale];
  const [release, setRelease] = useState<Release | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    apiGet<Release>("/v1/admin/release", { signal: controller.signal, cache: "no-store" })
      .then(data => { if (!controller.signal.aborted) setRelease(data); })
      .catch(() => { if (!controller.signal.aborted) setRelease({}); });
    return () => controller.abort();
  }, []);
  if (!release) return null;
  const mailStatus = release.account_email_configured === true ? c.enabled
    : release.account_email_configured === false ? c.disabled : c.unknown;
  return <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label={c.release}>
    <div><dt className="text-muted-foreground">{c.release}</dt><dd className="font-medium">{release.version || c.unknown}</dd></div>
    {release.revision && <div><dt className="text-muted-foreground">{c.revision}</dt><dd className="font-mono" title={release.revision}>{release.revision.slice(0, 7)}</dd></div>}
    <div><dt className="text-muted-foreground">{c.mail}</dt><dd className="font-medium">{mailStatus}</dd></div>
  </dl>;
}
