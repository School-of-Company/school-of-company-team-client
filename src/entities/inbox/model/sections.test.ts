import assert from "node:assert/strict";
import { test } from "node:test";
import {
  inboxNewCount,
  markedRead,
  snoozeDates,
  unreadKeys,
  visibleSections,
  withSnooze,
} from "./sections";
import type { Inbox, InboxItem, InboxSectionKind } from "./types";

const item = (
  key: string,
  section: InboxSectionKind,
  isNew = true,
): InboxItem => ({
  key,
  section,
  reasons: [],
  at: "2026-12-14T09:00:00+09:00",
  isNew,
  readAt: null,
  pullRequest: null,
  task: null,
  comments: null,
});

const section = (kind: InboxSectionKind, items: InboxItem[]) => ({
  kind,
  count: items.length,
  newCount: items.filter((entry) => entry.isNew).length,
  items,
});

const inbox: Inbox = {
  generatedAt: "2026-12-15T10:00:00+09:00",
  snoozedCount: 0,
  sections: [
    section("REVIEW_REQUESTED", [item("review:1:2", "REVIEW_REQUESTED")]),
    section("MY_PULL_REQUESTS", []),
    section("TASK_ATTENTION", [
      item("attention:a", "TASK_ATTENTION"),
      item("attention:b", "TASK_ATTENTION", false),
    ]),
    section("IN_PROGRESS", []),
    section("COMMENTS", [item("comments:a", "COMMENTS")]),
    {
      kind: "FUTURE" as InboxSectionKind,
      count: 1,
      newCount: 1,
      items: [item("x:1", "ASSIGNED")],
    },
    section("ASSIGNED", []),
  ],
};

test("섹션은 서버 순서 그대로, 빈 섹션과 모르는 섹션은 빼고 이름을 붙인다", () => {
  assert.deepEqual(
    visibleSections(inbox).map((entry) => [
      entry.kind,
      entry.label,
      entry.count,
    ]),
    [
      ["REVIEW_REQUESTED", "리뷰할 PR", 1],
      ["TASK_ATTENTION", "확인이 필요한 업무", 2],
      ["COMMENTS", "새 댓글", 1],
    ],
  );
  assert.deepEqual(visibleSections(undefined), []);
});

test("사이드바 배지는 아는 섹션의 newCount 합이다", () => {
  assert.equal(inboxNewCount(inbox), 3);
  assert.equal(inboxNewCount(undefined), 0);
});

test("모두 읽음은 그 섹션의 새 항목 키만 보낸다", () => {
  assert.deepEqual(unreadKeys(inbox.sections[2]!), ["attention:a"]);
});

test("읽으면 new 가 꺼지고, 새 댓글과 새로 맡은 업무는 사라진다", () => {
  const next = markedRead(inbox, ["review:1:2", "comments:a"]);
  const review = next.sections[0]!;
  assert.equal(review.items[0]!.isNew, false);
  assert.equal(review.newCount, 0);
  assert.equal(review.count, 1);
  const comments = next.sections[4]!;
  assert.equal(comments.items.length, 0);
  assert.equal(comments.count, 0);
});

test("기본 조회에서 미루면 항목이 빠지고 미룬 수가 는다", () => {
  const next = withSnooze(inbox, "attention:a", "2026-12-21", false);
  assert.deepEqual(
    next.sections[2]!.items.map((entry) => entry.key),
    ["attention:b"],
  );
  assert.equal(next.sections[2]!.newCount, 0);
  assert.equal(next.snoozedCount, 1);
  assert.equal(withSnooze(inbox, "none", "2026-12-21", false).snoozedCount, 0);
});

test("미룬 항목을 싣는 조회는 제자리에 날짜를 달고, 개수에서는 뺀다. 풀면 되돌린다", () => {
  const snoozed = withSnooze(inbox, "attention:a", "2026-12-21", true);
  const attention = snoozed.sections[2]!;
  assert.deepEqual(
    attention.items.map((entry) => [entry.key, entry.snoozedUntil ?? null]),
    [
      ["attention:a", "2026-12-21"],
      ["attention:b", null],
    ],
  );
  assert.equal(attention.count, 1);
  assert.equal(attention.newCount, 0);
  assert.equal(snoozed.snoozedCount, 1);
  // 읽음도 미룬 항목을 개수에 넣지 않는다.
  assert.equal(markedRead(snoozed, ["attention:b"]).sections[2]!.count, 1);
  const back = withSnooze(snoozed, "attention:a", null, true);
  assert.equal(back.sections[2]!.items[0]!.snoozedUntil, null);
  assert.equal(back.sections[2]!.count, 2);
  assert.equal(back.sections[2]!.newCount, 1);
  assert.equal(back.snoozedCount, 0);
  // 미루지 않은 항목을 풀어도 미룬 수는 그대로다.
  assert.equal(withSnooze(inbox, "attention:b", null, true).snoozedCount, 0);
});

test("미루기 날짜는 KST 기준 내일, 다음 주 월요일, 내일~90일", () => {
  // 2026-12-15(화) 23:30 KST = 14:30 UTC
  assert.deepEqual(snoozeDates(Date.parse("2026-12-15T14:30:00Z")), {
    tomorrow: "2026-12-16",
    nextMonday: "2026-12-21",
    min: "2026-12-16",
    max: "2027-03-15",
  });
  // 2026-12-14(월) 15:00 UTC = 12-15(화) 00:00 KST → 화요일 기준
  assert.equal(
    snoozeDates(Date.parse("2026-12-14T15:00:00Z")).nextMonday,
    "2026-12-21",
  );
  // 월요일이면 다음 주 월요일은 7일 뒤
  assert.equal(
    snoozeDates(Date.parse("2026-12-14T01:00:00Z")).nextMonday,
    "2026-12-21",
  );
  // 일요일이면 내일이 다음 주 월요일
  assert.equal(
    snoozeDates(Date.parse("2026-12-20T01:00:00Z")).nextMonday,
    "2026-12-21",
  );
});
