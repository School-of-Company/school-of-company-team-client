import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { BOARD_POLL_INTERVAL } from "@/shared/config";
import { triageRefused } from "../model/triage";
import type { TriagePage } from "../model/types";

// 서버가 거절하면(403, 404) 폴링을 멈춘다. 다시 받아도 같은 응답이라 요청만 쌓인다.
const poll = (query: { readonly state: { readonly error: unknown } }) =>
  triageRefused(query.state.error) ? false : BOARD_POLL_INTERVAL;

const base = (projectId: string) =>
  `/api/v1/projects/${encodeURIComponent(projectId)}/triage`;

/** 프로젝트 키 아래에 둔다: 프로젝트 invalidate(멤버, PM 변경)와 업무 정리(forgetTask)가 분류함도 맞춘다. */
export const triageKeys = {
  all: (projectId: string) => ["projects", projectId, "triage"] as const,
  list: (projectId: string) =>
    ["projects", projectId, "triage", "list"] as const,
  count: (projectId: string) =>
    ["projects", projectId, "triage", "count"] as const,
};

export const triageApi = {
  // ponytail: 첫 쪽(최대 100건)만 받는다. 정리할수록 다음 업무가 올라온다. 쪽 넘김은 100건이 넘게 쌓일 때 더한다.
  list: async (projectId: string) =>
    (
      await api.get<TriagePage>(base(projectId), {
        params: { page: 0, size: 100 },
      })
    ).data,
  count: async (projectId: string) =>
    (await api.get<{ readonly count: number }>(`${base(projectId)}/count`)).data
      .count,
  /** 분류 완료. 멱등(이미 분류된 업무도 204). */
  mark: async (projectId: string, taskId: string) => {
    await api.post(`${base(projectId)}/${encodeURIComponent(taskId)}`);
  },
};

export const triageQueries = {
  list: (projectId: string) =>
    queryOptions({
      queryKey: triageKeys.list(projectId),
      queryFn: () => triageApi.list(projectId),
      refetchInterval: poll,
      retry: false,
    }),
  count: (projectId: string) =>
    queryOptions({
      queryKey: triageKeys.count(projectId),
      queryFn: () => triageApi.count(projectId),
      refetchInterval: poll,
      retry: false,
    }),
};
