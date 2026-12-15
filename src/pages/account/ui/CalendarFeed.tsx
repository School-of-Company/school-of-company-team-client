"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeApiError } from "@/shared/api";
import { formatDate } from "@/shared/lib";
import {
  Badge,
  Button,
  Checkbox,
  CopyField,
  Dialog,
  ErrorState,
  InfoTip,
  ListSkeleton,
} from "@/shared/ui";
import {
  calendarFeedQueryKey,
  createCalendarFeed,
  deleteCalendarFeed,
  getCalendarFeed,
} from "../api/calendar-feed";
import { disabledFeed, type CreatedCalendarFeed } from "../model/calendar-feed";

type Confirm = "regenerate" | "delete";

/** 구역 제목 옆 설명. */
export function CalendarFeedInfo() {
  return (
    <InfoTip label="캘린더 구독 설명">
      <span className="block">
        내 업무 마감과 스프린트 기간을 Google Calendar, Apple Calendar,
        Outlook에서 구독해요. 달력 앱이 몇 시간마다 새로 가져와요.
      </span>
      <span className="block">
        비공개 원본 업무는 제목 없이 비공개 업무로만 보여요.
      </span>
    </InfoTip>
  );
}

function SubscribeSteps() {
  return (
    <details className="task-github-disclosure">
      <summary>달력 앱에 추가하는 방법</summary>
      <dl className="grid gap-3 pt-3 text-sm leading-6">
        <div>
          <dt className="font-medium">Google Calendar</dt>
          <dd className="text-muted">
            웹에서 다른 캘린더 옆 + 를 누르고 URL로 추가를 골라 주소를 붙여
            넣어요.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Apple Calendar</dt>
          <dd className="text-muted">
            Mac에서 파일, 새로운 캘린더 구독을 고르고 주소를 붙여 넣어요.
            iPhone은 설정, 캘린더, 계정, 계정 추가, 기타, 구독 캘린더 추가
            순서예요.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Outlook</dt>
          <dd className="text-muted">
            캘린더 추가, 웹에서 구독을 고르고 주소를 붙여 넣어요.
          </dd>
        </div>
      </dl>
    </details>
  );
}

function CreatedFeed({ feed }: { readonly feed: CreatedCalendarFeed }) {
  const [team, setTeam] = useState(false);
  return (
    <div className="grid gap-5">
      <p
        role="alert"
        className="rounded-xl bg-surface-box p-4 text-sm leading-6 font-semibold"
      >
        이 주소는 지금 한 번만 보여 드려요. 주소만 있으면 누구나 내 일정을 볼 수
        있으니 달력 앱에만 넣고 다른 곳에 붙여 넣지 마세요.
      </p>
      <CopyField id="calendar-feed-url" label="내 일정 주소" value={feed.url} />
      <div className="flex items-center gap-1">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={team}
            onChange={(event) => setTeam(event.target.checked)}
          />
          팀 일정도 구독
        </label>
        <InfoTip label="팀 일정 설명">
          내가 참여한 프로젝트의 업무 마감과 스프린트를 담당자와 상관없이
          담아요. 팀 공용 업무와 개인 업무는 빠져요.
        </InfoTip>
      </div>
      {team && (
        <CopyField
          id="calendar-feed-team-url"
          label="팀 일정 주소"
          value={feed.teamUrl}
        />
      )}
      <SubscribeSteps />
    </div>
  );
}

export function CalendarFeed() {
  const client = useQueryClient();
  const feed = useQuery({
    queryKey: calendarFeedQueryKey,
    queryFn: getCalendarFeed,
  });
  // 주소 원문은 이 상태에만 둔다. 닫거나 화면이 숨겨지면 버리고, 그 뒤에 온 응답은 받지 않는다.
  const [created, setCreated] = useState<CreatedCalendarFeed | null>(null);
  const visible = useRef(false);
  useEffect(() => {
    visible.current = true;
    return () => {
      visible.current = false;
      setCreated(null);
    };
  }, []);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  // 만들기는 useMutation 밖에서 부른다(주소 원문이 mutation cache 에 실리지 않게).
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: deleteCalendarFeed,
    onSuccess: () => {
      client.setQueryData(calendarFeedQueryKey, disabledFeed);
      setConfirm(null);
    },
  });
  const busy = pending || remove.isPending;

  function create() {
    if (busy) return;
    setPending(true);
    setError(null);
    createCalendarFeed(client, (next) => {
      if (visible.current) setCreated(next);
    }).then(
      () => {
        setPending(false);
        setConfirm(null);
      },
      (failure: unknown) => {
        setPending(false);
        setError(normalizeApiError(failure).message);
      },
    );
  }

  if (feed.isPending)
    return (
      <ListSkeleton
        label="캘린더 구독 불러오는 중"
        rows={1}
        rowClassName="h-12"
      />
    );
  if (feed.isError)
    return (
      <ErrorState
        description={normalizeApiError(feed.error).message}
        onRetry={() => void feed.refetch()}
      />
    );

  const { enabled, prefix, createdAt } = feed.data;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge className={enabled ? "badge-green" : ""}>
          {enabled ? "켜짐" : "꺼짐"}
        </Badge>
        {enabled && (
          <span className="text-muted">
            <span className="font-mono">{prefix}…</span>, 만든 날{" "}
            {formatDate(createdAt)}
          </span>
        )}
      </div>
      {error !== null && confirm === null && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {enabled ? (
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setError(null);
                setConfirm("regenerate");
              }}
            >
              새 주소 만들기
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                remove.reset();
                setConfirm("delete");
              }}
            >
              끄기
            </Button>
          </>
        ) : (
          <Button loading={pending} onClick={create}>
            구독 주소 만들기
          </Button>
        )}
      </div>
      <Dialog
        open={confirm !== null}
        onClose={() => {
          if (!busy) setConfirm(null);
        }}
        title={
          confirm === "delete" ? "캘린더 구독을 끌까요?" : "새 주소를 만들까요?"
        }
      >
        {confirm && (
          <div className="grid gap-5">
            <p className="text-sm leading-6 text-muted">
              {confirm === "delete"
                ? "지금 주소가 바로 끊겨요. 달력 앱의 구독도 지워 주세요."
                : "지금 주소는 바로 끊겨요. 달력 앱에 새 주소를 다시 넣어야 해요."}
            </p>
            {(error ?? (confirm === "delete" && remove.isError)) && (
              <p role="alert" className="text-sm text-danger">
                {error ?? normalizeApiError(remove.error).message}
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
                  else create();
                }}
              >
                {confirm === "delete" ? "끄기" : "새 주소 만들기"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog
        open={created !== null}
        onClose={() => setCreated(null)}
        title="구독 주소를 만들었어요"
      >
        {created !== null && (
          <div className="grid gap-5">
            <CreatedFeed feed={created} />
            <Button
              className="justify-self-end"
              onClick={() => setCreated(null)}
            >
              복사했어요, 닫기
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
