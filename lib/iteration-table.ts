import type { IterationBoard, IterationRow } from "./daily-iteration";
import type { DailyIterationMetricRow } from "./daily-iteration-metrics";

export type IterationItem = { id: string; title: string; kind: string; parentId: string | null };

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
