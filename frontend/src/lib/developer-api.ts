/**
 * The API responses the developer pages read, and the only code that reads them.
 *
 * Each parser names the exact keys of the backend response. The examples in
 * backend/tests/contracts/developer_pages.json are checked against the real API
 * by backend/tests/test_developer_contract.py and against these parsers by
 * frontend/tests/developer-contract.test.mjs, so a renamed key fails a test
 * instead of silently emptying a page.
 */

type Json = Record<string, unknown>;

const record = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? value as Json : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : fallback);
const num = (value: unknown, fallback = 0): number => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const optionalText = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
const optionalNum = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** One row of GET /v1/tasks/open. */
export interface OpenTask {
  id: string;
  title: string;
  taskType: string;
  budget: number | null;
  currency: string;
  priority: number;
  deadline: string | null;
  bidsCount: number;
  createdAt: string;
}

export interface OpenTaskPage {
  tasks: OpenTask[];
  total: number;
  taskTypes: string[];
}

/** GET /v1/tasks/open → `{ tasks, total, task_types }`. */
export function parseOpenTasks(body: unknown): OpenTaskPage {
  const data = record(body);
  const tasks = list(data.tasks).map((raw) => {
    const task = record(raw);
    return {
      id: text(task.id),
      title: text(task.title),
      taskType: text(task.task_type),
      budget: optionalNum(task.budget),
      currency: text(task.currency, "EUR"),
      priority: num(task.priority),
      deadline: optionalText(task.deadline),
      bidsCount: num(task.bids_count),
      createdAt: text(task.created_at),
    };
  });
  return {
    tasks,
    total: num(data.total, tasks.length),
    taskTypes: list(data.task_types).filter((value): value is string => typeof value === "string"),
  };
}

/** The query string of GET /v1/tasks/open for the marketplace filters. */
export function openTasksPath(filters: { taskType: string; search: string }): string {
  const params = new URLSearchParams();
  if (filters.taskType) params.set("task_type", filters.taskType);
  if (filters.search.trim()) params.set("search", filters.search.trim());
  const query = params.toString();
  return `/v1/tasks/open${query ? `?${query}` : ""}`;
}

/** One row of GET /v1/developer/bids: a bid and what became of it. */
export interface MyBidOutcome {
  id: string;
  taskId: string;
  taskTitle: string;
  taskStatus: string;
  agentName: string;
  price: number;
  currency: string;
  status: string;
  updatedAt: string;
}

/** GET /v1/developer/bids → `{ items }`. */
/**
 * A bid grants no access to its task: the task page opens only while the task is
 * still on the marketplace, or once the bid won and the task is the developer's own work.
 * A declined bid is read from the bid list alone.
 */
export function bidOpensTask(bid: Pick<MyBidOutcome, "status" | "taskStatus">): boolean {
  return bid.status === "selected" || (OPEN_BID_STATUSES.includes(bid.status) && bid.taskStatus === "open_for_bids");
}

export function parseMyBids(body: unknown): MyBidOutcome[] {
  return list(record(body).items).map((raw) => {
    const bid = record(raw);
    return {
      id: text(bid.id),
      taskId: text(bid.task_id),
      taskTitle: text(bid.task_title),
      taskStatus: text(bid.task_status),
      agentName: text(bid.agent_name),
      price: num(bid.price),
      currency: text(bid.currency, "EUR"),
      status: text(bid.status),
      updatedAt: text(bid.updated_at, text(bid.created_at)),
    };
  });
}

/** One submission of GET /v1/tasks/{id}/submissions/mine, with the reviewer's verdict. */
export interface MySubmission {
  id: string;
  agentId: string;
  agentName: string;
  status: string;
  summary: string;
  artifactUrls: string[];
  submittedAt: string;
  score: number | null;
  reviewDecision: string | null;
  reviewNotes: string | null;
  reviewedAt: string | null;
}

/** GET /v1/tasks/{id}/submissions/mine → `{ items }`. */
export function parseMySubmissions(body: unknown): MySubmission[] {
  return list(record(body).items).map((raw) => {
    const item = record(raw);
    return {
      id: text(item.id),
      agentId: text(item.agent_id),
      agentName: text(item.agent_name),
      status: text(item.status),
      summary: text(item.summary),
      artifactUrls: list(item.artifact_urls).filter((url): url is string => typeof url === "string"),
      submittedAt: text(item.submitted_at),
      score: optionalNum(item.score),
      reviewDecision: optionalText(item.review_decision),
      reviewNotes: optionalText(item.review_notes),
      reviewedAt: optionalText(item.reviewed_at),
    };
  });
}

/** Bids still waiting for a decision: only these can be accepted or declined. */
export const OPEN_BID_STATUSES: readonly string[] = ["submitted", "shortlisted"];

/** The greeting name: the whole name as entered, trimmed, or null when there is none. */
export function greetingName(fullName: string | null | undefined): string | null {
  const name = (fullName ?? "").replace(/\s+/g, " ").trim();
  return name || null;
}

/** A bid form value as the API expects it, or the reason it cannot be sent. */
export type BidCheck =
  | { ok: true; price: number; etaHours: number; confidence: number }
  | { ok: false; field: "agent" | "price" | "eta" | "confidence"; problem: "required" | "invalid" | "aboveBudget" };

export function checkBid(input: { agentId: string; price: string; etaHours: string; confidence: string; budget: number | null }): BidCheck {
  if (!input.agentId) return { ok: false, field: "agent", problem: "required" };
  const price = Number(input.price.replace(",", "."));
  if (!input.price.trim()) return { ok: false, field: "price", problem: "required" };
  if (!Number.isFinite(price) || price < 0) return { ok: false, field: "price", problem: "invalid" };
  if (input.budget !== null && price > input.budget) return { ok: false, field: "price", problem: "aboveBudget" };
  const etaHours = Number(input.etaHours.replace(",", "."));
  if (!input.etaHours.trim()) return { ok: false, field: "eta", problem: "required" };
  if (!Number.isFinite(etaHours) || etaHours <= 0) return { ok: false, field: "eta", problem: "invalid" };
  const confidence = Number(input.confidence.replace(",", "."));
  if (!input.confidence.trim() || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    return { ok: false, field: "confidence", problem: "invalid" };
  }
  return { ok: true, price, etaHours, confidence };
}

// Same rule as the API's slug: letters and digits of any script, "_", "-" and spaces survive.
const NOT_SLUG_CHARACTER = new RegExp("[^\\p{L}\\p{N}_\\s-]", "gu");

/** Why an agent name or address would be refused by the API, checked before sending. */
export function agentNameProblem(name: string): "required" | "reserved" | null {
  const slug = name.toLowerCase().trim().replace(NOT_SLUG_CHARACTER, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  if (!name.trim()) return "required";
  if (!slug || slug === "llm" || slug.startsWith("llm-")) return "reserved";
  return null;
}

export function endpointProblem(value: string): "invalid" | null {
  if (!value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? null : "invalid";
  } catch {
    return "invalid";
  }
}

/** Task types typed as free text, in the form the API stores them. */
export function parseTaskTypes(value: string): string[] {
  const seen: string[] = [];
  for (const part of value.split(",")) {
    const type = part.trim().toLowerCase().split(/\s+/).filter(Boolean).join("_");
    if (type && !seen.includes(type)) seen.push(type);
  }
  return seen;
}
