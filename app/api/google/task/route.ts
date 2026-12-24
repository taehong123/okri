import { env } from "cloudflare:workers";
import { authorizeRequest, ensureWorkspace } from "@/lib/pace-data";
import { GoogleSyncError, syncItemToGoogleTask } from "@/lib/google-sync";
import type { GoogleRuntimeEnv } from "@/lib/google-oauth";

export async function POST(request: Request) {
  const authorization = await authorizeRequest(request);
  if (authorization instanceof Response) return authorization;
  await ensureWorkspace(authorization.ownerId);

  const payload = await request.json() as Record<string, unknown>;
  const itemId = typeof payload.itemId === "string" ? payload.itemId : "";
  try {
    const link = await syncItemToGoogleTask({
      ownerId: authorization.ownerId,
      userId: authorization.userId,
      itemId,
      runtime: env as GoogleRuntimeEnv,
    });
    return Response.json({ task: { webViewLink: link.webViewLink, syncedAt: link.syncedAt } });
  } catch (error) {
    if (error instanceof GoogleSyncError) return Response.json({ error: error.message, code: error.code }, { status: error.status });
    return Response.json({ error: "Google Tasks sync failed", code: "google_tasks_sync_failed" }, { status: 502 });
  }
}
