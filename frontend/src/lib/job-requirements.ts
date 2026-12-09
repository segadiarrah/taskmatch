/**
 * Requirement vocabulary accepted by the jobs API.
 *
 * These are wire values, not display copy: the strings travel to the backend
 * and must match it exactly, so they are never translated. What the user reads
 * is looked up per value under `client.new.reqType.*` and `client.new.priority.*`
 * in the dictionaries.
 *
 * They live here rather than in the page for that reason — a page file is
 * scanned for untranslated copy, and an API constant sitting among labels
 * invites someone to "fix" it into French.
 */

export const REQUIREMENT_TYPES = [
  "skill",
  "experience",
  "certification",
  "tool",
  "language",
  "other",
] as const;

export type RequirementType = (typeof REQUIREMENT_TYPES)[number];

export const PRIORITIES = ["low", "medium", "high", "critical"] as const;

export type Priority = (typeof PRIORITIES)[number];

/**
 * Ordered stages of a project as the client follows them, for the progress
 * bar. Wire values (labels come from `formatStatus`); the order matters.
 */
export const JOB_LIFECYCLE: readonly string[] = [
  "draft",
  "submitted",
  "quoted",
  "in_progress",
  "client_review",
  "completed",
];

/** Backend statuses folded into the stage the client sees them as. */
const LIFECYCLE_STAGE: Record<string, string> = {
  formatted: "submitted",
  decomposed: "submitted",
  quote_rejected: "quoted",
  bidding: "in_progress",
  under_review: "in_progress",
};

/** The progress-bar stage of a job status, or null when it has none (cancelled, unknown). */
export function jobProgressStage(status: string): string | null {
  const stage = LIFECYCLE_STAGE[status] ?? status;
  return JOB_LIFECYCLE.includes(stage) ? stage : null;
}

/** Percentage shown for a status: each reached stage fills an equal share. */
export function jobProgressPercent(status: string): number {
  const stage = jobProgressStage(status);
  if (stage === null) return 0;
  return Math.round(((JOB_LIFECYCLE.indexOf(stage) + 1) / JOB_LIFECYCLE.length) * 100);
}

/**
 * Status filters of the project list. Each option sends the backend statuses
 * it stands for (comma-separated); labels live under `client.jobs.status.*`.
 */
export const JOB_STATUS_FILTERS: readonly { key: string; statuses: string }[] = [
  { key: "draft", statuses: "draft" },
  { key: "planning", statuses: "submitted,formatted,decomposed" },
  { key: "quoted", statuses: "quoted,quote_rejected" },
  { key: "in_progress", statuses: "bidding,in_progress,under_review" },
  { key: "client_review", statuses: "client_review" },
  { key: "completed", statuses: "completed" },
  { key: "cancelled", statuses: "cancelled" },
];

/** Job statuses in which work is executing and the plan keeps refreshing. */
export const EXECUTING_STATUSES: readonly string[] = ["bidding", "in_progress", "under_review"];

/** Job statuses in which a new quote can be requested. */
export const REQUOTABLE_STATUSES: readonly string[] = ["quoted", "quote_rejected"];

/** Server length limits, mirrored on the inputs so the browser enforces them. */
export const LIMITS = {
  title: 512,
  requirement: 2048,
  disputeReason: 2000,
  declineReason: 2000,
  reviewNotes: 4096,
} as const;

/**
 * Attachments TaskMatch can read. Office formats other than .docx are refused
 * by the API, so the picker does not offer them.
 */
export const ACCEPTED_DOCUMENT_EXTENSIONS: readonly string[] = [".pdf", ".docx", ".txt", ".md", ".csv", ".json"];

export function isAcceptedDocument(name: string): boolean {
  const lower = name.toLowerCase();
  return ACCEPTED_DOCUMENT_EXTENSIONS.some((extension) => lower.endsWith(extension));
}

/** Key identifying one attached file in the form (name and size). */
export function attachmentKey(file: { name: string; size: number }): string {
  return `${file.name}:${file.size}`;
}

/**
 * The name a person is greeted with: exactly what they entered, trimmed, with
 * runs of spaces collapsed. Never cut to a first word — "Ma plume s'en mêle"
 * is one name, not "Ma".
 */
export function greetingName(fullName: string | null | undefined): string | null {
  const name = (fullName ?? "").replace(/\s+/g, " ").trim();
  return name || null;
}

/**
 * Lines the planner writes in English whatever the language of the brief
 * (budget, deadline and fallback deliverables). They are recognised here and
 * shown from the dictionaries (`client.plan.specLine.*`) instead.
 */
export type SpecLine = { key: string; params: Record<string, string> };

export function recognisedSpecLine(line: string): SpecLine | null {
  const budget = /^Budget range: ([A-Z]{3}) (-?[\d.]+) - (-?[\d.]+)$/.exec(line);
  if (budget) return { key: "budget", params: { currency: budget[1], min: budget[2], max: budget[3] } };
  const deadline = /^Deadline: (\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})?)$/.exec(line);
  if (deadline) return { key: "deadline", params: { date: deadline[1] } };
  const complete = /^Complete: (.+)$/.exec(line);
  if (complete) return { key: "complete", params: { title: complete[1] } };
  if (line === "Deliver all listed deliverables on time and within budget") return { key: "onTime", params: {} };
  return null;
}

/**
 * Stages of the execution plan, in order.
 *
 * Only the keys live here. What each stage is called is UI copy and sits under
 * `client.plan.stage.*` in the dictionaries — but the backend may return its own
 * stage list with its own labels, in which case those win, so the lookup passes
 * the server's label as the fallback.
 */
export const DEFAULT_PLAN_STAGE_KEYS: readonly string[] = [
  "format",
  "decompose",
  "match",
  "assign",
  "validate",
  "pay",
];
