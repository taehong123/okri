import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { THEMES } from "../../lib/themes";

async function guest(page: Page) {
  const events: string[] = [];
  const mutations: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path === "/api/growth") {
      events.push(request.postDataJSON().event);
      await route.fulfill({ status: 204 });
      return;
    }
    if (request.method() !== "GET") mutations.push(path);
    await route.fulfill({ status: 401, json: { error: "unauthenticated" } });
  });
  await page.goto("/pilot?utm_source=linkedin");
  await expect.poll(() => events).toEqual(["pilot_view"]);
  return { events, mutations, errors };
}

async function checkLayout(page: Page) {
  const issues = await page.evaluate(() => {
    const clipped = [...document.querySelectorAll<HTMLElement>(".pilot :is(h1, h2, p, th, td, a, button)")]
      .filter((node) => node.clientWidth && node.scrollWidth > node.clientWidth + 1)
      .map((node) => node.textContent);
    if (document.documentElement.scrollWidth > innerWidth + 1) clipped.push("page");
    return clipped;
  });
  expect(issues).toEqual([]);
}

test("guest compares sales activity and chooses the next Daily without writing or posting", async ({ page }) => {
  const { events, mutations, errors } = await guest(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("미팅");
  await expect(page.getByText(/가상 데이터/)).toBeVisible();
  await expect(page.getByRole("table").getByRole("row").nth(1)).toContainText("가격 공개");
  await expect(page.getByRole("row", { name: /미팅 확정/ }).getByRole("cell")).toHaveText(["2건", "2건", "2건"]);
  await expect(page.getByText("회신 +2건")).toBeVisible();
  await expect(page.getByText("전환율 −5%p")).toBeVisible();
  const earlier = page.getByRole("button", { name: "5/12" });
  await earlier.focus();
  await page.keyboard.press("Enter");
  await expect(earlier).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("회신 +6건")).toBeVisible();
  await expect(page.getByText("전환율 −30%p")).toBeVisible();
  expect(events).toEqual(["pilot_view"]);
  await checkLayout(page);

  const first = page.getByRole("button", { name: "미팅 시간 두 개 제안하기" });
  await first.focus();
  await page.keyboard.press("Space");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/다음 회신 10건/)).toBeVisible();
  await expect.poll(() => events).toEqual(["pilot_view", "demo_complete"]);
  await page.getByRole("button", { name: "미팅을 보류한 이유 묻기" }).click();
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText(/미팅을 잡지 않은 8곳/)).toBeVisible();
  await expect(page.getByText(/다음 회신 10건/)).toHaveCount(0);
  await checkLayout(page);
  const apply = page.getByRole("link", { name: "파일럿 신청서 열기" });
  await expect(apply).toHaveAttribute("href", "/?pilot=1");
  await page.route("**/?pilot=1", (route) => route.fulfill({ contentType: "text/html", body: "<main>신청서</main>" }));
  await apply.click();
  await expect(page).toHaveURL(/\/\?pilot=1$/);
  await expect.poll(() => events.filter(event => event !== "landing_view")).toEqual(["pilot_view", "demo_complete", "pilot_cta"]);
  expect(mutations).toEqual([]);
  expect(errors).toEqual([]);
});

test("pilot stays readable across themes, screen widths and larger text", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await guest(page);
  await page.getByRole("button", { name: "미팅 시간 두 개 제안하기" }).click();
  await page.evaluate(() => document.fonts.ready);
  const widths = testInfo.project.name === "desktop-chromium" ? [768, 1440, 1920, 2560, 3840] : [page.viewportSize()!.width];
  for (const width of widths) {
    await page.setViewportSize({ width, height: page.viewportSize()!.height });
    for (const size of ["200%", "100%"]) {
      await page.evaluate((fontSize) => { document.documentElement.style.fontSize = fontSize; }, size);
      await checkLayout(page);
    }
  }
  for (const { mode } of THEMES) {
    await page.evaluate((theme) => { document.documentElement.dataset.theme = theme; }, mode);
    const audit = new AxeBuilder({ page: page as never }).include(".pilot");
    if (mode !== "white") audit.withRules(["color-contrast"]);
    expect((await audit.analyze()).violations).toEqual([]);
  }
});
