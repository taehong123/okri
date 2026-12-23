import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../lib/growth-report.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const { growthReport } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

const now = Date.parse("2027-01-04T12:00:00+09:00"); // Monday
const hour = 3_600_000;
const hit = (event, hoursAgo, visitor, user = null, extra = {}) => ({
  event, visitor, user_id: user, workspace_id: null, channel: "direct", internal: 0,
  created_at: new Date(now - hoursAgo * hour).toISOString(), ...extra,
});
const counts = path => path.map(({ count }) => count);

test("seven inclusive KST dates, no prior visits, invalid dates or events after the cutoff", () => {
  const rows = [
    hit("landing_view", 156, "at-start"), hit("landing_view", 156.001, "before-start"),
    hit("landing_view", 0, "at-end"), hit("landing_view", -0.001, "future"),
    hit("landing_view", 2, "bad-time", null, { created_at: "bad" }),
  ];
  const report = growthReport(rows, 7, now);
  assert.equal(report.from, "2026-12-29");
  assert.equal(report.to, "2027-01-04");
  assert.equal(report.visitors, 2);
  assert.deepEqual(report.funnel[0], { event: "landing_view", count: 2, dropoff: 1, pending: 1 });
  assert.equal(growthReport(rows, 14, now).visitors, 3);
  assert.equal(growthReport(rows, 30, now).from, "2026-12-06");
  assert.throws(() => growthReport([], 8, now), RangeError);
});

test("one ordered path across devices, retries and two KST dates credits the first channel", () => {
  const history = [
    hit("landing_view", 15, "a", null, { channel: "partner" }),
    hit("login_start", 14, "a"),
    hit("workspace_open", 13, "a", "person"),
    hit("item_created", 12.1, "a", "person"),
    hit("landing_view", 12.05, "b", null, { channel: "community" }),
    hit("board_saved", 12, "b", "person"),
  ];
  const rows = [...history, ...history].reverse();
  const original = structuredClone(rows);
  const report = growthReport(rows, 7, now, "partner");
  assert.deepEqual(counts(report.funnel), [1, 1, 1, 1, 1]);
  assert.equal(report.signals.returnEligible, 1);
  assert.equal(report.signals.returned, 1);
  assert.deepEqual(report.channels, [{ channel: "partner", visitors: 1, activated: 1, requests: 0 }]);
  const other = growthReport(rows, 7, now, "community");
  assert.equal(other.visitors, 0);
  assert.equal(other.signals.firstWork, 0);
  assert.deepEqual(other.channels, report.channels);
  assert.deepEqual(rows, original);
});

test("a skipped stage or earlier work cannot advance the ordered path, direct users still count", () => {
  const rows = [
    hit("workspace_open", 90, "a", "u"),
    hit("daily_submitted", 80, "a", "u"),
    hit("landing_view", 75, "a"),
    hit("login_start", 24, "a"),
    hit("login_start", 1, "a"),
    hit("landing_view", 28, "guest"),
    hit("login_start", 23.99, "guest"),
    hit("workspace_open", 1, "direct", "u2"),
    hit("invite_created", 1, "direct", "u2"),
    hit("member_joined", 1, "direct", "u2"),
    hit("feedback_sent", 1, "direct", "u2"),
    hit("signup", 1, "direct", "u2"),
    hit("daily_submitted", 1, "direct", "u2"),
    hit("board_saved", 0.5, "direct", "u2"),
  ];
  const report = growthReport(rows, 7, now);
  assert.deepEqual(counts(report.funnel), [2, 2, 0, 0, 0]);
  assert.deepEqual(report.funnel[1], { event: "login_start", count: 2, dropoff: 1, pending: 1 });
  assert.deepEqual(report.signals, {
    signedIn: 2, signups: 1, firstWork: 2, returnEligible: 1, returned: 0, invites: 1, joined: 1,
    feedback: 1, requests: 0, onboardingStarted: 0, onboardingCompleted: 0,
  });
  assert.equal(report.channels[0].activated, 0);
});

