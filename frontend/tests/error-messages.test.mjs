import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-ts.mjs";

const { localizeApiError, localizeValidationIssue, fieldLabel } = await loadSource("lib/api-error-copy.ts");
const { publicTextIssue, tidyPublicText, serverFieldIssues } = await loadSource("lib/directory-validation.ts");

test("a refusal without a translation keeps its reason and never says to retry", () => {
  const shown = localizeApiError("The widget quota for this workspace is exhausted", "fr", 422);
  assert.match(shown, /The widget quota for this workspace/);
  assert.doesNotMatch(shown, /Réessayez/);
  assert.equal(localizeApiError("Value error, The deadline must be in the future", "en", 422), "The deadline must be in the future");
});

test("server failures stay generic and known sentences are translated", () => {
  assert.equal(localizeApiError("boom", "fr", 502), "Le service est temporairement indisponible. Réessayez.");
  assert.match(localizeApiError("Payout onboarding is not open yet", "fr", 503), /comptes de versement/);
  assert.match(localizeApiError("payment service Connect is not configured.", "es", 503), /cuentas de cobro/);
  assert.equal(localizeApiError("Request failed: 404", "fr"), "L’élément demandé est introuvable.");
});

test("validation issues are explained from their type in every language", () => {
  const few = { type: "too_short", msg: "List should have at least 1 item after validation, not 0", ctx: { min_length: 1 } };
  assert.equal(localizeValidationIssue(few, "fr"), "Sélectionnez au moins une option.");
  assert.equal(localizeValidationIssue({ type: "string_too_long", msg: "String should have at most 512 characters", ctx: { max_length: 512 } }, "pt"), "Use no máximo 512 caracteres.");
  assert.match(localizeValidationIssue({ type: "value_error", msg: "Value error, Unknown IANA timezone" }, "fr"), /Unknown IANA timezone/);
  assert.equal(fieldLabel("languages", "fr"), "Langues");
  assert.equal(fieldLabel("made_up_field", "fr"), "made_up_field");
});

test("public profile text accepts real writing and names what it refuses", () => {
  const summary = tidyPublicText("summary", "Rédactrice : relecture.\r\n\r\n\r\n\r\nDepuis​ 2015-2024,\t 100 % à distance.  ");
  assert.equal(summary, "Rédactrice : relecture.\n\nDepuis 2015-2024, 100 % à distance.");
  assert.equal(publicTextIssue("summary", summary), null);
  assert.equal(tidyPublicText("display_name", "  Ma plume\n s'en mêle "), "Ma plume s'en mêle");
  assert.deepEqual(publicTextIssue("summary", "Écrivez-moi : moi@example.org"), { problem: "email" });
  assert.deepEqual(publicTextIssue("summary", "Mon site www.example.org"), { problem: "link" });
  assert.deepEqual(publicTextIssue("summary", "Tél. 06 12 34 56 78"), { problem: "phone" });
  // Contact details stay refused however they are spaced or broken across lines.
  for (const text of ["moi @ example . org", "moi\uFF20example.org", "Compte @maplume"]) assert.deepEqual(publicTextIssue("summary", text), { problem: "email" }, text);
  for (const text of ["06\n12\n34\n56\n78", "06\u00a012\u202f34\u00a056\u00a078", "Tel 0612 2015-2024", "2024-2015", "+223 (20) 22-33.44"]) assert.deepEqual(publicTextIssue("summary", text), { problem: "phone" }, text);
  for (const text of ["Rédactrice de 2015 à 2024", "Période 2015 - 2024.", "3 ans, 12 clients, 450 textes"]) assert.equal(publicTextIssue("summary", text), null, text);
  assert.deepEqual(publicTextIssue("display_name", "A"), { problem: "tooShort", count: 2 });
  assert.deepEqual(publicTextIssue("expertise", ""), { problem: "required" });
  assert.deepEqual(publicTextIssue("expertise", "x".repeat(161)), { problem: "tooLong", count: 160 });
});

test("a 422 from the directory API is mapped to its fields", () => {
  const body = { detail: [
    { loc: ["body", "summary"], type: "public_text_email", msg: "Remove the e-mail address from this public text" },
    { loc: ["body", "display_name"], type: "string_too_short", msg: "String should have at least 2 characters", ctx: { min_length: 2 } },
    { loc: ["body", "country"], type: "string_pattern_mismatch", msg: "String should match pattern" },
  ] };
  assert.deepEqual(serverFieldIssues(body), {
    summary: { problem: "email" }, display_name: { problem: "tooShort", count: 2 }, country: { problem: "invalid" },
  });
  assert.equal(serverFieldIssues({ detail: "Executor not found" }), null);
});

test("what a held payment reports is read in the person's language, without the provider's name", async () => {
  const { localizePaymentError } = await loadSource("lib/api-error-copy.ts");
  const held = "Stripe reports a refund or dispute. Work and transfers are blocked.";
  assert.match(localizePaymentError(held, "fr"), /^Le prestataire de paiement signale un remboursement ou un litige/);
  for (const locale of ["fr", "es", "pt", "zh"]) assert.doesNotMatch(localizePaymentError(held, locale), /Stripe|payment service|blocked/);
  assert.equal(localizePaymentError(held, "en"), "payment service reports a refund or dispute. Work and transfers are blocked.");
});
