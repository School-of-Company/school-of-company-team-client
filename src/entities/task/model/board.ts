import type { Board, MoveTask, TaskCard, TaskStatus } from "./types";

type BoardGroup = Board["groups"][number];

export const boardFilterKeys = [
  "project",
  "owner",
  "part",
  "status",
  "priority",
  "type",
  "blocked",
  "dueWithin",
  "groupBy",
  "source",
  "repository",
  "reviewer",
  "relation",
  "sprint",
] as const;
export type BoardFilterKey = (typeof boardFilterKeys)[number];
export type BoardSort = "manual" | "priority" | "deadline";

/**
 * 없앤 축(계획 버킷, Hub 마일스톤)의 옛 쿼리를 뺀다. 옛 공유 링크로 들어와도 서버에 보내지 않는다.
 * 바뀐 것이 없으면 null 이다.
 */
export function withoutRemovedBoardParams(search: string): string | null {
  const params = new URLSearchParams(search);
  const removed =
    params.has("bucket") ||
    params.has("milestone") ||
    params.get("groupBy") === "bucket";
  if (!removed) return null;
  params.delete("bucket");
  params.delete("milestone");
  if (params.get("groupBy") === "bucket") params.delete("groupBy");
  return params.toString();
}

export function changeBoardFilter(
  search: string,
  key: BoardFilterKey,
  values: readonly string[],
) {
  const params = new URLSearchParams(search);
  const unique = [
    ...new Set(values.map((value) => value.trim()).filter(Boolean)),
  ];
  params.delete(key);
  if (unique.length) params.set(key, unique.join(","));
  params.delete("doneLimit");
  return params.toString();
}

export function boardRequestParams(search: string) {
  const input = new URLSearchParams(search);
  const params = new URLSearchParams();
  const scope = input.get("scope");
  if (scope === "TEAM" || scope === "PROJECT") params.set("scope", scope);
  for (const key of boardFilterKeys) {
    const values = input
      .getAll(key)
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter(Boolean);
    if (values.length) params.set(key, [...new Set(values)].join(","));
  }
  const limit = Number(input.get("doneLimit"));
  params.set(
    "doneLimit",
    Number.isSafeInteger(limit) && limit > 0 ? String(limit) : "50",
  );
  return params;
}

export function sortTaskCards(cards: readonly TaskCard[], sort: BoardSort) {
  return [...cards].sort((left, right) => {
    switch (sort) {
      case "manual":
        return (
          left.position - right.position || left.id.localeCompare(right.id)
        );
      case "priority":
        return (
          left.priority.localeCompare(right.priority) ||
          left.position - right.position ||
          left.id.localeCompare(right.id)
        );
      case "deadline":
        return (
          (left.deadline ?? "9999-12-31").localeCompare(
            right.deadline ?? "9999-12-31",
          ) ||
          left.position - right.position ||
          left.id.localeCompare(right.id)
        );
    }
  });
}

/** Counts come from the server because DONE columns may be truncated per lane. */
export function boardTotal(board: Board) {
  return Object.values(board.counts).reduce((total, count) => total + count, 0);
}

export function taskMoveAt(input: {
  readonly cards: readonly TaskCard[];
  readonly task: Pick<TaskCard, "id" | "scope" | "projectId">;
  readonly status: TaskStatus;
  readonly beforeId: string | null;
}): MoveTask {
  const cards = sortTaskCards(
    input.cards.filter(
      (card) =>
        card.id !== input.task.id &&
        card.scope === input.task.scope &&
        card.projectId === input.task.projectId,
    ),
    "manual",
  );
  const nextIndex =
    input.beforeId === null
      ? cards.length
      : cards.findIndex((card) => card.id === input.beforeId);
  const index = nextIndex < 0 ? cards.length : nextIndex;
  return {
    status: input.status,
    prevId: cards[index - 1]?.id ?? null,
    nextId: cards[index]?.id ?? null,
  };
}

/** 레인 헤더 개수: 서버 `counts`(고유 업무, DONE 자르기 전)가 있으면 그것을 쓴다. */
export function laneTotal(group: BoardGroup) {
  const counts = group.counts ?? group.columns;
  return Object.values(counts).reduce<number>(
    (total, value) =>
      total + (typeof value === "number" ? value : value.length),
    0,
  );
}

/**
 * 레인 사이 드롭 규칙. 담당자, 리뷰어, 파트 레인 사이는 복수 담당 의미가 모호해 막는다(계약 S-b).
 * 같은 레인 안에서만 옮길 수 있다.
 */
export function laneDrop(input: {
  readonly fromKey: string | null;
  readonly toKey: string | null;
}) {
  return input.fromKey === input.toKey;
}
