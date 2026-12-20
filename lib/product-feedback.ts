// Account-owned support threads stay out of workspace snapshots and membership changes.
type Viewer = { userId: string; isOperator: boolean };
export const feedbackCategories = ["pilot", "idea", "issue", "question"] as const;
export const feedbackStatuses = ["open", "replied", "reopened", "resolved"] as const;
export type FeedbackCategory = typeof feedbackCategories[number];
export type FeedbackStatus = typeof feedbackStatuses[number];
export type FeedbackItem = {
  id: string; category: FeedbackCategory; status: FeedbackStatus; message: string;
  createdAt: string; updatedAt: string; version: number; unread: boolean;
};
export type FeedbackPage = { items: FeedbackItem[]; next: string | null };
type Turn = { action: "reply" | "helpful" | "reopen"; message: string; at: string };
export type FeedbackThread = FeedbackItem & { history: Turn[] };
type StoredTurn = Turn & { requestId: string };
type RecordRow = Omit<FeedbackItem, "unread"> & { readVersion: number };
type RecordDetails = RecordRow & { history: string };
const fields = "id, category, status, version, read_version AS readVersion, created_at AS createdAt, updated_at AS updatedAt";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export class FeedbackError extends Error {
  constructor(readonly status: number, readonly code = "feedback_invalid") { super(code); }
}
function validId(value: unknown): string {
  if (typeof value !== "string" || !uuid.test(value)) throw new FeedbackError(400);
  return value;
}
function text(value: unknown, required: boolean): string {
  if (typeof value !== "string" || value.length > 2000 || value.includes("\0") || (required && !value.trim())) {
    throw new FeedbackError(400);
  }
  return value.trim();
}
function summary(row: RecordRow, inbox: boolean): FeedbackItem {
  return {
    id: row.id, category: row.category, message: row.message, status: row.status,
    createdAt: row.createdAt, updatedAt: row.updatedAt, version: row.version,
    unread: !inbox && row.status === "replied" && row.readVersion < row.version,
  };
}
function thread(row: RecordDetails, inbox: boolean): FeedbackThread {
  return { ...summary(row, inbox), history: (JSON.parse(row.history) as StoredTurn[])
    .map(({ action, message, at }) => ({ action, message, at })) };
}

async function find(db: D1Database, viewer: Viewer, id: string, inbox: boolean) {
  if (inbox && !viewer.isOperator) throw new FeedbackError(403, "feedback_forbidden");
  const row = await db.prepare(`SELECT ${fields}, message, history_json AS history
    FROM product_feedback WHERE id = ? AND (? = 1 OR user_id = ?)`)
    .bind(id, Number(inbox), viewer.userId).first<RecordDetails>();
  if (!row) throw new FeedbackError(404, "feedback_not_found");
  return row;
}

export async function readFeedback(db: D1Database, viewer: Viewer, query: URLSearchParams) {
  const inbox = query.get("scope") === "inbox";
  if (query.has("scope") && !inbox) throw new FeedbackError(400);
  if (inbox && !viewer.isOperator) throw new FeedbackError(403, "feedback_forbidden");
  if (query.has("summary")) {
    if (inbox || query.get("summary") !== "1") throw new FeedbackError(400);
    return db.prepare(`SELECT count(*) AS unread FROM product_feedback
      WHERE user_id = ? AND status = 'replied' AND read_version < version`).bind(viewer.userId).first<{ unread: number }>();
  }
  if (query.has("id")) return { thread: thread(await find(db, viewer, validId(query.get("id")), inbox), inbox) };

  const status = query.get("status");
  const cursor = query.get("cursor");
  const where: string[] = [];
  const args: string[] = [];
  if (!inbox) { where.push("user_id = ?"); args.push(viewer.userId); }
  if (status !== null) {
    if (!feedbackStatuses.some(s => s === status)) throw new FeedbackError(400);
    where.push("status = ?");
    args.push(status);
  }
  if (cursor !== null) {
    const [at, id, extra] = cursor.split("/");
    if (extra !== undefined || at.length !== 24 || !Number.isFinite(Date.parse(at))
        || new Date(at).toISOString() !== at) throw new FeedbackError(400);
    where.push("(updated_at, id) < (?, ?)");
    args.push(at, validId(id));
  }
  const result = await db.prepare(`SELECT ${fields}, substr(message, 1, 120) AS message FROM product_feedback
    ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY updated_at DESC, id DESC LIMIT 16`)
    .bind(...args).all<RecordRow>();
  const items = result.results.slice(0, 15).map(row => summary(row, inbox));
  const last = items.at(-1);
  return { items, next: result.results.length > 15 && last ? last.updatedAt + "/" + last.id : null };
}

