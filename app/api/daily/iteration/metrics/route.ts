import { env } from "cloudflare:workers";
import { authorizeRequest } from "@/lib/pace-data";
import { performanceFailure, performanceResponse } from "@/lib/kr-performance";
import { readDailyIterationMetrics } from "@/lib/daily-iteration-metrics";

export async function GET(request: Request) {
  try {
    const auth = await authorizeRequest(request);
    if (auth instanceof Response) return auth;
    const query = new URL(request.url).searchParams;
    if (query.get("workspaceId") !== auth.ownerId) {
      return performanceResponse({ code: "iteration_workspace_changed" }, 409);
    }
    const result = await readDailyIterationMetrics(env.DB, auth.ownerId, {
      start: query.get("start"), end: query.get("end"), itemIds: query.getAll("itemId"),
    });
    return performanceResponse(result);
  } catch (error) {
    const failure = performanceFailure(error);
    return performanceResponse({ code: failure.code }, failure.status);
  }
}
