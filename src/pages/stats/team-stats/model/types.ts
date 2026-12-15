import type { ProjectStage } from "@/entities/project";

/** s18 `TeamStatsResponse`. 팀(`/stats/team`)과 나(`/me/stats`)가 같은 형태다. 사람 정보는 없다. */
export type StatsRange = "4w" | "12w" | "26w";

export type WeekCount = { readonly weekStart: string; readonly count: number };

export type TeamStats = {
  readonly range: StatsRange;
  readonly from: string;
  readonly to: string;
  readonly projectId: string | null;
  readonly weeks: readonly string[];
  readonly flow: {
    readonly completedPerWeek: readonly WeekCount[];
    readonly completedCount: number;
    readonly cycleTime: {
      readonly medianHours: number | null;
      readonly p75Hours: number | null;
      readonly sampleCount: number;
      readonly approximateCount: number;
    };
    readonly reviewWait: {
      readonly medianHours: number | null;
      readonly sampleCount: number;
    };
    readonly blocked: {
      readonly totalHours: number;
      readonly blockedTaskCount: number;
      readonly taskCount: number;
      readonly share: number | null;
    };
    readonly wip: number;
  };
  readonly sprint: {
    readonly sprints: readonly {
      readonly id: string;
      readonly projectId: string;
      readonly name: string;
      readonly closedAt: string | null;
      readonly plannedCount: number;
      readonly doneCount: number;
      readonly completionRate: number | null;
      readonly velocity: number;
      readonly carryOverCount: number;
      readonly carryOverRate: number | null;
    }[];
    readonly averages: {
      readonly completionRate: number | null;
      readonly velocity: number | null;
      readonly carryOverRate: number | null;
    };
  };
  /** s27 PR 지표. 서버가 아직 보내지 않으면 없다. */
  readonly pullRequests?: PullRequestStats;
  /** 팀 통계만. 개인 통계는 null. 서버가 보내지 않으면 없다. */
  readonly projects?: readonly StatsProject[] | null;
};

/**
 * 업무 완료 수는 예전 응답(`milestones.taskDone`)이나 새 응답(`taskDone`) 어느 쪽으로 와도 읽는다.
 * 둘 다 없으면 진행 칸을 그리지 않는다.
 */
export type StatsProject = {
  readonly id: string;
  readonly key: string;
  readonly name: string;
  readonly stage: ProjectStage;
  readonly taskTotal?: number;
  readonly taskDone?: number;
  readonly milestones?: {
    readonly taskTotal?: number;
    readonly taskDone?: number;
  } | null;
};

export type DurationStats = {
  readonly medianHours: number | null;
  readonly p75Hours: number | null;
  readonly sampleCount: number;
};

/** s27 2.5. 통계 범위의 프로젝트에 연결된 저장소의 PR 을 센다. 개인 통계는 그중 내가 연 PR 만이다. */
export type PullRequestStats = {
  readonly mergedPerWeek: readonly WeekCount[];
  readonly mergedCount: number;
  readonly openToMerge: DurationStats;
  readonly timeToFirstReview: DurationStats;
  readonly waitingForReview: number;
};
