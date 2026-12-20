import { env } from "cloudflare:workers";
import { authorizeRequest } from "@/lib/pace-data";

// Product support is an account-level capability. Neither tenant administration
// nor a bearer token grants cross-workspace access.
export async function getGrowthViewer(request: Request) {
  if (request.headers.has("authorization") ||
      !/(?:^|;\s*)__Host-(?:okri|okrptr)_session=/.test(request.headers.get("cookie") ?? "")) return null;
  const auth = await authorizeRequest(request, { allowViewerWrite: true });
  if (auth instanceof Response || auth.apiToken || auth.userId === "local-user") return null;
  const access = await env.DB.prepare("SELECT role FROM growth_access WHERE user_id = ?")
    .bind(auth.userId).first<{ role: string }>();
  return { userId: auth.userId, workspaceId: auth.ownerId, isOperator: access?.role === "operator" };
}
