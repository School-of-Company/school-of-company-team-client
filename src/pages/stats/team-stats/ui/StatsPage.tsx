"use client";

import Link from "next/link";
import { Suspense, useId, type CSSProperties, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { projectQueries, stageLabels } from "@/entities/project";
import { AuthGuard } from "@/features/auth";
import { routes } from "@/shared/config";
import { formatDate } from "@/shared/lib";
import {
  Badge,
  ChipSelect,
  EmptyState,
  ErrorState,
  Icon,
  InfoTip,
  ListSkeleton,
  PageHeader,
  PageSkeleton,
  QueryState,
  SegmentedLinks,
} from "@/shared/ui";
import { statsQueries } from "../api/stats";
import {
  DEFAULT_RANGE,
  formatHours,
  projectProgress,
  formatNumber,
  formatRate,
  isProjectNotFound,
  parseRange,
  ranges,
  statsErrorMessage,
  weekLabel,
  weeklySummary,
} from "../model/format";
import type {
  PullRequestStats,
  StatsRange,
  TeamStats,
  WeekCount,
} from "../model/types";

type Scope = "team" | "me";

export function StatsPage() {
  return (
    <AuthGuard require="work">
      {() => (
        <Suspense fallback={<PageSkeleton label="통계 불러오는 중" />}>
          <StatsContent />
        </Suspense>
      )}
    </AuthGuard>
  );
}

function StatsContent() {
  const router = useRouter();
  const pathname = usePathname() ?? routes.stats;
  const search = useSearchParams();
  const scope: Scope = search?.get("view") === "me" ? "me" : "team";
  const range = parseRange(search?.get("range"));
  const projectId = search?.get("project") ?? "";
  // 필터는 아카이브 포함(D18-d). 목록 순서는 서버 순서 그대로.
  const projects = useQuery(projectQueries.list(true));
  const href = (next: Record<string, string | null>) => {
    const params = new URLSearchParams(search?.toString());
    for (const [key, value] of Object.entries(next))
      if (value === null) params.delete(key);
      else params.set(key, value);
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };
  return (
    <div className="grid gap-5">
      <PageHeader
        title="통계"
        subtitle={`최근 ${ranges.find((item) => item.value === range)?.label}`}
      />
      <div className="page-toolbar">
        <SegmentedLinks
          label="통계 범위"
          items={[
            {
              href: href({ view: null }),
              label: "팀 전체",
              active: scope === "team",
            },
            {
              href: href({ view: "me" }),
              label: (
                <>
                  내 통계
                  <span title="나만 보여요" className="stats-private">
                    <Icon name="lock" width={14} height={14} />
                    <span className="sr-only">, 나만 보여요</span>
                  </span>
                </>
              ),
              active: scope === "me",
            },
          ]}
        />
        <SegmentedLinks
          label="기간"
          items={ranges.map((item) => ({
            href: href({
              range: item.value === DEFAULT_RANGE ? null : item.value,
            }),
            label: item.label,
            active: item.value === range,
          }))}
        />
        <ChipSelect
          label="프로젝트"
          value={projectId}
          options={[
            { value: "", label: "프로젝트 전체" },
            // 목록에 없는(숨겨진) 프로젝트가 URL 에 있으면 "전체"로 잘못 보이지 않게 따로 둔다.
            ...(projectId &&
            projects.data &&
            !projects.data.some((project) => project.id === projectId)
              ? [{ value: projectId, label: "찾을 수 없는 프로젝트" }]
              : []),
            ...(projects.data ?? []).map((project) => ({
              value: project.id,
              label: project.archived
                ? `${project.name} (아카이브)`
                : project.name,
            })),
          ]}
          onChange={(value) => router.replace(href({ project: value || null }))}
        />
      </div>
      {/* 팀과 나는 다른 조회다. key 로 다시 만들어 한쪽 숫자가 다른 쪽 자리에 남지 않게 한다. */}
      <StatsBody
        key={scope}
        scope={scope}
        range={range}
        projectId={projectId}
        allProjectsHref={href({ project: null })}
      />
    </div>
  );
}

function StatsBody({
  scope,
  range,
  projectId,
  allProjectsHref,
}: {
  readonly scope: Scope;
  readonly range: StatsRange;
  readonly projectId: string;
  readonly allProjectsHref: string;
}) {
  const stats = useQuery(statsQueries.stats(scope, range, projectId));
  return (
    <QueryState
      query={stats}
      isEmpty={() => false}
      empty={null}
      skeleton={
        <ListSkeleton label="통계를 불러오는 중" rows={5} rowClassName="h-28" />
      }
      errorMessage={statsErrorMessage}
      error={(error, retry) =>
        isProjectNotFound(error) ? (
          <EmptyState
            title="프로젝트를 찾을 수 없어요"
            description="없거나 볼 수 없는 프로젝트예요."
            action={
              <Link
                href={allProjectsHref}
                className="ui-button ui-button-secondary"
              >
                프로젝트 전체 보기
              </Link>
            }
          />
        ) : (
          <ErrorState description={statsErrorMessage(error)} onRetry={retry} />
        )
      }
    >
      {(data) => (
        <div className="stats-page">
          {data.flow.cycleTime.approximateCount > 0 && (
            <p className="stats-notice" role="note">
              업무 {data.flow.cycleTime.approximateCount}개는 상태 기록 전에
              시작해서 사이클 타임이 길게 나오고 리뷰 대기와 막힘이 일부 빠질 수
              있어요.
            </p>
          )}
          <FlowSection stats={data} />
          {data.pullRequests && (
            <PullRequestSection stats={data.pullRequests} />
          )}
          <SprintSection stats={data} />
          {scope === "team" && <ProjectSection projects={data.projects} />}
          <p className="planning-note">
            최대 1분 늦게 반영돼요. 비공개 원본 업무는 세지 않아요.
          </p>
        </div>
      )}
    </QueryState>
  );
}

function Section({
  title,
  info,
  children,
}: {
  readonly title: string;
  readonly info?: ReactNode;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="stats-section" aria-labelledby={id}>
      <h2 className="stats-section-title">
        <span id={id}>{title}</span>
        {info && <InfoTip label={`${title} 설명`}>{info}</InfoTip>}
      </h2>
      {children}
    </section>
  );
}

function Metric({
  label,
  value,
  detail,
  help,
}: {
  readonly label: string;
  readonly value: string;
  readonly detail?: string;
  readonly help: string;
}) {
  return (
    <div className="stats-metric">
      <dt>
        {label} <InfoTip label={`${label} 설명`}>{help}</InfoTip>
      </dt>
      <dd className="stats-metric-value">{value}</dd>
      <dd className="stats-metric-detail">{detail ?? " "}</dd>
    </div>
  );
}

function FlowSection({ stats }: { readonly stats: TeamStats }) {
  const { flow } = stats;
  return (
    <Section title="업무 흐름">
      <dl className="stats-metrics">
        <Metric
          label="완료"
          value={`${flow.completedCount}개`}
          help="이 기간에 완료한 업무 수"
        />
        <Metric
          label="사이클 타임"
          value={formatHours(flow.cycleTime.medianHours)}
          detail={`중앙값, 느린 쪽 25% 경계 ${formatHours(flow.cycleTime.p75Hours)}, 표본 ${flow.cycleTime.sampleCount}개`}
          help="진행 중에서 완료까지 걸린 시간"
        />
        <Metric
          label="리뷰 대기"
          value={formatHours(flow.reviewWait.medianHours)}
          detail={`중앙값, 표본 ${flow.reviewWait.sampleCount}개`}
          help="리뷰에 올린 뒤 다음 단계로 넘어가기까지 걸린 시간"
        />
        <Metric
          label="막힘 비율"
          value={formatRate(flow.blocked.share)}
          detail={`${flow.blocked.taskCount}개 중 ${flow.blocked.blockedTaskCount}개, 막힌 시간 ${formatHours(flow.blocked.totalHours)}`}
          help="기간 중 한 번이라도 막힌 업무의 비율"
        />
        <Metric
          label="진행 중"
          value={`${flow.wip}개`}
          help="지금 진행 중인 업무 수"
        />
      </dl>
      <WeekBars title="주별 완료" weeks={flow.completedPerWeek} unit="개" />
    </Section>
  );
}

function PullRequestSection({ stats }: { readonly stats: PullRequestStats }) {
  return (
    <Section
      title="PR"
      info="프로젝트에 연결된 저장소의 PR을 세요. 내 통계는 그중 내가 연 PR만 세요. 비공개 저장소 PR은 내가 원본을 볼 수 있을 때만 세요."
    >
      <dl className="stats-metrics">
        <Metric
          label="merge"
          value={`${stats.mergedCount}개`}
          help="이 기간에 merge된 PR 수"
        />
        <Metric
          label="열림에서 merge까지"
          value={formatHours(stats.openToMerge.medianHours)}
          detail={`중앙값, 느린 쪽 25% 경계 ${formatHours(stats.openToMerge.p75Hours)}, 표본 ${stats.openToMerge.sampleCount}개`}
          help="PR을 연 뒤 merge까지 걸린 시간. 열린 시각을 모르는 예전 PR은 빠져요."
        />
        <Metric
          label="첫 리뷰까지"
          value={formatHours(stats.timeToFirstReview.medianHours)}
          detail={`중앙값, 느린 쪽 25% 경계 ${formatHours(stats.timeToFirstReview.p75Hours)}, 표본 ${stats.timeToFirstReview.sampleCount}개`}
          help="PR을 연 뒤 작성자가 아닌 사람이 처음 리뷰하기까지 걸린 시간. 첫 리뷰 시각은 이 지표를 추가한 날부터 기록해서, 그 전에 받은 리뷰는 표본에 없어요."
        />
        <Metric
          label="리뷰 대기"
          value={`${stats.waitingForReview}개`}
          help="지금 리뷰를 기다리는 PR 수. 초안은 빼고, 기간과 상관없이 지금 기준이에요."
        />
      </dl>
      <WeekBars title="주별 merge" weeks={stats.mergedPerWeek} unit="개" />
    </Section>
  );
}

function SprintSection({ stats }: { readonly stats: TeamStats }) {
  const { sprints, averages } = stats.sprint;
  const top = Math.max(1, ...sprints.map((item) => item.velocity));
  return (
    <Section
      title="스프린트"
      info={
        <ul>
          <li>완료율: 스프린트에 넣은 업무 중 끝낸 비율</li>
          <li>속도: 끝낸 크기 합계(S=1, M=2, L=4, XL=8)</li>
          <li>이월: 못 끝내고 다음으로 넘긴 업무 비율</li>
        </ul>
      }
    >
      {sprints.length === 0 ? (
        <EmptyState
          title="끝난 스프린트가 없어요"
          description="이 기간에 끝난 스프린트가 생기면 완료율과 속도가 보여요."
        />
      ) : (
        <div className="stats-table-wrap">
          <table className="sprint-trend-table stats-sprint-table">
            <caption className="sr-only">
              이 기간에 종료한 스프린트, 오래된 것부터
            </caption>
            <thead>
              <tr>
                <th scope="col">스프린트</th>
                <th scope="col">종료</th>
                <th scope="col">완료율</th>
                <th scope="col">속도</th>
                <th scope="col">이월</th>
              </tr>
            </thead>
            <tbody>
              {sprints.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    <Link
                      href={routes.projectSprint(item.projectId, item.id)}
                      className="hover:underline"
                    >
                      {item.name}
                    </Link>
                  </th>
                  <td>{formatDate(item.closedAt, { year: undefined })}</td>
                  <td>
                    {formatRate(item.completionRate)}
                    <span className="text-muted">
                      {" "}
                      {item.doneCount}/{item.plannedCount}
                    </span>
                  </td>
                  <td>
                    <span className="sprint-trend-velocity">
                      <span
                        className="sprint-trend-bar"
                        aria-hidden="true"
                        style={
                          {
                            "--trend-ratio": item.velocity / top,
                          } as CSSProperties
                        }
                      />
                      {item.velocity}
                    </span>
                  </td>
                  <td>
                    {formatRate(item.carryOverRate)}
                    <span className="text-muted"> {item.carryOverCount}개</span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">평균</th>
                <td />
                <td>{formatRate(averages.completionRate)}</td>
                <td>{formatNumber(averages.velocity)}</td>
                <td>{formatRate(averages.carryOverRate)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Section>
  );
}

/** 프로젝트별 업무 완료 수. 응답에 완료 수가 없으면 구역째 숨긴다. */
function ProjectSection({
  projects,
}: {
  readonly projects: TeamStats["projects"];
}) {
  const rows = (projects ?? []).flatMap((project) => {
    const progress = projectProgress(project);
    return progress ? [{ project, progress }] : [];
  });
  if (rows.length === 0) return null;
  return (
    <Section title="프로젝트 진행">
      <ul className="list">
        {rows.map(({ project, progress: { done, total } }) => {
          const percent = total ? Math.floor((done / total) * 100) : 0;
          return (
            <li key={project.id} className="list-row stats-project-row">
              <Link href={routes.project(project.id)} className="list-row-main">
                <span className="list-row-key">{project.key}</span>
                <span className="list-row-title">{project.name}</span>
              </Link>
              <Badge>{stageLabels[project.stage]}</Badge>
              <span className="planning-progress">
                <span
                  role="meter"
                  aria-label={`${project.name} 업무 진행`}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(1, total)}
                  aria-valuenow={done}
                  aria-valuetext={`${total}개 중 ${done}개 완료, ${percent}%`}
                  className="planning-progress-track"
                >
                  <span
                    className="planning-progress-fill"
                    style={{ transform: `scaleX(${percent / 100})` }}
                  />
                </span>
                <span className="planning-progress-text tabular-nums">
                  {done}/{total}
                  <span className="text-muted"> {percent}%</span>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** 주별 막대. 막대는 장식이고 글 요약과 화면 낭독용 표가 같은 숫자를 전한다. */
function WeekBars({
  title,
  weeks,
  unit,
}: {
  readonly title: string;
  readonly weeks: readonly WeekCount[];
  readonly unit: string;
}) {
  const top = Math.max(1, ...weeks.map((week) => week.count));
  const first = weeks[0];
  const last = weeks.at(-1);
  return (
    <figure className="stats-chart">
      <figcaption className="planning-subhead">{title}</figcaption>
      <div className="stats-bars" aria-hidden="true">
        {weeks.map((week) => (
          <span
            key={week.weekStart}
            className="stats-bar"
            title={`${weekLabel(week.weekStart)} 주 ${week.count}${unit}`}
            style={{ "--bar-ratio": week.count / top } as CSSProperties}
          />
        ))}
      </div>
      <div className="stats-bars-axis" aria-hidden="true">
        <span>{first ? weekLabel(first.weekStart) : ""}</span>
        <span>{last ? weekLabel(last.weekStart) : ""}</span>
      </div>
      <p className="planning-note">{weeklySummary(weeks, unit)}</p>
      <table className="sr-only">
        <caption>{title}, 오래된 주부터</caption>
        <thead>
          <tr>
            <th scope="col">주 시작</th>
            <th scope="col">수</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.weekStart}>
              <th scope="row">{weekLabel(week.weekStart)}</th>
              <td>
                {week.count}
                {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
