import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { compile, read } from "./helpers/daily-report-fixture.mjs";

const growthSchema = await read("drizzle/0089_growth.sql");
const feedbackSchema = await read("drizzle/0088_product_feedback.sql");
const channels = compile(await read("lib/growth-channels.ts"));
const eventsSource = await read("lib/growth-events.ts");
const viewerSource = await read("lib/growth-viewer.ts");
const growthSource = await read("app/api/growth/route.ts");
const reportSource = await read("app/api/growth/report/route.ts");
const storage = compile(await read("lib/growth-storage.ts"));
const report = compile(await read("lib/growth-report.ts"));
const start = Date.parse("2027-01-03T14:59:50.000Z"); // Sunday 23:59:50 KST
const origin = "https://okri.example";
const visitor = "968babd2-8be4-40f5-ab73-48dbb3d192c7";
const consent = "okri_visit=" + visitor;
const cookies = (user, id = visitor) => "okri_visit=" + id + (user ? "; __Host-okri_session=" + user : "");
const get = (user, search = "", headers = {}) =>
  new Request(origin + "/api/growth/report" + search, { headers: { cookie: cookies(user), ...headers } });
const post = (event, headers = {}, body = JSON.stringify({ event })) =>
  new Request(origin + "/api/growth", {
    method: "POST", headers: { origin, cookie: consent, "content-type": "application/json", ...headers }, body,
  });

