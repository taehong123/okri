"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { displayDate, getClientLocale, t } from "@/lib/client-language";
import type { IterationBoard, IterationRow } from "@/lib/daily-iteration";
import type { DailyIterationMetricRow, DailyIterationMetrics } from "@/lib/daily-iteration-metrics";
import { formatMetricValue } from "@/lib/kr-metric-display-format";
import { dayMetric, dayRange, pruneRemovedValues, type IterationItem } from "@/lib/iteration-table";
import { OverlayDialog, useAppConfirm } from "./overlay-dialog";
import "./iteration-editor.css";

type Items = Map<string, IterationItem>;
export type EditorProps = {
  byId: Items;
  busy: boolean;
  problem: string;
  readOnly: boolean;
  write: (board: IterationBoard, remove?: boolean) => Promise<void>;
  close: () => void;
  reload?: () => void;
};

export function rowName(row: IterationRow, items: Items) {
  return row.kind === "manual" ? row.name : items.get(row.itemId)?.title ?? t("연결이 끊긴 지표");
}

function Editor({ title, dirty, children, submit, disabled, extra, close, busy, readOnly, problem, reload }: EditorProps & {
  title: string; dirty: boolean; submit: () => void; disabled: boolean; children: ReactNode; extra?: ReactNode;
}) {
  return <OverlayDialog title={title} onRequestClose={close} dirty={dirty && !busy} initialFocus="[data-first]">
    {requestClose => <form className="iteration-form" onSubmit={e => { e.preventDefault(); if (!disabled && !busy && !reload && !readOnly) submit(); }}>
      <header><h2>{title}</h2><button type="button" aria-label={t("닫기")} onClick={() => requestClose()} disabled={busy}><X size={18}/></button></header>
      <div className="iteration-body">{children}</div>
      {problem && <p role="alert">{problem}</p>}
      <footer>
        {extra}
        <button type="button" onClick={() => requestClose()} disabled={busy}>{readOnly ? t("닫기") : t("취소")}</button>
        {reload ? <button type="button" className="primary-action" onClick={reload}>{t("최신 버전 불러오기")}</button>
          : !readOnly && <button className="primary-action" disabled={busy || disabled}>{busy ? t("저장 중") : t("저장")}</button>}
      </footer>
    </form>}
  </OverlayDialog>;
}

function contextLabel(item: IterationItem, byId: Items) {
  const parent = item.parentId ? byId.get(item.parentId) : null;
  return parent ? item.title + " · " + parent.title : item.title;
}

function MetricPreview({ itemId, today, workspaceId }: { itemId: string; today: string; workspaceId: string }) {
  const [metric, setMetric] = useState<DailyIterationMetricRow | null>();
  const [attempt, setAttempt] = useState(0);
  const days = dayRange(today, 7);
  const query = new URLSearchParams({ workspaceId, start: days[0], end: today, itemId }).toString();
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/daily/iteration/metrics?" + query, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data: DailyIterationMetrics = await response.json();
        const row = data.rows.find(candidate => candidate.itemId === itemId);
        if (!row?.points) throw new Error();
        if (!controller.signal.aborted) setMetric(row);
      }).catch(() => { if (!controller.signal.aborted) setMetric(null); });
    return () => controller.abort();
  }, [attempt, itemId, query]);

  // The API also includes a day for comparisons. Only preview the seven visible days.
  const day = metric && days.findLast(date => Number.isFinite(metric.points[date]?.value));
  return <div className="iteration-link-preview" role="status">
    {metric === undefined ? <small>{t("불러오는 중")}</small>
      : !metric ? <>
        <small>{t("측정값을 미리 볼 수 없습니다.")}</small>
        <button type="button" onClick={() => { setMetric(undefined); setAttempt(n => n + 1); }}>{t("다시 시도")}</button>
      </> : !day ? <small>{metric.source === "none" ? t("측정 데이터 없음") : t("최근 7일 동안 측정한 값이 없습니다.")}</small>
        : <>
          <small>{t("최근 측정값")} · <time dateTime={day}>{displayDate(day, { month: "short", day: "numeric" })}</time></small>
          <span>{formatMetricValue(metric.points[day].value, metric.unit, metric.display, getClientLocale())}
            {metric.points[day].isEstimate && <small> {t("추정")}</small>}
          </span>
        </>}
  </div>;
}

