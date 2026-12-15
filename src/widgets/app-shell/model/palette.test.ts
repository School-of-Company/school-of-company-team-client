import assert from "node:assert/strict";
import { test } from "node:test";
import { paletteCommands } from "./palette";

const projects = [
  { id: "p1", key: "HUB", name: "허브" },
  { id: "p2", key: "WEB", name: "웹사이트" },
];

test("빈 입력이면 새 업무와 모든 페이지를 사이드바 순서로", () => {
  const commands = paletteCommands("  ", projects);
  assert.equal(commands[0]?.id, "create");
  assert.deepEqual(
    commands.slice(1, 4).map((command) => command.label),
    ["내 할 일", "리뷰", "내 업무"],
  );
  assert.ok(commands.every((command) => command.group !== "프로젝트"));
});

test("검색어는 페이지 이름, 프로젝트 이름과 키를 대소문자 없이 찾는다", () => {
  assert.deepEqual(
    paletteCommands("리뷰", projects).map((command) => command.id),
    ["page:/reviews"],
  );
  assert.deepEqual(
    paletteCommands("hub", projects).map((command) => [
      command.id,
      command.href,
    ]),
    [["project:p1", "/projects/p1"]],
  );
  assert.deepEqual(
    paletteCommands("웹", projects).map((command) => command.id),
    ["project:p2"],
  );
  assert.equal(paletteCommands("새 업무", projects)[0]?.id, "create");
  assert.deepEqual(paletteCommands("없는말", projects), []);
});
