import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = await readFile(new URL("../lib/slack-work-intake.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.CommonJS },
}).outputText;

function load(slackApi = async () => ({ messages: [] }), options = {}) {
  const loaded = { exports: {} };
  const runtime = options.env ?? {};
  const dependencies = {
    "cloudflare:workers": { env: runtime },
    "@/lib/billing": { BillingLimitError: class BillingLimitError extends Error {}, assertAiBudget: async () => ({ limitWon: 500, spentWonMicros: 0 }) },
    "@/lib/language-preferences": { readLanguagePreferences: async () => ({ resolvedLanguage: "ko" }) },
    "@/lib/pace-data": {
      getAiUsageSummary: async () => ({ spentWonMicros: 0, requestsToday: 0, requestsThisMinute: 0, workspaceRequestsToday: 0, workspaceRequestsThisMinute: 0 }),
      getWorkspaceRules: async () => ({ defaultPriority: "medium" }),
      reserveAiUsageEvent: async () => "reservation-a",
      finalizeAiUsageEvent: async () => {},
      releaseAiUsageReservation: async () => {},
      ...options.paceData,
    },
    "@/lib/slack-daily": { slackApi },
    "@/lib/slack-mcp-context": {
      missingSlackThreadSourceMessage: () => "Slack에서 원본 스레드 내용을 받지 못해 아무 업무도 저장하지 않았습니다.",
    },
    "@/lib/work-intake": {
      assertConcreteWorkInput: () => {},
      readWorkContext: async () => ({
        members: [{ id: "member-a", displayName: "A", isCurrent: true }],
        parents: [], routines: [], fallback: { id: "general-a", title: "General" },
      }),
      WORK_CLASSIFICATION: {},
      ...options.workIntake,
    },
  };
  new Function("require", "module", "exports", compiled)((name) => dependencies[name] ?? require(name), loaded, loaded.exports);
  return loaded.exports;
}

test("Slack thread reading keeps image-only messages as bounded Project attachments", async () => {
  const requests = [];
  const { readSlackThread } = load(async (_token, method, body) => {
    requests.push({ method, body });
    return {
      messages: [
        { user: "member-a", text: "", files: [{ id: "file-a", name: "error.png", mimetype: "image/png", size: 321, url_private_download: "https://files.slack.test/a" }] },
        { user: "member-a", text: "이 화면 오류 해결" },
      ],
      response_metadata: { next_cursor: "next" },
    };
  });
  const thread = await readSlackThread("token", { channel: "C1", channelType: "channel", user: "member-a", text: "", ts: "1.2" });
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0], { method: "conversations.replies", body: { channel: "C1", ts: "1.2" } });
  assert.equal(thread.truncated, true);
  assert.equal(thread.imageFiles.length, 1);
  assert.deepEqual(thread.imageFiles[0], {
    id: "file-a", name: "error.png", mimeType: "image/png", size: 321, urlPrivateDownload: "https://files.slack.test/a",
    sourceUser: "member-a", sourceTs: undefined, sourceBotId: undefined,
  });
  assert.equal(thread.messages.length, 1);
  assert.equal(thread.messages[0].text, "이 화면 오류 해결");
});

test("Slack thread reading includes the attached Huddle notes Canvas once", async () => {
  const requests = [];
  const { readSlackThread } = load(async (_token, method, body) => {
    requests.push({ method, body });
    if (method === "files.info") {
      return { file: {
        id: "canvas-1", title: "주간 허들 메모", is_huddle_canvas: true,
        canvas_metadata: { originating_huddle_id: "huddle-1" },
        plain_text: "결제 오류를 재현하고 오늘 수정한다.\n담당자: 박태홍",
      } };
    }
    return { messages: [{
      user: "member-a", text: "허들 스레드", ts: "1.0", subtype: "huddle_thread",
      room: { call_family: "huddle", created_by: "member-b", attached_file_ids: ["canvas-1", "canvas-1"] },
      files: [{ id: "canvas-1", is_huddle_canvas: true }],
    }] };
  });

  const thread = await readSlackThread("token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "<@BOT> 정리해 줘", ts: "1.2", threadTs: "1.0",
  });

  assert.deepEqual(requests.map((request) => request.method), ["conversations.replies", "files.info"]);
  assert.deepEqual(requests[1].body, { file: "canvas-1" });
  assert.equal(thread.messages.filter((message) => message.text.includes("허들 메모 Canvas")).length, 1);
  assert.match(thread.messages.at(-1).text, /^\[허들 메모 Canvas: 주간 허들 메모\]/);
  assert.match(thread.messages.at(-1).text, /결제 오류를 재현하고 오늘 수정한다/);
  assert.equal(thread.messages.at(-1).user, "member-b");
});

