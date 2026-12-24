import {
  getGoogleCalendarScheduleByRequest,
  getGoogleConnection,
  getGoogleTaskLink,
  getItem,
  saveGoogleCalendarSchedule,
  saveGoogleTaskLink,
} from "@/lib/pace-data";
import {
  decryptSecret,
  ensureGoogleTaskList,
  googleCalendarScope,
  googleConfigured,
  googleScopeGranted,
  googleTasksScope,
  refreshGoogleAccessToken,
  upsertGoogleCalendarEvent,
  upsertGoogleTask,
  type GoogleRuntimeEnv,
} from "@/lib/google-oauth";

export class GoogleSyncError extends Error {
  constructor(message: string, public code: string, public status = 400) {
    super(message);
  }
}

export async function syncItemToGoogleTask(input: {
  ownerId: string;
  userId: string;
  itemId: string;
  runtime: GoogleRuntimeEnv;
}) {
  const item = await getItem(input.ownerId, input.itemId);
  if (!item) throw new GoogleSyncError("Task not found", "task_not_found", 404);
  if (item.kind !== "task") throw new GoogleSyncError("Only Task items can be sent to Google Tasks", "invalid_item_kind");

  const accessToken = await googleAccessToken(input.ownerId, input.userId, input.runtime, googleTasksScope);
  const saved = await getGoogleTaskLink(input.ownerId, input.userId, item.id);
  const taskListId = saved?.taskListId || await ensureGoogleTaskList(accessToken);
  const remote = await upsertGoogleTask(accessToken, taskListId, saved?.googleTaskId ?? null, {
    title: item.title,
    notes: [
      "OKRI Task",
      `Status: ${item.status}`,
      `Priority: ${item.priority}`,
      item.description,
    ].filter(Boolean).join("\n"),
    status: completedStatuses.has(item.status) ? "completed" : "needsAction",
    ...(item.dueDate ? { due: `${item.dueDate}T00:00:00.000Z` } : {}),
  });
  if (!remote.id) throw new GoogleSyncError("Google Tasks returned no task ID", "google_tasks_sync_failed", 502);
  return saveGoogleTaskLink({
    ownerId: input.ownerId,
    userId: input.userId,
    itemId: item.id,
    taskListId,
    googleTaskId: remote.id,
    webViewLink: remote.webViewLink,
  });
}

export async function createGoogleCalendarSchedule(input: {
  ownerId: string;
  userId: string;
  clientRequestId: string;
  title: string;
  description?: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location?: string;
  source?: string;
  runtime: GoogleRuntimeEnv;
}) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(input.clientRequestId)) {
    throw new GoogleSyncError("Schedule request ID is invalid", "invalid_request_id");
  }
  const normalized = normalizeSchedule(input);
  const existing = await getGoogleCalendarScheduleByRequest(input.ownerId, input.userId, input.clientRequestId);
  if (existing) return existing;

  const accessToken = await googleAccessToken(input.ownerId, input.userId, input.runtime, googleCalendarScope);
  const deterministicEventId = `okri${input.clientRequestId.replaceAll("-", "")}`;
  const remote = await upsertGoogleCalendarEvent(accessToken, null, {
    id: deterministicEventId,
    summary: normalized.title,
    description: normalized.description,
    location: normalized.location || undefined,
    start: { dateTime: normalized.startsAt, timeZone: normalized.timezone },
    end: { dateTime: normalized.endsAt, timeZone: normalized.timezone },
  });
  if (!remote.id) throw new GoogleSyncError("Google Calendar returned no event ID", "google_calendar_sync_failed", 502);
  return saveGoogleCalendarSchedule({
    ownerId: input.ownerId,
    userId: input.userId,
    clientRequestId: input.clientRequestId,
    ...normalized,
    calendarId: "primary",
    googleEventId: remote.id,
    htmlLink: remote.htmlLink,
    source: input.source ?? "web",
  });
}

async function googleAccessToken(ownerId: string, userId: string, runtime: GoogleRuntimeEnv, requiredScope: string) {
  if (!googleConfigured(runtime)) throw new GoogleSyncError("Google OAuth is not configured", "missing_google_config", 503);
  const connection = await getGoogleConnection(ownerId, userId);
  if (!connection) throw new GoogleSyncError("Google account is not connected", "google_not_connected", 409);
  if (!googleScopeGranted(connection.scope, requiredScope)) {
    throw new GoogleSyncError(
      requiredScope === googleTasksScope ? "Google Tasks permission is required" : "Google Calendar permission is required",
      "google_permission_required",
      409,
    );
  }
  const refreshToken = await decryptSecret(connection.encryptedRefreshToken, runtime.GOOGLE_TOKEN_ENCRYPTION_KEY!);
  const tokens = await refreshGoogleAccessToken(runtime, refreshToken);
  return tokens.access_token;
}

function normalizeSchedule(input: {
  title: string;
  description?: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location?: string;
}) {
  const title = input.title.trim();
  const description = input.description?.trim() ?? "";
  const location = input.location?.trim() ?? "";
  const startsAtMs = Date.parse(input.startsAt);
  const endsAtMs = Date.parse(input.endsAt);
  if (!title || title.length > 300) throw new GoogleSyncError("Schedule title is required", "invalid_schedule_title");
  if (!Number.isFinite(startsAtMs) || !Number.isFinite(endsAtMs) || endsAtMs <= startsAtMs) {
    throw new GoogleSyncError("Schedule end must be after its start", "invalid_schedule_time");
  }
  if (endsAtMs - startsAtMs > 31 * 24 * 60 * 60 * 1000) throw new GoogleSyncError("Schedule duration is too long", "invalid_schedule_time");
  if (!validTimezone(input.timezone)) throw new GoogleSyncError("Schedule timezone is invalid", "invalid_schedule_timezone");
  if (description.length > 8_000 || location.length > 500) throw new GoogleSyncError("Schedule details are too long", "invalid_schedule_details");
  return {
    title,
    description,
    startsAt: new Date(startsAtMs).toISOString(),
    endsAt: new Date(endsAtMs).toISOString(),
    timezone: input.timezone,
    location,
  };
}

function validTimezone(value: string) {
  if (!value || value.length > 80) return false;
  try {
    Intl.DateTimeFormat("en", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

const completedStatuses = new Set(["done", "development_done"]);
