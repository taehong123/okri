import { expect, test, type Page } from "@playwright/test";
import type { FeedbackThread } from "../../lib/product-feedback";
import { installApiMocks, json } from "./api-mocks";

const message = "영업팀 6명, 매일 회신 수를 보고 싶어요.";
const answer = "데일리에서 지표 연결을 눌러 주세요.";
const now = "2026-12-17T01:00:00.000Z";

async function mockFeedback(page: Page) {
  await installApiMocks(page, { teamWorkspace: true });
  const writes: { action: string; requestId: string; message?: string; category?: string }[] = [];
  let thread: FeedbackThread | undefined;
  await page.route(/\/api\/growth(?:\/report)?(?:\?|$)/, async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/growth/report") {
      return json(route, {
        from: "2026-12-01", to: "2026-12-17", signals: {}, teams: {}, channels: [], onboardingExit: [],
        funnel: [{ event: "landing_view", count: 0 }], pilot: [{ event: "pilot_view", count: 0 }], demoCompleted: 0,
      });
    }
    return json(route, { operator: url.pathname === "/api/growth" && thread?.status === "open", pending: 1 });
  });
  await page.route(/\/api\/product-feedback(?:\?|$)/, async route => {
    const request = route.request();
    const query = new URL(request.url()).searchParams;
    if (request.method() === "GET") {
      if (query.has("summary")) return json(route, { unread: thread?.unread ? 1 : 0 });
      if (query.has("id")) {
        expect(query.get("id")).toBe(thread?.id);
        return json(route, { thread });
      }
      if (new URL(page.url()).pathname === "/growth") expect(query.get("scope")).toBe("inbox");
      const matches = thread && (!query.has("status") || query.get("status") === thread.status);
      return json(route, { items: matches ? [thread] : [], next: null });
    }
    expect(request.method()).toBe("POST");
    const body = request.postDataJSON();
    expect(body).not.toHaveProperty("userId");
    expect(body).not.toHaveProperty("email");
    expect(body.requestId).toMatch(/^[a-f0-9-]{36}$/);
    writes.push(body);
    if (body.action === "create") {
      thread = {
        id: "00000000-0000-4000-8000-000000000045", version: 1, history: [],
        category: body.category, message: body.message, unread: false, status: "open", createdAt: now, updatedAt: now,
      };
    } else {
      if (!thread || body.version !== thread.version || body.id !== thread.id) return json(route, {}, 409);
      thread.unread = body.action === "reply";
      if (body.action !== "read") {
        thread.version++;
        thread.history.push({ action: body.action, at: now, message: body.message ?? "" });
        thread.status = body.action === "reply" ? "replied" : body.action === "helpful" ? "resolved" : "reopened";
      }
    }
    return json(route, { thread });
  });
  return writes;
}

async function openFeedback(page: Page) {
  if (await page.locator(".mobile-navigation").isVisible()) {
    await page.locator(".mobile-navigation").getByRole("button", { name: "더보기" }).click();
    await page.locator(".mobile-menu-list").getByRole("button", { name: "의견 보내기" }).click();
  } else {
    await page.locator(".product-feedback-trigger").click();
  }
  const dialog = page.locator(".feedback-dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

test("feedback is private and requires an explicit submission, then stays in personal history", async ({ page }) => {
  const writes = await mockFeedback(page);
  await page.goto("/?view=okr");
  await expect(page.locator(".product-feedback-trigger")).toBeAttached();
  const dialog = await openFeedback(page);
  await dialog.getByRole("combobox").selectOption("issue");
  await dialog.getByRole("textbox").fill(message);
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "계속 작성" }).click();
  await expect(dialog.getByRole("textbox")).toHaveValue(message);
  expect(writes).toEqual([]);
  await dialog.getByRole("button", { name: "보내기", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("접수했습니다");
  expect(writes).toMatchObject([{ action: "create", category: "issue", message }]);
  await dialog.getByRole("button", { name: "목록으로" }).click();
  await dialog.getByRole("button", { name: /영업팀 6명/ }).click();
  await expect(dialog.getByText(message, { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(writes).toHaveLength(1);
});

test("pilot request, operator response, unread indication and resolution use only the mocked in-app thread", async ({ page }) => {
  const writes = await mockFeedback(page);
  await page.goto("/?pilot=1&view=okr");
  const dialog = page.locator(".feedback-dialog");
  await expect(dialog.getByRole("combobox")).toHaveValue("pilot");
  await expect(dialog).toContainText("팀 규모");
  await expect(dialog.getByRole("button", { name: "파일럿 신청하기" })).toBeDisabled();
  await dialog.getByRole("textbox").fill(message);
  expect(writes).toEqual([]);
  await dialog.getByRole("button", { name: "파일럿 신청하기" }).click();
  await expect(dialog.getByRole("status")).toContainText("접수했습니다");
  expect(writes).toMatchObject([{ action: "create", category: "pilot", message }]);
  await dialog.getByRole("button", { name: "닫기" }).click();
  await expect(dialog).toHaveCount(0);
  expect(new URL(page.url()).searchParams.has("pilot")).toBe(false);

  await page.goto("/growth");
  await page.getByRole("button", { name: "의견과 신청" }).click();
  const inbox = page.locator(".feedback-inbox");
  await inbox.getByRole("combobox").selectOption("replied");
  await expect(inbox).toContainText("해당하는 의견이 없습니다");
  await inbox.getByRole("combobox").selectOption("open");
  await inbox.getByRole("button", { name: /영업팀 6명/ }).click();
  await inbox.getByRole("textbox").fill(answer);
  expect(writes).toHaveLength(1);
  await inbox.getByRole("button", { name: "답변 보내기" }).click();
  await expect(inbox.getByRole("status")).toContainText("답변을 보냈습니다");

  await page.goto("/?view=okr");
  await expect(page.locator(".product-feedback-trigger .feedback-count")).toHaveText(/새 답변\s*1/);
  await openFeedback(page);
  await dialog.getByRole("button", { name: /내역/ }).click();
  await dialog.getByRole("button", { name: /새 답변/ }).click();
  await expect(dialog.getByText(answer, { exact: true })).toBeVisible();
  expect(writes.map(w => w.action)).toEqual(["create", "reply"]);
  await dialog.getByRole("button", { name: "읽음으로 표시" }).click();
  await expect(page.locator(".product-feedback-trigger .feedback-count")).toHaveCount(0);
  await dialog.getByRole("button", { name: "도움이 됐어요" }).click();
  await expect(dialog).toContainText("파일럿 신청 · 해결");
  expect(writes.map(w => w.action)).toEqual(["create", "reply", "read", "helpful"]);
  await expect.poll(() => dialog.locator(".feedback-panel").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});
