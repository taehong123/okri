import { env } from "cloudflare:workers";
import { getGrowthViewer } from "@/lib/growth-viewer";
import { recordBusiness } from "@/lib/growth-events";
import { FeedbackError, readFeedback, writeFeedback } from "@/lib/product-feedback";

const maxBytes = 16 * 1024;
const json = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control": "private, no-store" },
});

async function input(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new FeedbackError(415);
  }
  if (Number(request.headers.get("content-length")) > maxBytes) throw new FeedbackError(413);
  const reader = request.body?.getReader();
  if (!reader) throw new FeedbackError(400);
  const decoder = new TextDecoder();
  let body = "", size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel();
      throw new FeedbackError(413);
    }
    body += decoder.decode(value, { stream: true });
  }
  try { return JSON.parse(body + decoder.decode()); }
  catch { throw new FeedbackError(400); }
}

async function handle(request: Request) {
  try {
    const url = new URL(request.url);
    if (request.method === "POST" && request.headers.get("origin") !== url.origin) {
      return json({ code: "feedback_forbidden" }, 403);
    }
    const viewer = await getGrowthViewer(request);
    if (!viewer) return json({ code: "feedback_unauthorized" }, 401);
    if (request.method === "GET") return json(await readFeedback(env.DB, viewer, url.searchParams));
    const result = await writeFeedback(env.DB, viewer, await input(request));
    if ("created" in result && result.created) {
      const event = result.thread.category === "pilot" ? "pilot_requested" : "feedback_sent";
      await recordBusiness(request, { userId: viewer.userId, ownerId: viewer.workspaceId, apiToken: false }, event)
        .catch(() => { /* Analytics must not turn a persisted request into a failed submission. */ });
    }
    return json({ thread: result.thread });
  } catch (error) {
    if (error instanceof FeedbackError) return json({ code: error.code }, error.status);
    return json({ code: "feedback_failed" }, 500);
  }
}
export function GET(request: Request) { return handle(request); }
export function POST(request: Request) { return handle(request); }
