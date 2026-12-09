import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-ts.mjs";

const { eligibilityCodes } = await loadSource("lib/api-errors/worker.ts");
const { workerCopy } = await loadSource("lib/human-copy.ts");
const { localizeApiError } = await loadSource("lib/api-error-copy.ts");
const { EVIDENCE_TYPES, evidenceCopy } = await loadSource("lib/evidence-copy.ts");

// Every reason backend/app/services/human_workers.py:eligibility can return.
const REASONS = ["worker_profile_required", "executor_unavailable", "consent_required", "identity_verification_required",
  "unavailable", "language_mismatch", "skills_mismatch", "attested_skills_required", "service_area_mismatch",
  "payment_onboarding_required"];

test("a refused claim is read from the error body, not shown as a generic conflict", () => {
  const refusal = { status: 409, body: { detail: { eligibility: ["attested_skills_required", "payment_onboarding_required"] } } };
  assert.deepEqual(eligibilityCodes(refusal), ["attested_skills_required", "payment_onboarding_required"]);
  assert.equal(eligibilityCodes({ status: 409, body: { detail: "Offer already taken" } }), null);
  assert.equal(eligibilityCodes({ status: 409, body: { detail: { eligibility: [] } } }), null);
  assert.equal(eligibilityCodes(new Error("boom")), null);
});

test("each unmet condition has a sentence saying what to do, in every language", () => {
  for (const [locale, copy] of Object.entries(workerCopy)) {
    for (const reason of REASONS) assert.ok(copy[reason]?.length > 8, `${locale} ${reason}`);
  }
  assert.match(workerCopy.fr.identity_verification_required, /à la main/);
  assert.doesNotMatch(workerCopy.fr.reviewPending, /Vous ne pouvez pas vérifier/);
});

test("worker journey refusals are translated instead of falling back to the English detail", () => {
  for (const sentence of ["Offer already taken", "A mission can only be released before its first delivery",
    "Use a JPEG, PNG or WebP photo, or a PDF or Word (DOCX) document", "This task already has 10 files",
    "Save this document as a PDF without links to outside content, then add it again", "Each file must be at most 10 MB",
    "Value error, Select at least one verified skill", "The deadline must be in the future"]) {
    for (const locale of ["fr", "es", "pt", "zh"]) {
      const shown = localizeApiError(sentence, locale, 409);
      assert.doesNotMatch(shown, /Détail|Detalle|Detalhe|详情/, `${locale}: ${sentence}`);
    }
  }
});

test("the upload copy names exactly the formats the API accepts", () => {
  assert.deepEqual(Object.values(EVIDENCE_TYPES).sort(), ["docx", "jpg", "pdf", "png", "webp"]);
  for (const copy of Object.values(evidenceCopy)) {
    for (const format of ["JPEG", "PNG", "WebP", "PDF", "DOCX"]) assert.match(copy.hint, new RegExp(format));
    assert.ok(copy.providedBy.length > 10);
  }
});
