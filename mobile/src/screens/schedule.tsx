import React, { useRef, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ChevronDown, ChevronLeft, ChevronRight, Plus, Target } from "lucide-react-native";
import { useApp, useBootstrap } from "../context";
import { Badge, Button, ErrorState, IconButton, Loading, Row, Screen, Txt } from "../ui";
import { activeItems, comparePriorityThenDue, dayOffset, ganttDates, overdue, plusDays, sortMyWorkItems, today } from "../model";
import { MetricCompact } from "../metric-view";
import type { Item, Routes } from "../types";

export function GanttScreen() {
  const query = useBootstrap(), { t, language, theme } = useApp(), nav = useNavigation<NativeStackNavigationProp<Routes>>();
  const [anchor, setAnchor] = useState(today()), [days, setDays] = useState(14), [sort, setSort] = useState<"priority" | "due">("priority");
  const [focused, setFocused] = useState<string | null>(null), { fontScale, width: viewport } = useWindowDimensions();
  const scroll = useRef<ScrollView>(null), [scrollX, setScrollX] = useState(0);
  if (query.isPending) return <Loading />;
  if (!query.data) return <Screen><ErrorState retry={() => void query.refetch()} /></Screen>;
  const items = activeItems(query.data), projects = sortMyWorkItems(items.filter(i => i.kind === "project"), sort);
  const rows = projects.flatMap(item => [{ item, child: false }, ...sortMyWorkItems(items.filter(t => t.kind === "task" && t.parentId === item.id), sort).map(item => ({ item, child: true }))]);
  const { start, end, count } = ganttDates(rows.map(row => row.item), anchor, days);
  const dayWidth = Math.max(days === 30 ? 40 : 52, fontScale * 36), rowHeight = Math.max(112, fontScale * 86), headerHeight = Math.max(72, fontScale * 70), labelWidth = viewport < 600 ? 156 : 240;
  const firstVisible = Math.max(0, Math.floor(scrollX / dayWidth) - 2);
  const dates = Array.from({ length: Math.max(0, Math.min(count - firstVisible, Math.ceil(viewport / dayWidth) + 6)) }, (_, index) => ({ date: plusDays(start, firstVisible + index), index: firstVisible + index }));
  const width = count * dayWidth, todayIndex = dayOffset(today(), start);
  const visibleDate = plusDays(start, Math.max(0, Math.min(count - 1, Math.floor(scrollX / dayWidth))));
  const goToAnchor = () => scroll.current?.scrollTo({ x: Math.max(0, dayOffset(anchor, start) * dayWidth - dayWidth), animated: false });
  const move = (direction: number) => {
    if (days !== 30) { setAnchor(plusDays(anchor, direction * 14)); return; }
    const next = new Date(visibleDate + "T12:00:00Z"); next.setUTCDate(1); next.setUTCMonth(next.getUTCMonth() + direction); setAnchor(next.toISOString().slice(0, 10));
  };
  return <Screen refresh={() => void query.refetch()} refreshing={query.isRefetching}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}><IconButton icon={ChevronLeft} label={t("이전")} onPress={() => move(-1)} /><Button secondary label={t("오늘")} onPress={() => { setAnchor(today()); scroll.current?.scrollTo({ x: Math.max(0, todayIndex * dayWidth - dayWidth), animated: true }); }} /><IconButton icon={ChevronRight} label={t("다음")} onPress={() => move(1)} /></View>
    <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}><Button compact secondary={days !== 14} label={t("2주")} onPress={() => setDays(14)} /><Button compact secondary={days !== 30} label={t("월간")} onPress={() => setDays(30)} /><Button compact secondary={sort !== "priority"} label={t("우선순위순")} onPress={() => setSort("priority")} /><Button compact secondary={sort !== "due"} label={t("기한순")} onPress={() => setSort("due")} /></View>
    <Txt role="label">{visibleDate.slice(0, 7)}</Txt><Txt role="meta" muted>{start} – {end}</Txt><Txt role="meta" muted>{t("오늘과 마감일 기준")}</Txt>
    {!projects.length ? <Txt muted>{t("Project가 없습니다.")}</Txt> : <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
      <View testID="gantt-labels" style={{ width: labelWidth, borderRightWidth: 1, borderColor: theme.tokens["border-default"] }}>
        <View style={{ height: headerHeight, justifyContent: "center", borderBottomWidth: 1, borderColor: theme.tokens["border-default"] }}><Txt role="label">{t("Project")}</Txt></View>
        {rows.map(({ item, child }) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title + ", " + (item.dueDate || t("기한 없음"))} onFocus={() => setFocused(item.id)} onBlur={() => setFocused(null)} onPress={() => nav.navigate("Item", { id: item.id })} style={{ borderLeftWidth: 2, borderLeftColor: focused === item.id ? theme.tokens["focus-ring"] : "transparent", height: rowHeight, justifyContent: "center", paddingLeft: child ? 12 : 0, paddingRight: 12, gap: 4, borderBottomWidth: 0.5, borderColor: theme.tokens["border-default"] }}><Txt role={child ? "label" : "body"} numberOfLines={2}>{item.title}</Txt><Txt role="meta" style={{ color: theme.tokens[overdue(item) ? "danger-fg" : "text-secondary"] }} numberOfLines={1}>{item.dueDate || t("기한 없음")}</Txt></Pressable>)}
      </View>
      <ScrollView testID="gantt-timeline" key={start + anchor + days} ref={scroll} horizontal style={{ flex: 1 }} showsHorizontalScrollIndicator onContentSizeChange={goToAnchor} onScroll={event => setScrollX(event.nativeEvent.contentOffset.x)} scrollEventThrottle={32}>
        <View style={{ width }}>
          <View style={{ height: headerHeight, flexDirection: "row", borderBottomWidth: 1, borderColor: theme.tokens["border-default"] }}>{dates.map(({ date, index }) => <View key={date} style={{ position: "absolute", left: index * dayWidth, width: dayWidth, height: headerHeight, justifyContent: "center", alignItems: "center", backgroundColor: theme.tokens[date === today() ? "selected-bg" : "bg-page"] }}><Txt role="meta" muted>{date.slice(5, 7)}/{date.slice(8)}</Txt><Txt role="meta" muted>{new Date(date + "T12:00:00Z").toLocaleDateString(language, { weekday: "short", timeZone: "UTC" })}</Txt></View>)}</View>
          {rows.map(({ item, child }) => {
            const due = item.dueDate ? dayOffset(item.dueDate, start) : null, left = Math.min(todayIndex, due ?? todayIndex), right = Math.max(todayIndex, due ?? todayIndex) + 1;
            return <View key={item.id} style={{ height: rowHeight, justifyContent: "center", borderBottomWidth: 0.5, borderColor: theme.tokens["border-default"] }}>
              <View pointerEvents="none" style={{ position: "absolute", left: todayIndex * dayWidth, top: 0, bottom: 0, width: dayWidth, backgroundColor: theme.tokens["bg-subtle"], borderLeftWidth: 1, borderColor: theme.tokens["border-default"] }} />
              {due === null ? <View style={{ marginLeft: dayOffset(anchor, start) * dayWidth + 8 }}><Txt role="meta" muted>{t("기한 없음")}</Txt></View> : child ? <View style={{ marginLeft: due * dayWidth, width: dayWidth }}><IconButton icon={Target} label={item.title + " " + item.dueDate} onPress={() => nav.navigate("Item", { id: item.id })} /></View> : <Pressable accessibilityRole="button" accessibilityLabel={item.title + ", " + item.dueDate} onFocus={() => setFocused(item.id)} onBlur={() => setFocused(null)} onPress={() => nav.navigate("Item", { id: item.id })} style={{ marginLeft: left * dayWidth, width: (right - left) * dayWidth, minHeight: 48, padding: 2, justifyContent: "center", borderWidth: 1, borderColor: focused === item.id ? theme.tokens["focus-ring"] : "transparent" }}><View style={{ height: 24, borderRadius: 4, backgroundColor: theme.tokens[overdue(item) ? "danger-fg" : "progress-fill"] }} /></Pressable>}
            </View>;
          })}
        </View>
      </ScrollView>
    </View>}
  </Screen>;
}
export function OkrScreen() {
  const query = useBootstrap(), { t, theme } = useApp(), nav = useNavigation<NativeStackNavigationProp<Routes>>(), [collapsed, setCollapsed] = useState<string[]>([]);
  if (query.isPending) return <Loading />;
  if (!query.data) return <Screen><ErrorState retry={() => void query.refetch()} /></Screen>;
  const items = activeItems(query.data), roots = items.filter(i => i.kind === "objective");
  function node(item: Item, ancestors: string[] = []): React.ReactNode {
    if (ancestors.includes(item.id) || ancestors.length > 4) return null;
    const children = items.filter(c => c.parentId === item.id).sort(comparePriorityThenDue), hidden = collapsed.includes(item.id);
    const type = { objective: "Objective", key_result: "Key Result", initiative: "Initiative", project: "Project", task: "Task" }[item.kind];
    return <View key={item.id} style={{ marginLeft: ancestors.length ? 8 : 0, borderLeftWidth: ancestors.length ? 2 : 0, borderLeftColor: theme.tokens[item.kind === "initiative" ? "initiative-rail" : "kr-rail"], paddingLeft: ancestors.length ? 8 : 0, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}><View style={{ flex: 1 }}><Row onPress={() => nav.navigate("Item", { id: item.id })} trailing={<View />}><Badge>{type}</Badge><Txt role={item.kind === "objective" ? "section" : "body"}>{item.title}</Txt>{item.kind === "key_result" ? <MetricCompact id={item.id} fallback={item.progress} /> : <Txt role="meta" muted>{item.progress}%</Txt>}</Row></View>
        {!!children.length && <IconButton icon={hidden ? ChevronRight : ChevronDown} label={t(hidden ? "펼치기" : "접기")} onPress={() => setCollapsed(v => hidden ? v.filter(id => id !== item.id) : [...v, item.id])} />}
      </View>
      {!hidden && children.map(child => node(child, [...ancestors, item.id]))}
    </View>;
  }
  return <Screen refresh={() => void query.refetch()} refreshing={query.isRefetching}>{query.data.team.currentRole !== "viewer" && <Button secondary icon={Plus} label={t("Objective 추가")} onPress={() => nav.navigate("Editor", { kind: "objective" })} />}{roots.length ? roots.map(root => node(root)) : <Txt muted>{t("등록된 Objective가 없습니다.")}</Txt>}</Screen>;
}
