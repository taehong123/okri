import { env } from "cloudflare:workers";
import { channels } from "@/lib/growth-events";
import { getGrowthViewer } from "@/lib/growth-viewer";
import { growthReport } from "@/lib/growth-report";
import { loadGrowthEvents } from "@/lib/growth-storage";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store", "Vary": "Cookie" };
  const viewer = await getGrowthViewer(request);
  if (!viewer?.isOperator) return new Response(null, { status: viewer ? 403 : 401, headers });
  const query = new URL(request.url).searchParams;
  const days = Number(query.get("days") ?? 30);
  const channel = query.get("channel") || "all";
  if (![7,14,30].includes(days) || (channel !== "all" && !channels.includes(channel))) return new Response(null, { status: 400, headers });
  const now = Date.now();
  const rows = await loadGrowthEvents(env.DB, now);
  if (rows.length > 100000) return Response.json({ code: "report_over_limit" }, { status: 503, headers });
  return Response.json(growthReport(rows, days, now, channel, query.get("internal") === "1"), { headers });
}
