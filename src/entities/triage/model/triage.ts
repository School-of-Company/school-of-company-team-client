import { normalizeApiError } from "@/shared/api";
import type { TriagePage } from "./types";

export type TriageSnapshot = {
  readonly list: TriagePage | undefined;
  readonly count: number | undefined;
};

/**
 * 정리한 업무를 목록과 개수에서 바로 뺀다(낙관적). 목록에 없는 업무면 그대로 돌려준다.
 * 실패하면 `withTriageTaskRestored`로 그 줄만 되돌린다.
 */
export function withoutTriageTask(
  snapshot: TriageSnapshot,
  taskId: string,
): TriageSnapshot {
  const { list, count } = snapshot;
  if (!list?.items.some((item) => item.task.id === taskId)) return snapshot;
  return {
    list: {
      ...list,
      total: Math.max(0, list.total - 1),
      items: list.items.filter((item) => item.task.id !== taskId),
    },
    count: count === undefined ? count : Math.max(0, count - 1),
  };
}

/**
 * 실패한 정리 하나만 되돌린다: `previous`(정리 직전)에 있던 그 줄을 지금 목록의 원래 자리에 다시 넣고 개수를 1 올린다.
 * 그 사이 다른 줄을 정리했어도 그 줄은 되살리지 않는다. 이미 목록에 있으면 그대로 돌려준다.
 */
export function withTriageTaskRestored(
  current: TriageSnapshot,
  previous: TriageSnapshot,
  taskId: string,
): TriageSnapshot {
  const { list, count } = current;
  const before = previous.list?.items ?? [];
  const index = before.findIndex((item) => item.task.id === taskId);
  if (!list || index < 0 || list.items.some((item) => item.task.id === taskId))
    return current;
  // 원래 다음에 있던 줄 가운데 아직 남은 첫 줄 앞에 넣는다. 없으면 맨 끝.
  const after = new Set(before.slice(index + 1).map((item) => item.task.id));
  const at = list.items.findIndex((item) => after.has(item.task.id));
  const items = [...list.items];
  items.splice(at < 0 ? items.length : at, 0, before[index]!);
  return {
    list: { ...list, total: list.total + 1, items },
    count: count === undefined ? count : count + 1,
  };
}

/** 서버가 분류함을 거절했다(403 권한, 404 프로젝트 없음). 다시 받아도 같다. */
export const triageRefused = (error: unknown) =>
  !!error && [403, 404].includes(normalizeApiError(error).status);

/**
 * 분류함 탭을 보일지. 서버 권한(프로젝트 WRITE: 참여자, PM, 헤드 어드민, 아카이브 아님)과 같은 `editable`에서 시작하고,
 * 개수 조회가 403·404로 거절되면 숨긴다(화면의 권한 판단이 서버와 어긋난 경우).
 */
export function triageVisible(editable: boolean, countError: unknown) {
  return editable && !triageRefused(countError);
}