test("Slack thread reading falls back to the delegated Canvas token", async () => {
  const requests = [];
  const { readSlackThread } = load(async (token, method) => {
    requests.push({ token, method });
    if (method === "files.info" && token === "bot-token") {
      throw Object.assign(new Error("file_not_found"), { code: "file_not_found" });
    }
    if (method === "files.info") return { file: {
      id: "canvas-1", title: "Huddle notes", is_huddle_canvas: true,
      canvas_metadata: { originating_huddle_id: "huddle-1" },
      contents_extracts: [{ text: "Decision: ship the payment fix today." }],
    } };
    return { messages: [{
      user: "member-a", text: "Huddle thread", ts: "1.0", subtype: "huddle_thread",
      room: { call_family: "huddle", attached_file_ids: ["canvas-1"] },
    }] };
  });

  const thread = await readSlackThread("bot-token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "read this", ts: "1.2", threadTs: "1.0",
  }, "user-token");

  assert.deepEqual(requests.filter((request) => request.method === "files.info").map((request) => request.token), ["bot-token", "user-token"]);
  assert.match(thread.messages.at(-1).text, /Decision: ship the payment fix today/);
});

test("Slack thread reading discovers and downloads a Huddle Canvas when files.info cannot resolve it", async (t) => {
  const requests = [];
  const downloads = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    downloads.push({ url, authorization: init.headers.Authorization });
    return new Response(`<!doctype html><html><body><h1>Weekly Huddle</h1><p>Decision &amp; owner</p><ul><li>Ship today</li></ul><script>secret()</script></body></html>`, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  });
  const { readSlackThread } = load(async (token, method, body) => {
    requests.push({ token, method, body });
    if (method === "files.info") throw Object.assign(new Error("file_not_found"), { code: "file_not_found" });
    if (method === "files.list") return token === "user-token" ? { files: [{
      id: "canvas-1", title: "Weekly Huddle", mode: "quip", is_huddle_canvas: true,
      canvas_metadata: { originating_huddle_id: "huddle-1" },
      url_private_download: "https://files.slack.com/files-pri/T1-F1/download/notes.html",
    }] } : { files: [] };
    return { messages: [{
      user: "member-a", text: "Huddle thread", ts: "1.0", subtype: "huddle_thread",
      room: { id: "huddle-1", call_family: "huddle", attached_file_ids: ["canvas-1"] },
    }] };
  });

  const thread = await readSlackThread("bot-token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "read this", ts: "1.2", threadTs: "1.0",
  }, "user-token");

  assert.deepEqual(requests.filter((request) => request.method === "files.list").map((request) => request.token), ["user-token"]);
  assert.equal(requests.find((request) => request.method === "files.list").body.types, "spaces");
  assert.deepEqual(downloads, [{
    url: "https://files.slack.com/files-pri/T1-F1/download/notes.html",
    authorization: "Bearer user-token",
  }]);
  assert.match(thread.messages.at(-1).text, /Weekly Huddle/);
  assert.match(thread.messages.at(-1).text, /Decision & owner/);
  assert.match(thread.messages.at(-1).text, /- Ship today/);
  assert.doesNotMatch(thread.messages.at(-1).text, /secret/);
});

test("Slack document mentions retain the Canvas excerpt when full lookup is unavailable", async () => {
  const { readSlackThread } = load(async (_token, method) => {
    if (method === "conversations.replies") throw Object.assign(new Error("thread_not_found"), { code: "thread_not_found" });
    throw Object.assign(new Error("file_not_found"), { code: "file_not_found" });
  });

  const thread = await readSlackThread("bot-token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "@OKRI summarize this", ts: "1.2",
    canvasFileId: "canvas-1", canvasExcerpt: "Decision: release on Friday.",
  }, "user-token");

  assert.match(thread.messages.at(-1).text, /\[Canvas excerpt\]/);
  assert.match(thread.messages.at(-1).text, /Decision: release on Friday/);
});

