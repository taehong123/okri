import { env } from "cloudflare:workers";
import { recordBusiness } from "@/lib/growth-events";
import { authorizeRequest } from "@/lib/pace-data";
import {
  deleteIterationBoard, iterationCompletions, IterationError, iterationSummary, listIterationBoards,
  MAX_ITERATION_BYTES, saveIterationBoard,
} from "@/lib/daily-iteration";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: Request) {
  try {
    const auth = await authorizeRequest(request);
    if (auth instanceof Response) return auth;
    const url = new URL(request.url);
    if (url.searchParams.get("workspaceId") !== auth.ownerId) {
      return json({ code: "iteration_workspace_changed" }, 409);
    }
    if (request.method === "GET") {
      const query = url.searchParams;
      const range = query.has("start") || query.has("end") || query.has("itemId");
      if (query.has("summaryEnd") || query.has("boardId")) {
        if (range) return json({ code: "iteration_invalid" }, 400);
        const summary = await iterationSummary(env.DB, auth.ownerId, query.get("summaryEnd") ?? "", query.get("boardId"));
        return json({ summary });
      }
      if (range) {
        const completed = await iterationCompletions(env.DB, auth.ownerId, {
          start: query.get("start"), end: query.get("end"), itemIds: query.getAll("itemId"),
        });
        return json({ completed });
      }
      return json({ boards: await listIterationBoards(env.DB, auth.ownerId) });
    }
    const origin = request.headers.get("origin");
    if (auth.role === "viewer" || (origin && origin !== url.origin)) {
      return json({ code: "write_access_required" }, 403);
    }
    if (Number(request.headers.get("content-length")) > MAX_ITERATION_BYTES) {
      return json({ code: "iteration_too_large" }, 413);
    }
    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_ITERATION_BYTES) return json({ code: "iteration_too_large" }, 413);
    const input = JSON.parse(new TextDecoder().decode(body));
    if (request.method === "PUT") {
      const board = await saveIterationBoard(env.DB, auth.ownerId, input);
      await recordBusiness(request, auth, "board_saved");
      return json({ board });
    }
    await deleteIterationBoard(env.DB, auth.ownerId, input);
    return json({ ok: true });
  } catch (error) {
    if (error instanceof IterationError) return json({ code: error.code }, error.status);
    if (error instanceof SyntaxError) return json({ code: "iteration_invalid" }, 400);
    return json({ code: "iteration_failed" }, 500);
  }
}

export function GET(request: Request) { return handle(request); }
export function PUT(request: Request) { return handle(request); }
export function DELETE(request: Request) { return handle(request); }
