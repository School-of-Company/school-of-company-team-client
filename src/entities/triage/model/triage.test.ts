import assert from "node:assert/strict";
import { test } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import {
  triageVisible,
  withTriageTaskRestored,
  withoutTriageTask,
} from "./triage";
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

const ids = (snapshot: { list: TriagePage | undefined }) =>
  snapshot.list?.items.map((row) => row.task.id);

test("a failed action restores only its own row at its old place", () => {
  const before = { list, count: 3 };
  // a 와 b 를 잇달아 정리했고 a 만 실패했다.
  const afterA = withoutTriageTask(before, "a");
  const afterB = withoutTriageTask(afterA, "b");
  const restored = withTriageTaskRestored(afterB, before, "a");
  assert.deepEqual(ids(restored), ["a", "c"]);
  assert.equal(restored.list?.total, 2);
  assert.equal(restored.count, 2);
});

test("a restored row goes before the first row that followed it", () => {
  const before = { list, count: 3 };
  const afterB = withoutTriageTask(before, "b");
  assert.deepEqual(ids(withTriageTaskRestored(afterB, before, "b")), [
    "a",
    "b",
    "c",
  ]);
  // 뒤따르던 줄이 모두 빠졌으면 맨 끝에 넣는다.
  const afterBC = withoutTriageTask(afterB, "c");
  assert.deepEqual(ids(withTriageTaskRestored(afterBC, before, "b")), [
    "a",
    "b",
  ]);
});

test("restoring a row that is already back changes nothing", () => {
  const current = { list, count: 3 };
  assert.equal(withTriageTaskRestored(current, current, "a"), current);
});
