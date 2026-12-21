import assert from "node:assert/strict";
import { test } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { triageVisible, withoutTriageTask } from "./triage";
import type { TriageItem, TriagePage } from "./types";

const item = (id: string) =>
  ({
    task: { id, title: id },
    source: "MANUAL",
    createdAt: "2026-12-20T10:00:00+09:00",
    pullRequests: [],
  }) as unknown as TriageItem;

const list: TriagePage = {
  total: 3,
  page: 0,
  size: 100,
  items: [item("a"), item("b"), item("c")],
};

test("removing a task drops its row and lowers the list total and tab count", () => {
  const next = withoutTriageTask({ list, count: 3 }, "b");
  assert.deepEqual(
    next.list?.items.map((row) => row.task.id),
    ["a", "c"],
  );
  assert.equal(next.list?.total, 2);
  assert.equal(next.count, 2);
  // 되돌리기는 앞 스냅숏을 그대로 쓴다: 원본은 바뀌지 않는다.
  assert.equal(list.items.length, 3);
  assert.equal(list.total, 3);
});

test("a task that is not in the list changes nothing", () => {
  const snapshot = { list, count: 3 };
  assert.equal(withoutTriageTask(snapshot, "z"), snapshot);
  const empty = { list: undefined, count: 5 };
  assert.equal(withoutTriageTask(empty, "a"), empty);
});

test("the count never goes below zero and an unloaded count stays unloaded", () => {
  assert.equal(withoutTriageTask({ list, count: 0 }, "a").count, 0);
  assert.equal(
    withoutTriageTask({ list, count: undefined }, "a").count,
    undefined,
  );
});

const rejected = (status: number) =>
  new AxiosError("x", String(status), undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { code: "PROJECT_FORBIDDEN", message: "x" },
  });

test("the triage tab shows only to people who can edit tasks in the project", () => {
  assert.equal(triageVisible(false, null), false);
  assert.equal(triageVisible(true, null), true);
});

test("the triage tab hides when the server refuses the count", () => {
  assert.equal(triageVisible(true, rejected(403)), false);
  assert.equal(triageVisible(true, rejected(404)), false);
  // 일시 오류는 권한 문제가 아니라 탭을 남긴다.
  assert.equal(triageVisible(true, rejected(500)), true);
});
