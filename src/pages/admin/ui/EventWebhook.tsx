"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeApiError } from "@/shared/api";
import { formatDate } from "@/shared/lib";
import {
  Badge,
  Button,
  CopyField,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  InfoTip,
  Input,
} from "@/shared/ui";
import {
  applyEventWebhook,
  deleteEventWebhook,
  eventWebhookQueryKey,
  getEventWebhook,
  postEventWebhookSecret,
  putEventWebhook,
} from "../api/event-webhook";
import {
  deliveryErrorLabel,
  deliveryStatusLabels,
  MAX_WEBHOOK_URL,
  rotatesSecret,
  SIGNATURE_GUIDE_URL,
  webhookEvents,
  webhookRequest,
  type EventWebhookDelivery,
  type EventWebhookResponse,
} from "../model/event-webhook";

type Confirm = "url" | "rotate" | "delete";

const minute = {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
} as const;

function webhookErrorMessage(error: unknown) {
  const problem = normalizeApiError(error);
  if (problem.code === "EVENT_WEBHOOK_URL_INVALID") {
    const details = problem.details as { url?: unknown } | undefined;
    const reason = typeof details?.url === "string" ? ` ${details.url}` : "";
    return `쓸 수 없는 주소예요. https 공인 주소나 허용된 내부 주소만 쓸 수 있어요.${reason}`;
  }
  if (problem.code === "EVENT_WEBHOOK_NOT_FOUND")
    return "웹훅이 꺼져 있어요. 주소를 먼저 저장해 주세요.";
  return problem.message;
}

/** 구역 제목 옆 설명. */
export function EventWebhookInfo() {
  return (
    <InfoTip label="이벤트 웹훅 설명">
      <span className="block">
        업무 생성, 상태 변경, 막힘, 담당 추가와 PR 열림, 병합, 리뷰 요청을 이
        주소로 보내요. 보통 n8n이 받아요.
      </span>
      <span className="block">
        받는 쪽은 X-Hub-Signature-256 헤더로 서명을 확인해요.{" "}
        <a
          href={SIGNATURE_GUIDE_URL}
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          서명 확인 방법
        </a>
      </span>
    </InfoTip>
  );
}

function DeliveryRow({
  delivery,
}: {
  readonly delivery: EventWebhookDelivery;
}) {
  const meta = [
    formatDate(delivery.createdAt, minute),
    `${delivery.attempts}회 시도`,
    delivery.httpStatus === null ? null : `HTTP ${delivery.httpStatus}`,
  ].filter(Boolean);
  return (
    <li className="list-row flex-wrap gap-y-1">
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">
            {webhookEvents[delivery.event] ?? delivery.event}
          </span>
          <Badge
            className={
              delivery.status === "FAILED"
                ? "badge-red"
                : delivery.status === "SENT"
                  ? "badge-green"
                  : ""
            }
          >
            {deliveryStatusLabels[delivery.status]}
          </Badge>
        </div>
        <p className="text-xs wrap-anywhere text-muted">
          {meta.join(", ")}
          {delivery.lastError && (
            <>
              ,{" "}
              <span title={delivery.lastError}>
                {deliveryErrorLabel(delivery.lastError)}
              </span>
            </>
          )}
        </p>
      </div>
    </li>
  );
}

