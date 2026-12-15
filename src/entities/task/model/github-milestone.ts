/** 서버는 제목 문자열이나 `{ title }` 객체로 보낼 수 있다. */
export type GithubMilestone =
  string | { readonly title?: string | null; readonly name?: string | null };

/** 이름이 없으면 null 이라 화면은 아무것도 그리지 않는다. */
export function githubMilestoneName(
  milestone: GithubMilestone | null | undefined,
): string | null {
  const name =
    typeof milestone === "string"
      ? milestone
      : (milestone?.title ?? milestone?.name);
  return name?.trim() || null;
}
