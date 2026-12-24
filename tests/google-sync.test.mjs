import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { compileLanguageModule } from "./helpers/language-fixture.mjs";

const source = await readFile(new URL("../lib/google-oauth.ts", import.meta.url), "utf8");
const oauth = compileLanguageModule(source);

test("Google integration requests separate Calendar and Tasks permissions", () => {
  assert.ok(oauth.googleScopes.includes(oauth.googleCalendarScope));
  assert.ok(oauth.googleScopes.includes(oauth.googleTasksScope));
  assert.equal(oauth.googleScopeGranted(`openid ${oauth.googleTasksScope}`, oauth.googleTasksScope), true);
  assert.equal(oauth.googleScopeGranted(`openid,${oauth.googleCalendarScope}`, oauth.googleCalendarScope), true);
  assert.equal(oauth.googleScopeGranted("openid email profile", oauth.googleTasksScope), false);
});

test("Google Tasks reuses the OKRI list and recreates a missing remote task", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? "GET", body: init.body ? JSON.parse(init.body) : null });
    if (calls.length === 1) return Response.json({ items: [{ id: "list-okri", title: "OKRI" }] });
    if (calls.length === 2) return new Response("", { status: 404 });
    return Response.json({ id: "task-new" });
  };
  try {
    const listId = await oauth.ensureGoogleTaskList("token");
    assert.equal(listId, "list-okri");
    const remote = await oauth.upsertGoogleTask("token", listId, "task-old", {
      title: "Prepare launch",
      notes: "OKRI Task",
      status: "needsAction",
    });
    assert.equal(remote.id, "task-new");
    assert.deepEqual(calls.map((call) => call.method), ["GET", "PATCH", "POST"]);
    assert.match(calls[1].url, /task-old$/);
    assert.equal(calls[2].body.title, "Prepare launch");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Google Tasks creates one OKRI list when none exists", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? "GET", body: init.body ? JSON.parse(init.body) : null });
    if (calls.length === 1) return Response.json({ items: [{ id: "other", title: "Personal" }] });
    return Response.json({ id: "created-list" });
  };
  try {
    assert.equal(await oauth.ensureGoogleTaskList("token"), "created-list");
    assert.deepEqual(calls.map((call) => call.method), ["GET", "POST"]);
    assert.deepEqual(calls[1].body, { title: "OKRI" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Calendar creation repairs a replay by patching the deterministic event ID", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? "GET", body: JSON.parse(init.body) });
    if (calls.length === 1) return new Response("", { status: 409 });
    return Response.json({ id: "okrirequest", htmlLink: "https://calendar.google.com/event" });
  };
  try {
    const remote = await oauth.upsertGoogleCalendarEvent("token", null, {
      id: "okrirequest",
      summary: "Planning",
      description: "",
      start: { dateTime: "2026-10-08T01:00:00.000Z", timeZone: "Asia/Seoul" },
      end: { dateTime: "2026-10-08T02:00:00.000Z", timeZone: "Asia/Seoul" },
    });
    assert.equal(remote.id, "okrirequest");
    assert.deepEqual(calls.map((call) => call.method), ["POST", "PATCH"]);
    assert.match(calls[1].url, /okrirequest$/);
    assert.equal(calls[0].body.id, "okrirequest");
    assert.equal("id" in calls[1].body, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
