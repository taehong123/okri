import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { IterationBoard } from "../../lib/daily-iteration";
import { installApiMocks, json } from "./api-mocks";

test.use({ timezoneId: "Asia/Seoul" });
const today = "2026-12-15";
const action = "가입 버튼 문구 변경";
const boardName = "첫 방문 경험";
const endpoint = "/api/daily/iteration";
const manualId = "30000000-0000-4000-8000-000000000001";

function savedBoard(): IterationBoard {
  return {
    id: "10000000-0000-4000-8000-000000000001", version: 1, title: boardName,
    rows: [
      { id: "20000000-0000-4000-8000-000000000001", kind: "key_result", itemId: "kr-1" },
      { id: manualId, kind: "manual", name: "이탈", direction: "decrease", unit: "건" },
    ],
    days: {
      "2026-12-14": { values: { [manualId]: 3 } },
      [today]: { action, taskIds: ["task-1"], values: { [manualId]: 0 } },
    },
  };
}

async function mockIterations(page: Page, board?: IterationBoard, viewer = false) {
  await installApiMocks(page, { teamWorkspace: true, workspaceRole: viewer ? "viewer" : "owner" });
  await page.clock.setFixedTime(new Date(today + "T03:00:00Z"));
  const state = { board, reads: [] as string[], completed: [] as { date: string; taskId: string }[], writes: [] as string[], reportOrTaskWrites: [] as string[] };
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/(daily-scrum|items|tasks)(\/|$)/.test(path) && request.method() !== "GET") state.reportOrTaskWrites.push(path);
  });
  await page.route(/\/api\/daily\/iteration(?:\/metrics)?\?/, async route => {
    const req = route.request();
    const { pathname, searchParams } = new URL(req.url());
    expect(searchParams.get("workspaceId")).toBe("workspace-1");
    if (pathname === endpoint + "/metrics") {
      state.reads.push("metrics");
      expect(req.method()).toBe("GET");
      expect(searchParams.getAll("itemId")).toEqual(["kr-1"]);
      const start = searchParams.get("start"), end = searchParams.get("end");
      return json(route, { start, end, rows: [{
        itemId: "kr-1", source: "performance", unit: "명", direction: "increase", display: { mode: "default", increment: null },
        points: {
          "2026-12-12": { value: 4, isEstimate: false },
          "2026-12-14": { value: 0, isEstimate: false },
          [today]: { value: 12, isEstimate: true },
        },
      }] });
    }
    expect(pathname).toBe(endpoint);
    if (req.method() === "GET") {
      if (searchParams.has("summaryEnd")) {
        state.reads.push("summary");
        expect(searchParams.get("summaryEnd")).toBe(today);
        if (!state.board) return json(route, {summary:null});
        const { id, title, rows:[row], days } = state.board;
        const values = Object.fromEntries(Object.entries(days).flatMap(([day,entry]) => entry.values?.[row.id] === undefined ? [] : [[day,entry.values[row.id]]]));
        return json(route, {summary:{id,title,row,values}});
      }
      if (searchParams.has("start")) {
        state.reads.push("actions");
        expect(searchParams.getAll("itemId")).toEqual(["kr-1"]);
        return json(route, {completed:state.completed});
      }
      state.reads.push("boards");
      return json(route, { boards: state.board ? [state.board] : [] });
    }
    state.writes.push(req.method());
    if (viewer) return json(route, { code: "write_access_required" }, 403);
    const body = req.postDataJSON();
    if (req.method() === "DELETE") {
      expect(body).toEqual({ id: state.board?.id, version: state.board?.version });
      state.board = undefined;
      return json(route, { ok: true });
    }
    expect(req.method()).toBe("PUT");
    const incoming: IterationBoard = body.board;
    if ((state.board?.version ?? 0) !== incoming.version) return json(route, { code: "iteration_conflict" }, 409);
    state.board = { ...incoming, version: incoming.version + 1 };
    return json(route, { board: state.board });
  });
  return state;
}

