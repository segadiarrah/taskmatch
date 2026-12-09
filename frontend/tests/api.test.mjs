import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-ts.mjs";

const api = await loadSource("lib/api.ts");

beforeEach(() => {
  const storage = new Map([["auth_token", "test-token"]]);
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  globalThis.window = { location: { pathname: "/client", search: "", href: "" }, dispatchEvent() {} };
});

test("custom Headers preserve authorization and JSON content type", async () => {
  globalThis.fetch = async (_url, init) => {
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Authorization"), "Bearer test-token");
    assert.equal(headers.get("X-Test"), "yes");
    assert.equal(headers.get("Content-Type"), "application/json");
    return Response.json({ ok: true });
  };
  await api.apiPost("/v1/jobs", { title: "Test" }, { headers: new Headers({ "X-Test": "yes" }) });
});

test("validation errors identify the field instead of displaying object Object", async () => {
  globalThis.fetch = async () => Response.json({ detail: [{ loc: ["body", "password"], msg: "String should have at least 8 characters" }] }, { status: 422 });
  await assert.rejects(api.apiPost("/v1/auth/register", {}), /Password: String should have at least 8 characters/);
});

test("network and server failures preserve the session", async () => {
  globalThis.fetch = async () => Response.json({ detail: "Unavailable" }, { status: 503 });
  await assert.rejects(api.apiGet("/v1/jobs"), /Unavailable/);
  assert.equal(localStorage.getItem("auth_token"), "test-token");
});

test("an expired session is cleared and announced, without leaving the page", async () => {
  // A stale token on a public page or a reset link must not throw the visitor to /login.
  const events = [];
  window.location.pathname = "/account-access";
  window.dispatchEvent = (event) => events.push(event.type);
  globalThis.fetch = async () => Response.json({ detail: "Expired" }, { status: 401 });
  await assert.rejects(api.apiGet("/v1/auth/me"), /Expired/);
  assert.equal(localStorage.getItem("auth_token"), null);
  assert.equal(window.location.href, "");
  assert.deepEqual(events, [api.SESSION_EXPIRED_EVENT]);
});

test("a refused request sent without a session announces nothing", async () => {
  const events = [];
  localStorage.removeItem("auth_token");
  window.dispatchEvent = (event) => events.push(event.type);
  globalThis.fetch = async () => Response.json({ detail: "Not authenticated" }, { status: 401 });
  await assert.rejects(api.apiGet("/v1/auth/me"));
  assert.deepEqual(events, []);
});

test("a delayed unauthorized response preserves a newer login", async () => {
  let finishRequest;
  globalThis.fetch = () => new Promise((resolve) => { finishRequest = resolve; });
  const request = api.apiGet("/v1/jobs");
  localStorage.setItem("auth_token", "new-token");
  finishRequest(Response.json({ detail: "Expired" }, { status: 401 }));
  await assert.rejects(request, /Expired/);
  assert.equal(localStorage.getItem("auth_token"), "new-token");
  assert.equal(window.location.href, "");
});

test("empty successful responses are accepted", async () => {
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.equal(await api.apiDelete("/v1/agents/test"), undefined);
});


test("Portuguese API errors preserve the server body while localizing visible instructions", async () => {
  localStorage.setItem("taskmatch_locale", "pt");
  const body = { detail: "The responsible account must enable agent payments first" };
  globalThis.fetch = async () => Response.json(body, { status: 409 });
  await assert.rejects(api.apiPost("/v1/human-tasks/task/fund"), error => {
    assert.match(error.message, /pagamentos autorizados/);
    assert.equal(error.status,409);assert.deepEqual(error.body,body);return true;
  });
});

test("network failures are localized without retrying the write", async () => {
  localStorage.setItem("taskmatch_locale", "pt");let calls=0;
  globalThis.fetch = async () => {calls++;throw new TypeError("Failed to fetch");};
  await assert.rejects(api.apiPost("/v1/jobs", {}), /conexão/);
  assert.equal(calls,1);
});
