import type { ReviewPullRequest } from "@/entities/inbox";

export type ReviewTab = "requested" | "mine" | "team";

export const reviewTabs: readonly { value: ReviewTab; label: string }[] = [
  { value: "requested", label: "나에게 온 리뷰" },
  { value: "mine", label: "내 PR" },
  { value: "team", label: "팀 전체" },
];

export const parseTab = (value: string | null | undefined): ReviewTab =>
  reviewTabs.find((tab) => tab.value === value)?.value ?? "requested";

/** 저장소 필터 선택지: 목록에 나온 저장소를 이름순으로. 고른 저장소가 목록에 없어도 남긴다. */
export function repositoryOptions(
  items: readonly ReviewPullRequest[],
  selected: string,
) {
  const names = new Map<string, string>();
  for (const item of items)
    names.set(String(item.repositoryId), item.repositoryFullName);
  if (selected && !names.has(selected))
    names.set(selected, "찾을 수 없는 저장소");
  return [...names]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** 저장소로 거른다. 서버 순서(대기 시작이 오래된 것부터)는 그대로 둔다. */
export const byRepository = (
  items: readonly ReviewPullRequest[],
  repositoryId: string,
) =>
  repositoryId
    ? items.filter((item) => String(item.repositoryId) === repositoryId)
    : items;
