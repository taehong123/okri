import assert from "node:assert/strict";
import test from "node:test";
import { compile, fixture, read } from "./helpers/daily-report-fixture.mjs";

const calendar = compile(await read("lib/project-metric-schedule-model.ts"));
const schedules = compile(await read("lib/project-metric-schedules.ts"), { "./project-metric-schedule-model": calendar });
const model = compile(await read("lib/kr-performance-model.ts"), { "./project-metric-schedule-model": calendar });
const operations = compile(await read("lib/project-operations.ts"), { "./kr-performance-model": model, "./project-metric-schedule-model": calendar });
const performance = compile(await read("lib/kr-performance.ts"), {
  "./project-metric-schedule-model": calendar, "./project-metric-schedules": schedules,
  "./kr-performance-model": model, "./project-operations": operations,
});
const formatter = compile(await read("lib/kr-metric-display-format.ts"));
const display = compile(await read("lib/kr-metric-display.ts"), { "./kr-performance-model": model, "./kr-metric-display-format": formatter });
const metrics = compile(await read("lib/daily-iteration-metrics.ts"), {
  "./kr-metric-display": display, "./kr-performance": performance, "./kr-performance-model": model,
  "./project-metric-schedule-model": calendar, "./project-metric-schedules": schedules,
});
const route = await read("app/api/daily/iteration/metrics/route.ts");
const migrations = await Promise.all(["0084_kr_performance", "0085_metric_ledger", "0086_metric_display"].map(name => read("drizzle/" + name + ".sql")));
const actor = { ownerId: "w", userId: "u", role: "owner" };
const rule = { source: "manual", input: "events", aggregation: "sum", period: "monthly",
  baseline: 100, target: 20, direction: "decrease", unit: "시간" };
const now = new Date("2026-12-03T08:00:00.000Z");
const range = { start: "2026-11-30", end: "2026-12-02", itemIds: ["kr"] };

function setup(t) {
  const f = fixture(t);
  for (const sql of migrations) f.sql.exec(sql);
  let revision = 0;
  const write = (kind, effectiveDate, value, extra = {}) => performance.writePerformance(f.db, actor, "kr", {
    kind, value, effectiveDate, requestId: "req-" + revision, subjectId: "row-" + revision,
    expectedRevision: revision++, reason: "Dated record", ...extra,
  }, now);
  const connection = id => f.seed("kr_data_connections", {
    id: "c-" + id, owner_id: "w", kr_item_id: id, name: "data", endpoint_url: "https://example.test/private",
    unit: "%", baseline_value: 100, target_value: 0,
  });
  let count = 0;
  const sample = (itemId, time, value, extra = {}) => f.seed("kr_metric_observations", {
    id: "obs-" + count++, owner_id: "w", kr_item_id: itemId, source: "api", event_kind: "synced",
    current_value: value, baseline_value: 100, target_value: 0, unit: "%", observed_at: time, ...extra,
  });
  const load = (input = {}) => metrics.readDailyIterationMetrics(f.db, "w", { ...range, ...input }, now);
  return { ...f, load, write, connection, sample };
}

test("daily sum keeps zero, skips empty days and forecasts, separates estimates, and includes only one prior day", async t => {
  const f = setup(t);
  await f.write("rule", "2026-11-01", rule);
  for (const [date, value, extras] of [
    ["2026-11-28", 11], ["2026-11-29", 0], ["2026-11-30", 0.12, { isEstimate: true }], ["2026-11-30", 0.13],
    ["2026-12-01", 3, { purpose: "forecast" }], ["2026-12-02", 0.33], ["2026-12-03", 8],
  ]) await f.write("entry", date, { value, basis: "entry", ...extras });
  await display.saveMetricDisplaySettings(f.db, actor, "kr", { expectedRevision: 0, mode: "increment", increment: 0.1 });
  const before = f.sql.prepare("SELECT total_changes() AS changes").get().changes;
  const result = await f.load();
  assert.equal(result.start, range.start);
  assert.equal(result.end, range.end);
  const [row] = result.rows;
  assert.deepEqual(row, {
    itemId: "kr", source: "performance", unit: "시간", direction: "decrease", display: { mode: "increment", increment: 0.1 },
    points: {
      "2026-11-29": { value: 0, isEstimate: false },
      "2026-11-30": { value: 0.25, isEstimate: true },
      "2026-12-02": { value: 0.33, isEstimate: false },
    },
  });
  assert.equal(formatter.formatMetricValue(row.points["2026-11-30"].value, row.unit, row.display), "약 0.3시간");
  assert.deepEqual(await f.load(), result);
  assert.equal(f.sql.prepare("SELECT total_changes() AS changes").get().changes, before);
});

test("KR samples use the shared daily average, ignore incompatible units and do not allocate the parent metric to a project", async t => {
  const f = setup(t);
  await f.write("rule", "2026-11-28", rule);
  await f.write("entry", "2026-11-29", { value: 72, basis: "old unit" });
  await f.write("rule", "2026-11-30", { ...rule, input: "samples", aggregation: "average", unit: "건" });
  for (const value of [4, 8]) await f.write("entry", "2026-11-30", { value, basis: "sample" });
  const [kr, project] = (await f.load({ itemIds: ["kr", "p"] })).rows;
  assert.deepEqual(kr.points, { "2026-11-30": { value: 6, isEstimate: false } });
  assert.equal(kr.unit, "건");
  assert.equal(project.source, "none");
  assert.deepEqual(project.points, {});
});

