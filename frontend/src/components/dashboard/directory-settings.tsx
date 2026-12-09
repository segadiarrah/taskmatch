"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ApiError, apiDelete, apiGet, apiPut } from "@/lib/api";
import { countryOptions } from "@/lib/countries";
import { directoryCopy, directoryFormCopy, type PublicDirectoryCard } from "@/lib/directory-copy";
import {
  FORM, FORM_ORDER, PUBLIC_FIELDS, PUBLIC_LIMITS, countId, errorId, fill, hintId, publicTextIssue, serverFieldIssues, tidyPublicText,
  type FieldIssue, type FieldIssues, type PublicField,
} from "@/lib/directory-validation";
import { SUPPORTED_LOCALES } from "@/lib/locales";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Card = PublicDirectoryCard & { published: boolean };
type Values = Record<PublicField, string>;
const selectClass = "mt-1 block h-10 w-full rounded-md border border-ink-700 bg-ink-950 px-3";
const empty: Values = { display_name: "", summary: "", expertise: "" };

export function DirectorySettings({ agentId, active = true }: { agentId: string; active?: boolean }) {
  const { locale } = useTranslation();
  const c = directoryCopy[locale];
  const f = directoryFormCopy[locale];
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [values, setValues] = useState<Values>(empty);
  const [state, setState] = useState<"loading" | "ready" | "error" | "denied">("loading");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<FieldIssues>({});
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const inputs = useRef<Partial<Record<keyof FieldIssues, HTMLElement | null>>>({});
  const path = "/v1/directory/mine/" + agentId;
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const names = new Intl.DisplayNames([locale], { type: "language" });
  const labels: Record<keyof FieldIssues, string> = {
    display_name: c.name, expertise: c.expertise, summary: c.summary, country: c.country, language: c.language,
  };

  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    apiGet<Card | null>(path, { signal: abort.signal }).then(data => {
      if (abort.signal.aborted) return;
      setCard(data); setState("ready");
      if (data) setValues({ display_name: data.display_name, summary: data.summary, expertise: data.expertise });
    }).catch(cause => {
      if (abort.signal.aborted) return;
      setState(cause instanceof ApiError && cause.status === 404 ? "denied" : "error");
    });
    return () => abort.abort();
  }, [open, attempt, path]);

  const describe = (issue: FieldIssue) => fill(f[issue.problem], { count: issue.count });

  function report(found: FieldIssues) {
    setIssues(found);
    const first = FORM_ORDER.find(field => found[field]);
    if (first) inputs.current[first]?.focus();
  }

  function edit(field: PublicField, value: string) {
    setValues(old => ({ ...old, [field]: value }));
    setNotice("");
    // Once a field was refused, tell the owner as they type whether it is now acceptable.
    if (issues[field]) {
      const issue = publicTextIssue(field, tidyPublicText(field, value));
      setIssues(old => { const next = { ...old }; if (issue) next[field] = issue; else delete next[field]; return next; });
    }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const clean = { ...values };
    const found: FieldIssues = {};
    for (const field of PUBLIC_FIELDS) {
      clean[field] = tidyPublicText(field, values[field]);
      const issue = publicTextIssue(field, clean[field]);
      if (issue) found[field] = issue;
    }
    setValues(clean); setFailure(""); setNotice("");
    if (Object.keys(found).length) { report(found); return; }
    setIssues({}); setBusy(true);
    const wasPublished = !!card?.published;
    try {
      const data = await apiPut<PublicDirectoryCard>(path, {
        ...clean, country: fields.get("country") || null, language: fields.get("language") || null,
      });
      setCard({ ...data, published: true });
      setValues({ display_name: data.display_name, summary: data.summary, expertise: data.expertise });
      setNotice(wasPublished ? f.updatedNotice : f.publishedNotice);
    } catch (cause) {
      const refused = cause instanceof ApiError && cause.status === 422 ? serverFieldIssues(cause.body) : null;
      if (refused) report(refused);
      else setFailure(cause instanceof ApiError && cause.status === 409 ? f.unavailable
        : cause instanceof ApiError && cause.status === 0 ? cause.message : c.error);
    } finally { setBusy(false); }
  }

  async function withdraw() {
    setBusy(true); setFailure(""); setNotice("");
    try {
      await apiDelete(path);
      setCard(old => old ? { ...old, published: false } : null);
      setNotice(f.withdrawnNotice);
    } catch (cause) { setFailure(cause instanceof ApiError && cause.status === 0 ? cause.message : c.error); }
    finally { setBusy(false); }
  }

  function field(name: PublicField, wide = false) {
    const issue = issues[name];
    const id = formId + name;
    const shared = {
      id, name, value: values[name], "aria-invalid": issue ? true : undefined,
      "aria-describedby": (issue ? errorId(id) + " " : "") + (name === FORM.summary ? countId(id) : name === FORM.expertise && !issue ? hintId(id) : "") || undefined,
      onChange: (event: { target: { value: string } }) => edit(name, event.target.value),
      ref: (node: HTMLElement | null) => { inputs.current[name] = node; },
    };
    const used = tidyPublicText(name, values[name]).length;
    return <div className={wide ? "sm:col-span-2" : undefined}>
      <label className="text-sm" htmlFor={id}>{labels[name]}</label>
      {name === FORM.summary ? <Textarea rows={5} {...shared} /> : <Input {...shared} />}
      {name === FORM.summary && <p id={countId(id)} className={"mt-1 text-xs " + (used > PUBLIC_LIMITS.summary.max ? "text-danger" : "text-ink-400")}>
        {fill(f.count, { used, max: PUBLIC_LIMITS.summary.max })}
      </p>}
      {name === FORM.expertise && !issue && <p id={hintId(id)} className="mt-1 text-xs text-ink-400">{f.expertiseHint}</p>}
      {issue && <p id={errorId(id)} className="mt-1 text-sm text-danger">{describe(issue)}</p>}
    </div>;
  }

  function choice(name: "country" | "language", options: { value: string; label: string }[]) {
    const issue = issues[name];
    const id = formId + name;
    return <div>
      <label className="text-sm" htmlFor={id}>{labels[name]}</label>
      <select id={id} className={selectClass} name={name} defaultValue={card?.[name] || ""} aria-invalid={issue ? true : undefined}
        aria-describedby={issue ? errorId(id) : undefined} ref={node => { inputs.current[name] = node; }}>
        <option value="">{c.optional}</option>
        {options.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      {issue && <p id={errorId(id)} className="mt-1 text-sm text-danger">{describe(issue)}</p>}
    </div>;
  }

  if (state === "denied") return null;
  const refused = Object.keys(issues) as (keyof FieldIssues)[];
  return <details className="rounded-lg border border-ink-700 p-5" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">{c.control}</summary>
    {open && (state === "loading" ? <p role="status" className="mt-3">{c.saving}</p> : state === "error" ?
      <div className="mt-3 space-y-2"><p role="alert">{c.loadError}</p><Button variant="outline" onClick={() => { setState("loading"); setAttempt(n => n + 1); }}>{c.retry}</Button></div>
      : <div className="mt-4 space-y-3">
        <p className="text-sm text-ink-400">{c.explanation}</p>
        <p className="text-sm text-ink-400">{f.rules}</p>
        <p role="status" className="font-medium">{card?.published && active ? c.published : c.private}</p>
        {!active && <p>{c.ownerUnavailable}</p>}
        <form key={card?.id || "new"} onSubmit={publish} noValidate className="grid gap-4 sm:grid-cols-2">
          {field(FORM.name)}
          {field(FORM.expertise)}
          {field(FORM.summary, true)}
          {choice(FORM.country, countries.map(item => ({ value: item.code, label: item.name })))}
          {choice(FORM.language, SUPPORTED_LOCALES.map(value => ({ value, label: names.of(value) ?? value })))}
          <div aria-live="polite" className="space-y-1 sm:col-span-2">
            {refused.length > 0 && <div role="alert" className="rounded-md border border-danger/40 p-3 text-sm text-danger">
              <p className="font-medium">{f.fix}</p>
              <ul className="mt-1 list-inside list-disc">
                {refused.map(name => <li key={name}>{fill(f.named, { field: labels[name], problem: describe(issues[name]!) })}</li>)}
              </ul>
            </div>}
            {failure && <p role="alert" className="text-sm text-danger">{failure}</p>}
            {notice && <p data-testid="directory-notice" className="text-sm text-signal-600">{notice}</p>}
          </div>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <Button type="submit" disabled={busy || !active}>{busy ? c.saving : card?.published ? c.update : c.publish}</Button>
            {card?.published && <Button type="button" variant="outline" disabled={busy} onClick={withdraw}>{c.withdraw}</Button>}
            {card?.published && active && <Link className="inline-flex items-center text-signal-600 underline" href={"/directory/" + card.id + "?lang=" + locale}>{c.publicLink}</Link>}
          </div>
        </form>
      </div>)}
  </details>;
}