function conflict(): never { throw new FeedbackError(409, "feedback_conflict"); }

export async function writeFeedback(db: D1Database, viewer: Viewer, body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new FeedbackError(400);
  const input = body as Record<string, unknown>;
  const { action, category, version } = input;
  const at = new Date().toISOString();
  if (action === "create") {
    const requestId = validId(input.requestId);
    const message = text(input.message, true);
    if (typeof category !== "string" || !feedbackCategories.some(c => c === category)) throw new FeedbackError(400);
    // One statement enforces both per-account submission limits and idempotency even under concurrent requests.
    const insert = await db.prepare(`INSERT INTO product_feedback
      (id, user_id, request_id, category, message, status, history_json, version, read_version, created_at, updated_at)
      SELECT ?, ?, ?, ?, ?, 'open', '[]', 1, 1, ?, ?
      WHERE (SELECT count(*) FROM product_feedback WHERE user_id = ? AND created_at > ?) < 20
      ON CONFLICT(user_id, request_id) DO NOTHING`)
      .bind(crypto.randomUUID(), viewer.userId, requestId, category, message, at, at,
        viewer.userId, new Date(Date.parse(at) - 3600000).toISOString()).run();
    const row = await db.prepare(`SELECT ${fields}, message, history_json AS history
      FROM product_feedback WHERE user_id = ? AND request_id = ?`).bind(viewer.userId, requestId).first<RecordDetails>();
    if (!row) throw new FeedbackError(429, "feedback_limit");
    if (row.category !== category || row.message !== message) conflict();
    return { thread: thread(row, false), created: insert.meta.changes === 1 };
  }

  if (action !== "read" && action !== "helpful" && action !== "reopen" && action !== "reply") {
    throw new FeedbackError(400);
  }
  const id = validId(input.id);
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1) throw new FeedbackError(400);
  const inbox = action === "reply";
  const row = await find(db, viewer, id, inbox);
  if (action === "read") {
    // A stale tab must never acknowledge a newer answer.
    await db.prepare(`UPDATE product_feedback SET read_version = version
      WHERE id = ? AND user_id = ? AND version = ? AND status = 'replied' AND read_version < version`)
      .bind(id, viewer.userId, version).run();
    return { thread: thread(await find(db, viewer, id, false), false) };
  }
  const requestId = validId(input.requestId);
  const message = action === "helpful" ? "" : text(input.message ?? "", inbox);
  const history = JSON.parse(row.history) as StoredTurn[];
  const replay = (events: StoredTurn[]) => {
    const index = events.findIndex(e => e.requestId === requestId);
    if (index < 0) return false;
    if (version !== index + 1 || events[index].action !== action || events[index].message !== message) conflict();
    return true;
  };
  if (!replay(history)) {
    if (row.version !== version || (inbox ? !["open", "reopened"].includes(row.status) : row.status !== "replied")) conflict();
    const status = inbox ? "replied" : action === "helpful" ? "resolved" : "reopened";
    history.push({ requestId, action, message, at });
    await db.prepare(`UPDATE product_feedback SET history_json = ?, status = ?, updated_at = ?,
      read_version = CASE WHEN ? = 1 THEN read_version ELSE version + 1 END, version = version + 1
      WHERE id = ? AND version = ? AND (? = 1 OR user_id = ?)`)
      .bind(JSON.stringify(history), status, at, Number(inbox), id, version, Number(inbox), viewer.userId).run();
  }
  const saved = await find(db, viewer, id, inbox);
  if (!replay(JSON.parse(saved.history))) conflict();
  return { thread: thread(saved, inbox) };
}
