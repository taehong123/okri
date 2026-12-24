import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../lib/slack-mcp-context.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext },
}).outputText;
const context = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("Slack thread source detection rejects a mention-only conversation", () => {
  const query = "이 스레드 내용으로 업무 생성해줘";
  assert.equal(context.referencesSlackThreadSource(query), true);
  assert.equal(context.hasInlineSlackCreationDetails(query), false);
  assert.equal(context.hasSlackCreationSource([`<@U123> ${query}`], query, 0), false);
});

test("Slack thread source detection accepts actual replies, inline work, and images", () => {
  const query = "이 스레드 내용으로 Task 생성해줘";
  assert.equal(context.hasSlackCreationSource([
    "결제 오류 재현 조건을 문서화하고 수정한다.",
    `<@U123> ${query}`,
  ], query, 0), true);
  assert.equal(context.hasInlineSlackCreationDetails("결제 오류 화면 수정 Task 만들어줘"), true);
  assert.equal(context.hasSlackCreationSource([`<@U123> ${query}`], query, 1), true);
});

test("Slack source messages exclude the current mention and OKRI bot replies", () => {
  const messages = [
    { user: "U1", ts: "1.0", text: "결제 오류를 수정한다" },
    { user: "B1", ts: "1.1", text: "이전 OKRI 답변" },
    { user: "U1", ts: "1.2", text: "<@B1> 이 내용으로 Task 만들어줘" },
  ];
  assert.deepEqual(context.slackThreadSourceMessages(messages, "1.2", "B1"), [messages[0]]);
});

test("a channel-main @OKRI message is retained as its own work source", () => {
  const messages = [
    { user: "U1", ts: "2.0", text: "<@B1> 주문 알림 연동 프로젝트 만들어줘" },
    { user: "B1", ts: "2.1", text: "OKRI reply" },
  ];
  assert.deepEqual(context.slackThreadSourceMessages(messages, "2.0", "B1", true), [messages[0]]);
});

test("missing Slack thread messages state that nothing was saved", () => {
  assert.match(context.missingSlackThreadSourceMessage(true), /아무 업무도 저장하지 않았습니다/);
  assert.match(context.missingSlackThreadSourceMessage(false), /같은 메시지에서 @OKRI/);
});

test("Schedule requests stay separate from Tasks that only mention a meeting", () => {
  for (const value of ["내일 3시 회의 잡아줘", "회의 내일 3시에 잡아줘", "금요일 10시 일정 등록해줘", "schedule a meeting tomorrow at 3pm"]) {
    assert.equal(context.hasSlackScheduleIntent(value), true, value);
  }
  for (const value of ["회의 내용 정리해줘", "회의 준비 태스크 만들어줘", "회의에서 나온 업무 등록해줘", "일정 확인해줘", "프로젝트 일정 추가해줘"]) {
    assert.equal(context.hasSlackScheduleIntent(value), false, value);
  }
});
