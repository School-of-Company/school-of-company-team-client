import { normalizeApiError } from "@/shared/api";
import type { TriagePage } from "./types";

export type TriageSnapshot = {
  readonly list: TriagePage | undefined;
  readonly count: number | undefined;
};

/**
 * 정리한 업무를 목록과 개수에서 바로 뺀다(낙관적). 목록에 없는 업무면 그대로 돌려준다.
 * 실패하면 호출하는 쪽이 앞 스냅숏으로 되돌린다.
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
 * 분류함 탭을 보일지. 서버 권한(프로젝트 WRITE: 참여자, PM, 헤드 어드민, 아카이브 아님)과 같은 `editable`에서 시작하고,
 * 개수 조회가 403·404로 거절되면 숨긴다(화면의 권한 판단이 서버와 어긋난 경우).
 */
export function triageVisible(editable: boolean, countError: unknown) {
  if (!editable) return false;
  if (!countError) return true;
  return ![403, 404].includes(normalizeApiError(countError).status);
}