test("create a board, compare dated KR data and persist a zero, action, task and note independently of the daily report", async ({ page }) => {
  const state = await mockIterations(page);
  await page.goto("/?view=scrum");
  await page.getByRole("button", { name: "지표 연결", exact: true }).click();
  expect(state.reads).toEqual(["summary"]);
  const editor = page.getByRole("dialog");
  await expect(editor.getByLabel("보드 이름")).toHaveCount(0);
  await editor.getByLabel("연결할 지표").selectOption("kr-1");
  await expect(editor.getByRole("status")).toContainText("12 명");
  await expect(editor.getByRole("status")).toContainText("추정");
  expect(state.writes).toHaveLength(0);
  await editor.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByRole("table", { name: "활성 사용자 20% 증가" })).toBeVisible();
  await page.getByRole("button", { name: "지표 관리" }).click();
  await editor.getByLabel("보드 이름").fill(boardName);
  await editor.getByRole("button", { name: "직접 입력" }).click();
  await editor.getByLabel("지표 이름").fill("이탈");
  await editor.getByLabel("단위", { exact: true }).fill("건");
  await editor.getByLabel("목표 방향").selectOption("decrease");
  await editor.getByRole("button", { name: "저장", exact: true }).click();

  const table = page.getByRole("table", { name: boardName });
  const linked = table.getByRole("row").filter({ hasText: "활성 사용자 20% 증가" });
  const cell = linked.getByRole("button", { name: /2026-12-15/ });
  await expect(cell).toContainText("추정");
  await expect(cell).toContainText("+12 명");
  await expect(linked.getByRole("button", { name: /2026-12-13/ })).toContainText("—");
  await page.getByLabel("비교 기준", { exact: true }).selectOption("2026-12-12");
  await expect(cell).toContainText("+8 명");
  await expect(page).toHaveURL(new RegExp("iteration=" + state.board!.id));

  await page.getByRole("button", { name: "오늘 기록" }).click();
  await editor.getByLabel("액션", { exact: true }).fill(action);
  await editor.getByText("Task 연결", { exact: true }).click();
  await editor.getByRole("searchbox").fill("오버레이");
  await editor.getByRole("button", { name: /오버레이 동작 점검/ }).click();
  await expect(editor.getByRole("spinbutton")).toHaveCount(1);
  await editor.getByRole("spinbutton").fill("0");
  await editor.getByLabel("관찰과 다음 액션").fill("내일 전환율 확인");
  await editor.getByRole("button", { name: "저장", exact: true }).click();
  await expect(editor).toHaveCount(0);
  const prompt = page.getByRole("button", { name: "의견 남기기" });
  await expect(prompt).toBeVisible();
  await prompt.click();
  await expect(page.locator(".feedback-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(prompt).toHaveCount(0);
  const manual = state.board!.rows[1];
  expect(manual).toMatchObject({ kind: "manual", direction: "decrease", unit: "건" });
  expect(state.board!.days[today]).toEqual({ action, note: "내일 전환율 확인", taskIds: ["task-1"], values: { [manual.id]: 0 } });

  await page.reload();
  const actionCell = table.getByRole("button", { name: today + " · 액션", exact: true });
  await expect(actionCell).toContainText(action);
  await expect(actionCell).toContainText("오버레이 동작 점검");
  await expect(table.getByRole("button", { name: /이탈 · 2026-12-15/ })).toContainText("0 건");
  await expect(table).toContainText("내일 전환율 확인");
  await expect(cell).toContainText("+12 명");
  expect(state.writes).toEqual(["PUT", "PUT", "PUT"]);
  expect(state.reportOrTaskWrites).toEqual([]);
});

test("a first manual measurement needs no API, no separate board name and keeps zero on reload", async ({ page }, info) => {
  const state = await mockIterations(page);
  await page.goto("/?view=scrum");
  const draft = page.getByPlaceholder("오늘의 초점과 메모");
  await draft.fill("공유 전 개인 초안");
  await page.getByRole("button", { name: "지표 연결", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "지표 연결" });
  await dialog.getByRole("button", { name: "직접 입력" }).click();
  await dialog.getByLabel("지표 이름").fill("첫 결제");
  await dialog.getByLabel("단위", {exact:true}).fill("건");
  await dialog.getByLabel("오늘 값").fill("0");
  if (process.env.ITERATION_CAPTURE && info.project.name === "desktop-chromium") {
    await page.screenshot({path:process.env.ITERATION_CAPTURE+"/first-manual.png"});
  }
  await dialog.getByRole("button",{name:"저장",exact:true}).click();
  await expect(page.getByRole("table",{name:"첫 결제"})).toContainText("0 건");
  await expect(draft).toHaveValue("공유 전 개인 초안");
  expect(JSON.stringify(state.board)).not.toContain("공유 전 개인 초안");
  await page.getByRole("button", { name:"지표 접기" }).click();
  await page.reload();
  const summary = page.getByRole("button",{name:/지표 펼치기/});
  await expect(summary).toContainText("0 건");
  await expect(summary).not.toContainText("전일 대비");
  expect(state.reads).not.toContain("metrics");
  expect(state.reads).not.toContain("actions");
  expect(state.writes).toEqual(["PUT"]);
  expect(state.reportOrTaskWrites).toEqual([]);
});

test("task completions show automatically without copying into team notes or double-rendering prior links", async ({page}) => {
  const state = await mockIterations(page, savedBoard());
  state.completed = [{date:today,taskId:"task-1"},{date:"2026-12-14",taskId:"task-1"}];
  await page.goto("/?view=scrum");
  const summary = page.getByRole("button",{name:/지표 펼치기/});
  await expect(summary).toContainText("추정");
  expect(state.reads).toEqual(["summary","metrics"]);
  await summary.click();
  const previous = page.getByRole("button",{name:"2026-12-14 · 액션",exact:true});
  await expect(previous).toContainText("데일리 완료");
  await expect(previous).toContainText("테스트 사용자");
  const todayCell = page.getByRole("button",{name:today + " · 액션",exact:true});
  await expect(todayCell.getByText(/오버레이 동작 점검/)).toHaveCount(1);
  await previous.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("list",{name:"데일리 완료"})).toContainText("오버레이 동작 점검");
  await dialog.getByLabel("관찰과 다음 액션").fill("결과 확인");
  await dialog.getByRole("button",{name:"저장",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  expect(state.board!.days["2026-12-14"].taskIds).toEqual([]);
  expect(state.board!.days[today].taskIds).toEqual(["task-1"]);
  expect(state.reportOrTaskWrites).toEqual([]);
});

test("reorder and rename the shared board without detaching values, then explicitly confirm deletion", async ({ page }) => {
  const state = await mockIterations(page, savedBoard());
  await page.goto("/?view=scrum&iteration=1");
  const settings = page.getByRole("button", { name: "지표 관리" });
  await settings.click();
  const dialog = page.getByRole("dialog", { name: "지표 관리" });
  await dialog.getByLabel("보드 이름").fill("두 번째 비교");
  await dialog.getByRole("button", { name: "이탈 · 위로" }).click();
  await dialog.getByRole("button", { name: "저장", exact: true }).click();
  const table = page.getByRole("table", { name: "두 번째 비교" });
  const manual = table.getByRole("row").filter({ hasText: "이탈" });
  await expect(manual).toContainText("핵심 지표");
  await expect(manual.getByRole("button", { name: /2026-12-15/ })).toContainText("−3 건");
  expect(state.board!.rows[0].id).toBe(manualId);
  expect(state.board!.version).toBe(2);
  await settings.click();
  await dialog.getByRole("button", { name: "보드 삭제" }).click();
  const confirm = page.getByRole("dialog", { name: "보드를 삭제할까요?" });
  await expect(confirm).toBeVisible();
  expect(state.writes).toEqual(["PUT"]);
  await confirm.getByRole("button", { name: "보드 삭제" }).click();
  await expect(page.getByRole("button", { name: "지표 연결" })).toBeVisible();
  expect(state.writes).toEqual(["PUT", "DELETE"]);
  expect(state.board).toBeUndefined();
});

test("a stale editor keeps the draft until the user chooses to reload the latest version", async ({ page }) => {
  const state = await mockIterations(page, savedBoard());
  await page.goto("/?view=scrum&iteration=1");
  await page.getByRole("button", { name: "오늘 기록" }).click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByLabel("액션", { exact: true });
  await field.fill("저장 전 액션");
  state.board = { ...state.board!, version: 2, days: { [today]: { action: "다른 팀원의 변경" } } };
  await dialog.getByRole("button", { name: "저장", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("다른 변경사항");
  await expect(field).toHaveValue("저장 전 액션");
  await dialog.getByRole("button", { name: "최신 버전 불러오기" }).click();
  await expect(page.getByRole("table", { name: boardName })).toContainText("다른 팀원의 변경");
  expect(state.writes).toEqual(["PUT"]);
});

test("keep the report draft visible alongside the metric and move through weeks and months", async ({ page }, info) => {
  const board = savedBoard();
  const signup = "40000000-0000-4000-8000-000000000008";
  board.title = "신규 고객 온보딩";
  board.rows[1] = {id:manualId,kind:"manual",name:"첫 방문 이탈률",direction:"decrease",unit:"%"};
  board.rows.splice(1,0,{id:signup,kind:"manual",name:"신규 가입",direction:"increase",unit:"명"});
  const dates = Array.from({length:7},(_,i) => "2026-12-" + String(9 + i).padStart(2,"0"));
  const active = [128,132,129,148,159,156,173];
  const actions = ["","가입 절차 간소화","","첫 화면 안내 수정","","","시작 가이드 추가"];
  for(const [i,date] of dates.entries()) {
    board.days[date] = { action:actions[i], note: i===3 ? "이탈 구간 확인" : i===6 ? "주말 추이 확인" : "", values: {
      [manualId]: [48,44,45,41,37,39,34][i], [signup]: [24,26,25,31,34,30,38][i],
    } };
  }
  const state = await mockIterations(page,board);
  await page.route("**/api/daily/iteration/metrics?*", route => {
    const params = new URL(route.request().url()).searchParams;
    return json(route, { start:params.get("start"), end:params.get("end"), rows:[{
      itemId:"kr-1",source:"api",direction:"increase",unit:"명",display:{mode:"default",increment:null},
      points:Object.fromEntries(dates.map((date,i)=>[date,{value:active[i],isEstimate:false}])),
    }]});
  });
  await page.goto("/?view=scrum");
  const draft = page.getByPlaceholder("오늘의 초점과 메모");
  await draft.fill("개인 메모");
  const summary = page.getByRole("button",{name:/지표 펼치기/});
  await expect(summary).toContainText("173 명");
  await expect(summary).toContainText("+17 명");
  expect(state.reads).toEqual(["summary"]);
  if (process.env.ITERATION_CAPTURE && info.project.name === "desktop-chromium") {
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:process.env.ITERATION_CAPTURE+"/daily-check.png"});
  }
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name:"지표 접기" })).toBeFocused();
  await expect(draft).toBeVisible();
  const grid = page.getByRole("table",{name:board.title});
  await expect(grid).toContainText("+17 명");
  await expect(grid).toContainText("−5 %p");
  await expect(grid).not.toContainText("개인 메모");
  if (process.env.ITERATION_CAPTURE && info.project.name === "desktop-chromium") {
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:process.env.ITERATION_CAPTURE+"/iteration-preview.png"});
  }
  await page.getByRole("button",{name:"14일",exact:true}).click();
  await expect(grid.getByRole("columnheader")).toHaveCount(15);
  await page.getByRole("button",{name:"30일",exact:true}).click();
  await expect(grid.getByRole("columnheader")).toHaveCount(31);
  await page.getByRole("button",{name:"이전 기간",exact:true}).click();
  await expect(page.getByLabel("마지막 날짜")).toHaveValue("2026-11-15");
  await expect(grid).not.toContainText("가입 절차 간소화");
  await page.getByRole("button",{name:"다음 기간",exact:true}).click();
  await expect(grid).toContainText("가입 절차 간소화");
  await page.getByRole("button",{name:"지표 접기",exact:true}).click();
  await expect(summary).toContainText("173 명");
  await expect(summary).toBeFocused();
  await expect(grid).toHaveCount(0);
  await expect(draft).toHaveValue("개인 메모");
  expect(state.writes).toEqual([]);
  expect(state.reportOrTaskWrites).toEqual([]);
});

