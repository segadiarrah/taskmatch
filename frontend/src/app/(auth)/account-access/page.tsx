"use client";

import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "@/components/public/localized-link";
import { accountEmailCopy } from "@/lib/account-email-copy";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { parsePublicIntent, authIntentHref } from "@/lib/public-intent";

const hideLoadingWithoutScripts = ".account-access-loading{display:none}";

function invalidLink(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 400) return true;
  const body = error.body;
  if (error.status !== 422 || !body || typeof body !== "object" || !("detail" in body)) return false;
  return Array.isArray(body.detail) && body.detail.some(issue =>
    Array.isArray(issue?.loc) && issue.loc[0] === "body" && issue.loc[1] === "token"
  );
}

export default function AccountAccess() {
  const { locale } = useTranslation();
  const c = accountEmailCopy[locale];
  const params = useSearchParams();
  const intent = parsePublicIntent(params.get("intent"));
  const purpose = params.get("action") === "verify" ? "verify" : "reset";
  const [token, setToken] = useState("");
  const [sending, setSending] = useState<"loading" | "available" | "disabled" | "unknown">("loading");
  const [result, setResult] = useState<"idle" | "pending" | "requested" | "completed" | "invalid" | "error">("idle");

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.hash) {
      setToken(url.hash.slice(1));
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
    }
    const controller = new AbortController();
    apiGet<{ available: boolean }>("/v1/auth/account-email/availability", { signal: controller.signal, cache: "no-store" })
      .then(data => { if (!controller.signal.aborted) setSending(data.available === false ? "disabled" : data.available === true ? "available" : "unknown"); })
      .catch(() => { if (!controller.signal.aborted) setSending("unknown"); });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setResult("pending");
    try {
      if (token) {
        const response = await apiPost<{ completed: boolean }>("/v1/auth/account-email/confirm", { token, purpose, ...(purpose === "reset" ? { password: form.get("password") } : {}) });
        if (response?.completed !== true) { setResult("error"); return; }
        setResult("completed");
        setToken("");
      } else {
        const response = await apiPost<{ accepted: boolean }>("/v1/auth/account-email/request", { email: form.get("email"), purpose, language: locale });
        setResult(response?.accepted === true ? "requested" : "error");
      }
    } catch (error) {
      if (!token && error instanceof ApiError && error.status === 503) setSending("disabled");
      setResult(token && invalidLink(error) ? "invalid" : "error");
    }
  }

  const inputClass = "block mt-2 w-full rounded-md border border-input bg-background p-3";
  return <main className="space-y-5">
    <h1 className="font-display text-2xl">{purpose === "verify" ? c.verify : c.reset}</h1>
    {result === "completed" ? <p role="status">{purpose === "verify" ? c.verified : c.resetDone}</p>
      : result === "requested" ? <p role="status">{c.requested}</p>
      : result === "invalid" ? <div className="space-y-3">
          <p role="alert">{c.invalid}</p>
          <button type="button" className="underline" onClick={() => { setToken(""); setResult("idle"); }}>{c.retryLink}</button>
        </div>
      : !token && sending === "disabled" ? <p role="status">{c.unavailable}</p>
      : !token && sending === "loading" ? <div><span className="account-access-loading" role="status">{c.checking}</span>
          <noscript><style>{hideLoadingWithoutScripts}</style>{c.noScript}</noscript></div>
      : <form onSubmit={submit} className="space-y-4">
          {!token && <label className="block">{c.email}<input className={inputClass} type="email" name="email" autoComplete="email" required /></label>}
          {token && purpose === "reset" && <label className="block">{c.password}<input className={inputClass} type="password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>}
          <button className="rounded-md bg-signal-500 px-4 py-2 text-ink-950" type="submit" disabled={result === "pending"}>{token ? c.confirm : c.send}</button>
          {result === "error" && <p role="alert">{c.error}</p>}
        </form>}
    <nav className="flex flex-wrap gap-4 underline"><Link href={authIntentHref("login", intent)}>{c.login}</Link><Link href="/company/contact">{c.support}</Link></nav>
  </main>;
}
