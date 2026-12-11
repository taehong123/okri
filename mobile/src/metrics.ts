import { useQuery } from "@tanstack/react-query";
import { useApp } from "./context";
import { today } from "./model";
import type { readKrPerformance, listMetricEntries, getMetricRollupStatus } from "../../lib/kr-performance";
import type { readMetricComparisons } from "../../lib/metric-comparisons";
import type { MetricDisplaySettings } from "../../lib/kr-metric-display-format";
export { formatMetricValue } from "../../lib/kr-metric-display-format";
export type MetricState = Awaited<ReturnType<typeof readKrPerformance>>;
export type MetricLedger = Awaited<ReturnType<typeof listMetricEntries>>;
export type MetricRollup = Awaited<ReturnType<typeof getMetricRollupStatus>>;
export type MetricComparisons = Awaited<ReturnType<typeof readMetricComparisons>>;

export function useMetric<T>(id: string, options: Record<string, string> = {}, enabled = true) {
  const { api, session, workspace, language } = useApp();
  const query = new URLSearchParams({ keyResultId: id, locale: language, ...options }).toString();
  return useQuery<T>({
    queryKey: ["metric", session?.user.id, workspace, today(), query],
    queryFn: () => api<T>("/api/mobile/v1/metrics?" + query), enabled: !!id && enabled, refetchInterval: 60_000,
  });
}
export function useMetricDisplay(id: string) {
  return useMetric<{ settings: MetricDisplaySettings }>(id, { view: "display" });
}
