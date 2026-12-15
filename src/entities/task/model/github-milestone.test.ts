import assert from "node:assert/strict";
import { test } from "node:test";
import { githubMilestoneName } from "./github-milestone";

test("GitHub 마일스톤 이름은 문자열과 객체 모두에서 읽고 없으면 null 이다", () => {
  assert.equal(githubMilestoneName("v1.0"), "v1.0");
  assert.equal(githubMilestoneName({ title: "v2" }), "v2");
  assert.equal(githubMilestoneName({ name: "v3" }), "v3");
  assert.equal(githubMilestoneName(undefined), null);
  assert.equal(githubMilestoneName(null), null);
  assert.equal(githubMilestoneName({ title: "  " }), null);
});
