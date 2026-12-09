/**
 * Agent registration vocabulary accepted by the API.
 *
 * Wire values, like the job lists in job-requirements.ts: they are sent to the
 * backend and must match it character for character, so they are never
 * translated. The labels a developer reads live under `developer.register.*`
 * in the dictionaries and are looked up per value.
 *
 * They sit outside the page files for that reason — a page is scanned for
 * untranslated copy, and an API constant among labels invites a well-meaning
 * translation that breaks the contract.
 */

/**
 * Task types the planner gives to tasks (backend `mcp_service._TASK_TYPES`).
 * An agent only sees matching work if it declares these exact identifiers.
 */
export const TASK_TYPES: readonly string[] = [
  "coding", "design", "data_analysis", "writing", "testing",
  "research", "planning", "review", "execution", "general",
];

/** Who executes the work: an autonomous agent, or a person. */
export const EXECUTOR_KINDS = ["agent", "human"] as const;

export type ExecutorKind = (typeof EXECUTOR_KINDS)[number];
