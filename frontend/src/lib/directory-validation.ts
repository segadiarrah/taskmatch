// Mirrors the public-card rules of the API (backend/app/api/v1/endpoints/directory.py)
// so the owner learns which field to change before, and after, the request.

export type PublicField = "display_name" | "summary" | "expertise";
export type PublicProblem = "required" | "tooShort" | "tooLong" | "email" | "link" | "phone" | "invalid";
export interface FieldIssue { problem: PublicProblem; count?: number }
export type FieldIssues = Partial<Record<PublicField | "country" | "language", FieldIssue>>;

export const PUBLIC_FIELDS: PublicField[] = ["display_name", "expertise", "summary"];
export const PUBLIC_LIMITS: Record<PublicField, { min: number; max: number }> = {
  display_name: { min: 2, max: 96 },
  summary: { min: 5, max: 480 },
  expertise: { min: 2, max: 160 },
};

// Built with the constructor: the project still type-checks against an ES5 target.
const INVISIBLE = new RegExp("[\\p{Cc}\\p{Cf}\\p{Cs}\\p{Co}]", "gu");
const AT_SIGN = /[@\uFF20\uFE6B]/;
const LINK = /https?:\/\/|www\./i;
const DIGIT = new RegExp("\\p{Nd}", "gu");
const DIGIT_RUN = new RegExp("\\p{Nd}(?:[(). +\\-]*\\p{Nd})*", "gu");
const YEAR_RANGE = /^((?:19|20)\d{2}) *- *((?:19|20)\d{2})$/;

/**
 * Eight digits written together, whatever separates them: every kind of
 * space, line breaks included, counts as a separator. The one exception is a
 * run that is exactly a period of years in order, such as "2015-2024".
 */
function hasPhoneNumber(value: string): boolean {
  return (value.replace(/\s/g, " ").match(DIGIT_RUN) ?? []).some(run => {
    const years = YEAR_RANGE.exec(run);
    return (run.match(DIGIT) ?? []).length >= 8 && !(years && years[1] <= years[2]);
  });
}

/** Line breaks stay in the description only; tabs, pasted control characters and repeated spaces go. */
export function tidyPublicText(field: PublicField, value: string): string {
  const lines = value.replace(/\r\n?|[\u2028\u2029]/g, "\n").split("\n")
    .map(line => line.replace(/\t/g, " ").replace(INVISIBLE, "").replace(/ {2,}/g, " ").trim());
  return field === "summary" ? lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() : lines.filter(Boolean).join(" ");
}

export function publicTextIssue(field: PublicField, value: string): FieldIssue | null {
  const { min, max } = PUBLIC_LIMITS[field];
  if (!value) return { problem: "required" };
  if (value.length < min) return { problem: "tooShort", count: min };
  if (value.length > max) return { problem: "tooLong", count: max };
  if (AT_SIGN.test(value)) return { problem: "email" };
  if (LINK.test(value)) return { problem: "link" };
  if (hasPhoneNumber(value)) return { problem: "phone" };
  return null;
}

const SERVER_PROBLEMS: Record<string, PublicProblem> = {
  missing: "required",
  string_too_short: "tooShort",
  string_too_long: "tooLong",
  public_text_email: "email",
  public_text_link: "link",
  public_text_phone: "phone",
};

/** Read FastAPI's 422 body. Returns null when it names no known form field. */
export function serverFieldIssues(body: unknown): FieldIssues | null {
  const detail = body && typeof body === "object" ? (body as { detail?: unknown }).detail : null;
  if (!Array.isArray(detail)) return null;
  const issues: FieldIssues = {};
  for (const entry of detail) {
    if (!entry || typeof entry !== "object") continue;
    const { loc, type, ctx } = entry as { loc?: unknown[]; type?: string; ctx?: Record<string, unknown> };
    const field = Array.isArray(loc) ? String(loc[loc.length - 1]) : "";
    if (!["display_name", "summary", "expertise", "country", "language"].includes(field)) continue;
    const problem = SERVER_PROBLEMS[type ?? ""] ?? "invalid";
    const count = problem === "tooShort" ? ctx?.min_length : problem === "tooLong" ? ctx?.max_length : undefined;
    issues[field as keyof FieldIssues] ??= { problem, ...(typeof count === "number" ? { count } : {}) };
  }
  return Object.keys(issues).length ? issues : null;
}

// Technical identifiers of the owner's form, kept out of the component so its
// markup holds visible copy only.
export const FORM = { name: "display_name", expertise: "expertise", summary: "summary", country: "country", language: "language" } as const;
export const FORM_ORDER = [FORM.name, FORM.expertise, FORM.summary, FORM.country, FORM.language] as const;
export const errorId = (id: string) => id + "-error";
export const countId = (id: string) => id + "-count";
export const hintId = (id: string) => id + "-hint";

/** Replace "{key}" placeholders of a localized sentence. */
export function fill(template: string, values: Record<string, string | number | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => String(values[key] ?? ""));
}
