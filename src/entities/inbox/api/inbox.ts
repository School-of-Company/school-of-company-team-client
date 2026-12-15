import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { keepPreviousKey } from "@/shared/lib";
import type { Inbox, ReviewQueue } from "../model/types";

/** 인박스와 리뷰 대기열은 60초마다 다시 받는다. */
export const INBOX_POLL_INTERVAL = 60_000;

export const inboxKeys = {
  all: ["inbox"] as const,
  /** 미룬 항목을 싣는 조회는 키를 나눈다(사이드바 배지는 기본 조회를 쓴다). */
  inbox: (includeSnoozed = false) =>
    includeSnoozed
      ? (["inbox", "me", "snoozed"] as const)
      : (["inbox", "me"] as const),
  myReviews: () => ["inbox", "review-queue", "me"] as const,
  teamReviews: (projectId: string, repositoryId = "") =>
    [
      "inbox",
      "review-queue",
      "team",
      projectId || null,
      repositoryId || null,
    ] as const,
};

export const inboxQueries = {
  inbox: (includeSnoozed = false) =>
    queryOptions({
      queryKey: inboxKeys.inbox(includeSnoozed),
      queryFn: async () =>
        (
          await api.get<Inbox>("/api/v1/me/inbox", {
            params: includeSnoozed ? { includeSnoozed: true } : {},
          })
        ).data,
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
  teamReviews: (projectId: string, repositoryId = "") =>
    queryOptions({
      queryKey: inboxKeys.teamReviews(projectId, repositoryId),
      queryFn: async () =>
        (
          await api.get<ReviewQueue>("/api/v1/team/review-queue", {
            params: {
              ...(projectId ? { projectId } : {}),
              ...(repositoryId ? { repositoryId } : {}),
            },
          })
        ).data,
      // 필터를 바꾸는 동안 앞 결과를 흐리게 남겨 자리를 지킨다.
      placeholderData: keepPreviousKey(
        inboxKeys.teamReviews(projectId, repositoryId),
      ),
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
  /** 미루기를 바로 푼다. */
  unsnooze: async (key: string) => {
    await api.post("/api/v1/me/inbox/unsnooze", { key });
  },
};
