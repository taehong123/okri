import { channels } from "./growth-channels";
export { channels };
export const guestEvents = ["landing_view", "pilot_view", "meeting_view", "meeting_preview", "meeting_start", "demo_complete", "pilot_cta", "login_start"];
export const memberEvents = ["workspace_open", "quick_task", "quick_ai", "mcp_open", "mcp_start", "onboarding_started", "onboarding_complete",
  "setup_purpose", "setup_workspace", "setup_goal", "setup_results", "setup_approach", "setup_review", "setup_tour"];
type BusinessEvent = "board_saved" | "daily_submitted" | "item_created" | "member_joined" | "invite_created" | "pilot_requested" | "feedback_sent";

export function visit(request: Request) {
  if (request.headers.get("DNT") === "1" || request.headers.get("Sec-GPC") === "1") return null;
  const cookies = request.headers.get("cookie") || "";
  const visitor = cookies.match(/(?:^|;\s*)okri_visit=([^;]*)/)?.[1];
  if (!visitor || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(visitor)) return null;
  const source = cookies.match(/(?:^|;\s*)okri_source=([^;]*)/)?.[1] || "direct";
  return { visitor, channel: channels.includes(source) ? source : "other" };
}

// Throttle repeats atomically. Never store arbitrary URLs, coordinates, task
// content or raw headers, even when submitted by an unauthenticated client.
export async function recordEvent(db: D1Database, request: Request, event: string, user: string | null, workspace: string | null) {
  const session = visit(request);
  if (!session) return;
  if (!user && !guestEvents.includes(event)) return;
  const now = Date.now();
  const windowStart = Math.max(now - 60_000, Math.floor((now + 32_400_000) / 86_400_000) * 86_400_000 - 32_400_000);
  await db.prepare(`INSERT INTO growth_events(visitor, user_id, workspace_id, event, channel, created_at)
    SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM growth_events WHERE visitor = ? AND event = ? AND created_at >= ?
        AND user_id IS ? AND workspace_id IS ?
    )`).bind(session.visitor, user, workspace, event, session.channel, new Date(now).toISOString(),
      session.visitor, event, new Date(windowStart).toISOString(), user, workspace).run();
}

export async function recordBusiness(request: Request, auth: {userId: string; ownerId: string; apiToken: boolean},
  event: BusinessEvent, workspace = auth.ownerId) {
  if (auth.apiToken || request.headers.has("authorization") || !visit(request)) return;
  try {
    const { env } = await import("cloudflare:workers");
    await recordEvent(env.DB, request, event, auth.userId, workspace);
  } catch {
    // A measurement failure must never affect the outcome of a customer write.
  }
}
