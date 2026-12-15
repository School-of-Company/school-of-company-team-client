import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { Inbox, ReviewQueue } from "../model/types";

/** 인박스와 리뷰 대기열은 60초마다 다시 받는다. */
export const INBOX_POLL_INTERVAL = 60_000;

export const inboxKeys = {
  all: ["inbox"] as const,
  inbox: () => ["inbox", "me"] as const,
  myReviews: () => ["inbox", "review-queue", "me"] as const,
  teamReviews: (projectId: string) =>
    ["inbox", "review-queue", "team", projectId || null] as const,
};

export const inboxQueries = {
  inbox: () =>
    queryOptions({
      queryKey: inboxKeys.inbox(),
      queryFn: async () => (await api.get<Inbox>("/api/v1/me/inbox")).data,
      refetchInterval: INBOX_POLL_INTERVAL,
      retry: false,
    }),
  myReviews: () =>
    queryOptions({
      queryKey: inboxKeys.myReviews(),
      queryFn: async () =>
        (await api.get<ReviewQueue>("/api/v1/me/review-queue")).data,
      refetchInterval: INBOX_POLL_INTERVAL,
      retry: false,
    }),
  teamReviews: (projectId: string) =>
    queryOptions({
      queryKey: inboxKeys.teamReviews(projectId),
      queryFn: async () =>
        (
          await api.get<ReviewQueue>("/api/v1/team/review-queue", {
            params: projectId ? { projectId } : {},
          })
        ).data,
      refetchInterval: INBOX_POLL_INTERVAL,
      retry: false,
    }),
};

export const inboxApi = {
  /** 키 1~200개를 읽음으로. */
  read: async (keys: readonly string[]) => {
    await api.post("/api/v1/me/inbox/read", { keys });
  },
  /** until(YYYY-MM-DD, KST)까지 숨긴다. null 이면 미루기를 푼다. */
  snooze: async (key: string, until: string | null) => {
    await api.post("/api/v1/me/inbox/snooze", { key, until });
  },
};
