"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  inboxQueries,
  PullRequestRow,
  type ReviewPullRequest,
  type ReviewQueue,
} from "@/entities/inbox";
import { projectQueries } from "@/entities/project";
import { AuthGuard } from "@/features/auth";
import { normalizeApiError } from "@/shared/api";
import { routes } from "@/shared/config";
import { settledData, useKeptQuery } from "@/shared/lib";
import {
  ChipSelect,
  EmptyState,
  ListSkeleton,
  PageHeader,
  PageSkeleton,
  QueryState,
  SegmentedLinks,
} from "@/shared/ui";
import {
  byRepository,
  parseTab,
  repositoryOptions,
  reviewTabs,
  type ReviewTab,
} from "../model/tabs";

export function ReviewsPage() {
  return (
    <AuthGuard
      require="work"
      fallback={<PageSkeleton label="리뷰 불러오는 중" />}
    >
      {() => (
        <Suspense fallback={<PageSkeleton label="리뷰 불러오는 중" />}>
          <ReviewsContent />
        </Suspense>
      )}
    </AuthGuard>
  );
}

const empties: Readonly<
  Record<ReviewTab, { title: string; description: string }>
> = {
  requested: {
    title: "리뷰할 PR이 없어요",
    description: "업무에 연결된 PR에서 나에게 리뷰를 요청하면 여기에 보여요.",
  },
  mine: {
    title: "챙길 내 PR이 없어요",
    description:
      "CI가 실패했거나 변경 요청을 받았거나 리뷰를 기다리는 내 PR이 여기에 보여요.",
  },
  team: {
    title: "리뷰를 기다리는 PR이 없어요",
    description:
      "업무에 연결된 PR에 리뷰 요청이 걸리면 오래 기다린 것부터 보여요.",
  },
};

function ReviewsContent() {
  const router = useRouter();
  const pathname = usePathname() ?? routes.reviews;
  const search = useSearchParams();
  const tab = parseTab(search?.get("tab"));
  const projectId = search?.get("project") ?? "";
  const repositoryId = search?.get("repo") ?? "";
  const href = (next: Record<string, string | null>) => {
    const params = new URLSearchParams(search?.toString());
    for (const [key, value] of Object.entries(next))
      if (value === null) params.delete(key);
      else params.set(key, value);
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };
  const requested = useKeptQuery(
    useQuery({
      ...inboxQueries.myReviews(),
      enabled: tab === "requested",
    }),
  );
  // 내 PR 은 인박스 '내 PR' 섹션과 같다(CI 실패, 변경 요청, 리뷰 대기인 것). 따로 된 목록 API 는 없다.
  const mine = useKeptQuery(
    useQuery({
      ...inboxQueries.inbox(),
      enabled: tab === "mine",
      select: (inbox) =>
        inbox.sections
          .filter((section) => section.kind === "MY_PULL_REQUESTS")
          .flatMap((section) => section.items),
    }),
  );
  const team = useKeptQuery(
    useQuery({
      ...inboxQueries.teamReviews(projectId),
      enabled: tab === "team",
    }),
  );
  const projects = useQuery({
    ...projectQueries.list(),
    enabled: tab === "team",
  });
  const count =
    tab === "requested"
      ? settledData(requested)?.count
      : tab === "mine"
        ? settledData(mine)?.length
        : (() => {
            const data = settledData(team);
            return data && byRepository(data.items, repositoryId).length;
          })();
  // 경과 시간은 받은 시각 기준(렌더마다 바뀌지 않게).
  const now = Math.max(
    requested.dataUpdatedAt,
    mine.dataUpdatedAt,
    team.dataUpdatedAt,
  );
  const failed = (error: unknown) => normalizeApiError(error).message;
  return (
    <div className="grid gap-5">
      <PageHeader
        title="리뷰"
        subtitle={count === undefined ? "집계 중" : `PR ${count}개`}
      />
      <div className="page-toolbar">
        <SegmentedLinks
          label="리뷰 범위"
          items={reviewTabs.map((item) => ({
            href: href({
              tab: item.value === "requested" ? null : item.value,
              project: null,
              repo: null,
            }),
            label: item.label,
            active: item.value === tab,
          }))}
        />
        {tab === "team" && (
          <>
            <ChipSelect
              label="프로젝트"
              value={projectId}
              options={[
                { value: "", label: "프로젝트 전체" },
                ...(projects.data ?? [])
                  .filter((project) => !project.archived)
                  .map((project) => ({
                    value: project.id,
                    label: project.name,
                  })),
              ]}
              onChange={(value) =>
                router.replace(href({ project: value || null, repo: null }))
              }
            />
            <ChipSelect
              label="저장소"
              value={repositoryId}
              options={[
                { value: "", label: "저장소 전체" },
                ...repositoryOptions(team.data?.items ?? [], repositoryId),
              ]}
              onChange={(value) =>
                router.replace(href({ repo: value || null }))
              }
            />
          </>
        )}
      </div>
      {tab === "requested" && (
        <QueryState
          query={requested}
          isEmpty={(data: ReviewQueue) => data.items.length === 0}
          empty={<EmptyState {...empties.requested} />}
          skeleton={<ListSkeleton label="리뷰를 불러오는 중" rows={3} />}
          errorMessage={failed}
        >
          {(data) => <Rows items={data.items} now={now} />}
        </QueryState>
      )}
      {tab === "mine" && (
        <QueryState
          query={mine}
          empty={<EmptyState {...empties.mine} />}
          skeleton={<ListSkeleton label="내 PR을 불러오는 중" rows={3} />}
          errorMessage={failed}
        >
          {(data) => (
            <ul className="list">
              {data.map(
                (item) =>
                  item.pullRequest && (
                    <PullRequestRow
                      key={item.key}
                      pullRequest={item.pullRequest}
                      reasons={item.reasons}
                      at={item.at}
                      now={now}
                    />
                  ),
              )}
            </ul>
          )}
        </QueryState>
      )}
      {tab === "team" && (
        <QueryState
          query={team}
          isEmpty={(data: ReviewQueue) =>
            byRepository(data.items, repositoryId).length === 0
          }
          empty={<EmptyState {...empties.team} />}
          skeleton={<ListSkeleton label="팀 리뷰를 불러오는 중" rows={3} />}
          errorMessage={failed}
        >
          {(data) => (
            <Rows
              items={byRepository(data.items, repositoryId)}
              now={now}
              showPeople
            />
          )}
        </QueryState>
      )}
    </div>
  );
}

/** 대기 시작이 오래된 것부터(서버 순서). 사람별 순위는 두지 않고 PR 마다 리뷰어만 보인다. */
function Rows({
  items,
  now,
  showPeople = false,
}: {
  readonly items: readonly ReviewPullRequest[];
  readonly now: number;
  readonly showPeople?: boolean;
}) {
  return (
    <ul className="list">
      {items.map((item) => {
        const reviewers = item.reviewers
          .map((reviewer) => reviewer.name ?? reviewer.githubLogin)
          .join(", ");
        return (
          <PullRequestRow
            key={`${item.repositoryId}:${item.number}`}
            pullRequest={item}
            now={now}
            extra={
              showPeople &&
              reviewers && (
                <span className="inbox-people" title={`리뷰어 ${reviewers}`}>
                  리뷰어 {reviewers}
                </span>
              )
            }
          />
        );
      })}
    </ul>
  );
}
