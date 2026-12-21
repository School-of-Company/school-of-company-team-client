"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sprintKeys } from "@/entities/sprint";
import { taskKeys } from "@/entities/task";
import {
  triageKeys,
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
 * 분류함 한 줄 정리. 줄은 바로 빠지고(목록, 탭 개수), 실패하면 되돌린 뒤 알린다.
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
    onError: (error, { failure }, previous) => {
      if (previous) write(previous);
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