export function BoardEditor({ board, today, workspaceId, ...props }: EditorProps & {
  board?: IterationBoard; today: string; workspaceId: string;
}) {
  const { byId, busy, write } = props;
  const confirm = useAppConfirm();
  const [draft, setDraft] = useState<IterationBoard>(() => board ?? { id: crypto.randomUUID(), title: "", version: 0, rows: [], days: {} });
  const [kind, setKind] = useState<IterationRow["kind"]>(() => {
    const items = Array.from(byId.values());
    if (board || items.some(item => item.kind === "key_result")) return "key_result";
    return items.some(item => item.kind === "project") ? "project" : "manual";
  });
  const [search, setSearch] = useState("");
  const [rowId, setRowId] = useState(() => crypto.randomUUID());
  const [itemId, setItemId] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [todayValue, setTodayValue] = useState("");
  const [direction, setDirection] = useState<"increase" | "decrease">("increase");
  const rows = draft.rows;
  const primary = rows[0];
  const available = Array.from(byId.values()).filter(i => i.kind === kind && !rows.some(r => r.kind !== "manual" && r.itemId === i.id));
  const matches = available.filter(item => !search.trim() || contextLabel(item,byId).toLowerCase().includes(search.trim().toLowerCase()));
  const initialValue = !board && kind === "manual" && todayValue.trim() ? Number(todayValue) : undefined;
  const canAdd = rows.length < 20 && (kind === "manual"
    ? Boolean(name.trim()) && (initialValue === undefined || Number.isFinite(initialValue))
    : !!itemId && available.some(item => item.id === itemId));
  const composing = kind === "manual" ? !!name || !!unit || !!todayValue : !!itemId;
  const dirty = rows !== (board?.rows ?? rows) || Boolean(!board && rows.length) || draft.title !== (board?.title ?? "") || composing;

  function append(): IterationBoard {
    if (!canAdd) return draft;
    const id = rowId;
    const row: IterationRow = kind === "manual" ? {id,kind,name:name.trim(),unit:unit.trim(),direction} : { id,kind,itemId };
    const days = initialValue === undefined ? draft.days : { [today]: { values: { [id]: initialValue } } };
    return { ...draft, rows: [...rows,row], days };
  }
  function add() {
    setDraft(append());
    setRowId(crypto.randomUUID()); setSearch("");
    setName(""); setItemId(""); setUnit(""); setDirection("increase");
  }
  function move(from: number, to: number) {
    const ordered = rows.slice();
    const [current] = ordered.splice(from,1);
    ordered.splice(to,0,current);
    setDraft({ ...draft, rows: ordered });
  }
  async function save() {
    const next = append();
    const cleaned = pruneRemovedValues(next);
    const removed = board?.rows.some(r => r.kind === "manual" && !next.rows.some(n => n.id === r.id)
      && Object.values(board.days).some(day => day.values?.[r.id] !== undefined));
    if (removed && !await confirm({ title: t("입력한 수치도 삭제할까요?"), message: t("제외한 직접 입력 지표의 모든 날짜 기록이 삭제됩니다."), danger:true, confirmLabel:t("삭제 후 저장") })) return;
    await write({ ...cleaned, title: next.title.trim() || rowName(next.rows[0], byId).slice(0,100) });
  }
  async function remove() {
    if (board && await confirm({ title:t("보드를 삭제할까요?"), message:t("이 보드의 액션과 직접 입력한 수치가 삭제됩니다. 연결한 KR과 프로젝트는 유지됩니다."), danger:true, confirmLabel:t("보드 삭제") })) await write(board, true);
  }
  return <Editor {...props} title={board ? t("지표 관리") : t("지표 연결")} dirty={dirty} disabled={!dirty || (!rows.length || composing) && !canAdd} submit={() => void save()}
    extra={board && <button type="button" className="iteration-delete" onClick={() => void remove()} disabled={busy || !!props.reload}><Trash2 size={15}/>{t("보드 삭제")}</button>}>
    {board && <label>{t("보드 이름")}<input data-first value={draft.title} onChange={e => setDraft({...draft,title:e.target.value})} maxLength={100} placeholder={primary ? rowName(primary,byId) : t("비워 두면 핵심 지표 이름 사용")}/></label>}
    {rows.length > 0 && <ol>{rows.map((row,i) => {
      const label = rowName(row,byId);
      return <li key={row.id}>
        <div><small>{i === 0 ? t("핵심 지표") : t("하위 지표")} · {row.kind === "manual" ? t("직접 입력") : row.kind === "project" ? t("Project") : t("KR")}</small>
          <span>{label}{row.kind === "manual" && (row.unit ? " · " + row.unit : "")}{row.kind === "manual" && (row.direction === "increase" ? " ↑" : " ↓")}</span>
        </div>
        <div>
          <button type="button" disabled={i === 0} aria-label={label + " · " + t("위로")} onClick={() => move(i,i-1)}><ArrowUp size={15}/></button>
          <button type="button" disabled={i === rows.length-1} aria-label={label + " · " + t("아래로")} onClick={() => move(i,i+1)}><ArrowDown size={15}/></button>
          <button type="button" aria-label={label + " · " + t("제외")} onClick={() => setDraft({...draft,rows:rows.filter(r => r.id !== row.id)})}><X size={15}/></button>
        </div>
      </li>;
    })}</ol>}
    {rows.length < 20 && <fieldset>
      <legend className={board ? undefined : "sr-only"}>{primary ? t("하위 지표 추가") : t("핵심 지표 선택")}</legend>
      <div className="iteration-kinds">
        {(["key_result","project","manual"] as const).map(k => <button type="button" key={k} aria-pressed={kind === k}
          onClick={() => { if (kind !== k) { setKind(k); setItemId(""); setSearch(""); } }}>{k === "key_result" ? t("KR 연결") : k === "project" ? t("프로젝트 연결") : t("직접 입력")}</button>)}
      </div>
      {kind === "manual" ? <>
        <label>{t("지표 이름")}<input data-first={board ? undefined : true} value={name} maxLength={100} onChange={e => setName(e.target.value)}/></label>
        <div className="iteration-pair">
          <label>{t("단위")}<input value={unit} maxLength={24} placeholder={t("예: 건, %, 시간")} onChange={e => setUnit(e.target.value)}/></label>
          <label>{t("목표 방향")}<select value={direction} onChange={e => setDirection(e.target.value === "increase" ? "increase" : "decrease")}>
            <option value="increase">{t("높을수록 좋음")}</option><option value="decrease">{t("낮을수록 좋음")}</option>
          </select></label>
        </div>
        {!board && <label>{t("오늘 값")}<input type="number" step="any" value={todayValue} onChange={e => setTodayValue(e.target.value)} placeholder={t("선택 사항")}/></label>}
      </> : <>
        {(!board || available.length > 10 || search) && <input data-first={board ? undefined : true} type="search" placeholder={t("검색")} aria-label={t("검색")} value={search} onChange={e => { setSearch(e.target.value); setItemId(""); }}/>}
        <select aria-label={t("연결할 지표")} disabled={!matches.length} value={itemId} onChange={e => setItemId(e.target.value)}>
          <option value="">{matches.length ? t("연결할 지표 선택") : search ? t("검색 결과가 없습니다.") : t("연결 가능한 항목이 없습니다.")}</option>
          {matches.map(item => <option key={item.id} value={item.id}>{contextLabel(item,byId)}</option>)}
        </select>
        {!board && canAdd
          ? <MetricPreview key={JSON.stringify([workspaceId, today, itemId])} workspaceId={workspaceId} today={today} itemId={itemId}/>
          : !!matches.length && <small>{t("날짜별 측정값을 가져옵니다. 기록이 없는 날은 — 로 표시합니다.")}</small>}
      </>}
      {board && <button className="iteration-add" type="button" disabled={!canAdd} onClick={add}><Plus size={15}/>{t("지표 추가")}</button>}
    </fieldset>}
    {!board && <small>{t("이 기록은 워크스페이스 멤버에게 공개됩니다.")}</small>}
  </Editor>;
}

