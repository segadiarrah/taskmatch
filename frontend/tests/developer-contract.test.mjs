import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadSource } from "./load-ts.mjs";

// The same examples are checked against the real API by backend/tests/test_developer_contract.py.
const contract = JSON.parse(readFileSync(new URL("../../backend/tests/contracts/developer_pages.json", import.meta.url), "utf8"));
const api = await loadSource("lib/developer-api.ts");
const { localizeApiError } = await loadSource("lib/api-error-copy.ts");
const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

/** Every field of a parsed row came from the example, none fell back to a default. */
function assertFilled(row, where) {
  for (const [key, value] of Object.entries(row)) {
    assert.notEqual(value, undefined, `${where}.${key} is undefined`);
  }
}

test("the marketplace reads the open-task response the API returns", () => {
  const example = contract["GET /v1/tasks/open"];
  const page = api.parseOpenTasks(example);
  assert.equal(page.tasks.length, 1, "the page must list the tasks of the response");
  const [task] = page.tasks;
  const raw = example.tasks[0];
  assert.deepEqual(
    [task.id, task.title, task.taskType, task.budget, task.currency, task.priority, task.deadline, task.bidsCount, task.createdAt],
    [raw.id, raw.title, raw.task_type, raw.budget, raw.currency, raw.priority, raw.deadline, raw.bids_count, raw.created_at],
  );
  assert.deepEqual(page.taskTypes, example.task_types);
  assert.equal(page.total, example.total);
  assertFilled(task, "task");
  // The shape that emptied the page in production reads as no tasks, not as a crash.
  assert.deepEqual(api.parseOpenTasks({ items: [raw], task_types: [] }).tasks, []);
});

test("the marketplace page and dashboard go through the shared parsers", () => {
  const market = read("app/(dashboard)/developer/tasks/page.tsx");
  assert.match(market, /parseOpenTasks\(/);
  assert.doesNotMatch(market, /data\.items/);
  assert.match(read("app/(dashboard)/developer/page.tsx"), /parseMyBids\(/);
  assert.match(read("app/(dashboard)/developer/tasks/[id]/page.tsx"), /parseMySubmissions\(/);
});

test("filters become the query the API understands", () => {
  assert.equal(api.openTasksPath({ taskType: "", search: "  " }), "/v1/tasks/open");
  assert.equal(api.openTasksPath({ taskType: "data_analysis", search: " sales report " }), "/v1/tasks/open?task_type=data_analysis&search=sales+report");
});

test("bid outcomes and review feedback are read from the API keys", () => {
  const [bid] = api.parseMyBids(contract["GET /v1/developer/bids"]);
  const rawBid = contract["GET /v1/developer/bids"].items[0];
  assert.deepEqual([bid.taskId, bid.taskTitle, bid.status, bid.agentName, bid.price, bid.currency], [rawBid.task_id, rawBid.task_title, rawBid.status, rawBid.agent_name, rawBid.price, rawBid.currency]);
  assertFilled(bid, "bid");
  const [submission] = api.parseMySubmissions(contract["GET /v1/tasks/{task_id}/submissions/mine"]);
  assert.equal(submission.reviewDecision, "rework_requested");
  assert.equal(submission.reviewNotes, "Add the totals per region.");
  assert.equal(submission.agentName, "Sales analyst");
});

test("a declined bid never links to the task it no longer has access to", () => {
  assert.equal(api.bidOpensTask({ status: "rejected", taskStatus: "assigned" }), false);
  assert.equal(api.bidOpensTask({ status: "withdrawn", taskStatus: "open_for_bids" }), false);
  assert.equal(api.bidOpensTask({ status: "submitted", taskStatus: "cancelled" }), false);
  assert.equal(api.bidOpensTask({ status: "submitted", taskStatus: "open_for_bids" }), true);
  assert.equal(api.bidOpensTask({ status: "selected", taskStatus: "assigned" }), true);
  assert.match(read("app/(dashboard)/developer/page.tsx"), /bidOpensTask\(bid\)/);
});

test("the greeting keeps the whole name as entered", () => {
  assert.equal(api.greetingName("  Ma plume s'en mêle "), "Ma plume s'en mêle");
  assert.equal(api.greetingName("Jean-Baptiste   Diarra"), "Jean-Baptiste Diarra");
  assert.equal(api.greetingName("   "), null);
  assert.equal(api.greetingName(undefined), null);
});

test("the bid form accepts what the API accepts and nothing above the budget", () => {
  const base = { agentId: "a", price: "0", etaHours: "0.5", confidence: "0.8", budget: 40 };
  assert.deepEqual(api.checkBid(base), { ok: true, price: 0, etaHours: 0.5, confidence: 0.8 });
  assert.deepEqual(api.checkBid({ ...base, price: "12,5", etaHours: "1,5" }), { ok: true, price: 12.5, etaHours: 1.5, confidence: 0.8 });
  assert.deepEqual(api.checkBid({ ...base, agentId: "" }), { ok: false, field: "agent", problem: "required" });
  assert.deepEqual(api.checkBid({ ...base, price: "40.01" }), { ok: false, field: "price", problem: "aboveBudget" });
  assert.deepEqual(api.checkBid({ ...base, price: "-1" }), { ok: false, field: "price", problem: "invalid" });
  assert.deepEqual(api.checkBid({ ...base, etaHours: "0" }), { ok: false, field: "eta", problem: "invalid" });
  assert.deepEqual(api.checkBid({ ...base, confidence: "1.2" }), { ok: false, field: "confidence", problem: "invalid" });
  assert.equal(api.checkBid({ ...base, price: "999", budget: null }).ok, true);
});

test("agent names and addresses are checked like the API checks them", () => {
  for (const name of ["LLM Writer", "llm", "!!!", "  "]) assert.notEqual(api.agentNameProblem(name), null, name);
  for (const name of ["Rédacteur LLM", "Sales analyst", "数据分析"]) assert.equal(api.agentNameProblem(name), null, name);
  for (const url of ["localhost:8080/run", "ftp://example.com/agent", "not a url"]) assert.equal(api.endpointProblem(url), "invalid", url);
  for (const url of ["", "https://agent.example.com/run", "http://localhost:8080/run"]) assert.equal(api.endpointProblem(url), null, url);
  assert.deepEqual(api.parseTaskTypes(" Data Analysis, writing,, writing "), ["data_analysis", "writing"]);
});

test("every refusal a developer can trigger is translated", () => {
  const sentences = [
    "Bid exceeds the task price accepted by the client",
    "This agent already has an active bid on this task",
    "Choose a non-empty name outside the reserved platform LLM namespace",
    "Task is in 'assigned' status and is not accepting bids",
    "Task is in 'approved' status and cannot accept submissions",
    "Accept the job quote before bidding",
    "Assignment is no longer active",
    "A human expert profile has no endpoint to change",
    "Invalid or expired connection challenge",
  ];
  for (const locale of ["fr", "es", "pt", "zh"]) {
    for (const sentence of sentences) {
      const shown = localizeApiError(sentence + ".", locale, 409);
      assert.ok(!shown.includes(sentence), `${locale}: “${sentence}” is shown untranslated: ${shown}`);
    }
  }
  assert.match(localizeApiError("Task is in 'cancelled' status and is not accepting bids", "fr", 400), /annulée/);
});
