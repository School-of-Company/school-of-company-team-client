import assert from "node:assert/strict";
import { test } from "node:test";
import { isTypingTarget, resolveShortcut, SEQUENCE_MS } from "./shortcuts";

const element = (tagName: string, extra: Record<string, unknown> = {}) =>
  ({ tagName, closest: () => null, ...extra }) as unknown as EventTarget;
const press = (
  key: string,
  target: EventTarget | null = element("BODY"),
  extra = {},
) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  target,
  ...extra,
});

test("C 는 새 업무, ? 는 단축키 보기", () => {
  assert.deepEqual(resolveShortcut(press("c"), null, 0).action, {
    type: "create",
  });
  assert.deepEqual(resolveShortcut(press("C"), null, 0).action, {
    type: "create",
  });
  assert.deepEqual(resolveShortcut(press("?"), null, 0).action, {
    type: "help",
  });
});

test("G 다음 I, R 은 1초 안에만 이동한다", () => {
  const first = resolveShortcut(press("g"), null, 1000);
  assert.equal(first.action, null);
  assert.equal(first.pendingG, 1000);
  assert.deepEqual(resolveShortcut(press("i"), 1000, 1500).action, {
    type: "go",
    href: "/",
  });
  assert.deepEqual(resolveShortcut(press("r"), 1000, 1500).action, {
    type: "go",
    href: "/reviews",
  });
  assert.equal(
    resolveShortcut(press("i"), 1000, 1000 + SEQUENCE_MS + 1).action,
    null,
  );
  assert.equal(resolveShortcut(press("r"), null, 0).action, null);
});

test("입력 중, 편집 영역, 화이트보드 안, 조합 중, 수정 키, 막힘이면 무시한다", () => {
  for (const tag of ["INPUT", "TEXTAREA", "SELECT"])
    assert.equal(
      resolveShortcut(press("c", element(tag)), null, 0).action,
      null,
      tag,
    );
  assert.equal(
    resolveShortcut(
      press("c", element("DIV", { isContentEditable: true })),
      null,
      0,
    ).action,
    null,
  );
  const inBoard = element("CANVAS", {
    closest: (selector: string) => selector.includes(".excalidraw"),
  });
  assert.equal(resolveShortcut(press("c", inBoard), null, 0).action, null);
  assert.equal(
    resolveShortcut(press("c", undefined, { isComposing: true }), null, 0)
      .action,
    null,
  );
  assert.equal(
    resolveShortcut(press("c", undefined, { metaKey: true }), null, 0).action,
    null,
  );
  assert.equal(
    resolveShortcut(press("c", undefined, { ctrlKey: true }), null, 0).action,
    null,
  );
  assert.equal(
    resolveShortcut(press("c", undefined, { repeat: true }), null, 0).action,
    null,
  );
  assert.equal(resolveShortcut(press("c"), null, 0, true).action, null);
  // 입력란에서 g 를 눌러도 순서를 시작하지 않는다
  assert.equal(
    resolveShortcut(press("g", element("INPUT")), null, 5).pendingG,
    null,
  );
});

test("isTypingTarget 은 대상이 없으면 false", () => {
  assert.equal(isTypingTarget(null), false);
  assert.equal(isTypingTarget(element("BUTTON")), false);
});