test("viewers can inspect a day but cannot change metrics, actions or task links", async ({ page }) => {
  const state = await mockIterations(page, savedBoard(), true);
  await page.goto("/?view=scrum&iteration=1");
  const table = page.getByRole("table", { name: boardName });
  await expect(table).toContainText(action);
  await expect(page.getByRole("button", { name: /지표 연결|지표 관리|오늘 기록/ })).toHaveCount(0);
  await table.getByRole("button", { name: today + " · 기록 보기" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("액션", { exact: true })).not.toBeEditable();
  await expect(dialog.getByLabel("관찰과 다음 액션")).not.toBeEditable();
  await expect(dialog.getByRole("spinbutton")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "저장" })).toHaveCount(0);
  await expect(dialog.getByText("Task 연결")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("day grid supports keyboard comparison, text zoom, palettes and local glyphs", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium");
  test.setTimeout(80000);
  const board = savedBoard();
  const signup = "40000000-0000-4000-8000-000000000002";
  board.rows.push({ id: signup, kind: "manual", name: "첫 방문 후 가입까지 소요 시간", direction: "decrease", unit: "시간" });
  for (let i=9;i<=15;i++) {
    const date = "2026-12-" + String(i).padStart(2,"0");
    board.days[date] = { ...board.days[date], values: { [manualId]: 15 - i, [signup]: (18-i) * 0.277 } };
  }
  board.days["2026-12-10"].action = "가입 절차 간소화";
  board.days["2026-12-12"].action = "첫 화면 안내 수정";
  board.days["2026-12-12"].note = "다음 주까지 추적";
  const state = await mockIterations(page,board);
  await page.goto("/?view=scrum&iteration=1");
  await expect(page.getByRole("table")).toContainText("+12 명");
  const grid = page.getByRole("region", {name:"날짜별 액션과 지표"});
  const actionBtn = grid.getByRole("button", { name: "2026-12-12 · 액션", exact:true });
  await actionBtn.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button",{name:"이 날을 기준으로 비교"}).click();
  await expect(grid).toContainText("+8 명");
  await expect(actionBtn).toBeFocused();
  await page.evaluate(()=>document.fonts.ready);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const {root}=await cdp.send("DOM.getDocument");
  for(const selector of [".iter-primary th span",".iter-primary td:last-child button span:nth-child(2)"]) {
    const {nodeId}=await cdp.send("DOM.querySelector",{nodeId:root.nodeId,selector});
    const {fonts}=await cdp.send("CSS.getPlatformFontsForNode",{nodeId});
    expect(fonts.length).toBeGreaterThan(0);
    expect(fonts.every(font=>font.isCustomFont&&/Pretendard/.test(font.familyName))).toBe(true);
  }
  await cdp.detach();
  for(const theme of ["white","beige","gray","dark","neon","cyberpunk"]) {
    await page.evaluate(value=>{document.documentElement.dataset.theme=value;},theme);
    if(process.env.ITERATION_CAPTURE && ["white","dark"].includes(theme)) await page.screenshot({path:process.env.ITERATION_CAPTURE + "/iteration-" + theme + ".png"});
    const audit=await new AxeBuilder({page:page as never}).include(".iteration").withRules(["color-contrast","label","button-name"]).analyze();
    expect(audit.violations.flatMap(v=>v.nodes.map(n=>[n.target,n.failureSummary])),theme).toEqual([]);
  }
  await page.evaluate(()=>{document.documentElement.dataset.theme="white";});
  const manual = board.rows[1];
  if (manual.kind === "manual") manual.name = "가입 직후 온보딩에서 작업 안내를 보기 전에 워크스페이스를 떠나는 방문자 수".repeat(2);
  await page.getByRole("button",{name:"새로고침",exact:true}).click();
  await expect(grid).toContainText("가입 직후");
  for(const width of [3840,1440,390,320]) {
    await page.setViewportSize({width,height:800});
    for(const zoom of ["100%","200%"]) {
      await page.evaluate(size=>{document.documentElement.style.fontSize=size;},zoom);
      await grid.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth - document.documentElement.clientWidth),width+" / "+zoom).toBeLessThanOrEqual(1);
      if(process.env.ITERATION_CAPTURE && width===390 && zoom==="100%") await page.screenshot({path:process.env.ITERATION_CAPTURE + "/iteration-mobile.png"});
      await page.getByRole("button",{name:"오늘 기록"}).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect(await page.locator(".iteration-form").evaluate(el=>el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  }
  expect(state.writes).toEqual([]);
});
