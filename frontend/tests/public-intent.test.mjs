import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/public-intent.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const module = { exports: {} };
let consent = false;
new Function("require", "module", "exports", code)(() => ({ analyticsAllowed: () => consent }), module, module.exports);
const { parsePublicIntent, authIntentHref, postAuthDestination } = module.exports;

test("public entry points survive auth and use one account for all three journeys", () => {
  for (const [intent, view] of [["mission", "request"], ["work", "work"], ["agent", "agents"]]) {
    assert.equal(authIntentHref("login", parsePublicIntent(intent)), `/login?intent=${intent}`);
    for (const role of ["client", "agent_developer", "admin"]) {
      assert.equal(postAuthDestination(role, intent), `/human-tasks?view=${view}`);
    }
  }
});

test("untrusted auth intent cannot redirect to arbitrary paths or external URLs", () => {
  for (const value of ["https://evil.test", "//evil.test", "/admin", "javascript:alert(1)", "work&next=https://evil.test", "", undefined, null]) {
    assert.equal(parsePublicIntent(value), null);
    assert.equal(postAuthDestination("client", parsePublicIntent(value)), "/client");
    assert.equal(authIntentHref("register", parsePublicIntent(value)), "/register");
  }
});

test("AI project and executor intents preserve the existing role permissions", () => {
  assert.equal(parsePublicIntent("project"), "project");
  assert.equal(parsePublicIntent("executor"), "executor");
  assert.equal(postAuthDestination("client", "project"), "/client/jobs/new");
  assert.equal(postAuthDestination("agent_developer", "project"), "/developer");
  assert.equal(postAuthDestination("admin", "project"), "/admin");
  assert.equal(postAuthDestination("agent_developer", "executor"), "/developer/agents/new");
  assert.equal(postAuthDestination("client", "executor"), "/client");
  assert.equal(postAuthDestination("admin", "executor"), "/admin");
  assert.equal(module.exports.registrationRole("executor"), "agent_developer");
  for (const intent of ["project", "mission", "work", "agent", null]) assert.equal(module.exports.registrationRole(intent), "client");
});

test("first-touch campaign retains only supported values across public, login and register URLs", () => {
  const { campaignFromQuery } = module.exports;
  assert.equal(typeof campaignFromQuery, "function");
  const first = campaignFromQuery(new URLSearchParams("src=claude-clients-2026-12&utm_source=partner&utm_medium=email&utm_campaign=november&ref=network&token=secret"));
  assert.deepEqual(first, { src: "claude-clients-2026-12", utm_source: "partner", utm_medium: "email", utm_campaign: "november", referral: "network" });
  for (const invalid of ["john@example.org", "Name Here", "a/path", "a".repeat(65), "abc\n"]) {
    assert.deepEqual(campaignFromQuery(new URLSearchParams({ src: invalid })), {});
  }
  assert.deepEqual(campaignFromQuery(new URLSearchParams("utm_source=https://site.test/?token=abc&utm_term=line%0Abreak")), {});
});

test("delegation alias follows canonical agent registration and login", () => {
  assert.equal(parsePublicIntent("delegation"), "agent");
  assert.equal(authIntentHref("register", parsePublicIntent("delegation")), "/register?intent=agent");
  assert.equal(postAuthDestination("client", parsePublicIntent("delegation")), "/human-tasks?view=agents");
});

test("campaign storage and registration tags respect optional measurement consent", () => {
  const data = new Map();
  globalThis.window = {
    location: { search: "?utm_source=guide" },
    sessionStorage: { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) },
  };
  try {
    assert.deepEqual(module.exports.captureCampaign(), {});
    assert.equal(data.size, 0);
    consent = true;
    assert.deepEqual(module.exports.captureCampaign(), { utm_source: "guide" });
    window.location.search = "?utm_source=other";
    assert.deepEqual(module.exports.captureCampaign(), { utm_source: "guide" });
    consent = false;
    assert.deepEqual(module.exports.captureCampaign(), {});
    assert.equal(data.size, 0);
  } finally { delete globalThis.window; consent = false; }
});

test("a return path survives login only when it stays on this site", () => {
  const { safeNextPath, authIntentHref: href } = module.exports;
  for (const path of ["/human-tasks?view=work", "/client/jobs/42", "/activity#feed", "/developer/agents/new?step=2"]) {
    assert.equal(safeNextPath(path), path);
    assert.equal(postAuthDestination("client", "project", { next: path }), path);
  }
  for (const value of [
    "https://evil.test/x", "//evil.test", "///evil.test", "/\\evil.test", "\\\\evil.test", "/\\/evil.test",
    "javascript:alert(1)", "evil.test", " /client", "/client\n", "/cli\tent", "http:/evil.test",
    "/login", "/login?next=/client", "/register?intent=work", "", null, undefined, "/" + "a".repeat(3000),
  ]) {
    assert.equal(safeNextPath(value), null, String(value));
    assert.equal(postAuthDestination("client", null, { next: value }), "/client");
  }
  // The encoded CR/LF stays an inert path segment on this site.
  assert.equal(safeNextPath("/%0d%0aSet-Cookie:x"), "/%0d%0aSet-Cookie:x");
  assert.equal(href("login", "work", "/human-tasks?view=work"), "/login?intent=work&next=%2Fhuman-tasks%3Fview%3Dwork");
  assert.equal(href("login", null, "https://evil.test"), "/login");
});

test("returning workers land on their worker space whatever the login path", () => {
  // New tab, no URL intent, nothing remembered: the account's own intent decides.
  assert.equal(postAuthDestination("client", null, { accountIntent: "work" }), "/human-tasks?view=work");
  assert.equal(postAuthDestination("client", null, { accountIntent: "project" }), "/client");
  assert.equal(postAuthDestination("agent_developer", null, { accountIntent: "executor" }), "/developer");
  assert.equal(postAuthDestination("admin", null, { accountIntent: "work" }), "/admin");
  // An explicit entry point and a return path still win.
  assert.equal(postAuthDestination("client", "mission", { accountIntent: "work" }), "/human-tasks?view=request");
  assert.equal(postAuthDestination("client", null, { accountIntent: "work", next: "/activity" }), "/activity");
  // A role mismatch falls back to the worker home, not to the client dashboard.
  assert.equal(postAuthDestination("client", "executor", { accountIntent: "work" }), "/human-tasks?view=work");
});

test("a return path that normalises to another site is refused", () => {
  const { safeNextPath } = module.exports;
  for (const value of [
    "/.//evil.example", "/x/..//evil.example", "//evil.example", "/\\evil.example", "/%2f/evil.example", "/%2F/evil.example",
    "/%5cevil.example", "/%5Cevil.example", "/%2e%2e//evil.example", "/x/%2E/y", "https://evil.example", "javascript:alert(1)",
    "/client/\tjobs", "/client\n/jobs", "", "/.", "/x/..", "/./client", "/x/../client",
  ]) {
    assert.equal(safeNextPath(value), null, JSON.stringify(value));
    assert.equal(postAuthDestination("client", null, { next: value }), "/client", JSON.stringify(value));
  }
  for (const path of ["/human-tasks?view=profile", "/client/jobs/123#quote", "/client/jobs/v1.2"]) assert.equal(safeNextPath(path), path);
});