test("pilot CTA and requests can convert without completing the demo; show direct requests separately", () => {
  const rows = [
    hit("pilot_view", 80, "a", null, { channel: "community" }),
    hit("pilot_cta", 50, "a"),
    hit("pilot_requested", 25, "a", "u"),
    hit("pilot_view", 48, "b"),
    hit("demo_complete", 30, "b"),
    hit("demo_complete", 2, "b"),
    hit("pilot_view", 4, "c"),
    hit("pilot_cta", 2, "c"),
    hit("pilot_requested", 1, "direct", "u2"),
  ];
  const r = growthReport(rows, 7, now);
  assert.equal(r.visitors, 3);
  assert.equal(r.demoCompleted, 1);
  assert.equal(r.signals.requests, 2);
  assert.deepEqual(r.pilot, [
    { event: "pilot_view", count: 3, dropoff: 1, pending: 0 },
    { event: "pilot_cta", count: 2, dropoff: 0, pending: 1 },
    { event: "pilot_requested", count: 1, dropoff: 0, pending: 0 },
  ]);
  assert.deepEqual(r.channels[1], { channel: "community", visitors: 1, activated: 0, requests: 1 });
});

test("arriving signed in bypasses only the ordered login path, even with a later anonymous view", () => {
  const report = growthReport([
    hit("pilot_view", 80, "a", "existing", { channel: "community" }),
    hit("demo_complete", 79, "a", "existing"),
    hit("pilot_cta", 77, "a", "existing"),
    hit("workspace_open", 76, "a", "existing"),
    hit("pilot_requested", 75, "a", "existing"),
    hit("daily_submitted", 72, "a", "existing", { workspace_id: "team" }),
    hit("landing_view", 48, "a"),
    hit("landing_view", 46, "b", "other"),
    hit("landing_view", 2, "guest"),
  ], 7, now);
  assert.equal(report.visitors, 3);
  assert.deepEqual(report.funnel[0], { event: "landing_view", count: 1, dropoff: 0, pending: 1 });
  assert.deepEqual(counts(report.pilot), [1, 1, 1]);
  assert.equal(report.demoCompleted, 1);
  assert.equal(report.signals.signedIn, 1);
  assert.equal(report.signals.firstWork, 1);
  assert.equal(report.signals.requests, 1);
  assert.equal(report.teams.active, 1);
  assert.deepEqual(report.channels.find(c => c.channel === "community"),
    { channel: "community", visitors: 1, activated: 1, requests: 1 });
});

test("internal flags apply across prior dates, devices and anonymous precursors; opt in explicitly", () => {
  const rows = [
    hit("workspace_open", 180, "old", "staff", { internal: 1 }),
    hit("landing_view", 80, "a"),
    hit("workspace_open", 70, "a", "staff"),
    hit("pilot_view", 70, "b"),
    hit("workspace_open", 65, "b", "tester", { internal: 1 }),
    hit("item_created", 10, "later", "tester", { workspace_id: "work" }),
    hit("landing_view", 12, "external"),
  ];
  const report = growthReport(rows, 7, now);
  assert.equal(report.visitors, 1);
  assert.equal(report.signals.signedIn, 0);
  assert.equal(report.teams.active, 0);
  const includingStaff = growthReport(rows, 7, now, "all", true);
  assert.equal(includingStaff.visitors, 3);
  assert.equal(includingStaff.signals.signedIn, 2);
  assert.equal(includingStaff.teams.active, 1);
});

test("shared devices never merge accounts or expose an identifier in the report", () => {
  const rows = [
    hit("landing_view", 81, "secret-browser", null, { channel: "secret-email@example.com" }),
    hit("login_start", 80, "secret-browser"),
    hit("workspace_open", 65, "secret-browser", "secret-account-A"),
    hit("item_created", 51, "secret-browser", "secret-account-B", { workspace_id: "secret-team" }),
    hit("board_saved", 2, "guest"),
    hit("pilot_requested", 2, "guest"),
    hit("landing_view", 2, ""),
    hit("daily_submitted", 1, "secret-browser"),
  ];
  const report = growthReport(rows, 7, now);
  assert.deepEqual(counts(report.funnel), [1, 1, 0, 0, 0]);
  assert.equal(report.signals.firstWork, 1);
  assert.equal(report.signals.returned, 0);
  assert.equal(report.signals.requests, 0);
  assert.equal(report.channels[0].channel, "other");
  assert.ok(!JSON.stringify(report).includes("secret"));
});

