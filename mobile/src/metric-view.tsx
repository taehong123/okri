import React, { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useApp } from "./context";
import { Badge, Button, ErrorState, Field, Row, Txt } from "./ui";
import { formatMetricValue, useMetric, useMetricDisplay, type MetricState, type MetricLedger, type MetricRollup, type MetricComparisons } from "./metrics";

function Trend({ values }: { values: (number | null)[] }) {
  const { theme } = useApp();
  const present = values.filter((v): v is number => v !== null);
  if (present.length < 2) return null;
  const min = Math.min(...present), spread = Math.max(...present) - min || 1;
  let pen = false;
  const d = values.map((v, i) => {
    if (v === null) { pen = false; return ""; }
    const point = `${pen ? "L" : "M"}${4 + 292 * i / Math.max(1, values.length - 1)},${48 - 40 * (v - min) / spread}`;
    pen = true; return point;
  }).join(" ");
  return <Svg width="100%" height={56} viewBox="0 0 300 56" accessible={false}><Path d={d} stroke={theme.tokens["progress-fill"]} strokeWidth={2} fill="none" /></Svg>;
}

export function MetricCompact({ id, fallback }: { id: string; fallback: number }) {
  const state = useMetric<MetricState>(id), display = useMetricDisplay(id), { t, language } = useApp();
  const p = state.data?.performance;
  if (state.isPending) return <Txt muted role="meta">{t("불러오는 중...")}</Txt>;
  if (state.isError) return <Txt muted role="meta">{t("실적을 불러오지 못했습니다.")}</Txt>;
  if (!p) return <Txt muted role="meta">{new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(fallback)}%</Txt>;
  return <View style={{ gap: 4 }}><Txt role="meta" muted>{formatMetricValue(p.current.count ? p.current.value : null, p.rule.value.unit, display.data?.settings, language) ?? t("데이터 없음")}{p.current.count && p.current.progress !== null ? " · " + new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(p.current.progress) + "%" : ""}</Txt>{p.current.count > 0 && <Trend values={p.points.map(point => point.unit === p.rule.value.unit && point.aggregation === p.rule.value.aggregation ? point.periodValue : null)} />}</View>;
}

const comparisonLabels: Record<string, string> = { dod: "전일 대비", wow: "전주 대비", mom: "전월 대비", yoy: "전년 대비", custom: "직접 비교" };
const ledgerLabels: Record<string, string> = { applied: "반영", excluded: "미반영", undated: "발생일 미상", cancelled: "취소됨" };
const aggregationLabels: Record<string, string> = { sum: "합계", last: "마지막 값", average: "평균", ratio: "비율" };
const exclusionLabels: Record<string, string> = { cancelled: "취소됨", occurrence_date_unknown: "발생일 미상", forecast_only: "예상치", estimate_filtered: "추정 제외", rule_not_effective: "규칙 적용 전", unit_mismatch: "단위 불일치", source_mismatch: "측정 원천 불일치", replaced_by_preferred_evidence: "확인된 근거로 대체", not_selected_by_aggregation: "집계 기준에 따라 제외" };

