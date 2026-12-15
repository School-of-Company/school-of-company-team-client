import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import {
  feedState,
  type CalendarFeed,
  type CreatedCalendarFeed,
} from "../model/calendar-feed";

const path = "/api/v1/me/calendar-feed";

export const calendarFeedQueryKey = ["me", "calendar-feed"] as const;

export async function getCalendarFeed(): Promise<CalendarFeed> {
  const { data } = await api.get<CalendarFeed>(path);
  return {
    enabled: data.enabled,
    prefix: data.prefix,
    createdAt: data.createdAt,
  };
}

/** 이미 있으면 교체한다. 옛 주소는 바로 끊긴다. */
export const postCalendarFeed = async () =>
  (await api.post<CreatedCalendarFeed>(path)).data;

export async function deleteCalendarFeed() {
  await api.delete(path);
}

/**
 * 만들기와 재발급. useMutation 을 쓰지 않는다: mutation 결과와 cache 이벤트에 주소 원문이 실린다.
 * 원문은 `deliver` 로만 넘기고(화면 로컬 상태), 캐시에는 prefix 와 만든 시각만 둔다.
 */
export async function createCalendarFeed(
  client: QueryClient,
  deliver: (feed: CreatedCalendarFeed) => void,
  create: () => Promise<CreatedCalendarFeed> = postCalendarFeed,
): Promise<void> {
  const created = await create();
  client.setQueryData(calendarFeedQueryKey, feedState(created));
  deliver(created);
}
