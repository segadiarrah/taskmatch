"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MailCheck, X } from "lucide-react";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTranslation } from "@/lib/i18n";
import { accountEmailCopy } from "@/lib/account-email-copy";
import { accountSettingsCopy, fill, waitMinutes } from "@/lib/account-settings-copy";
import { Button } from "@/components/ui/button";

interface OwnLinkState {
  verified: boolean;
  available: boolean;
  sent_at: string | null;
  retry_after: number;
  state?: "sent" | "recent" | "verified";
}

type Feedback = "sent" | "wait" | "failed" | "unavailable" | "verified" | null;
const OWN_LINK = "/v1/auth/account-email/mine";
const HIDDEN_KEY = "taskmatch_hide_email_banner";

/**
 * Confirmation of the account's address, without retyping it. Never blocking:
 * the account works whether or not the address is confirmed.
 */
export function EmailConfirmation({ variant }: { variant: "banner" | "panel" }) {
  const { user, refreshUser } = useAuth();
  const { locale } = useTranslation();
  const c = accountSettingsCopy[locale];
  const mail = accountEmailCopy[locale];
  const [state, setState] = useState<OwnLinkState | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [retryAfter, setRetryAfter] = useState(0);
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);
  // The profile says whether the address is confirmed; the link state below is authoritative once loaded.
  const pending = user?.email_verified === false && state?.verified !== true;

  useEffect(() => {
    if (variant !== "banner") return;
    try { setHidden(window.sessionStorage.getItem(HIDDEN_KEY) === "1"); } catch { /* Storage may be blocked. */ }
  }, [variant]);

  const load = useCallback(async () => {
    try { setState(await apiGet<OwnLinkState>(OWN_LINK, { cache: "no-store" })); }
    catch { setState(null); }
  }, []);

  const unconfirmed = user?.email_verified === false;
  useEffect(() => { if (unconfirmed) void load(); }, [unconfirmed, load]);

  async function send() {
    setBusy(true);
    setFeedback(null);
    try {
      const reply = await apiPost<OwnLinkState>(OWN_LINK, { language: locale });
      setState(reply);
      setRetryAfter(reply.retry_after);
      if (reply.state === "verified") {
        setFeedback("verified");
        await refreshUser();
      } else {
        setFeedback(reply.state === "recent" ? "wait" : "sent");
      }
    } catch (error) {
      setFeedback(error instanceof ApiError && error.status === 503 ? "unavailable" : "failed");
    } finally {
      setBusy(false);
    }
  }

  function hide() {
    setHidden(true);
    try { window.sessionStorage.setItem(HIDDEN_KEY, "1"); } catch { /* Hidden for this view only. */ }
  }

  if (!user) return null;
  const email = user.email;
  const message = feedback === "sent" ? fill(c.justSent, { email })
    : feedback === "wait" ? fill(c.wait, { minutes: waitMinutes(retryAfter) })
      : feedback === "failed" ? c.sendFailed
        : feedback === "unavailable" ? c.sendUnavailable
          : feedback === "verified" ? c.verifiedNow : null;

  if (variant === "banner") {
    // Nothing to offer when links cannot be sent: say nothing rather than worry the person.
    if (!pending || hidden || !state || !state.available || state.verified) return null;
    return <div className="mb-5 flex flex-wrap items-start gap-3 rounded-lg border border-signal-500/40 bg-signal-500/10 px-4 py-3 text-sm text-ink-100">
      <MailCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-signal-600" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="break-words">{state.sent_at ? fill(c.bannerSent, { email }) : fill(c.bannerPending, { email })} {c.bannerUsable}</p>
        {message && <p role="status" className="font-medium">{message}</p>}
      </div>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="outline" disabled={busy} onClick={send}>{busy ? c.sending : state.sent_at ? c.resend : c.send}</Button>
        <button type="button" onClick={hide} aria-label={c.hide} title={c.hide}
          className="rounded-md p-2 text-ink-500 hover:bg-ink-900 hover:text-ink-200"><X className="h-4 w-4" /></button>
      </div>
    </div>;
  }

  return <div className="space-y-2">
    {pending ? <p>{mail.unverified} {c.bannerUsable}</p> : <p>{mail.verified}</p>}
    {pending && state && (state.available
      ? <>
          {state.sent_at && <p className="text-sm text-ink-400">{fill(c.bannerSent, { email })}</p>}
          <Button size="sm" variant="outline" disabled={busy} onClick={send}>{busy ? c.sending : state.sent_at ? c.resend : c.send}</Button>
        </>
      : <p className="text-sm">{mail.unavailable} <Link className="underline" href={`/company/contact?lang=${locale}`}>{mail.support}</Link></p>)}
    {message && <p role="status" className="text-sm font-medium">{message}</p>}
  </div>;
}
