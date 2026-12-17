import type { IterationBoard, IterationCompletion, IterationRow, IterationSummary } from "./daily-iteration";
import type { DailyIterationMetricRow } from "./daily-iteration-metrics";

export type IterationItem = {
  id: string; title: string; kind: string; parentId: string | null;
  assignments?: { role: string; displayName: string }[];
};

export function taskAssignees(item?: IterationItem) {
  const names = item?.assignments?.filter(a => a.role === "task_assignee").map(a => a.displayName).filter(Boolean);
  return names?.join(", ") ?? "";
}

export function dailyCompletions(records: IterationCompletion[], byId: Map<string, IterationItem>) {
  const result = new Map<string, { id: string; title: string; assignees: string }[]>();
  for (const { date, taskId } of records) {
    const item = byId.get(taskId);
    if (item?.kind !== "task") continue;
    const day = result.get(date) ?? [];
    if (!day.some(task => task.id === taskId)) {
      day.push({ id: taskId, title: item.title, assignees: taskAssignees(item) });
      result.set(date, day);
    }
  }
  return result;
}

export function shiftDay(day: string, by: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, 10);
}

export function dayRange(end: string, count: number) {
  return Array.from({ length: count }, (_, i) => shiftDay(end, i + 1 - count));
}

export function changeFrom(value: number | undefined, before: number | undefined, direction: "increase" | "decrease") {
  if (value === undefined || before === undefined) return null;
  const change = value - before;
  if (!Number.isFinite(change)) return null;
  return { change, tone: !change ? "flat" : (change > 0) === (direction === "increase") ? "better" : "worse" };
}

export function dayMetric(board: IterationBoard, row: IterationRow, linked?: DailyIterationMetricRow) {
  const manual = row.kind === "manual";
  return {
    unit: manual ? row.unit : linked?.unit ?? "",
    direction: manual ? row.direction : linked?.direction,
    display: linked?.display,
    at(day: string) {
      if (!manual) return linked?.points[day];
      const value = board.days[day]?.values?.[row.id];
      return value === undefined ? undefined : { value, isEstimate: false };
    },
  };
}

export function summaryMetric(summary: IterationSummary, dates: string[], linked?: DailyIterationMetricRow) {
  const { row, values } = summary;
  const at = (date: string) => row.kind === "manual"
    ? values[date] === undefined ? undefined : { value: values[date], isEstimate: false }
    : linked?.points[date];
  const direction = row.kind === "manual" ? row.direction : linked?.direction;
  const date = dates.findLast(day => at(day) !== undefined);
  const point = date ? at(date) : undefined;
  const previous = date ? at(shiftDay(date, -1)) : undefined;
  return {
    date, point, previous, direction,
    unit: row.kind === "manual" ? row.unit : linked?.unit ?? "",
    change: direction ? changeFrom(point?.value, previous?.value, direction) : null,
    values: dates.map(day => at(day)?.value),
  };
}

// Never relabel a historic manual value as a different measurement.
export function pruneRemovedValues(board: IterationBoard) {
  const keep = new Set(board.rows.filter(row => row.kind === "manual").map(row => row.id));
  const days: IterationBoard["days"] = {};
  for (const [key, day] of Object.entries(board.days)) {
    const values = Object.fromEntries(Object.entries(day.values ?? {}).filter(([id]) => keep.has(id)));
    if (day.action || day.taskIds?.length || day.note || Object.keys(values).length) days[key] = { ...day, values };
  }
  return { ...board, days };
}
