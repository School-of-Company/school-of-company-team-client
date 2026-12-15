import assert from "node:assert/strict";
import { test } from "node:test";
import type { ReviewPullRequest } from "@/entities/inbox";
import { byRepository, parseTab, repositoryOptions } from "./tabs";

const pr = (repositoryId: number, name: string, number: number) =>
  ({ repositoryId, repositoryFullName: name, number }) as ReviewPullRequest;
const items = [
  pr(2, "acme/web", 1),
  pr(1, "acme/api", 2),
  pr(2, "acme/web", 3),
];

test("탭은 모르는 값이면 나에게 온 리뷰", () => {
  assert.equal(parseTab("team"), "team");
  assert.equal(parseTab("x"), "requested");
  assert.equal(parseTab(null), "requested");
});

test("저장소 선택지는 겹치지 않게 이름순, 고른 값은 남긴다", () => {
  assert.deepEqual(repositoryOptions(items, ""), [
    { value: "1", label: "acme/api" },
    { value: "2", label: "acme/web" },
  ]);
  assert.deepEqual(repositoryOptions([], "9"), [
    { value: "9", label: "찾을 수 없는 저장소" },
  ]);
});

test("저장소로 거르면 서버 순서를 지킨다", () => {
  assert.deepEqual(
    byRepository(items, "2").map((item) => item.number),
    [1, 3],
  );
  assert.equal(byRepository(items, "").length, 3);
});
