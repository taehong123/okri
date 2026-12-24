import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const output = ts.transpileModule(await readFile(new URL("../lib/slack-mentions.ts", import.meta.url), "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const loaded = { exports: {} };
new Function("module", "exports", output)(loaded, loaded.exports);
const { resolveSlackMentions } = loaded.exports;

test("Slack mentions resolve to exact linked OKRI members while bot and unknown users stay unassigned", () => {
  const members = new Map([
    ["U1", { memberId: "member-1", displayName: "김하나" }],
    ["U2", { memberId: "member-2", displayName: " 박둘 " }],
  ]);
  const result = resolveSlackMentions(
    "<@UBOT> <@U1> 담당, <@U2|park> 검토, <@U3> 참조, <@U1> 재확인",
    members,
    "UBOT",
  );

  assert.equal(result.text, "@김하나 담당, @박둘 검토, @미연결 Slack 멤버 참조, @김하나 재확인");
  assert.deepEqual(result.mentionedMembers, [
    { memberId: "member-1", displayName: "김하나" },
    { memberId: "member-2", displayName: "박둘" },
  ]);
  assert.equal(result.unresolvedMentionCount, 1);
});

test("Slack mention resolution keeps long multi-line Canvas notes intact", () => {
  const notes = "결정 사항\n" + "가".repeat(5_000) + "\n담당: <@U1>";
  const result = resolveSlackMentions(notes, new Map([["U1", { memberId: "member-1", displayName: "김하나" }]]));
  assert.ok(result.text.startsWith("결정 사항\n"));
  assert.ok(result.text.endsWith("\n담당: @김하나"));
});
