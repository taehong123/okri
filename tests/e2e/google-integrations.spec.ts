import { expect, test } from "@playwright/test";
import { installApiMocks, json } from "./api-mocks";

test("Google Tasks와 Calendar 일정 흐름을 분리해 안내한다", async ({ page }) => {
  await installApiMocks(page);
  await page.route("**/api/google/status", (route) => json(route, {
    google: {
      configured: true,
      connected: true,
      email: "owner@example.com",
      displayName: "테스트 사용자",
      scope: "openid email https://www.googleapis.com/auth/tasks https://www.googleapis.com/auth/calendar.events",
      connectedAt: "2026-10-08T00:00:00.000Z",
      updatedAt: "2026-10-08T00:00:00.000Z",
      calendarEnabled: true,
      tasksEnabled: true,
    },
  }));
  let schedulePayload: Record<string, unknown> = {};
  await page.route("**/api/google/calendar-event", async (route) => {
    schedulePayload = route.request().postDataJSON() as Record<string, unknown>;
    await json(route, { schedule: { id: "schedule", htmlLink: "https://calendar.google.com", syncedAt: "2026-10-08T00:00:00.000Z" } });
  });

  await page.goto("/?view=integrations");
  await expect(page.getByRole("heading", { name: "Google Calendar · Tasks" })).toBeVisible();
  await expect(page.getByText("Task는 Google Tasks로, 일정은 Google Calendar 이벤트로 구분해 연결합니다.")).toBeVisible();
  await page.getByText("새 일정", { exact: true }).click();
  await page.getByLabel("일정 제목").fill("분기 계획 회의");
  await page.getByLabel("시작").fill("2026-10-08T10:00");
  await page.getByLabel("종료").fill("2026-10-08T11:00");
  await page.getByLabel("장소(선택)").fill("회의실 A");
  await page.getByRole("button", { name: "일정 만들기" }).click();

  await expect(page.getByText("Google Calendar에 일정을 만들었습니다.")).toBeVisible();
  expect(schedulePayload).toMatchObject({ title: "분기 계획 회의", location: "회의실 A" });
  expect(schedulePayload.requestId).toMatch(/^[0-9a-f-]{36}$/);
  expect(schedulePayload.timezone).toBeTruthy();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
