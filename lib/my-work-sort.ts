export type MyWorkSort = "due" | "priority";

type SortableWork = {
  dueDate: string | null;
  priority: "low" | "medium" | "high" | "urgent";
};

const priorityRank = { urgent: 0, high: 1, medium: 2, low: 3 };

type PrioritizedItem = { priority?: keyof typeof priorityRank | null; dueDate?: string | null };

export function comparePriorityThenDue(left: PrioritizedItem, right: PrioritizedItem): number {
  const priority = (left.priority == null ? 4 : priorityRank[left.priority] ?? 4) - (right.priority == null ? 4 : priorityRank[right.priority] ?? 4);
  const due = left.dueDate && right.dueDate
    ? left.dueDate.localeCompare(right.dueDate)
    : left.dueDate ? -1 : right.dueDate ? 1 : 0;
  return priority || due;
}

export function sortMyWorkItems<T extends SortableWork>(items: readonly T[], sort: MyWorkSort): T[] {
  return [...items].sort((left, right) => {
    const due = left.dueDate && right.dueDate
      ? left.dueDate.localeCompare(right.dueDate)
      : left.dueDate ? -1 : right.dueDate ? 1 : 0;
    const priority = priorityRank[left.priority] - priorityRank[right.priority];
    return sort === "priority" ? comparePriorityThenDue(left, right) : due || priority;
  });
}

export function myWorkSortStorageKey(workspaceId: string, memberId: string): string | null {
  return workspaceId && memberId ? `okri.my-work-sort:${workspaceId}:${memberId}` : null;
}

function legacyMyWorkSortStorageKey(workspaceId: string, memberId: string): string | null {
  return workspaceId && memberId ? `okrptr.my-work-sort:${workspaceId}:${memberId}` : null;
}

export function readMyWorkSort(workspaceId: string, memberId: string): MyWorkSort {
  const key = myWorkSortStorageKey(workspaceId, memberId);
  if (key && typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved === "priority" || saved === "due") return saved;
      const legacyKey = legacyMyWorkSortStorageKey(workspaceId, memberId);
      const legacy = legacyKey ? window.localStorage.getItem(legacyKey) : null;
      if (legacy === "priority" || legacy === "due") {
        window.localStorage.setItem(key, legacy);
        return legacy;
      }
    } catch { /* Storage access is optional for this local preference. */ }
  }
  return "priority";
}

export function saveMyWorkSort(workspaceId: string, memberId: string, sort: MyWorkSort): void {
  const key = myWorkSortStorageKey(workspaceId, memberId);
  if (key && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(key, sort);
    } catch { /* Keep the in-memory selection when storage is unavailable. */ }
  }
}
