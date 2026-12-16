"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CalendarDays, CheckSquare, ChevronLeft, ChevronRight, Columns3, CornerDownRight, Flag, ListChecks, NotebookPen, PenLine, Plus, RefreshCw, Settings2 } from "lucide-react";
import { displayDate, getClientLocale, t } from "@/lib/client-language";
import type { IterationBoard } from "@/lib/daily-iteration";
import type { DailyIterationMetrics } from "@/lib/daily-iteration-metrics";
import { formatMetricValue, metricDisplayIncrement, type MetricDisplayPreference } from "@/lib/kr-metric-display-format";
import { changeFrom, dayMetric, dayRange, shiftDay, type IterationItem } from "@/lib/iteration-table";
import { BoardEditor, DayEditor, rowName, type EditorProps } from "./iteration-editors";
import "./daily-iteration.css";

type Props = { workspaceId: string; items: IterationItem[]; today: string; readOnly: boolean; onNotice: (message: string) => void };
const endpoint = "/api/daily/iteration";
const fromUrl = () => typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("iteration");

export function DailyWorkspace({ children, ...props }: Props & { children: ReactNode }) {
  const [selected, setSelected] = useState(fromUrl);
  useEffect(() => {
    const sync = () => setSelected(fromUrl());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function show(id: string | null) {
    const url = new URL(window.location.href);
    if (id === null) url.searchParams.delete("iteration");
    else url.searchParams.set("iteration", id);
    window.history.replaceState(window.history.state, "", url);
    setSelected(id);
  }
  return <>
    <div className="view-tabs iteration-tabs">
      <button aria-pressed={selected === null} className={selected === null ? "active" : ""} onClick={() => show(null)}><ListChecks size={16}/>{t("데일리 보고")}</button>
      <button aria-pressed={selected !== null} className={selected !== null ? "active" : ""} onClick={() => { if (selected === null) show("1"); }}><Columns3 size={16}/>{t("이터레이션")}</button>
    </div>
    <div hidden={selected !== null}>{children}</div>
    {selected !== null && props.workspaceId && <Iterations {...props} selected={selected} show={show}/>}
  </>;
}

function Iterations({ items, workspaceId, readOnly, today, onNotice, selected, show }: Props & { selected: string; show: (id: string) => void }) {
  const [boards, setBoards] = useState<IterationBoard[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [editor, edit] = useState<"new" | "settings" | { date: string }>();
  const [end, setEnd] = useState(today);
  const [width, setWidth] = useState(7);
  const [anchor, setAnchor] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [conflict, setConflict] = useState(false);
  const board = boards?.find(b => b.id === selected) ?? boards?.[0];
  const byId = new Map(items.map(item => [item.id, item]));
  const dates = dayRange(end, width);
  const base = dates.includes(anchor) ? anchor : "";
  const ids = board?.rows.flatMap(r => r.kind === "manual" ? [] : [r.itemId]) ?? [];
  const params = new URLSearchParams({ workspaceId, start: dates[0], end });
  ids.forEach(id => params.append("itemId", id));
  const query = ids.length ? params.toString() : "";
  const [metrics, setMetrics] = useState<{ query: string; result?: DailyIterationMetrics }>();
  const linked = metrics?.query === query ? metrics.result : undefined;
  const pending = !!query && metrics?.query !== query;
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint + "?" + new URLSearchParams({ workspaceId }), { signal: controller.signal, cache: "no-store" })
      .then(async res => {
        if (!res.ok) throw new Error();
        const data: { boards: IterationBoard[] } = await res.json();
        if (!Array.isArray(data.boards)) throw new Error();
        if (!controller.signal.aborted) setBoards(data.boards);
      }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt, workspaceId]);
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    void fetch(endpoint + "/metrics?" + query, { signal: controller.signal, cache: "no-store" })
      .then(async res => {
        if (!res.ok) throw new Error();
        const result: DailyIterationMetrics = await res.json();
        if (!Array.isArray(result.rows)) throw new Error();
        if (!controller.signal.aborted) setMetrics({ query, result });
      }).catch(() => { if (!controller.signal.aborted) setMetrics({ query }); });
    return () => controller.abort();
  }, [attempt, query]);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [end, width, board?.id]);

  function reload() {
    setBoards(undefined);
    setMetrics(undefined);
    setError(false);
    setAttempt(n => n + 1);
  }
  function close() { edit(undefined); setProblem(""); setConflict(false); }
  async function write(next: IterationBoard, remove = false) {
    if (readOnly || busy || conflict) return;
    setBusy(true);
    setProblem("");
    try {
      const res = await fetch(endpoint + "?" + new URLSearchParams({ workspaceId }), {
        method: remove ? "DELETE" : "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(remove ? { id: next.id, version: next.version } : { board: next }),
      });
      const data = await res.json() as { code?: string; board?: IterationBoard; ok?: boolean };
      if (!res.ok) {
        const stale = res.status === 409 && data.code !== "iteration_limit";
        setConflict(stale);
        setProblem(stale ? t("다른 변경사항이 있습니다. 작성 내용을 복사한 뒤 최신 버전을 불러오세요.")
          : data.code === "iteration_limit" ? t("보드는 20개까지 만들 수 있습니다.")
          : data.code === "iteration_target_missing" ? t("연결한 항목을 찾을 수 없습니다. 선택을 확인해 주세요.")
          : res.status === 413 ? t("보드 저장 용량을 초과했습니다. 입력 내용을 줄여 주세요.")
          : t("저장하지 못했습니다. 입력값과 권한을 확인해 주세요."));
        return;
      }
      const rest = (boards ?? []).filter(b => b.id !== next.id);
      const saved = data.board;
      if (remove ? !data.ok : saved?.id !== next.id) throw new Error();
      const updated = !saved ? rest : next.version ? (boards ?? []).map(b => b.id === next.id ? saved : b) : [...rest, saved];
      setBoards(updated);
      if (remove || !next.version) { show(remove ? rest[0]?.id ?? "1" : next.id); setAnchor(""); }
      close();
      onNotice(remove ? t("보드를 삭제했습니다.") : t("저장했습니다."));
    } catch { setProblem(t("저장 결과를 확인할 수 없습니다. 다시 시도해 주세요.")); }
    finally { setBusy(false); }
  }
  const editorProps: EditorProps = {
    byId, busy, problem, readOnly, write, close: () => { if (!busy) close(); },
    reload: conflict ? () => { close(); reload(); } : undefined,
  };
  function go(day: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today || day < "1900-02-01") return;
    setEnd(day);
    setAnchor("");
  }
  const refresh = <button type="button" onClick={reload} title={t("새로고침")} aria-label={t("새로고침")}><RefreshCw size={16}/></button>;
  const create = !readOnly && <button className={board ? "iter-create" : "primary-action"} aria-label={t("보드 만들기")} title={t("보드 만들기")} onClick={() => edit("new")}><Plus size={16}/><span>{t("보드 만들기")}</span></button>;
  if (error) return <div className="iteration-state" role="alert">{t("보드를 불러오지 못했습니다.")}{refresh}</div>;
  if (!boards) return <p className="iteration-state" role="status">{t("불러오는 중")}</p>;
  return <section className="iteration" aria-label={t("이터레이션")}>
    {!board ? <div className="iteration-start">
      <h2>{t("어떤 액션 뒤에 지표가 달라졌나요?")}</h2>
      <p>{t("핵심 지표를 정하고, 함께 볼 하위 지표와 실행한 일을 날짜별로 나란히 기록하세요.")}</p>
      {create}{readOnly && <p>{t("아직 공유된 보드가 없습니다.")}</p>}
    </div> : <>
      <div className="iteration-actions">
        <select aria-label={t("보드 선택")} title={board.title} value={board.id} onChange={e => { show(e.target.value); setAnchor(""); }}>{boards.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select>
        {!readOnly && <button onClick={() => edit("settings")} aria-label={t("지표 관리")} title={t("지표 관리")}><Settings2 size={17}/></button>}
        {refresh}
        {create}
        {!readOnly && <button className="primary-action" onClick={() => edit({ date: end })}><PenLine size={15}/>{end === today ? t("오늘 기록") : t("기록하기")}</button>}
      </div>
      <div className="iteration-period">
        <div>
          <button aria-label={t("이전 기간")} disabled={shiftDay(end, -width) < "1900-02-01"} onClick={() => go(shiftDay(end, -width))}><ChevronLeft size={16}/></button>
          <input type="date" aria-label={t("마지막 날짜")} value={end} max={today} min="1900-02-01" onChange={e => go(e.target.value)}/>
          <button aria-label={t("다음 기간")} disabled={end >= today} onClick={() => go(shiftDay(end, width) > today ? today : shiftDay(end, width))}><ChevronRight size={16}/></button>
          {end !== today && <button onClick={() => go(today)}>{t("오늘")}</button>}
        </div>
        <div>{[7,14,30].map(n => <button key={n} aria-pressed={width === n} onClick={() => { setWidth(n); setAnchor(""); }}>{t("{value1}일", { value1: n })}</button>)}</div>
        <label><Flag size={14}/><select aria-label={t("비교 기준")} value={base} onChange={e => setAnchor(e.target.value)}>
          <option value="">{t("전일 대비")}</option>
          {dates.slice(0,-1).map(day => <option key={day} value={day}>{t("{value1} 대비", { value1: shortDate(day) })}</option>)}
        </select></label>
      </div>
      {query && !pending && !linked && <p role="alert">{t("연결된 지표를 불러오지 못했습니다.")} {refresh}</p>}
      {/* A keyboard stop lets readers scroll horizontally without traversing every cell. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="iteration-scroll" ref={scroller} role="region" tabIndex={0} aria-label={t("날짜별 액션과 지표")}>
        <table style={{ "--days": width } as CSSProperties} aria-label={board.title} aria-busy={pending}>
          <thead><tr>
            <th scope="col"><CalendarDays size={15}/> {t("날짜")}</th>
            {dates.map(day => <th key={day} scope="col" className={day === base ? "iter-base" : day === today ? "iter-now" : ""}>
              <button onClick={() => edit({date:day})} aria-label={day + " · " + t("기록 보기")}><span>{shortDate(day)}</span>{day === base ? <Flag size={13} aria-label={t("비교 기준")}/> : day === today ? t("오늘") : new Intl.DateTimeFormat(getClientLocale(), { weekday:"short", timeZone:"UTC" }).format(new Date(day))}</button>
            </th>)}
          </tr></thead>
          <tbody>
            <tr className="iter-actions-row">
              <th scope="row"><ListChecks size={16}/> {t("액션")}</th>
              {dates.map(day => {
                const entry = board.days[day];
                return <td key={day} className={day === base ? "iter-base" : ""}>
                  <button aria-label={day + " · " + t("액션")} onClick={() => edit({date:day})}>
                    {entry?.action && <span>{entry.action}</span>}
                    {entry?.taskIds?.map(id => <span key={id}><CheckSquare size={13}/> {byId.get(id)?.title ?? t("연결이 끊긴 Task")}</span>)}
                    {!entry?.action && !entry?.taskIds?.length && (readOnly ? "—" : <Plus size={15}/>)}
                  </button>
                </td>;
              })}
            </tr>
            {board.rows.map((row, index) => {
              const source = row.kind === "manual" ? undefined : linked?.rows.find(m => m.itemId === row.itemId);
              const metric = dayMetric(board, row, source);
              const label = rowName(row, byId);
              const wait = row.kind !== "manual" && pending;
              return <tr key={row.id} className={index === 0 ? "iter-primary" : "iter-child"}>
                <th scope="row"><div>{index > 0 && <CornerDownRight size={14}/>}<div>
                  <span>{label}</span>
                  <div className="iter-context">
                    <small>{index === 0 ? t("핵심 지표") : t("하위 지표")} · {row.kind === "manual" ? t("직접 입력") : row.kind === "project" ? t("Project") : t("KR")} {metric.direction && source?.source !== "none" && (metric.direction === "increase" ? "↑" : "↓")}</small>
                    <Trend values={dates.map(day => metric.at(day)?.value)}/>
                  </div>
                  {!wait && row.kind !== "manual" && linked && (!source || source.source === "none") && <small>{t("측정 데이터 없음")}</small>}
                </div></div></th>
                {dates.map(day => {
                  const point = metric.at(day);
                  const before = base || shiftDay(day,-1);
                  const prior = metric.at(before);
                  const cmp = day > before && metric.direction ? changeFrom(point?.value,prior?.value,metric.direction) : null;
                  const fmt = (v:number) => formatMetricValue(v,metric.unit,metric.display,getClientLocale()) ?? "";
                  return <td key={day} className={day === base ? "iter-base" : ""}>
                    <button onClick={() => edit({date:day})}>
                      <span className="sr-only">{label} · {day} </span>
                      {point ? <>
                        <span>{fmt(point.value)}</span>
                        {point.isEstimate && <small>{t("추정")}</small>}
                        {cmp && prior && <small className={"iter-" + cmp.tone} title={before + " · " + fmt(prior.value) + (prior.isEstimate ? " · " + t("추정") : "")}>
                          <span className="sr-only">{t("{value1} 대비", { value1: before })} </span>
                          {prior.isEstimate && !point.isEstimate && t("추정") + " "}
                          {formatChange(cmp.change, metric.unit, metric.display)}
                        </small>}
                      </> : wait ? "…" : <span className="iter-gap" title={t("데이터 없음")}>—</span>}
                    </button>
                  </td>;
                })}
              </tr>;
            })}
            <tr className="iter-actions-row">
              <th scope="row"><NotebookPen size={15}/> {t("관찰과 다음 액션")}</th>
              {dates.map(day => <td key={day} className={day === base ? "iter-base" : ""}><button aria-label={day + " · " + t("관찰과 다음 액션")} onClick={() => edit({date:day})}><span>{board.days[day]?.note || "—"}</span></button></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="iteration-key">{t("↑ 높을수록 좋음 · ↓ 낮을수록 좋음 · — 데이터 없음")}</p>
    </>}
    {(editor === "new" || editor === "settings") && <BoardEditor {...editorProps} board={editor === "new" ? undefined : board}/>}
    {typeof editor === "object" && board && <DayEditor {...editorProps} board={board} date={editor.date} compare={editor.date < end ? () => { setAnchor(editor.date); close(); } : undefined} linked={linked} pending={pending}/>}
  </section>;
}

function shortDate(day: string) {
  return displayDate(day, { month: "numeric", day: "numeric" });
}

function formatChange(change: number, unit: string, display?: MetricDisplayPreference) {
  if (change === 0) return t("변동 없음");
  const locale = getClientLocale();
  // The difference between two percentage observations is in percentage points.
  const deltaUnit = unit === "%" ? (locale.startsWith("ko") ? "%p" : "pp") : unit;
  const magnitude = Math.abs(change);
  const shown = formatMetricValue(magnitude, deltaUnit, display, locale) ?? "";
  const increment = metricDisplayIncrement(deltaUnit, display);
  if (increment && magnitude < increment / 2) return (change > 0 ? "↑ " : "↓ ") + shown;
  return shown.replace(/\p{Number}/u, digit => (change > 0 ? "+" : "−") + digit);
}

// Leave missing days blank even when there is a value on either side.
function Trend({ values }: { values: (number | undefined)[] }) {
  const known = values.filter((value): value is number => value !== undefined);
  if (known.length < 2) return null;
  const low = Math.min(...known), high = Math.max(...known);
  const extent = high - low;
  if (!Number.isFinite(extent)) return null;
  const x = (i: number) => 3 + i * 62 / (values.length - 1);
  const y = (n: number) => extent ? 19 - (n - low) / extent * 16 : 11;
  return <svg className="iter-trend" aria-hidden="true" viewBox="0 0 68 22" fill="none">
    {values.map((n,i) => {
      if (n === undefined) return null;
      const previous = values[i-1];
      return <g key={i}>
        {previous !== undefined && <line x1={x(i-1)} y1={y(previous)} x2={x(i)} y2={y(n)} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>}
        {(previous === undefined || values[i+1] === undefined) && <circle cx={x(i)} cy={y(n)} r={i === values.length-1 ? 2.4 : 1.7} fill="currentColor"/>}
      </g>;
    })}
  </svg>;
}
