import { analyticsAllowed } from "@/lib/analytics-consent";

/** Public entry points are allowlisted: never redirect to an arbitrary URL. */
export const PUBLIC_INTENTS = ["mission", "work", "agent", "project", "executor"] as const;
export const MARKETPLACE_INTENTS = ["project", "work", "executor"] as const;
export type PublicIntent = typeof PUBLIC_INTENTS[number];

export function parsePublicIntent(value: string | null | undefined): PublicIntent | null {
  if (value === "delegation") return "agent";
  return PUBLIC_INTENTS.find(intent => intent === value) ?? null;
}

export function intentDestination(intent: PublicIntent): string {
  return {
    mission: "/human-tasks?view=request",
    work: "/human-tasks?view=work",
    agent: "/human-tasks?view=agents",
    project: "/client/jobs/new",
    executor: "/developer/agents/new",
  }[intent];
}

export function authIntentHref(page: "login" | "register", intent: PublicIntent | null, next?: string | null): string {
  const params = new URLSearchParams();
  if (intent) params.set("intent", intent);
  const target = safeNextPath(next);
  if (target) params.set("next", target);
  const query = params.toString();
  return `/${page}${query ? `?${query}` : ""}`;
}

export function registrationRole(intent: PublicIntent | null): "client" | "agent_developer" {
  return intent === "executor" ? "agent_developer" : "client";
}

const NEXT_BASE = "https://taskmatch.invalid";
// Pages that only make sense signed out: returning there after login would loop.
const SIGNED_OUT_PAGES = /^\/(?:login|register)(?:[/?#]|$)/;
const FORBIDDEN_CHARACTERS = /[\\\s\u0000-\u001f\u007f]/;
// Encoded slashes, backslashes and dots are refused rather than interpreted.
const ENCODED_SEPARATORS = /%(?:2f|5c|2e)/i;
const DOT_SEGMENT = /(?:^|\/)\.{1,2}(?:\/|$)/;

/** Exactly one leading "/", followed by something that is neither "/" nor "\\". */
function isLocalPath(value: string): boolean {
  return value.startsWith("/") && !/^\/[/\\]/.test(value) && !FORBIDDEN_CHARACTERS.test(value);
}

/**
 * Return path kept across login. Only a same-origin relative path is accepted:
 * anything with a scheme, a host ("//host", "/\\host"), a backslash, spaces,
 * control characters, dot segments or encoded separators is refused, and the
 * normalised result is checked again, so the login page can never send a
 * person to another site. Every consumer of `next` goes through this function.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (typeof value !== "string" || value.length > 2048 || !isLocalPath(value)) return null;
  if (ENCODED_SEPARATORS.test(value) || DOT_SEGMENT.test(value.split(/[?#]/, 1)[0])) return null;
  let url: URL;
  try { url = new URL(value, NEXT_BASE); } catch { return null; }
  if (url.origin !== NEXT_BASE) return null;
  const path = url.pathname + url.search + url.hash;
  if (!isLocalPath(path) || SIGNED_OUT_PAGES.test(path)) return null;
  return path;
}

/** Where a returning person lands when nothing more specific was asked. */
export function accountHome(role: string, accountIntent?: string | null): string {
  if (role === "admin") return "/admin";
  // People who signed up to offer their work keep their worker space as home.
  if (accountIntent === "work") return intentDestination("work");
  return role === "agent_developer" ? "/developer" : "/client";
}

/**
 * After login or sign-up: a valid return path first, then the entry point the
 * person just chose, then the home of the journey the account was opened for.
 */
export function postAuthDestination(
  role: string,
  intent: PublicIntent | null,
  options: { next?: string | null; accountIntent?: string | null } = {},
): string {
  const target = safeNextPath(options.next);
  if (target) return target;
  const dashboard = accountHome(role, options.accountIntent);
  if (intent === "project" && role !== "client") return dashboard;
  if (intent === "executor" && role !== "agent_developer") return dashboard;
  return intent ? intentDestination(intent) : dashboard;
}

const CAMPAIGN_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "referral"] as const;
type CampaignField = "src" | typeof CAMPAIGN_FIELDS[number];
export type CampaignTags = Partial<Record<CampaignField, string>>;
const CAMPAIGN_VALUE = new RegExp("^[\\p{L}\\p{N} ._-]+$", "u");
const CAMPAIGN_STORAGE = "taskmatch_signup_campaign";
const INTENT_STORAGE = "taskmatch_signup_intent";
let firstCampaign: CampaignTags | undefined;
let lastIntent: PublicIntent | null = null;

export function campaignFromQuery(params: URLSearchParams): CampaignTags {
  const result: CampaignTags = {};
  const source = params.get("src");
  if (source && source.length <= 64 && /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(source)) {
    result.src = source;
  }
  for (const field of CAMPAIGN_FIELDS) {
    const raw = params.get(field) ?? (field === "referral" ? params.get("ref") : null);
    const value = raw?.trim();
    if (value && value.length <= 100 && CAMPAIGN_VALUE.test(value)) result[field] = value;
  }
  return result;
}

export function captureCampaign(): CampaignTags {
  if (typeof window === "undefined") return {};
  if (!analyticsAllowed()) {
    firstCampaign = undefined;
    try { window.sessionStorage.removeItem(CAMPAIGN_STORAGE); } catch { /* Storage may be blocked. */ }
    return {};
  }
  if (firstCampaign) return firstCampaign;
  let query = window.location.search;
  try {
    const saved = window.sessionStorage.getItem(CAMPAIGN_STORAGE);
    if (saved) query = saved;
  } catch { /* Fall back to memory when storage is blocked. */ }
  const tags = campaignFromQuery(new URLSearchParams(query));
  // An untagged landing can still be followed by a tagged share link in this tab.
  if (Object.keys(tags).length) {
    firstCampaign = tags;
    try {
      window.sessionStorage.setItem(CAMPAIGN_STORAGE, new URLSearchParams(tags).toString());
    } catch { /* Memory still covers client navigation. */ }
  }
  return tags;
}

export function rememberIntent(intent: PublicIntent): void {
  lastIntent = intent;
  try { window.sessionStorage.setItem(INTENT_STORAGE, intent); } catch { /* Memory fallback. */ }
}

export function rememberedIntent(): PublicIntent | null {
  if (typeof window === "undefined") return null;
  try { return parsePublicIntent(window.sessionStorage.getItem(INTENT_STORAGE)) ?? lastIntent; }
  catch { return lastIntent; }
}

export function clearRegistrationContext(): void {
  firstCampaign = undefined;
  lastIntent = null;
  try {
    window.sessionStorage.removeItem(CAMPAIGN_STORAGE);
    window.sessionStorage.removeItem(INTENT_STORAGE);
  } catch { /* Storage can be unavailable in private browsing. */ }
}
