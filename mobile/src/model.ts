import type { Bootstrap, DailyWork, Item } from "./types";
import { comparePriorityThenDue, sortMyWorkItems } from "../../lib/my-work-sort";
export { comparePriorityThenDue, sortMyWorkItems };

export function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
export function complete(status: string) { return status === "done" || status === "development_done"; }
export function overdue(item: Pick<Item, "status" | "dueDate">, date = today()) {
  return !!item.dueDate && item.dueDate < date && !complete(item.status) && item.status !== "archived";
}
export function activeItems(data: Bootstrap) { return data.items.filter(i => !i.archivedAt && i.status !== "archived"); }
export function myTasks(data: Bootstrap) {
  const member = data.team.members.find(m => m.userId === data.user.id && m.status === "active");
  return activeItems(data).filter(i => i.kind === "task" && !complete(i.status) &&
    i.assignments.some(a => a.role === "task_assignee" && a.memberId === member?.id))
    .sort(comparePriorityThenDue);
}
export function workGroups(work: DailyWork[]) {
  const groups = new Map<string, { key: string; title: string; kind: string; parent?: DailyWork; children: DailyWork[] }>();
  for (const row of work) {
    const key = row.kind === "task" ? row.parentId ? row.parentKind + ":" + row.parentId : "general" : row.key;
    const group = groups.get(key) ?? { key, title: row.kind === "task" ? row.parentTitle : row.title, kind: row.kind === "task" ? row.parentKind || "general" : row.kind, children: [] };
    if (row.kind === "task") group.children.push(row); else group.parent = row;
    groups.set(key, group);
  }
  return [...groups.values()];
}
export function dayOffset(date: string, base: string) {
  return Math.round((Date.parse(date + "T12:00:00Z") - Date.parse(base + "T12:00:00Z")) / 86400000);
}
export function plusDays(date: string, count: number) {
  return new Date(Date.parse(date + "T12:00:00Z") + count * 86400000).toISOString().slice(0, 10);
}

export function ganttDates(items: Pick<Item, "dueDate">[], anchor: string, days: number) {
  const monthStart = anchor.slice(0, 7) + "-01";
  const monthEnd = plusDays(new Date(Date.UTC(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)), 1)).toISOString().slice(0, 10), -1);
  const valid = items.flatMap(item => item.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) && Number.isFinite(Date.parse(item.dueDate)) ? [item.dueDate] : []);
  const start = [days === 30 ? monthStart : plusDays(anchor, -1), today(), ...valid].sort()[0];
  const end = [days === 30 ? monthEnd : plusDays(anchor, days - 2), today(), ...valid].sort().at(-1)!;
  return { start, end, count: dayOffset(end, start) + 1 };
}
