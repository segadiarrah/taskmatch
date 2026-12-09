import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-ts.mjs";

const forms = await loadSource("lib/account-forms.ts");
const copy = await loadSource("lib/account-settings-copy.ts");

test("an address the API would refuse is caught before sending", () => {
  for (const value of ["jeanne@gmail.com", "ma.plume@orange.fr", " a@b.co.uk "]) assert.ok(forms.emailLooksComplete(value), value);
  for (const value of ["jeanne@gmail", "jeanne@", "@gmail.com", "jeanne gmail.com", "a@b.", "a@.fr", "a b@c.fr"]) assert.ok(!forms.emailLooksComplete(value), value);
});

test("422 issues are mapped to the field that caused them", () => {
  const body = { detail: [
    { loc: ["body", "email"], type: "value_error", msg: "value is not a valid email address" },
    { loc: ["body", "password"], type: "string_too_long" },
    { loc: ["body", "attribution", "country"], type: "string_pattern_mismatch" },
  ] };
  assert.deepEqual(forms.fieldProblems(body, forms.REGISTRATION_FIELDS, { email: "jeanne@gmail" }),
    { email: "missingDomain", password: "tooLong" });
  assert.deepEqual(forms.fieldProblems({ detail: [{ loc: ["body", "full_name"], type: "value_error" }] }, forms.REGISTRATION_FIELDS, { full_name: "  " }),
    { full_name: "blank" });
  assert.deepEqual(forms.fieldProblems({ detail: [{ loc: ["body", "subject"], type: "value_error" }] }, forms.CONTACT_FIELDS, { subject: "a b" }),
    { subject: "invalid" });
  assert.deepEqual(forms.fieldProblems({ detail: "Conflict" }, forms.REGISTRATION_FIELDS), {});
  assert.deepEqual(forms.fieldProblems(null, forms.REGISTRATION_FIELDS), {});
});

test("the resend window is never announced as 0 minutes", () => {
  assert.equal(copy.waitMinutes(1), 1);
  assert.equal(copy.waitMinutes(60), 1);
  assert.equal(copy.waitMinutes(61), 2);
  assert.equal(copy.waitMinutes(300), 5);
  assert.equal(copy.fill(copy.accountSettingsCopy.fr.wait, { minutes: 3 }).includes("3 min"), true);
});

test("account copy exists in every language with the same keys", () => {
  const keys = Object.keys(copy.accountSettingsCopy.en).sort();
  for (const locale of ["fr", "es", "pt", "zh"]) assert.deepEqual(Object.keys(copy.accountSettingsCopy[locale]).sort(), keys, locale);
});
