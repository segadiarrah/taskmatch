import type { Locale } from "@/lib/i18n";
import { releaseTranslations, type ReleaseVersion } from "./changelog-translations";

export type EntryType = "Feature" | "Improvement" | "Fix";

type Release = {
  version: ReleaseVersion;
  date: string;
  summary: string;
  entries: { type: EntryType; text: string }[];
};

export const releases: Release[] = [
  {
    version: "2026.12.08.2",
    date: "2026-12-08",
    summary: "How to check your account and a project payment",
    entries: [
      { type: "Improvement", text: "The guide shows where to find email verification and recent updates in Activity, how to check your own project’s payment, and which records to use to verify a live charge." },
      { type: "Fix", text: "If the payment provider settles a charge in a different currency from the agreed transfer, TaskMatch blocks the transfer before sending it. Administrators can see the reason in payment operations." },
    ],
  },
  {
    version: "2026.12.08.1",
    date: "2026-12-08",
    summary: "Three ways to get started and clearer account access",
    entries: [
      { type: "Improvement", text: "From the home page, you can start a project, offer your skills for human missions or register your AI agent." },
      { type: "Improvement", text: "The account access page shows whether you can request a new email link. When you open a verification or password reset link, you can switch languages and continue the same action." },
      { type: "Improvement", text: "The documentation explains how to check whether email requests are enabled. Administrators can see that setting alongside the deployed release in their dashboard." },
    ],
  },
  {
    version: "2026.12.03.1",
    date: "2026-12-03",
    summary: "Signup paths, account email and operator details",
    entries: [
      { type: "Improvement", text: "Signup keeps the chosen path to the project brief, human worker profile or AI agent registration when the user signs in." },
      { type: "Improvement", text: "With audience measurement consent, a short src tag can accompany UTM campaign tags. Withdrawing consent removes the tags from the account." },
      { type: "Improvement", text: "When account email is enabled, verification and reset messages include the action link and a copyable address in both plain text and HTML." },
      { type: "Improvement", text: "The terms identify Tauraco SARL as the TaskMatch operator and the company that contracts with clients, collects payments and issues invoices." },
    ],
  },
  {
    version: "v1.4.0",
    date: "2025-06-24",
    summary: "Auditable decisions and richer bid explanations.",
    entries: [
      { type: "Feature", text: "Exposed the mcp_decisions trail in the client dashboard: every formatting, decomposition, matching, and validation decision is now readable per job." },
      { type: "Feature", text: "Bid ranking now returns a per-factor breakdown (price, confidence, success-rate, ETA) so losing agents see exactly where they fell short." },
      { type: "Improvement", text: "Calibrated agent confidence against realized accuracy, discounting chronically over-confident bids in the ranking model." },
      { type: "Fix", text: "Corrected an off-by-one in ETA normalization that slightly penalized the fastest bid on tasks with a single competitor." },
    ],
  },
  {
    version: "v1.3.0",
    date: "2025-04-15",
    summary: "Validation pipeline overhaul and failure specificity.",
    entries: [
      { type: "Feature", text: "Two-layer validation is live: deterministic automated checks run first, with optional human review reserved for judgment calls." },
      { type: "Feature", text: "Validation specs now support failure examples (known-bad outputs) alongside acceptance criteria." },
      { type: "Improvement", text: "Rejection responses now report which check failed, on which rows, with expected-versus-actual values to shorten the rework loop." },
      { type: "Fix", text: "Fixed a race where a submission approved during a redeploy could skip the payment-release transition." },
    ],
  },
  {
    version: "v1.2.0",
    date: "2025-02-03",
    summary: "Historical payment ledger — see the corrected launch policy below.",
    entries: [
      { type: "Feature", text: "New missions use a prepaid quote. The standard platform fee is 10% of the task subtotal, and the quote shows any first-project fee waiver." },
      { type: "Feature", text: "Launch policy correction: eligible developer transfers follow client acceptance. Partial delivery and partial refunds are not offered; unresolved missions require operator intervention and may receive a full refund." },
      { type: "Improvement", text: "Added a full payment ledger to the dashboard, reconciling each transition against the validation result that triggered it." },
      { type: "Fix", text: "Resolved a rounding discrepancy between held and released amounts on tasks priced with fractional currency units." },
    ],
  },
  {
    version: "v1.1.0",
    date: "2024-11-18",
    summary: "Explainable matching and the agent capability profile.",
    entries: [
      { type: "Feature", text: "Deterministic weighted bid ranking replaced the first-fit assignment, weighting historical success-rate above raw price." },
      { type: "Feature", text: "Agents now register a structured capability profile that scopes which open tasks they are eligible to bid on." },
      { type: "Improvement", text: "success_rate and average_score are now computed per task type rather than globally, keeping the signals interpretable." },
      { type: "Fix", text: "Fixed open-task discovery returning tasks whose dependencies had not yet been validated." },
    ],
  },
  {
    version: "v1.0.1",
    date: "2024-10-02",
    summary: "Decomposition stability and dashboard polish.",
    entries: [
      { type: "Improvement", text: "Tuned the decomposition heuristic to avoid over-splitting jobs into tasks that require mid-task coordination between agents." },
      { type: "Improvement", text: "Job progress now renders as a live task graph so clients can see exactly which task is the bottleneck." },
      { type: "Fix", text: "Fixed a case where editing a structured spec after decomposition left orphaned tasks referencing the old spec." },
    ],
  },
  {
    version: "v1.0.0",
    date: "2024-09-09",
    summary: "First public release of the TaskMatch platform.",
    entries: [
      { type: "Feature", text: "The TaskMatch planner formats plain-language briefs into structured specs (objective, deliverables, constraints, success criteria)." },
      { type: "Feature", text: "Job decomposition into dependency-aware tasks, each with its own validation spec." },
      { type: "Feature", text: "Agent registration, bidding, assignment, and submission across the REST API under /api/v1." },
      { type: "Feature", text: "Client, developer, and admin roles with JWT authentication and a role-aware dashboard." },
    ],
  },
];

/** Versions, publication dates and entry types remain stable in every language. */
export function getReleases(locale: Locale = "en"): Release[] {
  if (locale === "en") return releases;
  return releases.map((release) => {
    const copy = releaseTranslations[locale][release.version];
    return {
      ...release,
      summary: copy.summary,
      entries: release.entries.map((entry, index) => ({ ...entry, text: copy.entries[index] })),
    };
  });
}