test("Slack thread reading ignores non-Huddle attachments and empty Huddle canvases", async () => {
  const requests = [];
  const { readSlackThread } = load(async (_token, method, body) => {
    requests.push({ method, body });
    if (method === "files.info") return body.file === "canvas-1"
      ? { file: { id: "canvas-1", title: "빈 메모", is_huddle_canvas: true, plain_text: "  " } }
      : { file: { id: "document-1", title: "일반 파일", filetype: "pdf" } };
    return { messages: [{
      user: "member-a", text: "허들 스레드", ts: "1.0", subtype: "huddle_thread",
      room: { attached_file_ids: ["canvas-1", "document-1"] },
    }] };
  });

  const thread = await readSlackThread("token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "<@BOT> 정리해 줘", ts: "1.2", threadTs: "1.0",
  });

  assert.deepEqual(requests.filter((request) => request.method === "files.info").map((request) => request.body.file), ["canvas-1", "document-1"]);
  assert.deepEqual(thread.messages.map((message) => message.text), ["허들 스레드"]);
});

test("Slack thread reading explains when Huddle Canvas permission must be updated", async () => {
  const { readSlackThread, SlackWorkIntakeError } = load(async (_token, method) => {
    if (method === "files.info") throw Object.assign(new Error("missing_scope"), { code: "missing_scope" });
    return { messages: [{
      user: "member-a", text: "허들 스레드", ts: "1.0", subtype: "huddle_thread",
      room: { attached_file_ids: ["canvas-1"] },
    }] };
  });

  await assert.rejects(() => readSlackThread("token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "<@BOT> 읽어 줘", ts: "1.2", threadTs: "1.0",
  }), (error) => error instanceof SlackWorkIntakeError
    && error.code === "slack_canvas_scope_required"
    && error.message.includes("권한 업데이트"));
});

test("Slack thread reading bounds Huddle Canvas text and marks the context truncated", async () => {
  const { readSlackThread } = load(async (_token, method) => method === "files.info"
    ? { file: { id: "canvas-1", title: "긴 메모", is_huddle_canvas: true, plain_text: "가".repeat(30_000) } }
    : { messages: [{
      user: "member-a", text: "나".repeat(12_000), ts: "1.0", subtype: "huddle_thread",
      room: { attached_file_ids: ["canvas-1"] },
    }] });

  const thread = await readSlackThread("token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "<@BOT> 읽어 줘", ts: "1.2", threadTs: "1.0",
  });

  assert.equal(thread.truncated, true);
  assert.ok(thread.messages.reduce((sum, message) => sum + message.text.length, 0) <= 24_000);
  assert.equal(thread.messages.at(-1).text.match(/가/g)?.length, 16_000);
});

test("Slack thread reading preserves mention tokens only for the secure member resolver", async () => {
  const api = async () => ({ messages: [{ user: "member-a", text: "<@UBOT> <@UOWNER> 담당자로 만들어줘", ts: "1.2" }] });
  const { readSlackThread } = load(api);
  const event = { channel: "C1", channelType: "channel", user: "member-a", text: "", ts: "1.2" };

  const ordinary = await readSlackThread("token", event);
  const resolvable = await readSlackThread("token", event, null, { preserveMentions: true });

  assert.equal(ordinary.messages[0].text, "담당자로 만들어줘");
  assert.equal(resolvable.messages[0].text, "<@UBOT> <@UOWNER> 담당자로 만들어줘");
});

test("Slack work draft stops before AI when thread history cannot be read", async () => {
  let modelCalled = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    modelCalled = true;
    throw new Error("OpenAI must not be called");
  };
  try {
    const runtime = {
      OPENAI_API_KEY: "test-key",
      DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) },
    };
    const { prepareSlackWorkDraft } = load(async () => { throw new Error("invalid_arguments"); }, { env: runtime });
    await assert.rejects(() => prepareSlackWorkDraft({
      authorization: { ownerId: "workspace-a", userId: "user-a" }, memberId: "member-a", token: "token",
      event: { channel: "C1", channelType: "channel", user: "member-a", text: "이 스레드로 Task 만들어줘", ts: "2.0", threadTs: "1.0" },
      query: "이 스레드로 Task 만들어줘",
    }), /아무 업무도 저장하지 않았습니다/);
    assert.equal(modelCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Slack thread reading recovers the root when replies returns only the current mention", async () => {
  const requests = [];
  const { readSlackThread } = load(async (_token, method, body) => {
    requests.push({ method, body });
    if (method === "conversations.replies") {
      return { messages: [{ user: "member-a", text: "<@BOT> 이 스레드 정리해줘", ts: "2.0" }] };
    }
    return { messages: [{
      user: "member-b", text: "고객 문의를 확인하고 수정한다", ts: "1.0",
      files: [{ id: "root-image", name: "issue.png", mimetype: "image/png", size: 100, url_private_download: "https://files.slack.test/root" }],
    }] };
  });
  const thread = await readSlackThread("token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "이 스레드 정리해줘", ts: "2.0", threadTs: "1.0",
  });
  assert.deepEqual(requests.map((request) => request.method), ["conversations.replies", "conversations.history"]);
  assert.deepEqual(requests[1].body, { channel: "C1", oldest: "1.0", inclusive: true, limit: 1 });
  assert.equal(thread.messages[0].text, "고객 문의를 확인하고 수정한다");
  assert.equal(thread.imageFiles[0].id, "root-image");
});

