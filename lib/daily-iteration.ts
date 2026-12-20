import { z } from "zod";

// Order is significant: the first row is the result the team wants to move.
const itemId = z.string().trim().min(1).max(128);
const rowSchema = z.discriminatedUnion("kind", [
  z.strictObject({ id: z.uuid(), kind: z.literal("key_result"), itemId }),
  z.strictObject({ id: z.uuid(), kind: z.literal("project"), itemId }),
  z.strictObject({
    id: z.uuid(), kind: z.literal("manual"), name: z.string().trim().min(1).max(100),
    unit: z.string().trim().max(24), direction: z.enum(["increase", "decrease"]),
  }),
]);

const daySchema = z.strictObject({
  action: z.string().trim().max(1000).optional(),
  note: z.string().trim().max(1000).optional(),
  taskIds: z.array(itemId).max(10).refine(ids => new Set(ids).size === ids.length).optional(),
  values: z.record(z.uuid(), z.number().finite()).optional(),
});

const boardSchema = z.strictObject({
  id: z.uuid(), title: z.string().trim().min(1).max(100), version: z.int().nonnegative(),
  rows: z.array(rowSchema).min(1).max(20),
  days: z.record(z.iso.date(), daySchema),
}).refine(({ rows, days }) => {
  const targets = rows.filter(row => row.kind !== "manual").map(row => row.itemId);
  const manual = new Set(rows.filter(row => row.kind === "manual").map(row => row.id));
  return new Set(targets).size === targets.length &&
    new Set(rows.map(row => row.id)).size === rows.length &&
    Object.values(days).every(day => Object.keys(day.values ?? {}).every(id => manual.has(id)));
});

export type IterationRow = z.infer<typeof rowSchema>;
export type IterationDay = z.infer<typeof daySchema>;
export type IterationBoard = z.infer<typeof boardSchema>;

export class IterationError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}

const saveSchema = z.strictObject({ board: boardSchema });
const deleteSchema = z.strictObject({ id: z.uuid(), version: z.int().positive() });
export const MAX_ITERATION_BYTES = 1024 * 1024;
const BOARD_LIMIT = 20;
// Leave room for the other business tables in an 8 MiB workspace snapshot.
const WORKSPACE_BYTES = 2 * MAX_ITERATION_BYTES;
type Stored = { id: string; title: string; version: number; rows_json: string; days_json: string };
const columns = "id, title, version, rows_json, days_json";

function decode(row: Stored): IterationBoard {
  return {
    id: row.id, title: row.title, version: row.version,
    rows: JSON.parse(row.rows_json), days: JSON.parse(row.days_json),
  };
}

export async function listIterationBoards(db: D1Database, owner: string) {
  const { results } = await db.prepare(`SELECT ${columns} FROM daily_iteration_boards
    WHERE owner_id = ? ORDER BY created_at, id`).bind(owner).all<Stored>();
  return results.map(decode);
}

export type IterationSummary = Pick<IterationBoard, "id" | "title"> & {
  row: IterationRow;
  values: Record<string, number>;
};

const dayKey = z.iso.date();

// Closed Daily view: project only the primary metric. Neither free text nor
// task associations need to leave the database for this preview.
export async function iterationSummary(db: D1Database, owner: string, end: string, id: string | null): Promise<IterationSummary | null> {
  if (!dayKey.safeParse(end).success || (id !== null && !z.uuid().safeParse(id).success)) {
    throw new IterationError("iteration_invalid");
  }
  const { results } = await db.prepare(`WITH selected AS (
      SELECT id, title, json_extract(rows_json, '$[0]') AS metric, days_json
      FROM daily_iteration_boards WHERE owner_id=?
      ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END, created_at, id LIMIT 1
    )
    SELECT selected.id, title, metric, d.key AS date,
      json_extract(d.value, '$.values."' || json_extract(metric, '$.id') || '"') AS value
    FROM selected
    LEFT JOIN json_each(CASE WHEN json_extract(metric, '$.kind')='manual' THEN days_json ELSE '{}' END) d
      ON d.key BETWEEN date(?, '-7 days') AND ?`)
    .bind(owner, id, end, end).all<{ id: string; title: string; metric: string; date: string | null; value: number | null }>();
  const first = results[0];
  if (!first) return null;
  const values: Record<string, number> = {};
  for (const point of results) {
    if (point.date && typeof point.value === "number") values[point.date] = point.value;
  }
  return { id: first.id, title: first.title, row: JSON.parse(first.metric), values };
}

