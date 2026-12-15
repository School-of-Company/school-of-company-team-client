import assert from "node:assert/strict";
import { test } from "node:test";
import type { CalendarItem } from "./types";
import { daySlots, itemsOn, monthGrid, shiftMonth } from "./month";

const item = (over: Partial<CalendarItem>): CalendarItem => ({
  kind: "EVENT",
  id: "E",
  title: "회의",
  startDate: "2026-11-10",
  endDate: "2026-11-10",
  startTime: null,
  endTime: null,
  projectId: null,
  projectKey: null,
  taskKey: null,
  status: null,
  description: null,
  createdBy: null,
  canEdit: false,
  ...over,
});

test("month grid starts on the Sunday of the first week and is always 6 weeks", () => {
  const grid = monthGrid("2026-11"); // 2026-11-01 은 일요일
  assert.equal(grid.length, 42);
  assert.equal(grid[0], "2026-11-01");
  const march = monthGrid("2026-03"); // 2026-03-01 은 일요일, 2027-01-01 은 금요일
  assert.equal(march[0], "2026-03-01");
  assert.equal(monthGrid("2027-01")[0], "2026-12-27");
});

test("shiftMonth crosses years", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
});

test("itemsOn keeps items spanning the day, all-day first then by time", () => {
  const items = [
    item({ id: "late", startTime: "15:00:00", endTime: "16:00:00" }),
    item({ id: "early", startTime: "09:00:00", endTime: "10:00:00" }),
    item({
      id: "span",
      kind: "SPRINT",
      startDate: "2026-11-01",
      endDate: "2026-11-14",
    }),
    item({ id: "other", startDate: "2026-11-11", endDate: "2026-11-11" }),
  ];
  assert.deepEqual(
    itemsOn(items, "2026-11-10").map((it) => it.id),
    ["span", "early", "late"],
  );
});

test("여러 날 항목은 주 안에서 같은 줄을 쓰고 제목 칸은 주의 첫 칸뿐이다", () => {
  const days = monthGrid("2026-12"); // 11월 29일(일)부터
  const sprint = item({
    kind: "SPRINT",
    id: "S",
    startDate: "2026-11-30",
    endDate: "2026-12-08",
  });
  const event = item({
    id: "E2",
    startDate: "2026-12-01",
    endDate: "2026-12-02",
  });
  const single = item({
    id: "E3",
    startDate: "2026-12-01",
    endDate: "2026-12-01",
  });
  const slots = daySlots([single, event, sprint], days);
  const dec1 = slots.get("2026-12-01") ?? [];
  assert.equal(dec1[0]?.item.id, "S");
  assert.equal(dec1[0]?.head, false);
  assert.equal(dec1[1]?.item.id, "E2");
  assert.equal(dec1[1]?.head, true);
  assert.equal(dec1[2]?.item.id, "E3");
  // 다음 주 첫 칸(일요일)에서 막대가 다시 시작해 제목을 쓴다.
  const dec6 = slots.get("2026-12-06") ?? [];
  assert.equal(dec6[0]?.item.id, "S");
  assert.equal(dec6[0]?.head, true);
  assert.equal(slots.get("2026-12-08")?.[0]?.tail, true);
  // E2 가 끝난 뒤 그 줄은 비어 있어도 스프린트 줄은 첫 줄 그대로다.
  const dec3 = slots.get("2026-12-03") ?? [];
  assert.equal(dec3.length, 1);
  assert.equal(dec3[0]?.item.id, "S");
});

test("줄이 비면 다음 막대가 그 줄을 다시 쓰고 빈 줄은 자리만 남긴다", () => {
  const days = monthGrid("2026-12");
  const a = item({ id: "A", startDate: "2026-12-06", endDate: "2026-12-07" });
  const b = item({ id: "B", startDate: "2026-12-06", endDate: "2026-12-11" });
  const c = item({ id: "C", startDate: "2026-12-09", endDate: "2026-12-10" });
  const slots = daySlots([a, b, c], days);
  assert.deepEqual(
    (slots.get("2026-12-09") ?? []).map((slot) => slot?.item.id ?? null),
    ["B", "C"],
  );
  assert.deepEqual(
    (slots.get("2026-12-07") ?? []).map((slot) => slot?.item.id ?? null),
    ["B", "A"],
  );
});
