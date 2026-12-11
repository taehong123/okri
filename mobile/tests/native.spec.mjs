import { test, expect } from "../../node_modules/@playwright/test/index.mjs";
import { mkdir } from "node:fs/promises";
import { once } from "node:events";
import { createPreviewServer } from "../scripts/serve-preview.mjs";
const screenshots = new URL("../test-results/screenshots/", import.meta.url);
let previewServer;
test.beforeAll(async () => {
  previewServer = createPreviewServer();
  await once(previewServer, "listening");
});
test.afterAll(async () => {
  await new Promise(resolveClose => {
    previewServer.close(resolveClose);
    previewServer.closeAllConnections();
  });
});
test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const host = new URL(route.request().url()).hostname;
    return host === "127.0.0.1" || host === "localhost" ? route.continue() : route.abort();
  });
});

test("release settings use native typography without forcing navigation or reload", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/?lang=en&theme=dark");
  await page.getByRole("tab", { name: /More/i }).click();
  await page.getByRole("button", { name: /^Settings/i }).click();
  await expect(page.getByText("App updates", { exact: true })).toBeVisible();
  await expect(page.getByText("Updates will not restart a screen while you are working.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Update in store", exact: true })).toHaveCount(0);
  await page.getByText("App updates", { exact: true }).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await mkdir(screenshots, { recursive: true });
  await page.screenshot({ path: new URL("release-settings-dark.png", screenshots).pathname.replace(/^\/([A-Z]:)/, "$1") });
});
test("native screens render, preserve failed drafts, and submit once", async ({ page }) => {
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto("/?lang=en");
  await expect(page.getByText("Categorize signup failures", { exact: true }).first()).toBeVisible();
  await mkdir(screenshots, { recursive: true });
  await page.screenshot({ path: new URL("today-en.png", screenshots).pathname.replace(/^\/([A-Z]:)/, "$1") });
  await page.getByRole("tab", { name: /Daily/i }).click();
  await expect(page.getByText("Operations review", { exact: true }).first()).toBeVisible();
  const add = page.getByRole("button", { name: /Add Task/i }).last();
  await add.click();
  await page.getByRole("textbox", { name: "Task title" }).fill("Verify native daily add");
  await page.evaluate(() => { globalThis.__OKRI_PREVIEW__.failure = 500; });
  await page.getByRole("button", { name: /Add.*today/i }).click();
  await expect(page.getByRole("textbox", { name: "Task title" })).toHaveValue("Verify native daily add");
  await page.getByRole("button", { name: /Add.*today/i }).click();
  await expect(page.getByRole("checkbox", { name: "Verify native daily add", exact: true }).last()).toBeChecked();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByText("Submitted.", { exact: true })).toBeVisible();
  const writes = await page.evaluate(() => globalThis.__OKRI_PREVIEW__.writes);
  assertWrites(writes);
  expect(errors).toEqual([]);
});
function assertWrites(writes) {
  const adds = writes.filter(w => w.path.endsWith("/tasks"));
  expect(adds).toHaveLength(2); expect(adds[0].body.requestId).toBe(adds[1].body.requestId);
  expect(writes.filter(w => w.path.endsWith("/submit"))).toHaveLength(1);
}
test("five languages, six themes and narrow/wide screens fit with the bundled font", async ({ page }) => {
  await mkdir(screenshots, { recursive: true });
  for (const lang of ["ko", "en", "ja", "zh", "es"]) for (const theme of ["white", "beige", "gray", "dark", "neon", "cyberpunk"]) {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`/?lang=${lang}&theme=${theme}`);
    await expect(page.getByText("OKRI Studio", { exact: true }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const result = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, font: document.fonts.check('16px "Pretendard"'), text: document.body.innerText }));
    expect(result.overflow, lang + theme).toBe(false); expect(result.font).toBe(true);
    if (lang !== "ko") expect(result.text).not.toMatch(/[가-힣]/);
  }
  for (const width of [390, 768, 1440, 1920, 3840]) {
    await page.setViewportSize({ width, height: 900 }); await page.goto("/?lang=en");
    await expect(page.getByText("Categorize signup failures", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
test("native project creation retains parent cycle and task status choices match the API", async ({ page }) => {
  await page.goto("/?lang=en");
  await page.getByRole("tab", { name: "Project", exact: true }).click();
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Native project");
  await page.getByRole("combobox").first().selectOption("i");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Native project", { exact: true })).toBeVisible();
  const write = await page.evaluate(() => globalThis.__OKRI_PREVIEW__.writes.find(w => w.path === "/api/mobile/v1/items" && w.method === "POST"));
  expect(write.body.parentId).toBe("i"); expect(write.body.cycleId).toBe("cycle");
  await page.getByRole("tab", { name: "My work", exact: true }).click();
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  const status = page.getByRole("combobox", { name: "Status", exact: true });
  expect(await status.locator("option").evaluateAll(options => options.map(o => o.value))).toEqual(["todo", "done"]);
});
test("schedule and OKR tree open with keyboard-accessible controls", async ({ page }) => {
  await page.goto("/?lang=en");
  await page.getByRole("tab", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: /Gantt/i }).click();
  await expect(page.getByText("Today to due date", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page.screenshot({ path: new URL("gantt-en.png", screenshots).pathname.replace(/^\/([A-Z]:)/, "$1") });
  await page.goto("/?lang=ko&theme=dark");
  await page.getByRole("tab", { name: "더보기", exact: true }).click();
  await page.getByRole("button", { name: "OKR", exact: true }).click();
  await expect(page.getByText("고객이 제품의 가치를 빠르게 경험하게 한다", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "접기", exact: true }).first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "펼치기", exact: true })).toBeVisible();
  await page.screenshot({ path: new URL("okr-ko-dark.png", screenshots).pathname.replace(/^\/([A-Z]:)/, "$1") });
});
test("notification inbox and settings stay readable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/?lang=en&theme=dark&remotePush=1");
  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  await expect(page.getByText("A new Task was assigned to you", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /A new Task was assigned to you.*Categorize signup failures/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await mkdir(screenshots, { recursive: true });
  await page.screenshot({ path: new URL("notifications-en-dark.png", screenshots).pathname.replace(/^\/([A-Z]:)/, "$1") });
  await page.goto("/?lang=en&theme=dark&remotePush=1");
  await page.getByRole("tab", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Push notifications", exact: true }).click();
  await expect(page.getByText("Immediate assignment alerts", { exact: true })).toBeVisible();
  await expect(page.getByText("Morning work summary", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: new URL("notification-settings-en-dark.png", screenshots).pathname.replace(/^\/([A-Z]:)/, "$1") });
});

test("inbox-only builds keep notifications and omit inactive push controls", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/?lang=en&theme=dark");
  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  await expect(page.getByText("A new Task was assigned to you", { exact: true })).toBeVisible();
  await page.goto("/?lang=en&theme=dark");
  await page.getByRole("tab", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  await expect(page.getByText("Check notifications in the app", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Turn on notifications on this device", exact: true })).toHaveCount(0);
  await expect(page.getByRole("switch")).toHaveCount(0);
  expect(await page.evaluate(() => window.__OKRI_PREVIEW__.writes.filter(row => /notifications/.test(row.path)))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});


test("native KR reads shared exact totals with display rounding and a read-only ledger", async ({ page }) => {
  await page.goto("/?lang=ko");
  await page.getByRole("tab", { name: "더보기", exact: true }).click();
  await page.getByRole("button", { name: "OKR", exact: true }).click();
  await expect(page.getByText(/약 49.5시간/).first()).toBeVisible();
  await page.getByRole("button").filter({ hasText: "첫 주 활성화율 60% 달성" }).first().click();
  await expect(page.getByText("약 49.5시간", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/^약 26시간(?: · 추정 포함)?$/).first()).toBeVisible();
  await page.getByRole("button", { name: "실적 원장", exact: true }).click();
  await expect(page.getByText("반영", { exact: false }).first()).toBeVisible();
  expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/49\.688095|25\.838095/);
  expect(await page.evaluate(() => globalThis.__OKRI_PREVIEW__.writes)).toEqual([]);
  await page.reload();
  await page.getByRole("tab", { name: "더보기", exact: true }).click();
  await page.getByRole("button", { name: "OKR", exact: true }).click();
  await expect(page.getByText(/약 49.5시간/).first()).toBeVisible();
  await page.screenshot({ path: new URL("metric-ko.png", screenshots).pathname.replace(/^\/([A-Z]:)/, "$1") });
});


test("Gantt keeps labels fixed and reaches the last task deadline in month scale", async ({ page }) => {
  await page.goto("/?lang=en&gantt=long");
  await page.getByRole("tab", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: /Gantt/i }).click();
  await page.getByRole("button", { name: "Monthly", exact: true }).click();
  const labels = page.getByTestId("gantt-labels"), track = page.getByTestId("gantt-timeline");
  const before = await labels.boundingBox();
  const dimensions = await track.evaluate(el => ({ content: el.scrollWidth, viewport: el.clientWidth }));
  expect(dimensions.content).toBeGreaterThan(dimensions.viewport * 10);
  await track.evaluate(el => { el.scrollLeft = el.scrollWidth; el.dispatchEvent(new Event("scroll")); });
  expect((await labels.boundingBox()).x).toBe(before.x);
  expect(await track.evaluate(el => el.scrollLeft + el.clientWidth >= el.scrollWidth - 2)).toBe(true);
  await page.screenshot({ path: new URL("gantt-month-end.png", screenshots).pathname.replace(/^\/([A-Z]:)/, "$1") });
});
test("native comparisons hide missing history and preserve a real zero", async ({ page }) => {
  await page.goto("/?lang=ko&comparison=partial");
  await page.getByRole("tab", { name: "더보기", exact: true }).click();
  await page.getByRole("button", { name: "OKR", exact: true }).click();
  await page.getByRole("button").filter({ hasText: "첫 주 활성화율 60% 달성" }).first().click();
  await page.getByRole("button", { name: "전월 대비 +2시간", exact: true }).click();
  await expect(page.getByText(/: 0시간$/)).toBeVisible();
  await expect(page.getByRole("button", { name: /전년 대비|전일 대비|전주 대비/ })).toHaveCount(0);
  await page.goto("/?lang=ko&metric=empty");
  await page.getByRole("tab", { name: "더보기", exact: true }).click();
  await page.getByRole("button", { name: "OKR", exact: true }).click();
  await expect(page.getByText(/데이터 없음/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /전월 대비|전년 대비|전일 대비|전주 대비/ })).toHaveCount(0);
});
