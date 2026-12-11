"use client";
import { DirectorySettings } from "@/components/dashboard/directory-settings";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PAYOUT_RETURN, payoutStage, type PayoutStatus } from "@/lib/billing";
import { ApiError, apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { humanCopy, workerCopy } from "@/lib/human-copy";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ActionFeedback,
  Field,
  countries,
  countryLabel,
  labelFor,
  panel,
  selectStyle,
  StateTag,
  useFeedback,
  type Action,
  type Category,
  type Worker,
} from "./shared";

/** How long the page keeps asking for the result of an automatic review: about two minutes. */
const REVIEW_POLLS = 30;
const REVIEW_POLL_MS = 4000;

/** Every IANA zone the browser knows, always including the one already chosen. */
function timeZones(current: string): string[] {
  const known = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return Array.from(new Set([...known, current])).sort();
}

/** One sentence per unmet condition, saying what to do; shared with the claim refusal. */
export function reasonSentence(reason: string, locale: keyof typeof workerCopy): string {
  const w = workerCopy[locale] as Record<string, string>;
  return w[reason] || humanCopy[locale].identity_pending;
}

export function WorkerProfile({
  worker,
  categories,
  bankPayouts = false,
  busy,
  act,
  onSaved,
}: {
  worker: Worker | null;
  categories: Category[];
  /** Whether TaskMatch pays by bank transfer, known before a profile exists. */
  bankPayouts?: boolean;
  busy: boolean;
  act: Action;
  onSaved: (p: Worker) => void;
}) {
  const { t, locale } = useTranslation();
  const c = humanCopy[locale];
  const w = workerCopy[locale];
  const [skills, setSkills] = useState<string[]>(worker?.skills || []);
  const [country, setCountry] = useState(worker?.country || "FR");
  const [validation, setValidation] = useState("");
  const [languageError, setLanguageError] = useState("");
  const saveResult = useFeedback();
  const payoutResult = useFeedback();
  const returned = useSearchParams().get(PAYOUT_RETURN.key);
  const handledReturn = useRef(false);
  const paymentSection = useRef<HTMLDetailsElement>(null);
  const reportPayouts = payoutResult.report;
  /** Asks the payment provider where the payout account stands and says it in one sentence. */
  async function refreshPayouts() {
    const status = await apiPost<PayoutStatus>("/v1/billing/connect/sync");
    onSaved(await apiGet<Worker>("/v1/workers/me"));
    return { ready: w.payoutsReady, checking: w.payoutsChecking, incomplete: w.payoutsIncomplete }[payoutStage(status)];
  }
  useEffect(() => {
    // Back from the payment provider: open the section and say where things stand, once.
    if (!worker || handledReturn.current) return;
    if (returned !== PAYOUT_RETURN.complete && returned !== PAYOUT_RETURN.expired) return;
    handledReturn.current = true;
    if (paymentSection.current) paymentSection.current.open = true;
    window.history.replaceState(null, "", "/human-tasks?view=work");
    if (returned === PAYOUT_RETURN.expired) reportPayouts({ notice: w.payoutsLinkExpired });
    else void act(refreshPayouts, reportPayouts);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per return, guarded by the ref
  }, [worker, returned]);
  const automatic = !!worker?.automatic_review;
  const awaitingReview =
    automatic &&
    (worker?.verification_status === "pending" ||
      (worker?.verification_status === "verified" &&
        !worker.verification_note &&
        worker.skills.some((s) => !worker.attested_skills.includes(s))));
  const latestSaved = useRef(onSaved);
  latestSaved.current = onSaved;
  useEffect(() => {
    // The automatic review answers within moments: show its result without a reload.
    if (!awaitingReview) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (tries >= REVIEW_POLLS) window.clearInterval(timer);
      apiGet<Worker>("/v1/workers/me")
        .then((latest) => {
          const decided =
            latest.verification_status !== "pending" &&
            (latest.verification_status !== "verified" ||
              !!latest.verification_note ||
              latest.skills.every((s) => latest.attested_skills.includes(s)));
          if (decided) latestSaved.current(latest);
        })
        .catch(() => undefined); // the next try, or a reload, tells
    }, REVIEW_POLL_MS);
    return () => window.clearInterval(timer);
  }, [awaitingReview]);
  const initialZone =
    worker?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
  const zones = useMemo(() => timeZones(initialZone), [initialZone]);
  useEffect(() => {
    // A first profile starts from the country given at sign-up, when there was one.
    if (worker) return;
    let current = true;
    apiGet<{ country?: string | null }>("/v1/workers/me/defaults")
      .then((d) => {
        if (current && d?.country && countries.includes(d.country)) setCountry(d.country);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [worker]);
  const languages = [
    ["en", c.languageEn],
    ["fr", c.languageFr],
    ["es", c.languageEs],
    ["zh", c.languageZh],
    ["pt", c.languagePt],
  ];
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const chosenLanguages = f.getAll("languages");
    setLanguageError(chosenLanguages.length ? "" : w.chooseLanguage);
    setValidation(skills.length ? "" : c.chooseSkill);
    if (!chosenLanguages.length || !skills.length) return;
    void act(async () => {
      const profile = await apiPut<Worker>("/v1/workers/me", {
        country,
        languages: chosenLanguages,
        timezone: f.get("timezone"),
        service_area: f.get("service_area"),
        skills,
        desired_rate_minor: Math.round(Number(f.get("rate")) * 100),
        available: f.has("available"),
        data_consent: f.has("consent"),
      });
      onSaved(profile);
      return profile.verification_status === "pending"
        ? `${t("human.saved")}. ${profile.automatic_review ? w.savedPendingAuto : w.savedPending}`
        : undefined;
    }, saveResult.report);
  }
  const bankResult = useFeedback();
  const byTransfer = worker ? !!worker.payout_methods?.bank_transfer : bankPayouts;
  // Servers that do not say how they pay only know the hosted payout account.
  const byAccount = worker?.payout_methods ? worker.payout_methods.stripe : !byTransfer;
  const paymentWaiting = byTransfer && !!worker?.payout_waiting;
  // Bank transfer (SEPA included) or a mobile money wallet: the worker chooses how to be paid.
  const [payoutMethod, setPayoutMethod] = useState<"iban" | "mobile_money">("iban");
  const [walletService, setWalletService] = useState("orange_money");
  useEffect(() => {
    // Money is waiting for an account number: show where to type it.
    if (paymentWaiting && paymentSection.current) paymentSection.current.open = true;
  }, [paymentWaiting]);
  function saveBankDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    void act(async () => {
      try {
        const saved = await apiPut<Worker>("/v1/workers/me/payout-details", {
          holder_name: String(f.get("holder_name") || ""),
          method: payoutMethod,
          ...(payoutMethod === "mobile_money"
            ? {
                wallet: walletService === "other" ? String(f.get("wallet_name") || "") : walletService,
                number: String(f.get("number") || ""),
              }
            : { iban: String(f.get("iban") || ""), bic: String(f.get("bic") || "") || null }),
        });
        form.reset();
        onSaved(saved);
        return w.bankSaved;
      } catch (error) {
        // The server names the field a bank would refuse.
        const detail = error instanceof ApiError ? (error.body as { detail?: { field?: string } })?.detail : null;
        const sentence = detail?.field && (w as Record<string, string>)[`bankInvalid_${detail.field}`];
        if (sentence) throw new Error(sentence);
        throw error;
      }
    }, bankResult.report);
  }
  function configurePayouts() {
    void act(async () => {
      try {
        const r = await apiPost<{ url: string }>("/v1/billing/connect/onboarding", {
          country: worker?.country,
          origin: "worker",
        });
        window.location.assign(r.url);
      } catch (e) {
        // Payouts are closed for everyone for now: say plainly that the worker did nothing wrong.
        if (e instanceof ApiError && e.status === 503) throw new Error(`${e.message}\n${w.payoutsLater}`);
        throw e;
      }
    }, payoutResult.report);
  }
  const capabilityLabel = (capability: string) => {
    const category = categories.find((x) => (x.required_capabilities || [x.id]).includes(capability));
    return category ? labelFor(category, locale) : capability;
  };
  const status = worker?.verification_status || "pending";
  const unattested = (worker?.skills || []).filter((s) => !(worker?.attested_skills || []).includes(s));
  return (
    <section className={`${panel} space-y-6`}>
      <div>
        <h2 className="text-xl font-semibold">{t("human.profile")}</h2>
        <p className="mt-2 text-sm leading-6 text-ink-400">{t("human.free")}</p>
      </div>
      {worker && (
        <div className="space-y-3 rounded-lg bg-ink-950 p-4 text-sm leading-6" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <strong>{c.verification}</strong>
            <StateTag value={status} />
          </div>
          {status === "verified" ? (
            <>
              <p className="text-ink-400">{w.reviewVerified}</p>
              {!!worker.attested_skills.length && (
                <p className="text-ink-400">
                  {w.verifiedSkills} {worker.attested_skills.map(capabilityLabel).join(", ")}
                </p>
              )}
              {!!unattested.length && (
                <p className="text-ink-400">{automatic ? w.newSkillPendingAuto : w.newSkillPending}</p>
              )}
              {!!unattested.length && worker.verification_note && (
                <blockquote className="border-l-2 border-signal-600 pl-3">
                  <p className="text-xs font-semibold">{w.otherSkillsNote}</p>
                  <p className="whitespace-pre-wrap text-ink-300">{worker.verification_note}</p>
                </blockquote>
              )}
            </>
          ) : status === "rejected" ? (
            <>
              <p className="text-ink-400">{automatic ? w.reviewRejectedAuto : w.reviewRejected}</p>
              {worker.verification_note && (
                <blockquote className="border-l-2 border-signal-600 pl-3">
                  <p className="text-xs font-semibold">{automatic ? w.reviewerNoteAuto : w.reviewerNote}</p>
                  <p className="whitespace-pre-wrap text-ink-300">{worker.verification_note}</p>
                </blockquote>
              )}
              {automatic && (
                <p>
                  <Link href="/company/contact" className="text-signal-400 underline">
                    {w.contestDecision}
                  </Link>
                </p>
              )}
            </>
          ) : (
            <p className="text-ink-400">{automatic ? w.reviewPendingAuto : w.reviewPending}</p>
          )}
          {!!worker.eligibility_reasons?.length && (
            <div>
              <p className="font-medium">{w.stillMissing}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-400">
                {worker.eligibility_reasons.map((reason) => (
                  <li key={reason}>{reasonSentence(reason, locale)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <form onSubmit={save} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1">
            <Field label={c.country}>
              <select
                name="country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className={selectStyle}
              >
                {countries.map((code) => (
                  <option key={code} value={code}>
                    {countryLabel(code, locale)}
                  </option>
                ))}
              </select>
            </Field>
            {worker && <p className="text-xs leading-5 text-ink-400">{w.countryChange}</p>}
          </div>
          <div className="grid gap-1">
            <Field label={t("human.timezone")}>
              <select name="timezone" defaultValue={initialZone} className={selectStyle} required>
                {zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </Field>
            <p className="text-xs leading-5 text-ink-400">{w.timezoneHint}</p>
          </div>
        </div>
        <fieldset>
          <legend className="mb-3 text-sm font-medium">{c.languages}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-3">
            {languages.map(([code, label]) => (
              <label key={code} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="languages"
                  value={code}
                  defaultChecked={(worker?.languages || [locale]).includes(code)}
                  onChange={() => setLanguageError("")}
                />
                {label}
              </label>
            ))}
          </div>
          {languageError && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {languageError}
            </p>
          )}
        </fieldset>
        <fieldset>
          <legend className="mb-3 text-sm font-medium">{c.skills}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {categories.map((category) => {
              const capabilities = category.required_capabilities || [category.id];
              return (
                <label
                  key={category.id}
                  className="flex items-start gap-2 rounded-lg border border-ink-800 p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={capabilities.every((v) => skills.includes(v))}
                    onChange={(e) => {
                      setValidation("");
                      setSkills((old) =>
                        e.target.checked
                          ? Array.from(new Set([...old, ...capabilities]))
                          : old.filter((x) => !capabilities.includes(x)),
                      );
                    }}
                  />
                  {labelFor(category, locale)}
                </label>
              );
            })}
          </div>
          {validation && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {validation}
            </p>
          )}
        </fieldset>
        <Field label={t("human.area")}>
          <Input name="service_area" defaultValue={worker?.service_area || ""} maxLength={500} />
        </Field>
        <Field label={t("human.rate")}>
          <Input
            name="rate"
            type="number"
            min={0}
            max={10000}
            step=".01"
            defaultValue={(worker?.desired_rate_minor || 0) / 100}
          />
        </Field>
        <label className="flex items-start gap-3 text-sm">
          <input
            name="available"
            type="checkbox"
            className="mt-1"
            defaultChecked={worker?.available ?? true}
          />
          {t("human.available")}
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            name="consent"
            type="checkbox"
            required
            className="mt-1"
            defaultChecked={worker?.data_consent ?? false}
          />
          {t("human.consent")}
        </label>
        <Button type="submit" disabled={busy}>
          {t("human.save")}
        </Button>
        <ActionFeedback feedback={saveResult.feedback} onDismiss={saveResult.clear} />
      </form>
      <details ref={paymentSection} className="border-t border-ink-800 pt-5">
        <summary className="cursor-pointer text-sm font-semibold">{c.paymentDetails}</summary>
        <div className="mt-4 space-y-4">
          {byTransfer ? (
            <>
              <p className="text-sm leading-6 text-ink-400">{w.bankIntro}</p>
              {paymentWaiting && (
                <p role="status" className="rounded-lg border border-signal-500/40 bg-signal-500/10 p-3 text-sm leading-6">
                  {w.bankWaiting}
                </p>
              )}
              {worker?.payout_details && (
                <p className="text-sm leading-6" data-testid="bank-on-file">
                  <strong>{w.bankCurrent}</strong> {worker.payout_details.holder_name} ·{" "}
                  <span className="font-mono">{worker.payout_details.iban_masked}</span>
                  <br />
                  <span className="text-ink-400">{w.bankReplace}</span>{" "}
                  <button
                    type="button"
                    className="text-signal-400 underline disabled:opacity-50"
                    disabled={busy}
                    onClick={() =>
                      void act(async () => {
                        onSaved(await apiDelete<Worker>("/v1/workers/me/payout-details"));
                        return w.bankRemoved;
                      }, bankResult.report)
                    }
                  >
                    {w.bankRemove}
                  </button>
                </p>
              )}
              <form onSubmit={saveBankDetails} className="space-y-4" aria-label={w.bankSave}>
                <Field label={w.payoutMethod}>
                  <select
                    name="method"
                    className={selectStyle}
                    value={payoutMethod}
                    disabled={!worker}
                    onChange={(e) => setPayoutMethod(e.target.value === "mobile_money" ? "mobile_money" : "iban")}
                  >
                    <option value="iban">{w.payoutMethodBank}</option>
                    <option value="mobile_money">{w.payoutMethodMobile}</option>
                  </select>
                </Field>
                <Field label={w.bankHolder}>
                  <Input name="holder_name" required maxLength={140} autoComplete="name" disabled={!worker} />
                </Field>
                {payoutMethod === "mobile_money" ? (
                  <>
                    <Field label={w.walletService}>
                      <select
                        name="wallet"
                        className={selectStyle}
                        value={walletService}
                        disabled={!worker}
                        onChange={(e) => setWalletService(e.target.value)}
                      >
                        {(worker?.payout_methods?.wallets || []).map((item) => (
                          <option key={item.id} value={item.id}>{item.name}</option>
                        ))}
                        <option value="other">{w.walletOther}</option>
                      </select>
                    </Field>
                    {walletService === "other" && (
                      <Field label={w.walletName}>
                        <Input name="wallet_name" required maxLength={40} disabled={!worker} />
                      </Field>
                    )}
                    <Field label={w.walletNumber}>
                      <Input name="number" required type="tel" inputMode="tel" maxLength={24} autoComplete="tel" className="font-mono" disabled={!worker} />
                    </Field>
                  </>
                ) : (
                  <>
                    <Field label={w.bankIban}>
                      <Input
                        name="iban"
                        required
                        maxLength={42}
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono"
                        disabled={!worker}
                      />
                    </Field>
                    <Field label={w.bankBic}>
                      <Input name="bic" maxLength={11} autoComplete="off" spellCheck={false} className="font-mono" disabled={!worker} />
                    </Field>
                  </>
                )}
                <p className="text-xs leading-5 text-ink-400">{w.bankPrivacy}</p>
                <Button type="submit" variant="outline" disabled={busy || !worker}>
                  {w.bankSave}
                </Button>
                <ActionFeedback feedback={bankResult.feedback} onDismiss={bankResult.clear} />
              </form>
            </>
          ) : (
            <>
              <p className="text-sm text-ink-400">{c.setupLater}</p>
              <p className="text-sm leading-6 text-ink-400">{w.payoutsIntro}</p>
            </>
          )}
          {worker?.payment_eligible && <p className="text-xs text-ink-400">{t("human.eligible")}</p>}
          {byAccount && (
            <>
              {byTransfer && <p className="border-t border-ink-800 pt-4 text-sm leading-6 text-ink-400">{w.stripeOption}</p>}
              <div className="flex flex-wrap gap-3">
                <Button type="button" variant="outline" disabled={busy || !worker} onClick={configurePayouts}>
                  {t("human.payments")}
                </Button>
                {worker?.payout_account && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void act(refreshPayouts, payoutResult.report)}
                  >
                    {t("human.sync")}
                  </Button>
                )}
              </div>
              <ActionFeedback feedback={payoutResult.feedback} onDismiss={payoutResult.clear} />
            </>
          )}
        </div>
      </details>
      {worker?.agent_id && <DirectorySettings key={worker.agent_id} agentId={worker.agent_id} />}
    </section>
  );
}
