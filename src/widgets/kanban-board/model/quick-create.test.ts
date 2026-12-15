import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultPlace, placeProjectId } from "./quick-create";

test("프로젝트 화면은 그 프로젝트, 팀 공용 보드는 팀 공용, 나머지는 개인 업무", () => {
  assert.equal(defaultPlace("/projects/p1"), "project:p1");
  assert.equal(defaultPlace("/projects/p%2F1/sprints/s1"), "project:p/1");
  assert.equal(defaultPlace("/team"), "TEAM");
  assert.equal(defaultPlace("/teams"), "PERSONAL");
  assert.equal(defaultPlace("/projects"), "PERSONAL");
  assert.equal(defaultPlace("/"), "PERSONAL");
  assert.equal(defaultPlace("/tasks/t1"), "PERSONAL");
});

test("위치에서 프로젝트 id 를 꺼낸다", () => {
  assert.equal(placeProjectId("project:p1"), "p1");
  assert.equal(placeProjectId("TEAM"), null);
  assert.equal(placeProjectId("PERSONAL"), null);
});
