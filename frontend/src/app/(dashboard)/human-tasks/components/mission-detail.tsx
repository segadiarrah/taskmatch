"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiGet, apiPost } from "@/lib/api";
import { humanCopy, workerCopy } from "@/lib/human-copy";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  ActionFeedback,
  Field,
  LoadError,
  money,
  panel,
  requirement,
  safeError,
  StateTag,
  useFeedback,
  type Action,
  type Mission,
} from "./shared";
import { EvidenceField, EvidenceValue } from "./evidence-field";
import { WorkflowTools, FundingActions } from "./workflow-tools";
interface Submission {
  id: string;
  summary: string;
  output_json: Record<string, unknown>;
  status: string;
}
interface Review {
  id: string;
  submission_id: string;
  decision: string;
  notes?: string | null;
}
export function MissionDetail({
  id,
  role,
  busy,
  act,
  refresh,
  onChanged,
  onClose,
}: {
  id: string;
  role: string;
  busy: boolean;
  act: Action;
  refresh: number;
  onChanged: () => void;
  onClose: () => void;
}) {
  const { t, locale } = useTranslation();
  const c = humanCopy[locale];
  const w = workerCopy[locale];
  const [task, setTask] = useState<Mission | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [confirmOverrule, setConfirmOverrule] = useState(false);
  // Each action shows its outcome beside its own button, not at the top of the page.
  const tools = useFeedback();
  const publishResult = useFeedback();
  const submitResult = useFeedback();
  const reviewResult = useFeedback();
  const acceptResult = useFeedback();
  const missionAct: Action = (action, report) => act(action, report ?? tools.report);
  const shownId = useRef<string | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  useEffect(() => {
    let current = true;
    setError("");
    setTask(null);
    Promise.all([
      apiGet<Mission>(`/v1/human-tasks/${id}`),
      apiGet<Submission[]>(`/v1/tasks/${id}/submissions`),
      // The client's comments tell the worker what to change; the mission stays usable without them.
      apiGet<Review[]>(`/v1/tasks/${id}/reviews`).catch(() => [] as Review[]),
    ])
      .then(([mission, subs, notes]) => {
        if (current) {
          setTask(mission);
          setSubmissions(subs);
          setReviews(notes);
        }
      })
      .catch((e) => {
        if (current) setError(safeError(e, c.error));
      });
    return () => {
      current = false;
    };
  }, [id, refresh, version, c.error]);
  const checking = task?.policy_status === "pending" && task.publication_review === "automatic";
  useEffect(() => {
    // The automatic check answers within moments: show the mission as payable without a reload.
    if (!checking) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (tries >= 30) window.clearInterval(timer);
      apiGet<Mission>(`/v1/human-tasks/${id}`)
        .then((latest) => {
          if (latest.policy_status === "pending" && latest.publication_review === "automatic") return;
          window.clearInterval(timer);
          setVersion((x) => x + 1);
          onChanged();
        })
        .catch(() => undefined); // the next try, or a reload, tells
    }, 4000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onChanged is recreated on every render of the page
  }, [checking, id]);
  if (error)
    return (
      <section className={panel}>
        <LoadError error={error} retry={() => setVersion((x) => x + 1)} />
        <Button variant="ghost" onClick={onClose}>
          {c.previous}
        </Button>
      </section>
    );
  if (!task) return <section className={panel}>{t("human.loading")}</section>;
  const worker = task.worker_amount_minor != null;
  const lastRework = task.rework_requests_left === 1;
  return (
    <section
      ref={(node) => {
        // Opened from a list further down: bring the mission into view once.
        if (node && shownId.current !== id) {
          shownId.current = id;
          node.scrollIntoView?.({ block: "start", behavior: "smooth" });
        }
      }}
      className={`${panel} space-y-6`}
      aria-label={task.title}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">{task.title}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <StateTag
              value={task.policy_status === "pending" ? "pending" : task.status}
            />
            <span className="text-xs text-ink-400">
              {task.expected_duration} {t("human.duration")} ·{" "}
              {worker ? (
                <>
                  {w.workerPay} <strong>{money(task.worker_amount_minor ?? 0, "EUR", locale)}</strong>
                </>
              ) : (
                money(task.budget.amount_minor, "EUR", locale)
              )}
            </span>
          </div>
        </div>
        <Button variant="ghost" onClick={onClose}>
          {c.previous}
        </Button>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">{t("human.objective")}</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink-400">
            {task.objective}
          </p>
          <h3 className="mt-5 text-sm font-semibold">
            {t("human.instructions")}
          </h3>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink-400">
            {task.instructions}
          </p>
        </div>
        <div className="space-y-4 rounded-lg bg-ink-950 p-5 text-sm">
          <p>
            <strong>{t("human.deadline")}</strong>
            <br />
            {new Date(task.deadline).toLocaleString(locale)}
          </p>
          {task.location && (
            <p>
              <strong>{c.address}</strong>
              <br />
              {[
                task.location.address,
                task.location.city,
                task.location.country,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
          <div>
            <strong>{c.evidence}</strong>
            <ul className="mt-2 space-y-1 text-ink-400">
              {task.evidence_requirements.map((key) => (
                <li key={key}>{requirement(key, locale)}</li>
              ))}
            </ul>
          </div>
          <div>
            <strong>{c.permissions}</strong>
            <ul className="mt-2 space-y-1 text-ink-400">
              {task.authorizations.map((key) => (
                <li key={key}>{requirement(key, locale)}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {task.policy_status === "pending" && (
        <p className="text-sm text-ink-400" aria-live="polite">
          {role === "admin" || !task.publication_review || task.publication_review === "manual"
            ? c.pendingReview
            : task.publication_review === "held"
              ? w.missionReviewHeld
              : w.missionReviewAuto}
        </p>
      )}
      {worker && task.status === "cancelled" && submissions.some((x) => x.status === "rejected") && (
        <p className="rounded-lg bg-ink-950 p-4 text-sm leading-6 text-ink-400">{w.cancelledAfterRework}</p>
      )}
      {(task.actions?.can_edit_plan || task.actions?.can_amend) && <WorkflowTools task={task} busy={busy} act={missionAct} onChanged={onChanged}/>}
      {task.actions?.can_fund && <FundingActions task={task} busy={busy} act={missionAct} onChanged={onChanged}/>}
      <ActionFeedback feedback={tools.feedback} onDismiss={tools.clear} />
      {role === "admin" && task.policy_status === "pending" && (
        <form
          className="grid gap-4 border-t border-ink-800 pt-5"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void act(async () => {
              await apiPost(`/v1/human-tasks/${id}/publish`, {
                authorizations_verified: true,
                qualifications_verified: true,
                notes: f.get("notes"),
              });
              onChanged();
            }, publishResult.report);
          }}
        >
          <h3 className="font-semibold">{t("human.review")}</h3>
          {task.review_hold && (
            <div role="note" className="rounded-lg bg-ink-950 p-4 text-sm leading-6">
              <p className="font-medium">{w.holdReason}</p>
              <p className="whitespace-pre-wrap text-ink-300">{task.review_hold.reason}</p>
              {!!task.review_hold.concerns.length && (
                <p className="font-mono text-xs text-ink-400">{task.review_hold.concerns.join(", ")}</p>
              )}
            </div>
          )}
          <Field label={t("human.notes")}>
            <Textarea name="notes" required minLength={5} maxLength={2000} />
          </Field>
          <label className="flex items-start gap-3 text-sm">
            <input className="mt-1" type="checkbox" required />
            {t("human.checked")}
          </label>
          <Button className="justify-self-start" disabled={busy}>
            {t("human.publish")}
          </Button>
          <ActionFeedback feedback={publishResult.feedback} onDismiss={publishResult.clear} />
        </form>
      )}
      {task.actions?.can_submit && (
        <form
          className="grid gap-4 border-t border-ink-800 pt-5"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void act(async () => {
              await apiPost(`/v1/human-tasks/${id}/result`, {
                summary: f.get("summary"),
                evidence,
              });
              setEvidence({});
              onChanged();
            }, submitResult.report);
          }}
        >
          <Field label={t("human.summary")}>
            <Textarea name="summary" required minLength={5} maxLength={4000} />
          </Field>
          {task.evidence_requirements.map((key) => (
            <EvidenceField key={key} taskId={id} label={requirement(key, locale)}
              value={evidence[key] || ""} busy={busy}
              onChange={value => setEvidence(old => ({...old, [key]: value}))}/>
          ))}
          <Button className="justify-self-start" disabled={busy}>
            {t("human.submit")}
          </Button>
          <ActionFeedback feedback={submitResult.feedback} onDismiss={submitResult.clear} />
        </form>
      )}
      {task.actions?.can_withdraw && (
        <div className="space-y-3 border-t border-ink-800 pt-5">
          <p className="text-xs leading-5 text-ink-400">{w.withdrawNote}</p>
          {confirmWithdraw ? (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void act(async () => {
                    await apiPost(`/v1/human-tasks/${id}/withdraw`);
                    setConfirmWithdraw(false);
                    onChanged();
                    onClose();
                    return w.withdrawn;
                  })
                }
              >
                {w.withdrawConfirm}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setConfirmWithdraw(false)}>
                {c.previous}
              </Button>
            </div>
          ) : (
            <Button variant="outline" disabled={busy} onClick={() => setConfirmWithdraw(true)}>
              {w.withdraw}
            </Button>
          )}
        </div>
      )}
      {submissions.map((s) => (
        <article className="space-y-4 border-t border-ink-800 pt-5" key={s.id}>
          <div className="flex flex-wrap justify-between gap-3">
            <h3 className="font-semibold">{s.summary}</h3>
            <StateTag value={s.status} kind="submission" />
          </div>
          {reviews
            .filter((r) => r.submission_id === s.id && r.notes)
            .map((r) => (
              <blockquote key={r.id} className="border-l-2 border-signal-600 pl-3 text-sm">
                <p className="text-xs font-semibold">{w.clientComment}</p>
                <p className="whitespace-pre-wrap text-ink-400">{r.notes}</p>
              </blockquote>
            ))}
          {Object.entries(s.output_json).map(([key, value]) => (
            <div key={key}>
              <p className="text-sm font-medium">{requirement(key, locale)}</p>
              <EvidenceValue taskId={id} value={typeof value === "string" ? value : JSON.stringify(value)}/>
            </div>
          ))}
          {task.actions?.can_review &&
            ["submitted", "under_review"].includes(s.status) && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const decision =
                    (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                      "value",
                    ) || "rework_requested";
                  void act(async () => {
                    await apiPost(`/v1/submissions/${s.id}/reviews`, {
                      submission_id: s.id,
                      decision,
                      notes: f.get("notes") || null,
                    });
                    onChanged();
                  }, reviewResult.report);
                }}
              >
                <p className="text-xs text-ink-400">
                  {t("human.reviewNotice")}
                </p>
                {lastRework && (
                  <p role="note" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-800">
                    {w.lastRework}
                  </p>
                )}
                <Field label={c.reviewComment}>
                  <Textarea name="notes" maxLength={4096} />
                </Field>
                <div className="flex flex-wrap gap-3">
                  <Button value="approved" disabled={busy}>
                    {t("human.approve")}
                  </Button>
                  <Button
                    variant="outline"
                    value="rework_requested"
                    disabled={busy}
                  >
                    {lastRework ? w.closeMission : t("human.rework")}
                  </Button>
                </div>
                <ActionFeedback feedback={reviewResult.feedback} onDismiss={reviewResult.clear} />
              </form>
            )}
        </article>
      ))}
      {task.actions?.can_overrule && submissions.some((s) => s.status === "rejected") && (
        // The client's last refusal closed the mission; the operator's team can still decide for the worker.
        <div className="space-y-3 border-t border-ink-800 pt-5" data-testid="overrule">
          <p className="text-sm leading-6 text-ink-400">{w.overruleNote}</p>
          {confirmOverrule ? (
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={busy}
                onClick={() =>
                  void act(async () => {
                    const refused = submissions.find((s) => s.status === "rejected");
                    if (!refused) return;
                    await apiPost(`/v1/submissions/${refused.id}/reviews`, {
                      submission_id: refused.id,
                      decision: "approved",
                      notes: null,
                    });
                    setConfirmOverrule(false);
                    onChanged();
                    return w.overruled;
                  }, reviewResult.report)
                }
              >
                {w.overruleConfirm}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setConfirmOverrule(false)}>
                {c.previous}
              </Button>
            </div>
          ) : (
            <Button variant="outline" disabled={busy} onClick={() => setConfirmOverrule(true)}>
              {w.overrule}
            </Button>
          )}
          <ActionFeedback feedback={reviewResult.feedback} onDismiss={reviewResult.clear} />
        </div>
      )}
      {role !== "admin" && submissions.length > 0 && (
        // Delivered work can be disagreed on: both sides are told who decides.
        <p className="border-t border-ink-800 pt-4 text-xs leading-5 text-ink-400" data-testid="dispute-note">
          {w.disputeNote}{" "}
          <Link href="/company/contact" className="text-signal-400 underline">
            {w.disputeLink}
          </Link>
        </p>
      )}
      {task.actions?.can_accept && (
        <Button
          disabled={busy}
          onClick={() =>
            void act(async () => {
              await apiPost(`/v1/jobs/${task.parent_job_id}/accept`);
              onChanged();
            }, acceptResult.report)
          }
        >
          {role === "admin" ? w.acceptForClient : t("human.accept")}
        </Button>
      )}
      <ActionFeedback feedback={acceptResult.feedback} onDismiss={acceptResult.clear} />
    </section>
  );
}
