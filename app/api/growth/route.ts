import { env } from "cloudflare:workers";
import { getGrowthViewer } from "@/lib/growth-viewer";
import { guestEvents, memberEvents, recordEvent, visit } from "@/lib/growth-events";

const headers = { "Cache-Control": "private, no-store" };
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("content-type") !== "application/json" || request.headers.has("authorization")) {
    return new Response(null, { status: 403 });
  }
  if (!visit(request)) return new Response(null, { status: 204, headers });
  if (Number(request.headers.get("content-length")) > 128) return new Response(null, { status: 413 });
  try {
    const body = await request.text();
    if (body.length > 128) return new Response(null, { status: 413 });
    const input = JSON.parse(body);
    const event = input?.event;
    if ((!guestEvents.includes(event) && !memberEvents.includes(event)) || Object.keys(input).length !== 1)
      return new Response(null, { status: 400 });
    const viewer = await getGrowthViewer(request);
    if (!viewer && !guestEvents.includes(event)) return new Response(null, { status: 401 });
    await recordEvent(env.DB, request, event, viewer?.userId ?? null, viewer?.workspaceId ?? null);
    return new Response(null, { status: 204, headers });
  } catch (error) {
    return new Response(null, { status: error instanceof SyntaxError ? 400 : 503, headers });
  }
}

export async function GET(request: Request) {
  const viewer = await getGrowthViewer(request);
  if (!viewer) return new Response(null, { status: 401, headers });
  if (!viewer.isOperator) return Response.json({ operator: false }, { headers });
  const pending = await env.DB.prepare("SELECT count(*) n FROM product_feedback WHERE status IN ('open','reopened')").first<number>("n");
  return Response.json({ operator: true, pending }, { headers });
}