export function MetricPanel({ id, projectId }: { id: string; projectId?: string }) {
  const { t, theme, language } = useApp();
  const [grain, setGrain] = useState("day"), [cumulative, setCumulative] = useState(false), [showLedger, setShowLedger] = useState(false);
  const [start, setStart] = useState(""), [end, setEnd] = useState(""), [range, setRange] = useState<Record<string, string>>({});
  const [offset, setOffset] = useState(0), [comparison, setComparison] = useState<string | null>(null);
  const [showRange, setShowRange] = useState(false), [showPoints, setShowPoints] = useState(false);
  const options = { ...range, grain };
  const state = useMetric<MetricState>(id, options), display = useMetricDisplay(id);
  const comparisons = useMetric<MetricComparisons>(id, { view: "comparisons", ...(projectId ? { projectId } : {}) });
  const ledger = useMetric<MetricLedger>(id, { ...options, view: "ledger", offset: String(offset), limit: "20", ...(projectId ? { projectId } : {}) }, showLedger);
  const rollup = useMetric<MetricRollup>(id, { view: "rollup" });
  if (state.isPending) return <Txt muted>{t("불러오는 중...")}</Txt>;
  if (state.isError) return <ErrorState message={t("실적을 불러오지 못했습니다.")} retry={() => void state.refetch()} />;
  const p = state.data?.performance;
  if (!p) return null;
  const unit = p.rule.value.unit, format = (value: number | null, u = unit) => formatMetricValue(value, u, display.data?.settings, language) ?? t("데이터 없음");
  const selectedUnit = p.selected.rule?.value.unit ?? unit, selectedAggregation = p.selected.rule?.value.aggregation ?? p.rule.value.aggregation;
  const selected = projectId ? p.selected.projectBreakdown.find(row => row.projectId === projectId) : p.selected;
  const lifetime = projectId ? p.lifetime.projectBreakdown.find(row => row.projectId === projectId) : p.lifetime;
  const points = p.points.map(point => ({ ...point, shown: cumulative ? point.cumulativeValue : point.value }));
  const selectedComparison = comparisons.data?.comparisons.find(row => row.kind === comparison);
  const validDates = /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end) && start <= end;
  return <View style={{ gap: 16 }}>
    <Txt role="section">{t(projectId ? "프로젝트 기여" : "성과")}</Txt>
    {!projectId && <View style={{ gap: 4 }}><Txt role="section">{format(p.current.count ? p.current.value : null)}</Txt><Txt muted role="meta">{p.evaluation.start} – {p.evaluation.end} · {t("목표")} {format(p.rule.value.target)}{p.current.count && p.current.progress !== null ? " · " + new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(p.current.progress) + "%" : ""}</Txt></View>}
    {comparisons.isError && <Button secondary compact label={t("재시도")} onPress={() => void comparisons.refetch()} />}
    {!!comparisons.data?.comparisons.length && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{comparisons.data.comparisons.map(row => <Pressable key={row.kind} accessibilityRole="button" accessibilityLabel={t(comparisonLabels[row.kind] ?? row.kind) + " " + row.display.change} accessibilityState={{ expanded: comparison === row.kind }} onPress={() => setComparison(comparison === row.kind ? null : row.kind)} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 12, borderRadius: 24, backgroundColor: theme.tokens[row.favorable === null ? "bg-subtle" : row.favorable ? "success-bg" : "danger-bg"] }}><Txt role="meta" style={{ color: theme.tokens[row.favorable === null ? "text-secondary" : row.favorable ? "success-fg" : "danger-fg"] }}>{t(comparisonLabels[row.kind] ?? row.kind)} {row.display.change}</Txt></Pressable>)}</View>}
    {selectedComparison && <View><Txt role="meta">{selectedComparison.previous.start} – {selectedComparison.previous.end}: {selectedComparison.display.previousValue}</Txt><Txt role="meta">{selectedComparison.current.start} – {selectedComparison.current.end}: {selectedComparison.display.currentValue}</Txt><Txt role="meta" muted>{t(aggregationLabels[selectedComparison.aggregation])}{selectedComparison.display.percent ? " · " + selectedComparison.display.percent : ""}</Txt></View>}
    <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>{[["day", "일별"], ["week", "주별"], ["month", "월별"]].map(([value, label]) => <Button key={value} compact secondary={grain !== value} label={t(label)} onPress={() => setGrain(value)} />)}</View>
    <Button compact secondary label={t("기간 선택")} onPress={() => setShowRange(!showRange)} />
    {showRange && <View style={{ gap: 8 }}><Field label={t("시작일")} placeholder="YYYY-MM-DD" value={start} onChangeText={setStart} /><Field label={t("종료일")} placeholder="YYYY-MM-DD" value={end} onChangeText={setEnd} /><View style={{ flexDirection: "row", gap: 8 }}><Button secondary compact disabled={!validDates} label={t("기간 적용")} onPress={() => { setRange({ start, end }); setOffset(0); }} /><Button secondary compact label={t("현재 기간")} onPress={() => { setRange({}); setStart(""); setEnd(""); setOffset(0); }} /></View></View>}
    <View><Row><Txt muted role="label">{t("기간 실적")}</Txt><Txt>{format(selected && (!("count" in selected) || selected.count > 0) ? selected.value : null, selectedUnit)}</Txt></Row>{p.rule.value.aggregation === "sum" && <Row><Txt muted role="label">{t("전체 누적")}</Txt><Txt>{format(lifetime && (!("count" in lifetime) || lifetime.count > 0) ? lifetime.value : null)}</Txt></Row>}<Txt role="meta" muted>{p.range.start} – {p.range.end} · {t(aggregationLabels[p.rule.value.aggregation])} · {state.data?.timezone}{selected?.hasEstimates ? " · " + t("추정 포함") : ""}</Txt></View>
    {!projectId && p.selected.count > 0 && <View style={{ gap: 8 }}>
      {p.rule.value.aggregation === "sum" && <View style={{ flexDirection: "row", gap: 8 }}><Button secondary={cumulative} compact label={t("기간 실적")} onPress={() => setCumulative(false)} /><Button secondary={!cumulative} compact label={t("전체 누적")} onPress={() => setCumulative(true)} /></View>}
      <Trend values={points.map(point => point.unit === selectedUnit && point.aggregation === selectedAggregation ? point.shown : null)} />
      <Button secondary compact label={t("날짜별 내역")} onPress={() => setShowPoints(!showPoints)} />
      {showPoints && <View>{points.map(point => <Row key={point.start}><Txt role="meta" muted>{point.start}{point.end !== point.start ? " – " + point.end : ""}</Txt><Txt role="label">{format(point.shown, point.unit)}</Txt></Row>)}</View>}
      {!!p.selected.projectBreakdown.length && <View><Txt role="label">{t("프로젝트별 기여")}</Txt>{p.selected.projectBreakdown.map(project => <Row key={project.projectId}><Txt>{project.title}</Txt><Txt role="label">{format(project.value, selectedUnit)}{project.hasEstimates ? " · " + t("추정 포함") : ""}</Txt></Row>)}</View>}
    </View>}
    <Button secondary label={t(showLedger ? "원장 접기" : "실적 원장")} onPress={() => setShowLedger(!showLedger)} />
    {showLedger && <View style={{ gap: 8 }}>{ledger.isPending ? <Txt muted>{t("불러오는 중...")}</Txt> : ledger.isError ? <ErrorState retry={() => void ledger.refetch()} /> : <>
      {!ledger.data?.entries.length && <Txt muted>{t("데이터 없음")}</Txt>}
      {ledger.data?.entries.map(entry => <View key={entry.id} style={{ gap: 4, paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: theme.tokens["border-default"] }}><Txt role="label">{entry.date ?? t("발생일 미상")} · {format(entry.value, entry.unit)}</Txt><Txt role="meta">{entry.title} · {t(entry.isEstimate ? "추정" : "실측")} · {t(ledgerLabels[entry.status])}</Txt>{entry.basis ? <Txt role="meta" muted>{entry.basis}</Txt> : null}{entry.exclusionReason && <Txt role="meta" muted>{t(exclusionLabels[entry.exclusionReason] ?? "집계 기준에 따라 제외")}</Txt>}{entry.evidenceUrl && <Button secondary compact label={t("근거 보기")} onPress={() => { if (/^https?:\/\//i.test(entry.evidenceUrl!)) void Linking.openURL(entry.evidenceUrl!); }} />}</View>)}
      <View style={{ flexDirection: "row", gap: 8 }}><Button secondary compact disabled={!offset} label={t("이전")} onPress={() => setOffset(Math.max(0, offset - 20))} /><Button secondary compact disabled={ledger.data?.nextOffset == null} label={t("다음")} onPress={() => setOffset(ledger.data?.nextOffset ?? offset)} /></View>
    </>}</View>}
    <Txt role="meta" muted>{t("집계 기준일")}: {state.data?.asOf} · {t("계산 시각")}: {state.data?.calculatedAt}</Txt>
    {rollup.data && <Txt role="meta" muted>{t("마지막 집계 성공")}: {rollup.data.lastSuccessAt ?? "—"}{"\n"}{t("누적 완료일")}: {rollup.data.accumulatedThrough ?? "—"}</Txt>}
  </View>;
}
