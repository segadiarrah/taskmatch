import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-ts.mjs";

const jobs = await loadSource("lib/job-requirements.ts");
const { localizeApiError } = await loadSource("lib/api-error-copy.ts");
const { clientMessages } = await loadSource("lib/api-errors/client.ts");

test("the greeting keeps the whole name as entered", () => {
  assert.equal(jobs.greetingName("  Ma plume s'en mêle "), "Ma plume s'en mêle");
  assert.equal(jobs.greetingName("Awa   Traoré"), "Awa Traoré");
  assert.equal(jobs.greetingName("   "), null);
  assert.equal(jobs.greetingName(undefined), null);
});

test("every backend status sits on a real progress stage", () => {
  assert.equal(jobs.jobProgressStage("submitted"), "submitted");
  assert.equal(jobs.jobProgressStage("decomposed"), "submitted");
  assert.equal(jobs.jobProgressStage("quote_rejected"), "quoted");
  assert.equal(jobs.jobProgressStage("bidding"), "in_progress");
  assert.equal(jobs.jobProgressStage("cancelled"), null);
  // The old bar put submitted, quoted and bidding at an invented 50 %.
  assert.ok(jobs.jobProgressPercent("quoted") > jobs.jobProgressPercent("submitted"));
  assert.ok(jobs.jobProgressPercent("bidding") > jobs.jobProgressPercent("quoted"));
  assert.equal(jobs.jobProgressPercent("completed"), 100);
  assert.equal(jobs.jobProgressPercent("cancelled"), 0);
});

test("status filters only send statuses the API knows", () => {
  const known = new Set(["draft", "submitted", "formatted", "decomposed", "quoted", "quote_rejected", "bidding",
    "in_progress", "under_review", "client_review", "completed", "cancelled"]);
  for (const filter of jobs.JOB_STATUS_FILTERS) {
    for (const status of filter.statuses.split(",")) assert.ok(known.has(status), status);
  }
});

test("only formats the API can read are offered", () => {
  assert.ok(jobs.isAcceptedDocument("Cahier des charges.PDF"));
  assert.ok(jobs.isAcceptedDocument("brief.docx"));
  for (const name of ["budget.xlsx", "deck.pptx", "old.doc", "notes.rtf", "sheet.xls"]) {
    assert.equal(jobs.isAcceptedDocument(name), false, name);
  }
});

test("planner lines written in English are recognised for translation", () => {
  assert.deepEqual(jobs.recognisedSpecLine("Budget range: EUR 1.00 - 100.00"),
    { key: "budget", params: { currency: "EUR", min: "1.00", max: "100.00" } });
  assert.equal(jobs.recognisedSpecLine("Deadline: 2027-01-31T00:00:00+00:00").key, "deadline");
  assert.deepEqual(jobs.recognisedSpecLine("Complete: Write report"), { key: "complete", params: { title: "Write report" } });
  assert.equal(jobs.recognisedSpecLine("Deliver all listed deliverables on time and within budget").key, "onTime");
  assert.equal(jobs.recognisedSpecLine("Rédiger un rapport clair"), null);
});

test("client journey refusals are read in the client's language", () => {
  assert.match(localizeApiError("Cancel the active Checkout before changing this quote", "fr", 409), /Annulez-le dans la section Paiement/);
  assert.match(localizeApiError("This file type cannot be read. Accepted formats: PDF, Word (.docx), text (.txt, .md), CSV and JSON", "fr", 415), /Formats acceptés/);
  assert.match(localizeApiError("Pricing is temporarily unavailable. Nothing was charged; try again in a few minutes.", "es", 503), /presupuesto/);
  assert.match(localizeApiError("payment service could not complete the request. Please try again.", "pt", 502), /pagamentos/);
  for (const [sentence, translations] of Object.entries(clientMessages)) {
    assert.ok(!sentence.endsWith("."), sentence);
    for (const locale of ["fr", "es", "pt", "zh"]) assert.ok(translations[locale]?.trim(), `${sentence} (${locale})`);
    assert.doesNotMatch(translations.fr, / [:;?!]/, `French spacing: ${sentence}`);
  }
});
