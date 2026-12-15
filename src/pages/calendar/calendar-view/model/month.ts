import type { CalendarItem } from "./types";
import { routes } from "@/shared/config";

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** "2026-11" → 그 달 1일이 든 주 일요일부터 6주(42칸). 달마다 칸 수가 바뀌지 않게 늘 6주로 그린다. */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  const weekday = new Date(`${first}T00:00:00Z`).getUTCDay();
  const start = addDays(first, -weekday);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function shiftMonth(month: string, by: number): string {
  const [year, value] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, value - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

/** 그날에 걸친 항목. 종일·여러 날 항목이 먼저, 그다음 시각 순(서버 정렬을 그날 기준으로 다시 맞춘다). */
export function itemsOn(
  items: readonly CalendarItem[],
  day: string,
): CalendarItem[] {
  return items
    .filter((item) => item.startDate <= day && day <= item.endDate)
    .sort(
      (a, b) =>
        Number(!!a.startTime) - Number(!!b.startTime) ||
        (a.startTime ?? "").localeCompare(b.startTime ?? ""),
    );
}

export const kindLabel: Readonly<Record<CalendarItem["kind"], string>> = {
  EVENT: "일정",
  TASK: "업무 마감",
  MILESTONE: "마일스톤",
  SPRINT: "스프린트",
  EXPERIMENT: "실험",
};

/** 비춘 항목은 원본 화면으로 간다. 일정은 이 화면에서 연다(null). */
export function itemHref(item: CalendarItem): string | null {
  switch (item.kind) {
    case "TASK":
      return routes.task(item.id);
    case "MILESTONE":
      return item.projectId
        ? `${routes.projectMilestones(item.projectId)}?milestone=${encodeURIComponent(item.id)}`
        : null;
    case "SPRINT":
      return item.projectId
        ? routes.projectSprint(item.projectId, item.id)
        : null;
    case "EXPERIMENT":
      return routes.lab(item.id);
    case "EVENT":
      return null;
  }
}

/** "14:00:00" → "14:00". */
export function shortTime(value: string | null): string {
  return value ? value.slice(0, 5) : "";
}

/** 칸 하나의 줄. 여러 날 항목은 같은 주 안에서 같은 줄에 이어 그린다(빈 줄은 null 로 자리만 둔다). */
export type DaySlot = {
  readonly item: CalendarItem;
  /** 이 주에서 막대가 시작하는 칸(제목을 여기에만 쓴다). */
  readonly head: boolean;
  /** 이 주에서 막대가 끝나는 칸. */
  readonly tail: boolean;
} | null;

/**
 * 42칸(6주)마다 줄 목록을 만든다. 여러 날 항목을 먼저 주 단위로 줄에 배정하고(일찍 시작, 긴 것 먼저),
 * 하루짜리 항목은 그 아래에 그날 순서대로 붙인다.
 */
export function daySlots(
  items: readonly CalendarItem[],
  days: readonly string[],
): Map<string, DaySlot[]> {
  const result = new Map<string, DaySlot[]>();
  for (let week = 0; week < days.length; week += 7) {
    const weekDays = days.slice(week, week + 7);
    const first = weekDays[0];
    const last = weekDays[weekDays.length - 1];
    const multi = items
      .filter(
        (item) =>
          item.startDate < item.endDate &&
          item.startDate <= last &&
          item.endDate >= first,
      )
      .sort(
        (a, b) =>
          a.startDate.localeCompare(b.startDate) ||
          b.endDate.localeCompare(a.endDate) ||
          a.id.localeCompare(b.id),
      );
    // 줄마다 마지막으로 쓴 날. 다음 막대는 그날 뒤에 시작해야 같은 줄에 들어간다.
    const laneEnds: string[] = [];
    const lanes = new Map<CalendarItem, number>();
    for (const item of multi) {
      const start = item.startDate < first ? first : item.startDate;
      let lane = laneEnds.findIndex((end) => end < start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = item.endDate > last ? last : item.endDate;
      lanes.set(item, lane);
    }
    for (const day of weekDays) {
      const slots: DaySlot[] = [];
      for (const [item, lane] of lanes) {
        if (item.startDate > day || item.endDate < day) continue;
        slots[lane] = {
          item,
          head: day === first || day === item.startDate,
          tail: day === last || day === item.endDate,
        };
      }
      const filled = Array.from(slots, (slot) => slot ?? null);
      const single = itemsOn(items, day).filter(
        (item) => item.startDate === item.endDate,
      );
      result.set(day, [
        ...filled,
        ...single.map((item) => ({ item, head: true, tail: true })),
      ]);
    }
  }
  return result;
}