test("engagement requires two distinct contributors in the same Monday week, repeat requires adjacent weeks", () => {
  const at = (hours, team, user) => hit("item_created", hours, team + hours + user, user, { workspace_id: team });
  const rows = [
    at(12.01, "repeat", "a"), at(12.01, "repeat", "b"),
    at(12, "repeat", "a"), at(12, "repeat", "b"),
    at(190, "gap", "x"), at(190, "gap", "y"), at(2, "gap", "x"), at(1, "gap", "y"),
    at(12, "new", "x"), at(1, "new", "y"),
    at(24, "lone", "x"), at(22, "lone", "x"), at(1, "lone", "y"),
    hit("invite_created", 20, "other", "u", { workspace_id: "other" }),
  ];
  assert.deepEqual(growthReport(rows, 14, now).teams, { active: 4, engaged: 3, eligible: 2, repeat: 1 });
});

test("incomplete onboarding is attributed only to the last recognized setup step per participant", () => {
  const rows = [
    hit("onboarding_started", 24, "a", "a"),
    hit("setup_goal", 23, "a", "a"),
    hit("setup_review", 2, "a", "a"),
    hit("setup_secret_value", 1, "a", "a"),
    hit("onboarding_started", 14, "b", "b"),
    hit("setup_workspace", 13, "b", "b"),
    hit("onboarding_complete", 12, "b", "b"),
    hit("setup_purpose", 1, "c", "c"),
  ];
  const report = growthReport(rows, 7, now);
  assert.deepEqual(report.onboardingExit, [{ event: "setup_review", count: 1 }]);
  assert.equal(report.signals.onboardingStarted, 2);
  assert.equal(report.signals.onboardingCompleted, 1);
});

test("setup mount tolerates out-of-order delivery without crediting an old step or hiding a later one", () => {
  const rows = [
    hit("setup_purpose", 2 + 1 / 3600, "a", "a"),
    hit("onboarding_started", 2, "a", "a"),
    hit("setup_purpose", 2 + 1 / 3600, "b", "b"),
    hit("onboarding_started", 2, "b", "b"),
    hit("setup_results", 1, "b", "b"),
    hit("setup_review", 3, "c", "c"),
    hit("onboarding_started", 2, "c", "c"),
  ];
  assert.deepEqual(growthReport(rows.reverse(), 7, now).onboardingExit, [
    { event: "setup_purpose", count: 1 },
    { event: "setup_results", count: 1 },
  ]);
});

test("meeting trial, signup and first workspace creation stay separate from AI requests",()=>{
  const history = [hit("meeting_view",30,"a"),hit("meeting_preview",29,"a"),hit("meeting_start",28,"a"),
    hit("landing_view",27,"a"),hit("login_start",26,"a"),hit("workspace_open",25,"a","u"),
    hit("quick_task",24,"a","u",{workspace_id:"team"}),hit("item_created",23,"a","u",{workspace_id:"other"})];
  let r = growthReport(history,7,now);
  assert.deepEqual(counts(r.meeting),[1,1,1]);
  assert.equal(r.free.preview,1);
  assert.equal(r.free.taskSaved,0);
  assert.equal(r.free.task,1);
  assert.equal(r.visitors,1);
  history.push(hit("item_created",20,"a","u",{workspace_id:"team"}));
  r = growthReport(history,7,now);
  assert.equal(r.free.taskSaved,1);
  assert.equal(r.free.authenticated,0);
  assert.deepEqual(counts(r.funnel),[1,1,1,1,0]);
});