test("KR ratio pools parts and deduplicates API snapshots using the KR time zone", async t => {
  const f = setup(t);
  f.connection("kr");
  await f.write("rule", "2026-11-01", { ...rule, source: "api", input: "ratio", aggregation: "ratio", unit: "%",
    timezone: "America/New_York", numeratorPath: "views", denominatorPath: "users", snapshotKeyPath: "id" });
  for (const [key, time, numerator, denominator] of [
    ["a", "2026-11-30T23:00:00Z", 8, 10], ["b", "2026-12-01T02:00:00Z", 2, 30],
    ["a", "2026-12-01T13:00:00Z", 8, 10], ["empty", "2026-12-02T10:00:00Z", 0, 0],
  ]) f.sample("kr", time, denominator ? numerator / denominator * 100 : 0, { numerator, denominator, snapshot_key: key });
  assert.deepEqual((await f.load()).rows[0].points, { "2026-11-30": { value: 25, isEstimate: false } });
});

test("linked projects show only their credited records, respecting posted dates, pauses, and manual replacements", async t => {
  const f = setup(t);
  await f.write("rule", "2026-11-28", { ...rule, source: "projects" });
  await f.write("project", "2026-11-29", { mode: "daily", amount: 2, startDate: "2026-11-29",
    pauses: [{ startDate: "2026-12-01", endDate: "2026-12-01" }], operating: true, isEstimate: true, basis: "estimated" }, { subjectId: "p" });
  await f.write("entry", "2026-11-30", { value: 0, projectId: "p", basis: "correction" });
  f.seed("items", { id: "other-project", owner_id: "w", kind: "project", parent_id: "i", title: "Other" });
  await f.write("entry", "2026-11-30", { value: 7, projectId: "other-project", basis: "reported" });
  await performance.runDueMetricRollups(f.db, now);
  const [project, kr] = (await f.load({ itemIds: ["p", "kr", "p"] })).rows;
  assert.equal(project.source, "contribution");
  assert.deepEqual(project.points, {
    "2026-11-29": { value: 2, isEstimate: true },
    "2026-11-30": { value: 0, isEstimate: false },
    "2026-12-02": { value: 2, isEstimate: true },
  });
  assert.deepEqual(kr.points["2026-11-30"], { value: 7, isEstimate: false });
  assert.equal(kr.points["2026-12-01"], undefined);
  f.connection("p");
  f.sample("p", "2026-11-30T00:00:00Z", 17);
  const own = (await f.load({ itemIds: ["p"] })).rows[0];
  assert.equal(own.source, "api");
  assert.deepEqual(own.points, { "2026-11-30": { value: 17, isEstimate: false } });
});

test("legacy/API snapshots use last value for the workspace day and never fill missing dates", async t => {
  const f = setup(t);
  f.connection("p");
  f.sample("p", "2026-11-29T14:30:00Z", 0);
  f.sample("p", "2026-11-29T15:00:00Z", 12);
  f.sample("p", "2026-11-30T10:30:00Z", 14);
  f.sample("p", "2026-11-30T12:30:00Z", 2, { unit: "건" });
  f.sample("p", "2026-11-30T13:30:00Z", 3, { source: "projects" });
  f.sample("p", "2026-12-04T12:30:00Z", 99);
  f.seed("kr_project_metrics", { id: "m", owner_id: "w", kr_item_id: "kr", starting_value: 0, target_value: 50, unit: "건" });
  f.sample("kr", "2026-12-02T03:00:00Z", 21, { source: "projects", unit: "건", is_estimate: 1 });
  const [api, legacy] = (await f.load({ itemIds: ["p", "kr"], end: "2026-12-08" })).rows;
  assert.equal(api.direction, "decrease");
  assert.deepEqual(api.points, { "2026-11-29": { value: 0, isEstimate: false }, "2026-11-30": { value: 14, isEstimate: false } });
  assert.equal(legacy.source, "projects");
  assert.deepEqual(legacy.points, { "2026-12-02": { value: 21, isEstimate: true } });
});

test("date window and item list are bounded, while arbitrary workspace item IDs are bound safely", async t => {
  const f = setup(t);
  for (const invalid of [
    { start: "2026-11-31" }, { start: "2026-10-01" }, { start: "2026-12-03" }, { end: null },
    { itemIds: [] }, { itemIds: [""] }, { itemIds: Array(21).fill("kr") },
  ]) await assert.rejects(f.load(invalid), { status: 400 });
  f.seed("items", { id: "hidden", owner_id: "other", kind: "key_result", title: "hidden" });
  f.seed("items", { id: "removed", owner_id: "w", kind: "key_result", title: "removed", archived_at: "2026-11-20" });
  const result = await f.load({ start: "2026-11-02", itemIds: ["hidden", "removed", "task1", "i", "x' OR 1=1", "kr"] });
  assert.deepEqual(result.rows.map(r => r.itemId), ["kr"]);
  assert.deepEqual(result.rows[0].points, {});
});

test("read-only route rejects a stale or missing workspace and returns private responses for viewers", async t => {
  const f = setup(t);
  const api = compile(route, {
    "cloudflare:workers": { env: { DB: f.db } }, "@/lib/pace-data": { authorizeRequest: async () => ({ ...actor, role: "viewer" }) },
    "@/lib/kr-performance": performance, "@/lib/daily-iteration-metrics": metrics,
  });
  assert.deepEqual(Object.keys(api), ["GET"]);
  const readRoute = suffix => api.GET(new Request("https://example.test/api/daily/iteration/metrics?itemId=p&itemId=kr&start=2026-11-30&end=2026-12-02" + suffix));
  for (const id of ["", "&workspaceId=other"]) {
    const stale = await readRoute(id);
    assert.equal(stale.status, 409);
    assert.equal((await stale.json()).code, "iteration_workspace_changed");
  }
  const response = await readRoute("&workspaceId=w");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const result = await response.json();
  assert.deepEqual(result.rows.map(r => r.itemId), ["p", "kr"]);
  assert.ok(!JSON.stringify(result).includes("endpoint"));
});
