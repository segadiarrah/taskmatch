/** Pure helpers shared by the sign-up and contact forms (no copy, no React). */

export const REGISTRATION_FIELDS = ["full_name", "email", "password"] as const;
export const CONTACT_FIELDS = ["name", "email", "subject", "message"] as const;

/** Browsers accept "jeanne@gmail"; the API requires a domain with a dot, as mail delivery does. */
export function emailLooksComplete(value: string): boolean {
  return /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value.trim());
}

export type FieldProblem = "invalid" | "missingDomain" | "tooShort" | "tooLong" | "blank";

/**
 * Turn a 422 body into one problem per form field, so each message can be shown
 * next to the field that caused it. Fields the form does not know are ignored;
 * an empty result means the caller shows its general message.
 */
export function fieldProblems(body: unknown, fields: readonly string[], values: Record<string, string> = {}): Record<string, FieldProblem> {
  const problems: Record<string, FieldProblem> = {};
  if (!body || typeof body !== "object" || !("detail" in body)) return problems;
  const detail = (body as { detail: unknown }).detail;
  if (!Array.isArray(detail)) return problems;
  for (const issue of detail) {
    if (!issue || typeof issue !== "object") continue;
    const loc = Array.isArray(issue.loc) ? issue.loc.filter((part: unknown) => part !== "body") : [];
    const field = typeof loc[0] === "string" ? loc[0] : null;
    if (!field || !fields.includes(field) || problems[field]) continue;
    const type = typeof issue.type === "string" ? issue.type : "";
    const value = values[field] ?? "";
    problems[field] = type === "string_too_short" ? (value.trim() ? "tooShort" : "blank")
      : type === "string_too_long" ? "tooLong"
        : type === "missing" ? "blank"
          : field === "email" && value.includes("@") && !emailLooksComplete(value) ? "missingDomain"
            : field === "email" ? "invalid"
              : value.trim() ? "invalid" : "blank";
  }
  return problems;
}
