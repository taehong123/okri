import assert from "node:assert/strict";
import test from "node:test";
import { compile, fixture, read } from "./helpers/daily-report-fixture.mjs";

const storage = compile(await read("lib/daily-iteration.ts"));
const route = await read("app/api/daily/iteration/route.ts");
const migration = await read("drizzle/0087_daily_iteration_boards.sql");
const date = "2026-12-17";

function board() {
  const manual = { kind: "manual", name: "이탈률", id: crypto.randomUUID(), unit: "%", direction: "decrease" };
  return {
    id: crypto.randomUUID(), version: 0, title: "Checkout",
    rows: [
      { kind: "key_result", id: crypto.randomUUID(), itemId: "kr" },
      { kind: "project", id: crypto.randomUUID(), itemId: "p" },
      manual,
    ],
    days: {
      "2026-12-15": { values: { [manual.id]: 4.127654321 } },
      [date]: { action: "Shorter checkout", note: "Check again Friday", taskIds: ["task1"], values: { [manual.id]: 0 } },
    },
  };
}

function setup(t) {
  const f = fixture(t);
  f.sql.exec(migration);
  let actor = { ownerId: "w", userId: "u2", role: "member" };
  const api = compile(route, {
    "cloudflare:workers": { env: { DB: f.db } },
    "@/lib/pace-data": { authorizeRequest: async () => actor },
    "@/lib/daily-iteration": storage,
  });
  async function request(method, value, workspaceId = "w", origin = "https://okri.ai") {
    const url = "https://okri.ai/api/daily/iteration" + (workspaceId ? "?workspaceId=" + workspaceId : "");
    const headers = { origin, "Content-Type": "application/json" };
    const body = typeof value === "string" ? value : JSON.stringify(value);
    const response = await api[method](new Request(url, { method, body, headers }));
    if (response.status !== 401) assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    return { status: response.status, ...await response.json() };
  }
  return { ...f, request, login(value) { actor = value; }, put: board => request("PUT", { board }) };
}

test("board round trip preserves row order, date gaps, exact values and zero without modifying KR or daily reports", async t => {
  const f = setup(t);
  const daily = () => f.sql.prepare("SELECT * FROM daily_submissions").all();
  const items = () => f.sql.prepare("SELECT * FROM items").all();
  const before = [daily(), items()];
  assert.deepEqual(await f.request("GET"), { status: 200, boards: [] });
  const input = board();
  const saved = { ...input, version: 1 };
  assert.deepEqual(await f.put(input), { status: 200, board: saved });
  assert.deepEqual(await f.request("GET"), { status: 200, boards: [saved] });
  const changed = { ...saved, rows: [saved.rows[2], saved.rows[0]], days: { [date]: { action: "Change CTA" } } };
  assert.deepEqual(await f.put(changed), { status: 200, board: { ...changed, version: 2 } });
  assert.deepEqual(await f.request("DELETE", { id: input.id, version: 2 }), { status: 200, ok: true });
  assert.deepEqual((await f.request("GET")).boards, []);
  assert.deepEqual([daily(), items()], before);
  assert.equal(f.sql.prepare("SELECT revision FROM workspace_backup_state WHERE owner_id='w'").get().revision, 3);
  assert.equal(f.sql.prepare("SELECT revision FROM workspace_backup_state WHERE owner_id='other'").get().revision, 0);
});

test("concurrent creation and updates are atomic, retries are idempotent and deletion requires the latest version", async t => {
  const f = setup(t);
  const b = board();
  const [a, retry] = await Promise.all([f.put(b), f.put(b)]);
  assert.equal(a.board.version, 1);
  assert.deepEqual(a, retry);
  const results = await Promise.all(["A", "B"].map(title => f.put({ ...a.board, title })));
  assert.deepEqual(results.map(x => x.status).sort(), [200, 409]);
  const current = results.find(x => x.status === 200).board;
  assert.equal(current.version, 2);
  assert.deepEqual((await f.put({ ...current, version: 1 })).board, current);
  assert.equal((await f.request("DELETE", { id: b.id, version: 1 })).code, "iteration_conflict");
  assert.equal((await f.request("GET")).boards[0].version, 2);
  assert.equal((await f.request("DELETE", { id: b.id, version: 2 })).status, 200);
  assert.equal((await f.put({ ...current, title: "Resurrect" })).code, "iteration_conflict");
});

