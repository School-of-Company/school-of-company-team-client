"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sprintKeys } from "@/entities/sprint";
import { taskKeys } from "@/entities/task";
import {
  triageKeys,
  withTriageTaskRestored,
  withoutTriageTask,
  type TriagePage,
  type TriageSnapshot,
} from "@/entities/triage";
import { normalizeApiError } from "@/shared/api";
import { useToast } from "@/shared/ui";

export type TriageAction = {
  readonly taskId: string;
  /** 기존 API 호출(배정, Sprint 넣기, 상태 바꾸기, 분류 완료). */
  readonly run: () => Promise<unknown>;
  /** 실패 알림 앞머리. 예: "담당자를 정하지 못했어요." */
  readonly failure: string;
};

/**
 * 여러 단계 동작에서 앞 단계는 서버에 반영됐고 뒤 단계만 실패했다(예: 상태는 바꿨지만 분류 완료 실패).
 * 줄을 옛 모습으로 되돌리지 않고 다시 받아 서버 상태 그대로 보인다.
 */
export class TriagePartlyDone extends Error {
  constructor(
    readonly failure: string,
    override readonly cause: unknown,
  ) {
    super(failure);
  }
}

/**
 * 분류함 한 줄 정리. 줄은 바로 빠지고(목록, 탭 개수), 실패하면 그 줄만 되돌린 뒤 알린다.
 * 끝나면 분류함, 보드, Sprint를 서버 판정으로 다시 받는다.
 */
export function useTriageAction(projectId: string) {
  const client = useQueryClient();
  const toast = useToast();
  const listKey = triageKeys.list(projectId);
  const countKey = triageKeys.count(projectId);
  const write = (snapshot: TriageSnapshot) => {
    client.setQueryData(listKey, snapshot.list);
    client.setQueryData(countKey, snapshot.count);
  };
  return useMutation({
    mutationFn: (action: TriageAction) => action.run(),
    onMutate: async ({ taskId }) => {
      await client.cancelQueries({ queryKey: triageKeys.all(projectId) });
      const previous: TriageSnapshot = {
        list: client.getQueryData<TriagePage>(listKey),
        count: client.getQueryData<number>(countKey),
      };
      write(withoutTriageTask(previous, taskId));
      return previous;
    },
    onError: (error, { taskId, failure }, previous) => {
      if (error instanceof TriagePartlyDone) {
        toast(
          `${error.failure} ${normalizeApiError(error.cause).message}`,
          "error",
        );
        return;
      }
      if (previous)
        write(
          withTriageTaskRestored(
            {
              list: client.getQueryData<TriagePage>(listKey),
              count: client.getQueryData<number>(countKey),
            },
            previous,
            taskId,
          ),
        );
      toast(`${failure} ${normalizeApiError(error).message}`, "error");
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: triageKeys.all(projectId) }),
        client.invalidateQueries({ queryKey: taskKeys.all }),
        client.invalidateQueries({ queryKey: sprintKeys.list(projectId) }),
      ]),
  });
}
