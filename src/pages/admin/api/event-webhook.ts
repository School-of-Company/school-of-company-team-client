import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import {
  withoutSecret,
  type EventWebhook,
  type EventWebhookResponse,
} from "../model/event-webhook";

const path = "/api/v1/team/event-webhook";

export const eventWebhookQueryKey = ["admin", "event-webhook"] as const;

export async function getEventWebhook(): Promise<EventWebhook> {
  const { data } = await api.get<EventWebhookResponse>(path);
  return withoutSecret(data);
}

export const putEventWebhook = async (body: { readonly url: string }) =>
  (await api.put<EventWebhookResponse>(path, body)).data;

export const postEventWebhookSecret = async () =>
  (await api.post<EventWebhookResponse>(`${path}/secret`)).data;

export async function deleteEventWebhook() {
  await api.delete(path);
}

/**
 * 저장과 재발급. useMutation 을 쓰지 않는다: mutation 결과와 cache 이벤트에 비밀값이 실린다.
 * 비밀값은 `deliver` 로만 넘기고(화면 로컬 상태), 캐시에는 비밀값을 뗀 설정만 둔다.
 */
export async function applyEventWebhook(
  client: QueryClient,
  request: () => Promise<EventWebhookResponse>,
  deliver: (secret: string) => void,
): Promise<void> {
  const response = await request();
  client.setQueryData(eventWebhookQueryKey, withoutSecret(response));
  if (response.secret) deliver(response.secret);
}