function fixture(t) {
  let clock = start;
  t.mock.method(Date, "now", () => clock);
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email_normalized TEXT, created_at TEXT);
    CREATE TABLE workspaces(id TEXT PRIMARY KEY);
    CREATE TABLE integration_tokens(user_id TEXT,workspace_id TEXT,provider TEXT,name TEXT,created_at TEXT,last_used_at TEXT);
    INSERT INTO workspaces VALUES ('team-a'), ('team-b');
    ${growthSchema}
    ${feedbackSchema}
  `);
  for (const id of ["operator", "internal", "regular", "recent", "review", "unseen"]) {
    const email = id === "review" ? "test@okri.invalid" : id + "@example.org";
    const age = ["recent", "unseen"].includes(id) ? 30_000 : 7_200_000;
    sql.prepare("INSERT INTO users VALUES (?,?,?)").run(id, email, new Date(start - age).toISOString());
  }
  sql.exec("INSERT INTO growth_access VALUES ('operator','operator'), ('internal','internal')");
  const prepare = (query, params = []) => ({
    bind: (...values) => prepare(query, values),
    all: async () => ({ results: sql.prepare(query).all(...params) }),
    first: async column => {
      const row = sql.prepare(query).get(...params);
      return (column ? row?.[column] : row) ?? null;
    },
    run: async () => sql.prepare(query).run(...params),
  });
  const DB = { prepare };
  const mocks = {
    "./growth-channels": channels,
    "cloudflare:workers": { env: { DB } },
    "@/lib/pace-data": {
      async authorizeRequest(request) {
        const session = request.headers.get("cookie")?.match(/__Host-(?:okri|okrptr)_session=([^;]+)/)?.[1];
        if (!session || session === "expired") return new Response(null, { status: 401 });
        return { userId: session, ownerId: "team-a", role: "owner", apiToken: session === "token" };
      },
    },
    "@/lib/growth-storage": storage,
    "@/lib/growth-report": report,
  };
  const events = compile(eventsSource, mocks);
  mocks["@/lib/growth-events"] = events;
  mocks["@/lib/growth-viewer"] = compile(viewerSource, mocks);
  return {
    DB, sql, events, growth: compile(growthSource, mocks), report: compile(reportSource, mocks),
    count: () => sql.prepare("SELECT count(*) n FROM growth_events").get().n,
    tick: ms => { clock += ms; },
  };
}

test("anonymous capture honors privacy preferences, a random visit identifier and a closed channel list", async t => {
  const { events, growth, count } = fixture(t);
  for (const headers of [
    { cookie: "" }, { cookie: "okri_visit=raw-identifier" }, { cookie: "not_" + consent },
    { DNT: "1" }, { "Sec-GPC": "1" },
  ]) {
    const request = post("landing_view", headers);
    assert.equal(events.visit(request), null);
    assert.equal((await growth.POST(request)).status, 204);
  }
  assert.equal(count(), 0);
  assert.deepEqual(events.visit(get()), { visitor, channel: "direct" });
  assert.deepEqual(events.visit(get(null, "", { cookie: consent + "; okri_source=partner" })), { visitor, channel: "partner" });
  assert.deepEqual(events.visit(get(null, "", { cookie: consent + "; okri_source=private@example.org" })), { visitor, channel: "other" });
});

test("ingestion rejects foreign origins, invalid payloads and attempts to submit server-only events", async t => {
  const { growth, count } = fixture(t);
  for (const headers of [{ origin: "https://foreign.example" }, { "content-type": "text/plain" }, { authorization: "Bearer mock" }]) {
    assert.equal((await growth.POST(post("pilot_view", headers))).status, 403);
  }
  for (const body of ["{", "null", '{"event":"landing_view","user_id":"operator"}', '{"event":"customer data"}']) {
    assert.equal((await growth.POST(post(null, {}, body))).status, 400);
  }
  const oversized = await growth.POST(post("pilot_view", {}, "x".repeat(129)));
  assert.equal(oversized.status, 413);
  assert.equal((await growth.POST(post("pilot_view", { "content-length": "200" }))).status, 413);
  for (const event of ["workspace_open", "setup_goal", "onboarding_started"]) {
    assert.equal((await growth.POST(post(event))).status, 401);
  }
  for (const event of ["item_created", "pilot_requested", "feedback_sent", "signup", "member_joined", "board_saved"]) {
    assert.equal((await growth.POST(post(event, { cookie: cookies("regular") }))).status, 400);
  }
  assert.equal(count(), 0);
});

test("retry suppression is scoped to account, workspace and event, and resets across KST midnight", async t => {
  const { DB, sql, events, growth, count, tick } = fixture(t);
  const responses = await Promise.all(Array.from({ length: 4 }, () => growth.POST(post("pilot_view"))));
  assert.ok(responses.every(r => r.status === 204 && r.headers.get("cache-control").includes("no-store")));
  assert.equal(count(), 1);
  for (const user of ["regular", "regular", "recent"]) {
    assert.equal((await growth.POST(post("workspace_open", { cookie: cookies(user) }))).status, 204);
  }
  assert.equal(count(), 3);
  await events.recordEvent(DB, get(), "workspace_open", "regular", "team-b");
  assert.equal(count(), 4);
  tick(10_000);
  await growth.POST(post("pilot_view"));
  assert.equal(count(), 5);
  tick(59_000);
  await growth.POST(post("pilot_view"));
  assert.equal(count(), 5);
  tick(2_000);
  await growth.POST(post("pilot_view"));
  assert.equal(count(), 6);
  assert.equal(sql.prepare("SELECT count(*) n FROM growth_events WHERE user_id='regular' AND workspace_id='team-a'").get().n, 1);
});

test("only browser user actions count, and telemetry errors cannot stop customer writes", async t => {
  const { sql, events, count } = fixture(t);
  const auth = { userId: "regular", ownerId: "team-a", apiToken: false };
  await events.recordBusiness(get(), { ...auth, apiToken: true }, "board_saved");
  await events.recordBusiness(get(null, "", { authorization: "Bearer mock" }), auth, "board_saved");
  await events.recordBusiness(get(null, "", { DNT: "1" }), auth, "board_saved");
  await events.recordBusiness(get(null, "", { cookie: "" }), auth, "board_saved");
  assert.equal(count(), 0);
  await events.recordBusiness(get("regular"), auth, "member_joined", "team-b");
  assert.equal(sql.prepare("SELECT workspace_id FROM growth_events").get().workspace_id, "team-b");
  sql.exec("DROP TABLE growth_events");
  await assert.doesNotReject(events.recordBusiness(get("regular"), auth, "item_created"));
});

test("session-only operator checks block bearer, expired, local, internal and workspace owner accounts", async t => {
  const { sql, growth, report } = fixture(t);
  for (const request of [get(), get("expired"), get("local-user"), get("token"), get("operator", "", { authorization: "Bearer mock" })]) {
    assert.equal((await report.GET(request)).status, 401);
  }
  for (const user of ["internal", "regular", "review"]) {
    assert.equal((await report.GET(get(user))).status, 403);
    assert.deepEqual(await (await growth.GET(get(user))).json(), { operator: false });
  }
  for (const query of ["?days=90", "?days=-1", "?channel=unknown"]) {
    assert.equal((await report.GET(get("operator", query))).status, 400);
  }
  for (const status of ["open", "reopened", "replied", "resolved"]) {
    sql.prepare("INSERT INTO product_feedback VALUES (?, 'recent', ?, 'pilot', 'private', ?, '[]', 1, 1, ?, ?)")
      .run(status, status, status, new Date(start).toISOString(), new Date(start).toISOString());
  }
  assert.deepEqual(await (await growth.GET(get("operator"))).json(), { operator: true, pending: 2 });
  const legacy = get(null, "", { cookie: "__Host-okrptr_session=operator" });
  assert.equal((await report.GET(legacy)).status, 200);
  sql.exec("DELETE FROM growth_access WHERE user_id='operator'");
  assert.equal((await report.GET(get("operator"))).status, 403);
});

test("an oversized cohort is unavailable instead of producing a partial conversion report", async t => {
  const { report } = fixture(t);
  const query = t.mock.method(storage, "loadGrowthEvents", async () => new Array(100001));
  assert.equal((await report.GET(get("regular"))).status, 403);
  assert.equal(query.mock.callCount(), 0);
  const response = await report.GET(get("operator"));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { code: "report_over_limit" });
});

test("storage and operator endpoint return aggregate counts without user fields, unobserved users or feedback content", async t => {
  const { DB, sql, growth, report, events, tick } = fixture(t);
  for (const [index, user] of ["regular", "recent", "review", "operator", "internal"].entries()) {
    const id = visitor.slice(0, -1) + index;
    const source = "; okri_source=community";
    const guest = { cookie: cookies(null, id) + source };
    const member = { cookie: cookies(user, id) + source };
    for (const event of ["pilot_view", "pilot_cta", "login_start"]) {
      await growth.POST(post(event, guest));
      tick(10);
    }
    await growth.POST(post("workspace_open", member));
    tick(10);
    const auth = { userId: user, ownerId: "team-a", apiToken: false };
    await events.recordBusiness(get(user, "", member), auth, "daily_submitted");
    await events.recordBusiness(get(user, "", member), auth, "pilot_requested");
  }
  // Users can still write to support after opting out of analytics. That
  // feedback must never be re-imported into a previously observed visit.
  sql.prepare("INSERT INTO product_feedback VALUES ('f', 'regular', 'r', 'idea', 'private', 'open', '[]', 1, 1, ?, ?)")
    .run(new Date(Date.now()).toISOString(), new Date(Date.now()).toISOString());
  const rows = await storage.loadGrowthEvents(DB, Date.now());
  assert.deepEqual(rows.filter(row => row.event === "signup").map(row => row.user_id), ["recent"]);
  assert.equal(rows.filter(row => row.user_id === "review" && row.internal).length, 3);
  assert.equal(rows.some(row => row.user_id === "unseen"), false);
  const response = await report.GET(get("operator", "?days=7&channel=community"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.match(response.headers.get("cache-control"), /no-store/);
  const body = await response.json();
  assert.equal(body.days, 7);
  assert.equal(body.visitors, 2);
  assert.equal(body.signals.signups, 1);
  assert.equal(body.signals.requests, 2);
  assert.equal(body.signals.feedback, 0);
  assert.equal(body.teams.engaged, 1);
  assert.deepEqual(body.pilot.map(stage => stage.count), [2, 2, 2]);
  assert.doesNotMatch(JSON.stringify(body), /recent|regular|@|team-a|private|user_id|workspace_id|968babd2/);
  const withStaff = await (await report.GET(get("operator", "?internal=1"))).json();
  assert.equal(withStaff.visitors, 5);
  assert.equal((await (await report.GET(get("operator", "?channel=partner"))).json()).visitors, 0);
  sql.exec("DELETE FROM users WHERE id='recent'");
  assert.equal(sql.prepare("SELECT count(*) n FROM growth_events WHERE user_id='recent'").get().n, 0);
  sql.exec("DELETE FROM workspaces WHERE id='team-a'");
  assert.equal(sql.prepare("SELECT count(*) n FROM growth_events WHERE workspace_id='team-a'").get().n, 0);
  tick(31 * 86_400_000);
  assert.deepEqual(await storage.loadGrowthEvents(DB, Date.now()), []);
});

test("AI activity uses only observed users and matching workspaces, never client success events", async t => {
  const { DB, sql, events, report, growth } = fixture(t);
  const when = new Date(start - 15000).toISOString();
  for (const [id, team, provider] of [["regular","team-b","claude"],["internal","team-a","chatgpt"],["unseen","team-a","claude_code"],["regular","team-a","other"]]) {
    sql.prepare("INSERT INTO integration_tokens VALUES (?,?,?,NULL,?,?)").run(id,team,provider,when,when);
  }
  await events.recordEvent(DB, get("regular"), "mcp_open", "regular", "team-a");
  await events.recordEvent(DB, get("regular"), "mcp_start", "regular", "team-a");
  assert.equal((await growth.POST(post("mcp_connected", {cookie:cookies("regular")}))).status,400);
  const check = async () => (await (await report.GET(get("operator"))).json()).free;
  assert.equal((await check()).authenticated,0);
  sql.prepare("INSERT INTO integration_tokens VALUES ('regular','team-a','chatgpt',NULL,?,NULL)").run(when);
  assert.equal((await check()).linked,1);
  assert.equal((await check()).authenticated,0);
  sql.prepare("INSERT INTO integration_tokens VALUES ('regular','team-a','claude',NULL,?,?)").run(when,when);
  assert.deepEqual(await check(),{preview:0,task:0,taskSaved:0,ai:0,mcpOpen:1,mcpStart:1,linked:1,authenticated:1});
});
