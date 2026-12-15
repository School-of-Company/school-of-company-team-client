import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSection, sectionPath, sectionSegment } from "./sections";

test("경로 조각이 예전 ?tab= 보다 먼저다", () => {
  assert.equal(resolveSection("members", "notifications"), "members");
  assert.equal(resolveSection(undefined, "notifications"), "notifications");
  assert.equal(resolveSection(undefined, null), "general");
});

test("모르는 값과 없어진 섹션은 기본 정보다", () => {
  assert.equal(resolveSection("nope", null), "general");
  for (const gone of ["buckets", "automation", "intake"])
    assert.equal(resolveSection(gone, null), "general");
});

test("섹션 주소를 만들고 읽는다", () => {
  assert.equal(
    sectionPath("/projects/p/settings", "general"),
    "/projects/p/settings",
  );
  assert.equal(
    sectionPath("/projects/p/settings", "members"),
    "/projects/p/settings/members",
  );
  assert.equal(sectionSegment("/projects/p/settings/members"), "members");
  assert.equal(sectionSegment("/projects/p/settings"), undefined);
});
