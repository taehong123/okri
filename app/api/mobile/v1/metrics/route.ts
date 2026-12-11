// Additive read-only native endpoint. Keep authorization, validation and all
// calculations in the web handlers so installed v1 clients remain unchanged.
import { GET as performance } from "@/app/api/kr-performance/route";
import { GET as display } from "@/app/api/kr-metric-display/route";
import { GET as comparisons } from "@/app/api/metric-comparisons/route";

export function GET(request: Request) {
  const view = new URL(request.url).searchParams.get("view");
  return view === "display" ? display(request) : view === "comparisons" ? comparisons(request) : performance(request);
}