test("Slack thread reading keeps the root when replies rejects its arguments", async () => {
  const requests = [];
  const { readSlackThread } = load(async (_token, method, body) => {
    requests.push({ method, body });
    if (method === "conversations.replies") throw Object.assign(new Error("invalid_arguments"), { code: "invalid_arguments" });
    return { messages: [{ user: "member-b", text: "고객 문의 원문", ts: "1.0" }] };
  });
  const thread = await readSlackThread("token", {
    channel: "C1", channelType: "channel", user: "member-a", text: "이 스레드 정리해줘", ts: "2.0", threadTs: "1.0",
  });
  assert.deepEqual(requests.map((request) => request.method), ["conversations.replies", "conversations.history"]);
  assert.equal(thread.messages[0].text, "고객 문의 원문");
  assert.equal(thread.truncated, true);
});

test("Slack channel-main reading uses the event body when reply lookup fails", async () => {
  const requests = [];
  const { readSlackThread } = load(async (_token, method, body) => {
    requests.push({ method, body });
    throw Object.assign(new Error("not_in_channel"), { code: "not_in_channel" });
  });
  const thread = await readSlackThread("token", {
    channel: "C1", channelType: "channel", user: "member-a",
    text: "결제 오류 재현 조건을 문서화하고 수정해 줘 <@UBOT123>", ts: "3.0",
  });
  assert.deepEqual(requests, [{ method: "conversations.replies", body: { channel: "C1", ts: "3.0" } }]);
  assert.deepEqual(thread.messages, [{
    user: "member-a", text: "결제 오류 재현 조건을 문서화하고 수정해 줘", ts: "3.0",
  }]);
  assert.equal(thread.truncated, true);
});

