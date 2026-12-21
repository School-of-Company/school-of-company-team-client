import assert from "node:assert/strict";
import { mock, test } from "bun:test";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup as markup } from "react-dom/server";

let pathname = "/projects/project";
mock.module("next/navigation", () => ({ usePathname: () => pathname }));
const { ProjectNav } = await import("./ProjectNav.tsx");
// 분류함 탭이 개수를 조회한다. 정적 렌더에서는 조회하지 않고 대기 상태로 그린다.
const render = (element, client = new QueryClient()) =>
  markup(createElement(QueryClientProvider, { client }, element));
const project = {
  id: "project",
  key: "PR",
  name: "Project",
  description: null,
  visibility: "TEAM",
  archived: false,
  pmUserId: "pm",
  stage: "DEVELOPMENT",
  kind: "INTERNAL",
  workflow: "SPRINT",
  createdAt: "2026-11-18",
  members: [{ userId: "member", name: "Member", pm: false }],
  parts: [],
};

for (const [id, role, settingsVisible] of [
  ["reader", "MEMBER", false],
  ["member", "MEMBER", false],
  ["pm", "MEMBER", true],
  ["head", "LEAD", true],
]) {
  test(`project navigation settings visibility for ${id}`, () => {
    const html = render(
      createElement(ProjectNav, { project, user: { id, role } }),
    );
    assert.equal(
      html.includes('href="/projects/project/settings"'),
      settingsVisible,
    );
    assert.match(html, /href="\/projects\/project"/);
    // Sprint 는 조회 권한이 있으면 모두에게 보인다(관리 동작만 PM, 헤드 어드민).
    assert.match(html, /href="\/projects\/project\/sprints"/);
    // 링크도 조회 권한이 있으면 모두에게 보인다(쓰기는 카드의 canEdit·canDelete).
    assert.match(html, /href="\/projects\/project\/links"/);
    // 분류함은 업무를 고칠 수 있는 사람(참여자, PM, 헤드 어드민)에게만 보인다.
    assert.equal(
      html.includes('href="/projects/project/triage"'),
      id !== "reader",
    );
    // 없어진 탭(문서, 마일스톤, 달력, 요구사항)은 그리지 않는다.
    for (const gone of ["docs", "milestones", "calendar", "requirements"])
      assert.doesNotMatch(html, new RegExp(`/projects/project/${gone}"`));
  });
}

test("sprint detail keeps the Sprint tab current", () => {
  pathname = "/projects/project/sprints/01SPRINT";
  const html = render(
    createElement(ProjectNav, {
      project,
      user: { id: "member", role: "MEMBER" },
    }),
  );
  const anchors = html.match(/<a\b[^>]*>/g) ?? [];
  const current = anchors.filter((anchor) =>
    anchor.includes('aria-current="page"'),
  );
  assert.equal(current.length, 1);
  assert.match(current[0], /href="\/projects\/project\/sprints"/);
});

test("kanban projects still show the Sprint tab", () => {
  pathname = "/projects/project";
  const html = render(
    createElement(ProjectNav, {
      project: { ...project, workflow: "KANBAN" },
      user: { id: "member", role: "MEMBER" },
    }),
  );
  assert.match(html, /href="\/projects\/project\/sprints"/);
});

test("project settings route identifies its current destination", () => {
  pathname = "/projects/project/settings";
  const html = render(
    createElement(ProjectNav, { project, user: { id: "pm", role: "MEMBER" } }),
  );
  const anchors = html.match(/<a\b[^>]*>/g) ?? [];
  assert.equal(
    anchors
      .find((anchor) => anchor.includes('href="/projects/project/settings"'))
      ?.includes('aria-current="page"'),
    true,
  );
  assert.equal(
    anchors
      .find((anchor) => anchor.includes('href="/projects/project"'))
      ?.includes("aria-current"),
    false,
  );
});

// 403 이면 숨기는 판정은 entities/triage 의 triageVisible 테스트가 본다.
test("triage tab shows the count", () => {
  pathname = "/projects/project";
  const user = { id: "member", role: "MEMBER" };
  const counted = new QueryClient();
  counted.setQueryData(["projects", "project", "triage", "count"], 3);
  assert.match(
    render(createElement(ProjectNav, { project, user }), counted),
    /분류함<span[^>]*><span class="sr-only">분류할 업무 <\/span>3<\/span>/,
  );
});

test("archived projects hide the triage tab", () => {
  const html = render(
    createElement(ProjectNav, {
      project: { ...project, archived: true },
      user: { id: "pm", role: "MEMBER" },
    }),
  );
  assert.doesNotMatch(html, /\/projects\/project\/triage"/);
});