test("workspace switch, same-origin, read-only, authentication and cross-tenant IDs are guarded", async t => {
  const f = setup(t);
  const b = (await f.put(board())).board;
  for (const workspace of ["other", ""]) {
    assert.equal((await f.request("GET", undefined, workspace)).code, "iteration_workspace_changed");
    assert.equal((await f.request("PUT", { board: b }, workspace)).status, 409);
    assert.equal((await f.request("DELETE", { id: b.id, version: 1 }, workspace)).status, 409);
  }
  assert.equal((await f.request("PUT", { board: b }, "w", "https://outside.invalid")).status, 403);
  f.login({ ownerId: "w", role: "viewer" });
  assert.deepEqual((await f.request("GET")).boards, [b]);
  assert.equal((await f.put({ ...b, title: "Overwrite" })).status, 403);
  assert.equal((await f.request("DELETE", { id: b.id, version: 1 })).status, 403);
  f.login({ ownerId: "other", role: "owner" });
  assert.deepEqual((await f.request("GET", undefined, "other")).boards, []);
  const foreign = { ...b, version: 0, title: "Other board" };
  assert.equal((await f.request("PUT", { board: foreign }, "other")).code, "iteration_target_missing");
  const local = { ...foreign, rows: [b.rows[2]], days: {} };
  assert.equal((await f.request("PUT", { board: local }, "other")).status, 200);
  f.sql.exec("DELETE FROM workspaces WHERE id='other'");
  assert.equal(f.sql.prepare("SELECT count(*) AS n FROM daily_iteration_boards WHERE owner_id='other'").get().n, 0);
  f.login({ ownerId: "w", role: "admin" });
  assert.deepEqual((await f.request("GET")).boards, [b]);
  f.login(Response.json({ code: "auth" }, { status: 401 }));
  assert.equal((await f.request("GET")).status, 401);
});

test("action history survives archived or deleted links, new invalid links are rejected", async t => {
  const f = setup(t);
  const saved = (await f.put(board())).board;
  f.sql.exec("UPDATE items SET archived_at='2026-12-18' WHERE id='p'; DELETE FROM items WHERE id='task1'");
  assert.equal((await f.put(board())).code, "iteration_target_missing");
  assert.equal((await f.put({ ...saved, days: { ...saved.days, "2026-12-18": { taskIds: ["task1"] } } })).code, "iteration_target_missing");
  const updated = { ...saved, title: "Still here" };
  assert.deepEqual((await f.put(updated)).board, { ...updated, version: 2 });
  assert.deepEqual((await f.request("GET")).boards[0].days, saved.days);
  const bad = board();
  assert.equal((await f.put({ ...bad, rows: [bad.rows[0], bad.rows[2]], days: { [date]: { taskIds: ["kr"] } } })).code, "iteration_target_missing");
  assert.equal((await f.put({ ...bad, rows: [{ ...bad.rows[0], itemId: "task2" }], days: {} })).code, "iteration_target_missing");
});

test("strict validation rejects impossible dates, forged cells and non-finite values", async t => {
  const f = setup(t);
  const b = board();
  for (const invalid of [
    { title: " " }, { id: "board" }, { version: -1 }, { ownerId: "other" }, { rows: [] },
    { rows: [...b.rows, { ...b.rows[0], id: crypto.randomUUID() }] },
    { rows: [...b.rows, b.rows[2]] },
    { days: { "2026-02-29": { action: "No" } } },
    { days: { [date]: { note: "x".repeat(1001) } } },
    { days: { [date]: { taskIds: ["task1", "task1"] } } },
    { days: { [date]: { values: { [b.rows[0].id]: 0 } } } },
    { days: { [date]: { values: { [crypto.randomUUID()]: 3 } } } },
    { days: { [date]: { values: { [b.rows[2].id]: Infinity } } } },
  ]) assert.equal((await f.put({ ...b, ...invalid })).code, "iteration_invalid");
  assert.equal((await f.request("PUT", "{")).status, 400);
  assert.equal((await f.request("PUT", "x".repeat(1024 * 1024 + 1))).status, 413);
  assert.deepEqual((await f.request("GET")).boards, []);
});

test("workspace board quota protects backups and still allows existing boards to shrink", async t => {
  const f = setup(t);
  const days = {};
  for (let i = 0; i < 300; i++) days[new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10)] = { action: "가".repeat(900) };
  const first = (await f.put({ ...board(), days })).board;
  assert.equal((await f.put({ ...board(), days })).status, 200);
  assert.equal((await f.put({ ...board(), days })).code, "iteration_storage_full");
  assert.equal((await f.put({ ...first, days: {} })).status, 200);
  for (let i = 2; i < 20; i++) assert.equal((await f.put(board())).status, 200);
  assert.equal((await f.put(board())).code, "iteration_limit");
});
