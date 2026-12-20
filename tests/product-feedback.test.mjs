import test from "node:test";
import assert from "node:assert/strict";
import { fixture, compile, read } from "./helpers/daily-report-fixture.mjs";

const migration = await read("drizzle/0088_product_feedback.sql");
const storage = compile(await read("lib/product-feedback.ts"));
const route = await read("app/api/product-feedback/route.ts");
const customer = { userId: "u2", workspaceId: "w", isOperator: false };
const peer = { userId: "u", isOperator: false };
const operator = { ...peer, isOperator: true };
const create = () => ({ action: "create", category: "pilot", message: " Team of 7 ", requestId: crypto.randomUUID() });
const turn = ({ id, version }, action, message) => ({ id, version, action, message, requestId: crypto.randomUUID() });

function setup(t) {
  const f = fixture(t);
  assert.ok(!migration.includes("\r"));
  f.sql.exec(migration);
  const events = [];
  const call = async (viewer, query, body, options = {}) => {
    const api = compile(route, {
      "cloudflare:workers": { env: { DB: f.db } },
      "@/lib/growth-viewer": { getGrowthViewer: async request => { assert.ok(request instanceof Request); return viewer; } },
      "@/lib/product-feedback": storage,
      "@/lib/growth-events": { recordBusiness: async (_request, actor, event) => { events.push({ actor, event }); } },
    });
    const method = body === undefined ? "GET" : "POST";
    const request = new Request("https://okri.ai/api/product-feedback?" + query, {
      method, headers: { origin: "https://okri.ai", "content-type": "application/json", ...options },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    const response = await api[method](request);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    return { http: response.status, ...await response.json() };
  };
  return { ...f, events, get: (viewer, query = "") => call(viewer, query), post: (viewer, body, headers) => call(viewer, "", body, headers) };
}

test("feedback is account-private, closed to workspace peers, operator-only in the inbox, and deleted with the account", async t => {
  const f = setup(t);
  assert.equal((await f.get(null)).http, 401);
  assert.equal((await f.post(null, create())).http, 401);
  const input = { ...create(), userId: peer.userId, isOperator: true };
  const { thread } = await f.post(customer, input);
  assert.equal(thread.message, "Team of 7");
  assert.equal(thread.status, "open");
  assert.equal((await f.get(peer)).items.length, 0);
  assert.equal((await f.get(operator)).items.length, 0);
  assert.equal((await f.get(customer, "scope=inbox")).http, 403);
  assert.equal((await f.get(peer, "id=" + thread.id)).http, 404);
  assert.equal((await f.post(peer, turn(thread, "read"))).http, 404);
  assert.equal((await f.post(customer, turn(thread, "reply", "oops"))).http, 403);
  const inbox = await f.get(operator, "scope=inbox&status=open");
  assert.equal(inbox.items[0].id, thread.id);
  assert.equal((await f.get(operator, "scope=inbox&id=" + thread.id)).thread.message, thread.message);
  assert.doesNotMatch(JSON.stringify(inbox), /userId|user_id|email|requestId|@example|history/);
  assert.equal((await f.get(operator, "scope=inbox&status=replied")).items.length, 0);
  f.sql.prepare("DELETE FROM users WHERE id='u2'").run();
  assert.equal((await f.get(operator, "scope=inbox")).items.length, 0);
});

test("operator answer, explicit acknowledgement, reopening, second answer and resolution preserve a private ordered thread", async t => {
  const f = setup(t);
  const count = async () => (await f.get(customer, "summary=1")).unread;
  const { thread } = await f.post(customer, create());
  const reply = turn(thread, "reply", "Try the daily page");
  const answered = (await f.post(operator, reply)).thread;
  assert.equal(await count(), 1);
  assert.equal((await f.get(customer, "id=" + thread.id)).thread.unread, true);
  assert.equal(await count(), 1);
  const ack = turn(answered, "read");
  assert.equal((await f.post(customer, ack)).thread.unread, false);
  assert.equal(await count(), 0);
  assert.equal((await f.post(operator, turn(answered, "helpful"))).http, 404);
  assert.equal((await f.post(peer, turn(answered, "reopen"))).http, 404);
  assert.equal((await f.post(operator, turn(answered, "reply", "another"))).http, 409);
  const reopened = (await f.post(customer, turn(answered, "reopen", "Not there"))).thread;
  assert.equal(reopened.status, "reopened");
  const second = (await f.post(operator, turn(reopened, "reply", "Try again"))).thread;
  assert.equal(await count(), 1);
  await f.post(customer, ack);
  assert.equal(await count(), 1);
  const resolved = (await f.post(customer, turn(second, "helpful"))).thread;
  assert.equal(resolved.status, "resolved");
  assert.equal(await count(), 0);
  assert.deepEqual(resolved.history.map(event => event.action), ["reply", "reopen", "reply", "helpful"]);
  assert.equal((await f.post(customer, turn(resolved, "reopen"))).http, 409);
  assert.equal((await f.post(operator, reply)).thread.status, "resolved");
  assert.doesNotMatch(JSON.stringify(resolved), /userId|requestId|email/);
});

test("concurrent submission, reply retries and competing status changes are idempotent and version-guarded", async t => {
  const f = setup(t);
  const input = create();
  const [a, b] = await Promise.all([f.post(customer, input), f.post(customer, input)]);
  assert.equal(a.http, 200);
  assert.deepEqual(a, b);
  assert.equal((await f.post(customer, { ...input, category: "issue" })).http, 409);
  const reply = turn(a.thread, "reply", "Thank you");
  const [c, d] = await Promise.all([f.post(operator, reply), f.post(operator, reply)]);
  assert.deepEqual(c, d);
  assert.equal(c.thread.history.length, 1);
  assert.equal((await f.post(operator, { ...reply, message: "different" })).http, 409);
  const competing = await Promise.all(["helpful", "reopen"].map(action => f.post(customer, turn(c.thread, action))));
  assert.deepEqual(competing.map(result => result.http).sort(), [200, 409]);
  assert.equal((await f.get(customer, "id=" + c.thread.id)).thread.history.length, 2);
  assert.deepEqual(f.events, [{ actor: { userId: "u2", ownerId: "w", apiToken: false }, event: "pilot_requested" }]);
  await f.post(customer, { ...create(), category: "idea" });
  assert.equal(f.events[1].event, "feedback_sent");
});

test("writes require same origin and bounded, valid JSON and reject malformed filters", async t => {
  const f = setup(t);
  for (const origin of ["", "null", "https://unrelated.example"]) assert.equal((await f.post(customer, create(), { origin })).http, 403);
  assert.equal((await f.post(customer, create(), { "content-type": "text/plain" })).http, 415);
  assert.equal((await f.post(customer, "a".repeat(16385))).http, 413);
  for (const input of ["bad json", {}, { ...create(), category: "unsafe" }, { ...create(), message: "   " },
    { ...create(), message: "한".repeat(2001) }, { ...create(), requestId: "oops" }]) {
    assert.equal((await f.post(customer, input)).http, 400);
  }
  for (const query of ["scope=other", "cursor=not-a-date", "status=missing", "id=bad"])
    assert.equal((await f.get(customer, query)).http, 400);
  assert.equal((await f.get(customer)).items.length, 0);
});

test("bounded list pagination, submission cap and safe retry at the limit", async t => {
  const f = setup(t);
  const input = create();
  await f.post(customer, input);
  for (let i = 0; i < 19; i++) assert.equal((await f.post(customer, create())).http, 200);
  assert.equal((await f.post(customer, create())).http, 429);
  assert.equal((await f.post(customer, input)).http, 200);
  const a = await f.get(customer);
  const b = await f.get(customer, "cursor=" + encodeURIComponent(a.next));
  assert.equal(a.items.length, 15);
  assert.equal(b.next, null);
  assert.equal(new Set([...a.items, ...b.items].map(item => item.id)).size, 20);
});
