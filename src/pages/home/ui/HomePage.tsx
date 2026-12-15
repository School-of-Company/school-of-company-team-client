"use client";

import Link from "next/link";
import { Suspense, useState, type MouseEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { inboxQueries, visibleSections, type Inbox } from "@/entities/inbox";
import type { User } from "@/entities/user";
import { AuthGuard } from "@/features/auth";
import {
  BoardDetailPanel,
  type BoardDetailComponent,
} from "@/widgets/kanban-board";
import { routes } from "@/shared/config";
import { formatDate, settledData, useKeptQuery } from "@/shared/lib";
import {
  EmptyState,
  Icon,
  ListSkeleton,
  PageHeader,
  QueryState,
} from "@/shared/ui";
import { normalizeApiError } from "@/shared/api";
import { homeQueries, type ActiveSprint } from "../api/home";
import {
  pullRequestKey,
  seoulToday,
  withoutInboxRules,
} from "../model/attention";
import { AttentionSection } from "./AttentionSection";
import { InboxList } from "./InboxList";
import { Panel } from "./parts";

/** 내 할 일(인박스). 맡은 업무 전체는 /me 보드에 있다. */
export function HomePage({
  Detail,
}: {
  readonly Detail?: BoardDetailComponent;
}) {
  return (
    <AuthGuard require="work" fallback={<HomeSkeleton />}>
      {(user) => (
        <Suspense fallback={<HomeSkeleton />}>
          <HomeContent user={user} Detail={Detail} />
        </Suspense>
      )}
    </AuthGuard>
  );
}

function HomeContent({
  user,
  Detail,
}: {
  readonly user: User;
  readonly Detail?: BoardDetailComponent;
}) {
  // 일시 장애면 마지막 내용을 두고, 권한·존재 오류(4xx)면 바로 비운다(볼 수 없게 된 PR 이 남지 않게).
  // `?snoozed=1`: 미룬 항목도 제자리에 보이고 미루기를 풀 수 있다.
  const includeSnoozed = useSearchParams()?.get("snoozed") === "1";
  const inbox = useKeptQuery(useQuery(inboxQueries.inbox(includeSnoozed)));
  // 인박스에 없는 것만 아래에 둔다: 진행 중 스프린트, 인박스 밖 확인 필요 규칙(PM 프로젝트 범위 포함).
  const home = useQuery(homeQueries.mine());
  const [selected, setSelected] = useState<string | null>(null);
  const openTask = (id: string, event: MouseEvent<HTMLAnchorElement>) => {
    if (
      !Detail ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !window.matchMedia("(min-width: 768px)").matches
    )
      return;
    event.preventDefault();
    setSelected(id);
  };
  return (
    <div className="my-work">
      <HomeHeader
        inbox={settledData(inbox)}
        failed={inbox.isError}
        includeSnoozed={includeSnoozed}
      />
      <QueryState
        query={inbox}
        isEmpty={(data) => visibleSections(data).length === 0}
        empty={
          <EmptyState
            title="지금 할 일이 없어요"
            description="리뷰 요청, 새 댓글, 새로 맡은 업무가 생기면 여기에 보여요."
          />
        }
        skeleton={<ListSkeleton label="내 할 일을 불러오는 중" rows={4} />}
        errorMessage={(error) => normalizeApiError(error).message}
      >
        {(data) => (
          <InboxList
            inbox={data}
            includeSnoozed={includeSnoozed}
            onOpenTask={openTask}
          />
        )}
      </QueryState>
      {home.data && (
        <>
          <AttentionSection
            user={user}
            mine={withoutInboxRules(
              home.data.attention,
              new Set(
                (inbox.data?.sections ?? [])
                  .filter((section) => section.kind === "MY_PULL_REQUESTS")
                  .flatMap((section) => section.items)
                  .flatMap((item) =>
                    item.pullRequest ? [pullRequestKey(item.pullRequest)] : [],
                  ),
              ),
            )}
            today={seoulToday(home.data.generatedAt)}
            now={Date.parse(home.data.generatedAt)}
          />
          {home.data.activeSprints.length > 0 && (
            <Panel
              id="home-sprints"
              title="진행 중 스프린트"
              meta={`${home.data.activeSprints.length}개`}
            >
              <ul className="list">
                {home.data.activeSprints.map((sprint) => (
                  <SprintRow key={sprint.id} sprint={sprint} />
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
      {Detail && selected && (
        <BoardDetailPanel
          taskId={selected}
          user={user}
          Detail={Detail}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

function SprintRow({ sprint }: { readonly sprint: ActiveSprint }) {
  const total = Object.values(sprint.counts).reduce((sum, n) => sum + n, 0);
  const done = sprint.counts.DONE;
  return (
    <li className="list-row">
      <Link
        href={routes.projectSprint(sprint.projectId, sprint.id)}
        className="list-row-main"
      >
        <span className="list-row-key" title={sprint.projectName}>
          {sprint.projectKey}
        </span>
        <span className="list-row-title">{sprint.name}</span>
      </Link>
      <span className="list-row-meta">
        <span className={sprint.daysLeft < 0 ? "text-danger" : undefined}>
          {sprintLeft(sprint.daysLeft)}
        </span>
        {sprint.myOpenCount > 0 && (
          <span>내 열린 업무 {sprint.myOpenCount}</span>
        )}
        <progress
          className="home-progress"
          value={done}
          max={Math.max(total, 1)}
          aria-label={`완료 ${done} / 전체 ${total}`}
        />
        <span className="tabular-nums" aria-hidden="true">
          {done}/{total}
        </span>
      </span>
    </li>
  );
}

const sprintLeft = (days: number) =>
  days === 0
    ? "오늘 종료"
    : days === 1
      ? "내일 종료"
      : days < 0
        ? `종료일 ${-days}일 지남`
        : `${days}일 남음`;

/** 부제는 새 항목과 미룬 항목 수. 집계 전에도 같은 줄을 잡는다. */
function subtitle(inbox: Inbox | undefined, failed: boolean) {
  if (!inbox) return failed ? "할 일 수를 불러오지 못했어요" : "집계 중";
  const fresh = visibleSections(inbox).reduce(
    (sum, section) => sum + section.newCount,
    0,
  );
  const parts = [
    formatDate(inbox.generatedAt, { year: undefined, weekday: "long" }),
    fresh > 0 ? `새 항목 ${fresh}개` : "새 항목 없음",
    ...(inbox.snoozedCount > 0 ? [`미룬 항목 ${inbox.snoozedCount}개`] : []),
  ];
  return parts.join(", ");
}

/** 머리글은 데이터와 상관없는 고정 모양이라 대기 중에도 그대로 그린다. */
function HomeHeader({
  inbox,
  failed = false,
  includeSnoozed = false,
}: {
  readonly inbox?: Inbox;
  readonly failed?: boolean;
  readonly includeSnoozed?: boolean;
}) {
  return (
    <PageHeader
      title="내 할 일"
      subtitle={subtitle(inbox, failed)}
      actions={
        <>
          {(includeSnoozed || (inbox?.snoozedCount ?? 0) > 0) && (
            <Link
              href={includeSnoozed ? routes.home : `${routes.home}?snoozed=1`}
              className="ui-button ui-button-ghost"
              aria-pressed={includeSnoozed}
            >
              <span>미룬 항목 보기</span>
            </Link>
          )}
          <Link
            href={`${routes.me}?create=1`}
            className="ui-button ui-button-primary"
          >
            <span>
              <Icon name="plus" />
              업무 등록
            </span>
          </Link>
        </>
      }
    />
  );
}

/** 인증 확인, Suspense 대기 자리: 실제 머리글 + 목록 자리. */
function HomeSkeleton() {
  return (
    <div className="my-work">
      <HomeHeader />
      <ListSkeleton label="내 할 일을 불러오는 중" rows={4} />
    </div>
  );
}