export function DayEditor({ board, date, linked, pending, compare, completedTasks = [], ...props }: EditorProps & {
  board: IterationBoard; date: string; linked?: DailyIterationMetrics; pending: boolean; compare?: () => void;
  completedTasks?: { id: string; title: string; assignees: string }[];
}) {
  const { byId, readOnly, write } = props;
  const original = board.days[date];
  const [action, setAction] = useState(original?.action ?? "");
  const [note, setNote] = useState(original?.note ?? "");
  const [tasks, setTasks] = useState<string[]>(original?.taskIds ?? []);
  const [query, setQuery] = useState("");
  const [inputs, setInputs] = useState(() => Object.fromEntries(Object.entries(original?.values ?? {}).map(([id,n]) => [id,String(n)])));
  const [dirty, setDirty] = useState(false);
  // Completed tasks come from the report. Only explicitly linked IDs belong to this draft.
  const completed = new Map(completedTasks.map(task => [task.id, task]));
  const reported = [...completed.values()].filter(task => !tasks.includes(task.id));
  const candidates = Array.from(byId.values()).filter(i => i.kind === "task" && !tasks.includes(i.id) && !completed.has(i.id) &&
    contextLabel(i,byId).toLowerCase().includes(query.trim().toLowerCase())).slice(0,30);
  const tasksLabel = t("Task 연결");
  function save() {
    const days = { ...board.days };
    const values = Object.fromEntries(Object.entries(inputs).filter(([,v]) => v.trim() !== "").map(([id,v]) => [id,Number(v)]));
    if (!action.trim() && !note.trim() && !tasks.length && !Object.keys(values).length) delete days[date];
    else days[date] = { action:action.trim(), note:note.trim(), taskIds:tasks, values };
    void write({ ...board,days });
  }
  return <Editor {...props} title={displayDate(date,{year:"numeric",month:"long",day:"numeric",weekday:"short"})} dirty={dirty} disabled={!dirty} submit={save} extra={compare && !dirty && <button type="button" onClick={compare}>{t("이 날을 기준으로 비교")}</button>}>
    <label>{t("액션")}<textarea data-first aria-label={t("액션")} rows={2} maxLength={1000} value={action} readOnly={readOnly} placeholder={readOnly ? "—" : t("이날 무엇을 바꿨나요?")} onChange={e => { setAction(e.target.value); setDirty(true); }}/></label>
    {reported.length > 0 && <div className="iteration-completions">
      <small>{t("데일리 완료")}</small>
      <ul aria-label={t("데일리 완료")}>
        {reported.map(task => <li key={task.id}><span>{task.title}</span>{task.assignees && <small>{task.assignees}</small>}</li>)}
      </ul>
    </div>}
    {!!tasks.length && <ul>{tasks.map(id => <li key={id}><span>{byId.get(id)?.title ?? t("연결이 끊긴 Task")}</span>{!readOnly && <button type="button" aria-label={(byId.get(id)?.title ?? "") + " · " + t("제외")} onClick={() => { setTasks(tasks.filter(key => key !== id)); setDirty(true); }}><X size={15}/></button>}</li>)}</ul>}
    {!readOnly && tasks.length < 10 && <details><summary>{tasksLabel}</summary>
      <input type="search" value={query} placeholder={t("Task 또는 프로젝트 검색")} aria-label={t("Task 또는 프로젝트 검색")} onChange={e => setQuery(e.target.value)}/>
      <div className="iteration-task-list">
        {candidates.map(item => <button type="button" key={item.id} onClick={() => { setTasks([...tasks,item.id]); setDirty(true); setQuery(""); }}><Plus size={15}/>{contextLabel(item,byId)}</button>)}
        {!candidates.length && <small>{t("검색 결과가 없습니다.")}</small>}
      </div>
    </details>}
    <div className="iteration-entries">{board.rows.map(row => {
      const metric = dayMetric(board,row,row.kind === "manual" ? undefined : linked?.rows.find(m => m.itemId === row.itemId));
      const point = metric.at(date);
      const name = rowName(row,byId);
      return <div key={row.id}>
        {row.kind === "manual" && !readOnly ? <label>{name}{row.unit && " · " + row.unit}
          <input type="number" step="any" value={inputs[row.id] ?? ""} placeholder="—" onChange={e => { setInputs({...inputs,[row.id]:e.target.value}); setDirty(true); }}/>
        </label> : <div><span>{name}</span><span>{point ? formatMetricValue(point.value,metric.unit,metric.display,getClientLocale()) : pending && row.kind !== "manual" ? "…" : "—"} {point?.isEstimate && t("추정")}</span></div>}
      </div>;
    })}</div>
    <label>{t("관찰과 다음 액션")}<textarea aria-label={t("관찰과 다음 액션")} rows={2} maxLength={1000} value={note} readOnly={readOnly} onChange={e => { setNote(e.target.value); setDirty(true); }}/></label>
    <small>{t("워크스페이스에 공유됩니다. 데일리 보고와 Task 상태는 바뀌지 않습니다.")}</small>
  </Editor>;
}
