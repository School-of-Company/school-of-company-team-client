import { expect, test, type Page } from "@playwright/test";
import { apiGet, apiUrl, readSeed, signIn, type Tokens } from "./support";

// ⌘K 통합 검색을 실제 API로 확인한다.
// SHOTS 디렉터리가 있으면 라이트·다크 × 1440·390 스크린샷을 남긴다(증거용).
const seed = readSeed();
const shots = process.env.E2E_SHOTS;
const title = `로그인 리다이렉트 수정 ${seed.run}`;
const personalTitle = `개인 메모 로그인 ${seed.run}`;

async function call<T>(
  path: string,
  tokens: Tokens,
  method: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${tokens.accessToken}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error(
      `${method} ${path} → ${response.status} ${await response.text()}`,
    );
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

async function capture(page: Page, name: string, fullPage = false) {
  if (!shots) return;
  for (const theme of ["light", "dark"] as const) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);
    // 색 전환(120~200ms) 중간에 찍히지 않게 기다린다.
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${shots}/${name}-${theme}.png`, fullPage });
  }
}

test.describe.configure({ mode: "serial", timeout: 180_000 });

let taskId = "";
let sprintId = "";
const sprintName = `로그인 개선 스프린트 ${seed.run}`;

test.beforeAll(async () => {
  const task = await call<{ id: string }>("/api/v1/tasks", seed.admin, "POST", {
    scope: "PROJECT",
    projectId: seed.project.id,
    title,
    assigneeIds: [seed.member.id],
    type: "DEV",
    priority: "P0",
    status: "IN_PROGRESS",
  });
  taskId = task.id;
  const sprint = await call<{ id: string }>(
    `/api/v1/projects/${seed.project.id}/sprints`,
    seed.admin,
    "POST",
    {
      name: sprintName,
      goal: null,
      startDate: "2026-11-23",
      endDate: "2026-12-04",
    },
  );
  sprintId = sprint.id;
  await call("/api/v1/tasks", seed.member.tokens, "POST", {
    scope: "PERSONAL",
    title: personalTitle,
    assigneeIds: [seed.member.id],
    type: "TASK",
    priority: "P2",
    status: "PLANNED",
  });
});

test("⌘K로 검색하고 키보드로 결과를 연다", async ({ page }) => {
  await signIn(page, seed.admin);
  await page.goto("/me");
  await expect(
    page.getByRole("button", { name: /검색/ }).first(),
  ).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "검색" });
  await expect(palette).toBeVisible();
  await capture(page, "search-idle-1440");
  await palette.getByRole("combobox", { name: "검색어" }).fill(title);
  const results = palette.getByRole("listbox", { name: "검색 결과" });
  await expect(results.getByRole("group", { name: "업무" })).toBeVisible();
  await expect(results.getByRole("option").first()).toContainText(title);
  await capture(page, "search-results-1440");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/tasks/${taskId}$`));
  await expect(palette).toBeHidden();

  // 모바일: 상단 검색 버튼으로 연다.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "검색", exact: true }).click();
  await palette
    .getByRole("combobox", { name: "검색어" })
    .fill(`수정 ${seed.run}`);
  await expect(results.getByRole("option").first()).toBeVisible();
  await capture(page, "search-results-390");
});

test("스프린트 결과는 스프린트 상세로 연다", async ({ page }) => {
  await signIn(page, seed.admin);
  await page.goto("/me");
  await expect(
    page.getByRole("button", { name: /검색/ }).first(),
  ).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "검색" });
  await palette.getByRole("combobox", { name: "검색어" }).fill(sprintName);
  const group = palette.getByRole("group", { name: "스프린트" });
  await expect(group.getByRole("option").first()).toContainText(sprintName);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(
    new RegExp(`/projects/${seed.project.id}/sprints/${sprintId}$`),
  );
  // Sprint 상세: 제목선은 프로젝트 이름, Sprint 이름은 그 아래 머리글.
  await expect(page.getByText(sprintName, { exact: true })).toBeVisible();
});

test("남의 개인 업무와 참여하지 않은 프로젝트 업무는 검색되지 않는다", async ({
  page,
}) => {
  await signIn(page, seed.admin);
  await page.goto("/me");
  await expect(
    page.getByRole("button", { name: /검색/ }).first(),
  ).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "검색" });
  await palette.getByRole("combobox", { name: "검색어" }).fill(personalTitle);
  await expect(palette.getByText("검색 결과가 없어요")).toBeVisible();
  await capture(page, "search-empty-1440");

  type Search = { groups: { type: string; items: { title: string }[] }[] };
  const q = encodeURIComponent(personalTitle);
  const mine = await apiGet<Search>(
    `/api/v1/search?q=${q}`,
    seed.member.tokens,
  );
  expect(
    mine.groups.flatMap((group) => group.items).map((item) => item.title),
  ).toContain(personalTitle);
  const outsider = await apiGet<Search>(
    `/api/v1/search?q=${encodeURIComponent(title)}`,
    seed.outsider.tokens,
  );
  expect(outsider.groups.flatMap((group) => group.items)).toHaveLength(0);
});

test("전체 결과 화면과 검색 실패 상태", async ({ page }) => {
  await signIn(page, seed.admin);
  await page.goto(`/search?q=${encodeURIComponent(`수정 ${seed.run}`)}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "검색" }),
  ).toBeVisible();
  const types = page.getByRole("navigation", { name: "결과 유형" });
  await expect(types.getByRole("link", { name: "업무" })).toBeVisible();
  // 문서, 장애, 서비스 묶음은 없어졌다.
  await expect(types.getByRole("link", { name: "문서" })).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: new RegExp(title) }),
  ).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await capture(page, `search-page-${width}`);
  }
  // 실패 상태: 네트워크 차단으로 재현(가짜 응답 아님).
  await page.route("**/api/v1/search**", (route) => route.abort());
  await page.goto(`/search?q=${encodeURIComponent(`없는검색어${seed.run}`)}`);
  await expect(
    page.getByRole("alert").filter({ hasText: "검색하지 못했어요" }),
  ).toContainText("서버에 연결할 수 없어요");
  await capture(page, "search-error-390");
});
