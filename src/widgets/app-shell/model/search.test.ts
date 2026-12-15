import assert from "node:assert/strict";
import { test } from "node:test";
import {
  availableTypes,
  isSearchShortcut,
  itemHref,
  itemMeta,
  moveActive,
  visibleGroups,
  type SearchItem,
  type SearchResponse,
} from "./search";

const task: SearchItem = {
  type: "TASK",
  id: "T142",
  title: "로그인 리다이렉트 수정",
  key: "HUB-142",
  status: "IN_PROGRESS",
  context: "HUB",
  projectId: "P1",
  updatedAt: "2026-11-19T09:40:00+09:00",
};
const response: SearchResponse = {
  query: "로그인",
  groups: [
    { type: "TASK", hasMore: true, items: [task] },
    {
      type: "DOCUMENT",
      hasMore: false,
      items: [{ ...task, type: "DOCUMENT" }],
    },
    {
      type: "WHITEBOARD",
      hasMore: false,
      items: [{ ...task, type: "WHITEBOARD", id: "W1" }],
    },
    { type: "SPRINT", hasMore: false, items: [] },
  ],
  unavailableTypes: ["SPRINT"],
};

test("only non-empty groups of types the screen can open are shown, in server order", () => {
  // 없어진 문서 묶음은 서버가 보내도 뺀다.
  assert.deepEqual(
    visibleGroups(response).map((group) => group.type),
    ["TASK", "WHITEBOARD"],
  );
  assert.deepEqual(
    visibleGroups(response, "WHITEBOARD").map((group) => group.type),
    ["WHITEBOARD"],
  );
  assert.deepEqual(visibleGroups(undefined), []);
});

test("types the server cannot search yet are left out of the filter without notice", () => {
  assert.deepEqual(availableTypes(response), ["TASK", "WHITEBOARD"]);
  assert.deepEqual(availableTypes(undefined), ["TASK", "SPRINT", "WHITEBOARD"]);
});

test("results link to their own screens", () => {
  assert.equal(itemHref(task), "/tasks/T142");
  assert.equal(
    itemHref({ ...task, type: "SPRINT", id: "S1" }),
    "/projects/P1/sprints/S1",
  );
  assert.equal(itemHref({ ...task, type: "DOCUMENT", id: "D1" }), null);
  assert.equal(
    itemHref({ ...task, type: "WHITEBOARD", id: "W1" }),
    "/whiteboards/W1",
  );
});

test("meta shows readable status and scope", () => {
  assert.deepEqual(itemMeta(task), ["진행 중", "HUB"]);
  assert.deepEqual(
    itemMeta({ ...task, key: null, context: "PERSONAL", projectId: null }),
    ["진행 중", "개인"],
  );
  assert.deepEqual(
    itemMeta({ ...task, type: "SPRINT", status: "ACTIVE", context: "HUB" }),
    ["진행 중", "HUB"],
  );
  assert.deepEqual(
    itemMeta({ ...task, type: "WHITEBOARD", status: null, context: "TEAM" }),
    ["팀 공용"],
  );
});

test("arrow keys move through all results and wrap", () => {
  assert.equal(moveActive(0, 1, 3), 1);
  assert.equal(moveActive(2, 1, 3), 0);
  assert.equal(moveActive(0, -1, 3), 2);
  assert.equal(moveActive(-1, -1, 3), 2);
  assert.equal(moveActive(0, 1, 0), -1);
});

test("Cmd+K and Ctrl+K open search; other combinations and IME composition do not", () => {
  const key = {
    key: "k",
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
  };
  assert.ok(isSearchShortcut({ ...key, metaKey: true }));
  assert.ok(isSearchShortcut({ ...key, ctrlKey: true, key: "K" }));
  assert.ok(!isSearchShortcut(key));
  assert.ok(!isSearchShortcut({ ...key, ctrlKey: true, shiftKey: true }));
  assert.ok(!isSearchShortcut({ ...key, metaKey: true, isComposing: true }));
});
