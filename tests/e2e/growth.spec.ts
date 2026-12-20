import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { growthReport, type GrowthEvent } from "../../lib/growth-report";
import { themeCss } from "../../lib/themes";

test("first-party campaign attribution, preferences, and sign-in handoff", async ({page}) => {
  const events:string[]=[];
  await page.route("**/api/**", async route=>{
    const req=route.request();
    if (req.method()==="POST" && new URL(req.url()).pathname==="/api/growth") {
      expect((await req.allHeaders()).origin).toBe(new URL(req.url()).origin);
      const body=req.postDataJSON();
      expect(Object.keys(body)).toEqual(["event"]);
      events.push(body.event);
      return route.fulfill({status:204});
    }
    return route.fulfill({status:401,json:{error:"unauthenticated"}});
  });
  await page.goto("/?utm_source=partner");
  const pilot=page.locator('a[href="/pilot"]');
  await expect(pilot).toBeVisible();
  await expect.poll(()=>events).toContain("landing_view");
  await expect.poll(async()=> (await page.context().cookies()).find(c=>c.name==="okri_source")?.value).toBe("partner");
  await pilot.click();
  await expect(page.getByRole("heading",{level:1})).toContainText("미팅");
  await expect.poll(()=>events).toContain("pilot_view");
  await page.getByRole("link",{name:/신청서/}).click();
  await expect(page.locator(".landing-pilot-note")).toBeVisible();
  await expect.poll(()=>events).toContain("pilot_cta");
  const input=page.locator(".usage-controls input");
  await expect(input).toBeChecked();
  await input.uncheck();
  expect((await page.context().cookies()).filter(c=>c.name==="okri_visit" || c.name==="okri_source")).toHaveLength(0);
  const before=events.length;
  await page.reload();
  await expect(input).not.toBeChecked();
  await expect(page.locator(".landing-pilot-note")).toBeVisible();
  expect(events.length).toEqual(before);
});
test("denied users cannot see a report or inbox",async({page})=>{
  await page.route("**/api/**",route=>route.fulfill({status:403,json:{}}));
  await page.goto("/growth");
  await expect(page.getByRole("alert")).toContainText("운영자");
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"의견과 신청"})).toHaveCount(0);
});
test("operator can filter ordered dropoffs, internal accounts and mobile text",async({page})=>{
  const now=Date.now();
  const hits:GrowthEvent[]=["landing_view","login_start","workspace_open","item_created","onboarding_started","setup_goal"].map((event,i)=>({
    visitor:"external",channel:"community",workspace_id:i>1?"test":null,user_id:i>1?"account":null,created_at:new Date(now-172800000+i).toISOString(),event,internal:0,
  }));
  hits.push({...hits[0],visitor:"review",internal:1});
  await page.route("**/api/**",route=>{
    const url=new URL(route.request().url());
    if (url.pathname!=="/api/growth/report") return route.fulfill({status:401,json:{}});
    const q=url.searchParams;
    return route.fulfill({json:growthReport(hits,Number(q.get("days")),now,q.get("channel")||"all",q.get("internal")==="1")});
  });
  await page.goto("/growth");
  await expect(page.locator(".growth-notice")).toContainText("첫 업무 저장");
  await expect(page.locator("tbody").first().locator("tr").first().locator("td").first()).toHaveText("1");
  await page.getByRole("checkbox").check();
  await expect(page.locator("tbody").first().locator("tr").first().locator("td").first()).toHaveText("2");
  await page.getByRole("combobox",{name:"유입 경로"}).selectOption("partner");
  await expect(page.getByText("이 기간에 측정된 방문이 없습니다.")).toHaveCount(2);
  await page.getByRole("combobox",{name:"유입 경로"}).selectOption("community");
  await expect(page.locator(".growth-notice")).toBeVisible();
  await page.evaluate(async()=>{await document.fonts.ready});
  expect(await page.locator("h1").evaluate(el=>getComputedStyle(el).fontFamily)).toMatch(/Pretendard/);
  expect(themeCss).toBeTruthy();
  for(const theme of ["white","dark"]) {
    await page.evaluate(t=>document.documentElement.setAttribute("data-theme",t),theme);
    const check=await new AxeBuilder({page}).include(".growth-page").withRules(["color-contrast"]).analyze();
    expect(check.violations.map(r=>r.nodes.map(n=>n.target))).toEqual([]);
    for(const size of [100,200]){
      await page.evaluate(p=>{document.documentElement.style.fontSize=p+"%";},size);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    }
  }
});
