import { listMetricDisplaySettings } from "./kr-metric-display";
import type { MetricDisplayPreference } from "./kr-metric-display-format";
import { readKrPerformance, type KrPerformanceState } from "./kr-performance";
import { PerformanceError, textValue, validateRange } from "./kr-performance-model";
import { dateOnly, localDate, shiftDate } from "./project-metric-schedule-model";
import { readMetricCalendar } from "./project-metric-schedules";

export type DailyIterationMetricRow = {
  itemId: string;
  unit: string;
  direction: "increase" | "decrease";
  display: MetricDisplayPreference;
  source: "performance" | "api" | "projects" | "contribution" | "none";
  points: Record<string, { value: number; isEstimate: boolean }>;
};
export type DailyIterationMetrics = { start: string; end: string; rows: DailyIterationMetricRow[] };

type Target = {
  itemId: string;
  kind: "key_result" | "project";
  krId: string | null;
  apiUnit: string | null;
  apiBaseline: number;
  apiTarget: number;
  projectUnit: string | null;
  projectBaseline: number;
  projectTarget: number;
  creditDates: string | null;
  amount: number;
};

async function targets(db: D1Database, owner: string, ids: string[]) {
  // A project's own API measures that project independently of contributions to its KR.
  const query = `SELECT i.id AS itemId, i.kind,
      CASE WHEN i.kind='key_result' THEN i.id WHEN a.id IS NULL THEN k.id END AS krId,
      a.unit AS apiUnit,a.baseline_value AS apiBaseline,a.target_value AS apiTarget,
      m.unit AS projectUnit,m.starting_value AS projectBaseline,m.target_value AS projectTarget,
      s.credit_dates_json AS creditDates,s.amount
    FROM json_each(?) requested
    JOIN items i ON i.id=requested.value AND i.owner_id=? AND i.archived_at IS NULL
    LEFT JOIN items p ON i.kind='project' AND p.id=i.parent_id AND p.owner_id=i.owner_id
      AND p.kind='initiative' AND p.archived_at IS NULL
    LEFT JOIN items k ON k.id=p.parent_id AND k.owner_id=i.owner_id AND k.kind='key_result' AND k.archived_at IS NULL
    LEFT JOIN kr_data_connections a ON a.owner_id=i.owner_id AND a.kr_item_id=i.id
    LEFT JOIN kr_project_metrics m ON m.owner_id=i.owner_id AND m.active=1
      AND m.kr_item_id=CASE WHEN i.kind='key_result' THEN i.id WHEN a.id IS NULL THEN k.id END
    LEFT JOIN project_metric_schedules s ON s.owner_id=i.owner_id AND s.project_id=i.id AND s.kr_item_id=m.kr_item_id
    WHERE i.kind IN ('key_result','project') ORDER BY requested.key`;
  return (await db.prepare(query).bind(JSON.stringify(ids), owner).all<Target>()).results;
}

function fromPerformance(row: DailyIterationMetricRow, project: boolean, state: KrPerformanceState) {
  const data = state.performance;
  const rule = data?.selected.rule?.value;
  if (!data || !rule) return;
  if (project) {
    // Only additive records have a per-project contribution. Never allocate the
    // parent KR's snapshot, average or ratio across its projects.
    if (rule.input !== "events") return;
    for (const record of data.records) {
      if (record.projectId !== row.itemId) continue;
      const point = row.points[record.date] ??= { value: 0, isEstimate: false };
      point.value += record.value;
      point.isEstimate ||= record.isEstimate;
    }
    if (!Object.keys(row.points).length && !state.configuration.projects.some(p => p.projectId === row.itemId)) return;
    row.source = "contribution";
  } else {
    // The KR service returns zero for a sum over an empty period. Only a day
    // with a contributing record is an observed zero. Estimates on the graph
    // describe the evaluation period, so use the actual day's records here.
    const estimates = new Map<string, boolean>();
    for (const record of data.records) {
      const estimated = rule.aggregation === "last" ? record.isEstimate : Boolean(estimates.get(record.date)) || record.isEstimate;
      estimates.set(record.date, estimated);
    }
    for (const point of data.points) {
      const isEstimate = estimates.get(point.start);
      if (isEstimate === undefined || point.value === null || point.aggregation !== rule.aggregation) continue;
      row.points[point.start] = { value: point.value, isEstimate };
    }
    row.source = "performance";
  }
  row.direction = rule.direction;
  row.unit = rule.unit;
}

