// 서버 docs/spec/s24-event-webhook.md 2절. 이벤트 고르기와 켜고 끄기 값은 계약에 없다. 끄기는 DELETE 다.

export type DeliveryStatus = "PENDING" | "SENT" | "FAILED";

export interface EventWebhookDelivery {
  readonly id: string;
  readonly event: string;
  readonly status: DeliveryStatus;
  readonly attempts: number;
  readonly httpStatus: number | null;
  readonly lastError: string | null;
  readonly createdAt: string;
}

/** 서버 응답. `secret` 은 처음 저장, 주소 변경, 재발급 응답에만 있다. */
export interface EventWebhookResponse {
  readonly url: string | null;
  readonly updatedAt: string | null;
  readonly secret: string | null;
  readonly recentDeliveries: readonly EventWebhookDelivery[];
}

/** 캐시에 두는 모양. 비밀값 자리가 아예 없다. */
export type EventWebhook = Omit<EventWebhookResponse, "secret">;

export const withoutSecret = ({
  url,
  updatedAt,
  recentDeliveries,
}: EventWebhookResponse): EventWebhook => ({
  url,
  updatedAt,
  recentDeliveries,
});

export const MAX_WEBHOOK_URL = 500;

/** PUT 본문. 서버가 공인 주소와 허용 목록을 다시 검사한다. 여기서는 형식만 본다. */
export function webhookRequest(
  input: string,
): { readonly body: { readonly url: string } } | { readonly error: string } {
  const url = input.trim();
  if (!url) return { error: "주소를 적어 주세요." };
  if (url.length > MAX_WEBHOOK_URL)
    return { error: `주소는 ${MAX_WEBHOOK_URL}자까지 쓸 수 있어요.` };
  if (!/^https?:\/\/\S+$/i.test(url))
    return { error: "http:// 또는 https:// 로 시작하는 주소를 적어 주세요." };
  return { body: { url } };
}

/** 이미 있는 주소를 다른 주소로 바꾸면 서버가 비밀값을 새로 만든다. 처음 저장은 경고하지 않는다. */
export const rotatesSecret = (current: string | null, next: string) =>
  current !== null && current !== next.trim();

export const deliveryStatusLabels: Record<DeliveryStatus, string> = {
  PENDING: "대기",
  SENT: "보냄",
  FAILED: "실패",
};

export const webhookEvents: Record<string, string> = {
  TASK_CREATED: "업무 생성",
  TASK_STATUS_CHANGED: "상태 변경",
  TASK_BLOCKED: "막힘",
  TASK_ASSIGNED: "담당 추가",
  PR_OPENED: "PR 열림",
  PR_MERGED: "PR 병합",
  PR_REVIEW_REQUESTED: "리뷰 요청",
};

export const SIGNATURE_GUIDE_URL =
  "https://github.com/School-of-Company/school-of-company-team-server/blob/main/docs/ops/runbook.md#14-팀-이벤트-웹훅--n8n";

// 서버 EventWebhookWorker 와 WebhookDelivery.Result.describe() 가 남기는 last_error 값.
const deliveryErrors: Record<string, string> = {
  not_configured: "웹훅을 끈 뒤라 보내지 않았어요",
  render_failed: "본문을 읽지 못해 보내지 않았어요",
  render_error: "본문을 만들다 실패했어요",
  blocked: "차단된 주소라 보내지 않았어요",
  timeout: "10초 안에 응답이 없었어요",
  unreachable: "주소에 연결하지 못했어요",
  bad_response: "응답을 읽지 못했어요",
};

/** 화면에 보일 짧은 이유. 모르는 값은 원문을 그대로 보인다. */
export function deliveryErrorLabel(code: string): string {
  if (/^HTTP \d{3}$/.test(code)) return "받는 쪽이 실패로 응답했어요";
  return deliveryErrors[code] ?? code;
}