test("Slack work draft retries a rejected structured response with JSON compatibility mode", async () => {
  const requests = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(init.body));
    if (requests.length === 1) {
      return new Response(JSON.stringify({ error: { type: "invalid_request_error", code: "unsupported_format", param: "text.format" } }), {
        status: 400, headers: { "content-type": "application/json" },
      });
    }
    return Response.json({
      output_text: JSON.stringify({
        kind: "task", title: "오류 화면 수정", description: "화면 오류를 재현하고 수정한다.",
        parentKind: "routine", parentId: "general-a", parentReason: "", responsibleMemberId: "member-a",
        participantMemberIds: [], dueDate: "", priority: "medium", typeReason: "한 가지 완료 결과",
      }),
      usage: { input_tokens: 120, output_tokens: 60 },
    });
  };
  try {
    const runtime = {
      OPENAI_API_KEY: "test-key",
      DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) },
    };
    const { prepareSlackWorkDraft } = load(async () => ({ messages: [{ user: "member-a", text: "오류 화면을 수정해 줘" }] }), { env: runtime });
    const draft = await prepareSlackWorkDraft({
      authorization: { ownerId: "workspace-a", userId: "user-a" }, memberId: "member-a", token: "token",
      event: { channel: "C1", channelType: "channel", user: "member-a", text: "오류 화면을 수정해 줘", ts: "1.2" },
      query: "오류 화면을 수정해 줘",
    });
    assert.equal(draft.kind, "task");
    assert.equal(draft.title, "오류 화면 수정");
    assert.equal(requests.length, 2);
    assert.equal(requests[0].text.format.type, "json_schema");
    assert.equal(requests[1].text.format.type, "json_object");
    assert.equal("reasoning" in requests[1], false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Slack work draft never falls back to a request when a referenced thread cannot be read", async () => {
  let modelCalled = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    modelCalled = true;
    throw new Error("OpenAI must not be called");
  };
  try {
    const runtime = {
      OPENAI_API_KEY: "test-key",
      DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) },
    };
    const slackError = Object.assign(new Error("private channel history unavailable"), { code: "not_in_channel" });
    const { prepareSlackWorkDraft } = load(async () => { throw slackError; }, { env: runtime });
    await assert.rejects(() => prepareSlackWorkDraft({
      authorization: { ownerId: "workspace-a", userId: "user-a" }, memberId: "member-a", token: "token",
      event: { channel: "C1", channelType: "group", user: "member-a", text: "고객 오류 화면을 수정해 줘", ts: "1.2", threadTs: "1.0" },
      query: "고객 오류 화면을 수정해 줘",
    }), /아무 업무도 저장하지 않았습니다/);
    assert.equal(modelCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("explicit thread creation intent never disappears when the model returns none", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    output_text: JSON.stringify({
      kind: "none", title: "", description: "", parentKind: "", parentId: "", parentReason: "",
      responsibleMemberId: "", participantMemberIds: [], dueDate: "", priority: "medium", typeReason: "",
    }),
    usage: { input_tokens: 80, output_tokens: 20 },
  });
  try {
    const runtime = {
      OPENAI_API_KEY: "test-key",
      DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) },
    };
    const { prepareSlackWorkDraft } = load(async () => ({ messages: [
      { user: "member-b", text: "결제 오류 재현 조건을 문서화하고 수정한다" },
      { user: "member-a", text: "이 스레드 내용으로 업무 생성해 줘" },
    ] }), { env: runtime });
    const draft = await prepareSlackWorkDraft({
      authorization: { ownerId: "workspace-a", userId: "user-a" }, memberId: "member-a", token: "token",
      event: { channel: "C1", channelType: "channel", user: "member-a", text: "이 스레드 내용으로 업무 생성해 줘", ts: "1.2" },
      query: "이 스레드 내용으로 업무 생성해 줘",
    });
    assert.equal(draft.kind, "task");
    assert.equal(draft.title, "결제 오류 재현 조건을 문서화하고 수정한다");
    assert.equal(draft.parentId, "general-a");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Slack work draft accepts only valid hierarchy IDs and falls back to General", () => {
  const { normalizeSlackWorkDraft } = load();
  const context = {
    members: [
      { id: "member-a", displayName: "A", isCurrent: true },
      { id: "member-b", displayName: "B", isCurrent: false },
    ],
    parents: [
      { id: "initiative-a", kind: "initiative", path: ["Objective", "KR", "Initiative"] },
      { id: "project-a", kind: "project", path: ["Project"] },
    ],
    routines: [{ id: "routine-a", title: "Sales" }],
    fallback: { id: "general-a", title: "General" },
  };
  const task = normalizeSlackWorkDraft({
    kind: "task", title: "  Interview   customer ", description: "Scope", parentKind: "initiative",
    parentId: "initiative-a", parentReason: "wrong type", responsibleMemberId: "unknown",
    participantMemberIds: ["member-b"], dueDate: "tomorrow", priority: "medium", typeReason: "one result",
  }, context, "member-a", false, "medium");
  assert.equal(task.parentId, "general-a");
  assert.equal(task.parentKind, "routine");
  assert.equal(task.responsibleMemberId, "member-a");
  assert.deepEqual(task.participantMemberIds, []);
  assert.equal(task.dueDate, "");

  const project = normalizeSlackWorkDraft({
    kind: "project", title: "Launch", description: "", parentKind: "project", parentId: "project-a",
    parentReason: "", responsibleMemberId: "member-b", participantMemberIds: ["member-a", "unknown"],
    dueDate: "2026-09-30", priority: "high", typeReason: "multiple deliverables",
  }, context, "member-a", true, "low");
  assert.equal(project.parentId, "");
  assert.equal(project.parentKind, "initiative");
  assert.deepEqual(project.participantMemberIds, ["member-a"]);
  assert.equal(project.threadTruncated, true);
});

test("Slack work AI rate limit blocks both user and whole-company overuse", () => {
  const { assertSlackWorkRequestRate, SlackWorkIntakeError } = load();
  const runtime = {};
  const baseline = { spentWonMicros: 0, requestsToday: 0, requestsThisMinute: 0, workspaceRequestsToday: 0, workspaceRequestsThisMinute: 0 };
  assert.doesNotThrow(() => assertSlackWorkRequestRate(runtime, baseline));
  for (const usage of [
    { ...baseline, requestsThisMinute: 5 },
    { ...baseline, workspaceRequestsThisMinute: 12 },
    { ...baseline, requestsToday: 40 },
    { ...baseline, workspaceRequestsToday: 120 },
  ]) {
    assert.throws(() => assertSlackWorkRequestRate(runtime, usage), (error) => error instanceof SlackWorkIntakeError);
  }
});
