"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ApiError, apiPost, apiPut } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTranslation } from "@/lib/i18n";
import { accountSettingsCopy, fill } from "@/lib/account-settings-copy";
import { DataRightsPanel } from "@/components/gdpr/data-rights-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmailConfirmation } from "./email-confirmation";

const NAME_MAX = 256;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const sectionClass = "space-y-4 rounded-lg border border-ink-700 bg-white p-5";
const labelClass = "block space-y-1.5 text-sm font-medium text-ink-200";

type Notice = { tone: "ok" | "error"; text: string } | null;

function NoticeLine({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return <p role={notice.tone === "error" ? "alert" : "status"}
    className={notice.tone === "error" ? "text-sm text-danger" : "text-sm font-medium text-success"}>{notice.text}</p>;
}

function ProfileForm() {
  const { user, refreshUser } = useAuth();
  const { locale } = useTranslation();
  const c = accountSettingsCopy[locale];
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [organization, setOrganization] = useState(user?.organization_name ?? "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    setFullName(user?.full_name ?? "");
    setOrganization(user?.organization_name ?? "");
  }, [user?.full_name, user?.organization_name]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setNotice(null);
    if (!fullName.trim()) { setNotice({ tone: "error", text: c.nameRequired }); return; }
    setBusy(true);
    try {
      await apiPut(`/v1/users/${user.id}`, { full_name: fullName.trim(), organization_name: organization.trim() || null });
      await refreshUser();
      setNotice({ tone: "ok", text: c.saved });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof ApiError && error.status !== 0 && error.status < 500 ? error.message : c.failed });
    } finally {
      setBusy(false);
    }
  }

  return <form noValidate onSubmit={save} className={sectionClass}>
    <h2 className="font-display text-xl font-semibold">{c.profileTitle}</h2>
    <p className="text-sm text-ink-400">{c.profileHint}</p>
    <label className={labelClass}><span>{c.fullName}</span>
      <Input value={fullName} onChange={e => { setFullName(e.target.value); setNotice(null); }} maxLength={NAME_MAX} autoComplete="name" required
        aria-invalid={notice?.tone === "error" && !fullName.trim() ? true : undefined} />
    </label>
    <label className={labelClass}><span>{c.organization}</span>
      <Input value={organization} onChange={e => { setOrganization(e.target.value); setNotice(null); }} maxLength={NAME_MAX} autoComplete="organization" />
    </label>
    <NoticeLine notice={notice} />
    <Button type="submit" disabled={busy}>{busy ? c.saving : c.save}</Button>
  </form>;
}

function PasswordForm() {
  const { user, replaceToken } = useAuth();
  const { locale } = useTranslation();
  const c = accountSettingsCopy[locale];
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const current = String(data.get("current_password") ?? "");
    const next = String(data.get("new_password") ?? "");
    const repeat = String(data.get("confirm_password") ?? "");
    setNotice(null);
    if (!current || !next) { setNotice({ tone: "error", text: c.passwordRequired }); return; }
    if (next.length < PASSWORD_MIN) { setNotice({ tone: "error", text: c.passwordShort }); return; }
    if (next !== repeat) { setNotice({ tone: "error", text: c.passwordMismatch }); return; }
    setBusy(true);
    try {
      const reply = await apiPost<{ access_token: string }>("/v1/auth/password", { current_password: current, new_password: next });
      replaceToken(reply.access_token);
      form.reset();
      setNotice({ tone: "ok", text: c.passwordChanged });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof ApiError && error.status === 400 ? error.message : c.failed });
    } finally {
      setBusy(false);
    }
  }

  return <form noValidate onSubmit={change} className={sectionClass}>
    <h2 className="font-display text-xl font-semibold">{c.passwordTitle}</h2>
    <p className="text-sm text-ink-400">{c.passwordHint}</p>
    {/* Lets password managers attach the new password to the right account. */}
    <input type="email" name="username" autoComplete="username" value={user?.email ?? ""} readOnly hidden />
    <label className={labelClass}><span>{c.currentPassword}</span>
      <Input type="password" name="current_password" autoComplete="current-password" maxLength={PASSWORD_MAX} required />
    </label>
    <label className={labelClass}><span>{c.newPassword}</span>
      <Input type="password" name="new_password" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} required />
    </label>
    <label className={labelClass}><span>{c.confirmPassword}</span>
      <Input type="password" name="confirm_password" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} required />
    </label>
    <NoticeLine notice={notice} />
    <div className="flex flex-wrap items-center gap-4">
      <Button type="submit" disabled={busy}>{busy ? c.changingPassword : c.changePassword}</Button>
      <Link className="text-sm text-signal-600 underline" href={`/account-access?action=reset&lang=${locale}`}>{c.forgot}</Link>
    </div>
  </form>;
}

export default function AccountPage() {
  const { user } = useAuth();
  const { locale } = useTranslation();
  const c = accountSettingsCopy[locale];
  if (!user) return null;
  return <div className="mx-auto max-w-3xl space-y-6">
    <div>
      <h1 className="font-display text-3xl font-semibold">{c.title}</h1>
      <p className="mt-1 text-sm text-ink-400">{c.intro}</p>
    </div>
    <ProfileForm />
    <section className={sectionClass}>
      <h2 className="font-display text-xl font-semibold">{c.emailTitle}</h2>
      <p className="break-words text-sm text-ink-400">{fill(c.emailHint, { email: user.email })}</p>
      <EmailConfirmation variant="panel" />
    </section>
    <PasswordForm />
    <DataRightsPanel />
  </div>;
}