/** 첫 로딩 자리. 꺼진 상태의 폼과 같은 마크업이라 불러온 뒤 높이가 흔들리지 않는다. */
function EventWebhookSkeleton() {
  return (
    <div
      className="grid gap-5"
      role="status"
      aria-busy="true"
      aria-label="이벤트 웹훅 불러오는 중"
    >
      <div aria-hidden="true" className="grid gap-5">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge className="ui-skeleton-text">꺼짐</Badge>
        </div>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <span className="ui-skeleton-text justify-self-start text-sm font-medium">
              받는 주소
            </span>
            <Input className="ui-skeleton-text" disabled tabIndex={-1} />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button className="ui-skeleton-text" disabled tabIndex={-1}>
              저장
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EventWebhook() {
  const client = useQueryClient();
  const webhook = useQuery({
    queryKey: eventWebhookQueryKey,
    queryFn: getEventWebhook,
  });
  // 비밀값은 이 상태에만 둔다. 닫거나 화면이 숨겨지면 버리고, 그 뒤에 온 응답은 받지 않는다.
  const [secret, setSecret] = useState<string | null>(null);
  const visible = useRef(false);
  useEffect(() => {
    visible.current = true;
    return () => {
      visible.current = false;
      setSecret(null);
    };
  }, []);
  const [draft, setDraft] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  // 저장과 재발급은 useMutation 밖에서 부른다(비밀값이 mutation cache 에 실리지 않게).
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: deleteEventWebhook,
    onSuccess: () => {
      setConfirm(null);
      setDraft(null);
      void client.invalidateQueries({ queryKey: eventWebhookQueryKey });
    },
  });

  if (webhook.isPending) return <EventWebhookSkeleton />;
  if (webhook.isError)
    return (
      <ErrorState
        description={normalizeApiError(webhook.error).message}
        onRetry={() => void webhook.refetch()}
      />
    );

  const current = webhook.data.url;
  const url = draft ?? current ?? "";

  function run(request: () => Promise<EventWebhookResponse>) {
    setPending(true);
    setError(null);
    applyEventWebhook(client, request, (next) => {
      if (visible.current) setSecret(next);
    }).then(
      () => {
        setPending(false);
        setConfirm(null);
        setDraft(null);
      },
      (failure: unknown) => {
        setPending(false);
        setError(webhookErrorMessage(failure));
      },
    );
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const request = webhookRequest(url);
    if ("error" in request) {
      setError(request.error);
      return;
    }
    setError(null);
    if (rotatesSecret(current, request.body.url)) setConfirm("url");
    else run(() => putEventWebhook(request.body));
  }

  const confirmCopy = {
    url: {
      title: "주소를 바꿀까요?",
      body: "주소를 바꾸면 비밀값도 새로 만들어져요. 이전 비밀값은 바로 무효가 되니 받는 쪽 값도 함께 바꿔 주세요.",
      action: "바꾸기",
    },
    rotate: {
      title: "비밀값을 재발급할까요?",
      body: "이전 비밀값은 바로 무효가 돼요. 받는 쪽 값도 함께 바꿔 주세요.",
      action: "재발급",
    },
    delete: {
      title: "웹훅을 끌까요?",
      body: "이벤트를 더 보내지 않아요. 아직 보내지 않은 전달은 실패로 닫혀요.",
      action: "끄기",
    },
  } as const;
  const busy = pending || remove.isPending;
  const unchanged = current !== null && url.trim() === current;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge className={current ? "badge-green" : ""}>
          {current ? "켜짐" : "꺼짐"}
        </Badge>
        {webhook.data.updatedAt && (
          <span className="text-muted">
            마지막 저장 {formatDate(webhook.data.updatedAt, minute)}
          </span>
        )}
      </div>
      <form onSubmit={save} className="grid gap-4">
        <Field id="event-webhook-url" label="받는 주소">
          <Input
            id="event-webhook-url"
            name="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            maxLength={MAX_WEBHOOK_URL}
            placeholder="https://n8n.example.com/webhook/hub"
            value={url}
            onChange={(event) => setDraft(event.target.value)}
            disabled={busy}
          />
        </Field>
        {error !== null && confirm === null && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            loading={pending && confirm === null}
            disabled={busy || unchanged}
          >
            저장
          </Button>
          {current && (
            <>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setConfirm("rotate");
                }}
              >
                비밀값 재발급
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  remove.reset();
                  setError(null);
                  setConfirm("delete");
                }}
              >
                끄기
              </Button>
            </>
          )}
        </div>
      </form>
      {current && (
        <div className="grid gap-3">
          <h3 className="text-base font-semibold">최근 전달</h3>
          {webhook.data.recentDeliveries.length === 0 ? (
            <EmptyState title="보낸 이벤트가 없어요" />
          ) : (
            <ul className="list" aria-label="최근 전달 목록">
              {webhook.data.recentDeliveries.map((delivery) => (
                <DeliveryRow key={delivery.id} delivery={delivery} />
              ))}
            </ul>
          )}
        </div>
      )}
      <Dialog
        open={confirm !== null}
        onClose={() => {
          if (!busy) setConfirm(null);
        }}
        title={confirm ? confirmCopy[confirm].title : ""}
      >
        {confirm && (
          <div className="grid gap-5">
            <p className="text-sm leading-6 text-muted">
              {confirmCopy[confirm].body}
            </p>
            {(error ?? (remove.isError && confirm === "delete")) && (
              <p role="alert" className="text-sm text-danger">
                {error ?? webhookErrorMessage(remove.error)}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => setConfirm(null)}
              >
                취소
              </Button>
              <Button
                variant={confirm === "delete" ? "danger" : "primary"}
                loading={busy}
                onClick={() => {
                  if (busy) return;
                  if (confirm === "delete") remove.mutate();
                  else if (confirm === "rotate") run(postEventWebhookSecret);
                  else run(() => putEventWebhook({ url: url.trim() }));
                }}
              >
                {confirmCopy[confirm].action}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog
        open={secret !== null}
        onClose={() => setSecret(null)}
        title="비밀값을 만들었어요"
      >
        {secret !== null && (
          <div className="grid gap-5">
            <p
              role="alert"
              className="rounded-xl bg-surface-box p-4 text-sm leading-6 font-semibold"
            >
              이 비밀값은 지금 한 번만 보여 드려요. 창을 닫으면 다시 볼 수
              없어요. 받는 쪽 설정에만 넣고 레포, 이슈, PR, Discord에 붙여 넣지
              마세요.
            </p>
            <CopyField
              id="event-webhook-secret"
              label="서명 비밀값"
              value={secret}
            />
            <Button
              className="justify-self-end"
              onClick={() => setSecret(null)}
            >
              복사했어요, 닫기
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