const rangeSchema = z.object({
  start: dayKey, end: dayKey, itemIds: z.array(itemId).min(1).max(20),
}).refine(({ start, end }) => start <= end && Date.parse(end) - Date.parse(start) < 30 * 86_400_000);

export type IterationCompletion = { date: string; taskId: string };

// Daily submissions and Slack Daily cards record an explicit business date
// at the time the Task changes to done. Never infer it from an edit time,
// due date, carry-over selection, draft, or the viewer's time zone.
export async function iterationCompletions(db: D1Database, owner: string, input: unknown) {
  const parsed = rangeSchema.safeParse(input);
  if (!parsed.success) throw new IterationError("iteration_invalid");
  const { start, end, itemIds } = parsed.data;
  const { results } = await db.prepare(`WITH requested AS (SELECT value FROM json_each(?))
    SELECT DISTINCT json_extract(a.payload, '$.effectiveDate') AS date, t.id AS taskId
    FROM items t
    JOIN items p ON p.owner_id=t.owner_id AND p.id=t.parent_id AND p.kind='project'
      AND p.archived_at IS NULL AND p.status<>'archived'
    LEFT JOIN items i ON i.owner_id=p.owner_id AND i.id=p.parent_id AND i.kind='initiative'
      AND i.archived_at IS NULL AND i.status<>'archived'
    LEFT JOIN items k ON k.owner_id=i.owner_id AND k.id=i.parent_id AND k.kind='key_result'
      AND k.archived_at IS NULL AND k.status<>'archived'
    -- Resolve linked tasks before probing idx_activity_item. Starting with
    -- the log would unpack unrelated historical activity for the workspace.
    CROSS JOIN activity_log a ON a.owner_id=t.owner_id AND a.item_id=t.id
    WHERE t.owner_id=? AND t.kind='task' AND t.archived_at IS NULL AND t.status<>'archived'
      AND (p.id IN requested OR k.id IN requested)
      AND a.action='updated' AND a.source IN ('daily','slack') AND json_valid(a.payload)
      AND json_extract(a.payload, '$.status')='done'
      AND json_extract(a.payload, '$.effectiveDate') BETWEEN ? AND ?
      AND ((a.source='slack' AND json_extract(a.payload, '$.origin')='slack_daily_publication')
        OR (a.source='daily' AND json_extract(a.payload, '$.origin')='daily_completed_selection'
          AND NOT EXISTS (SELECT 1 FROM daily_submissions s WHERE s.owner_id=a.owner_id
            AND s.scrum_date=json_extract(a.payload, '$.effectiveDate') AND s.submitted_at=a.created_at
            AND s.request_id IS json_extract(a.payload, '$.requestId')
            AND (s.work_status='skip' OR s.skip_reason IS NOT NULL))))
    ORDER BY date, taskId`).bind(JSON.stringify(itemIds), owner, start, end).all<IterationCompletion>();
  return results.filter(entry => dayKey.safeParse(entry.date).success);
}

function existingBoard(db: D1Database, owner: string, id: string) {
  return db.prepare(`SELECT ${columns} FROM daily_iteration_boards WHERE owner_id = ? AND id = ?`)
    .bind(owner, id).first<Stored>();
}

// Historical links may outlive an archived or deleted item. Preserve those links
// when editing unrelated dates, but always check new links in the same SQL write.
function newLinks(board: IterationBoard, previous?: IterationBoard) {
  const refs = [];
  for (const row of board.rows) {
    if (row.kind === "manual") continue;
    if (!previous?.rows.some(old => old.kind === row.kind && old.itemId === row.itemId)) {
      refs.push([row.itemId, row.kind]);
    }
  }
  const tasks = new Set<string>();
  for (const [date, day] of Object.entries(board.days)) {
    for (const id of day.taskIds ?? []) {
      if (!previous?.days[date]?.taskIds?.includes(id)) tasks.add(id);
    }
  }
  for (const id of tasks) refs.push([id, "task"]);
  return JSON.stringify(refs);
}