async function snapshots(db: D1Database, owner: string, rows: DailyIterationMetricRow[], start: string, end: string, now: Date) {
  const byId = new Map(rows.filter(row => row.source === "api" || row.source === "projects").map(row => [row.itemId, row]));
  if (!byId.size) return;
  const { timezone } = await readMetricCalendar(db, owner);
  // Bound by UTC first, then place each snapshot in the workspace's local day.
  // As in KR comparisons, the last observed value wins, never a carried value.
  const { results } = await db.prepare(`SELECT kr_item_id AS itemId,observed_at AS observedAt,
      source,unit,current_value AS value,is_estimate AS isEstimate
    FROM kr_metric_observations WHERE owner_id=? AND kr_item_id IN (SELECT value FROM json_each(?))
      AND current_value IS NOT NULL AND observed_at>=? AND observed_at<? AND observed_at<=?
    ORDER BY observed_at,id LIMIT 50001`)
    .bind(owner, JSON.stringify([...byId.keys()]), shiftDate(start, -1), shiftDate(end, 2), now.toISOString())
    .all<{ itemId: string; observedAt: string; source: string; unit: string; value: number; isEstimate: number }>();
  if (results.length > 50000) throw new PerformanceError("performance_sample_limit", 422);
  for (const observation of results) {
    const row = byId.get(observation.itemId);
    if (!row || observation.source !== row.source || observation.unit !== row.unit) continue;
    const day = localDate(new Date(observation.observedAt), timezone);
    if (day < start || day > end) continue;
    row.points[day] = { value: observation.value, isEstimate: Boolean(observation.isEstimate) };
  }
}

export async function readDailyIterationMetrics(db: D1Database, owner: string,
  input: { start: string | null; end: string | null; itemIds: string[] }, now = new Date()): Promise<DailyIterationMetrics> {
  const start = dateOnly(input.start), end = dateOnly(input.end);
  validateRange(start, end);
  if (end > shiftDate(start, 30)) throw new PerformanceError("invalid_performance_range");
  if (!input.itemIds.length || input.itemIds.length > 20) throw new PerformanceError("invalid_iteration_items");
  const ids = [...new Set(input.itemIds.map(id => textValue(id, 128)))];
  const since = start === "1900-01-01" ? start : shiftDate(start, -1);
  const selected = await targets(db, owner, ids);
  const krIds = [...new Set(selected.flatMap(target => target.krId ? [target.krId] : []))];
  const display = await listMetricDisplaySettings(db, owner, krIds);
  const states = new Map<string, KrPerformanceState>();
  // One aggregation for a KR and all its selected projects, including the
  // day before the leftmost visible column. Reads never trigger a sync.
  for (const krId of krIds) {
    states.set(krId, await readKrPerformance(db, owner, krId, { start: since, end, grain: "day" }, now));
  }
  const rows = selected.map(target => {
    const settings = target.krId ? display.get(target.krId) : null;
    const row: DailyIterationMetricRow = {
      itemId: target.itemId, source: "none", points: {}, unit: "", direction: "increase",
      display: { mode: settings?.mode ?? "default", increment: settings?.increment ?? null },
    };
    const state = target.krId && states.get(target.krId);
    if (state && state.performance) {
      fromPerformance(row, target.kind === "project", state);
    } else if (target.projectUnit !== null && (target.kind === "key_result" || target.creditDates)) {
      row.unit = target.projectUnit;
      row.direction = target.projectTarget >= target.projectBaseline ? "increase" : "decrease";
      row.source = target.kind === "key_result" ? "projects" : "contribution";
      if (target.creditDates && state) {
        // Legacy schedules already contain credited dates. Never infer the
        // date of a one-off effect from a project's modification timestamp.
        for (const date of JSON.parse(target.creditDates) as string[]) {
          if (date >= since && date <= end && date <= state.asOf) row.points[date] = { value: target.amount, isEstimate: true };
        }
      }
    } else if (target.apiUnit !== null) {
      row.source = "api";
      row.unit = target.apiUnit;
      row.direction = target.apiTarget >= target.apiBaseline ? "increase" : "decrease";
    }
    return row;
  });
  await snapshots(db, owner, rows, since, end, now);
  return { start, end, rows };
}