const activeLinks = `NOT EXISTS (
  SELECT 1 FROM json_each(?) AS ref WHERE NOT EXISTS (
    SELECT 1 FROM items i WHERE i.id = json_extract(ref.value, '$[0]') AND i.owner_id = ?
      AND i.kind = json_extract(ref.value, '$[1]') AND i.archived_at IS NULL
  )
)`;

const hasSpace = `(SELECT coalesce(sum(length(CAST(rows_json AS blob)) + length(CAST(days_json AS blob))), 0)
  FROM daily_iteration_boards WHERE owner_id=? AND id<>?) <= ?`;

export async function saveIterationBoard(db: D1Database, owner: string, input: unknown) {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) throw new IterationError("iteration_invalid");
  const { board } = parsed.data;
  const { id, title, version } = board;
  const rows = JSON.stringify(board.rows), days = JSON.stringify(board.days);
  const encoder = new TextEncoder();
  const bytes = encoder.encode(rows).byteLength + encoder.encode(days).byteLength;
  // Workspace restore batches cap each encoded database row at 1,500,000 bytes,
  // including escaped quotes/backslashes and metadata.
  if (bytes > MAX_ITERATION_BYTES || encoder.encode(JSON.stringify([rows, days])).byteLength > 1_490_000) {
    throw new IterationError("iteration_too_large", 413);
  }
  const space = [owner, id, WORKSPACE_BYTES - bytes];
  const same = (stored: Stored) => stored.title === title && stored.rows_json === rows && stored.days_json === days;
  const before = await existingBoard(db, owner, id);
  if (before && same(before) && (version === before.version || version + 1 === before.version)) {
    return decode(before);
  }
  if (version !== (before?.version ?? 0)) throw new IterationError("iteration_conflict", 409);

  const links = newLinks(board, before ? decode(before) : undefined);
  const now = new Date().toISOString();
  const saved = before
    ? await db.prepare(`UPDATE daily_iteration_boards
        SET title=?, rows_json=?, days_json=?, updated_at=?, version=version+1
        WHERE owner_id=? AND id=? AND version=? AND ${activeLinks} AND ${hasSpace} RETURNING ${columns}`)
        .bind(title, rows, days, now, owner, id, version, links, owner, ...space).first<Stored>()
    : await db.prepare(`INSERT INTO daily_iteration_boards
        (owner_id, id, title, rows_json, days_json, version, created_at, updated_at)
        SELECT ?,?,?,?,?,1,?,? WHERE ${activeLinks} AND ${hasSpace} AND
          (SELECT count(*) FROM daily_iteration_boards WHERE owner_id=?) < ?
        ON CONFLICT(owner_id, id) DO NOTHING RETURNING ${columns}`)
        .bind(owner, id, title, rows, days, now, now, links, owner, ...space, owner, BOARD_LIMIT).first<Stored>();
  if (saved) return decode(saved);

  // A concurrent identical retry should return the saved version, not add another board.
  const current = await existingBoard(db, owner, id);
  if (current?.version === version + 1 && same(current)) return decode(current);
  if ((current?.version ?? 0) !== version) throw new IterationError("iteration_conflict", 409);
  if (!await db.prepare(`SELECT 1 WHERE ${hasSpace}`).bind(...space).first()) {
    throw new IterationError("iteration_storage_full", 413);
  }
  if (!before) {
    const total = await db.prepare("SELECT count(*) AS n FROM daily_iteration_boards WHERE owner_id=?")
      .bind(owner).first<{ n: number }>();
    if (total && total.n >= BOARD_LIMIT) throw new IterationError("iteration_limit", 409);
  }
  throw new IterationError("iteration_target_missing");
}

export async function deleteIterationBoard(db: D1Database, owner: string, input: unknown) {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) throw new IterationError("iteration_invalid");
  const { id, version } = parsed.data;
  const result = await db.prepare("DELETE FROM daily_iteration_boards WHERE owner_id=? AND id=? AND version=?")
    .bind(owner, id, version).run();
  if (!result.meta.changes) throw new IterationError("iteration_conflict", 409);
}
