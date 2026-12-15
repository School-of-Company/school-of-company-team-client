import type {
  CiStatus,
  TaskPriority,
  TaskStatus,
} from "@/entities/task/@x/inbox";

// 계약: 서버 docs/spec/s27-inbox.md(feat/inbox-review-queue). 판정과 순서는 서버가 정한다.
export const inboxSectionKinds = [
  "REVIEW_REQUESTED",
  "MY_PULL_REQUESTS",
  "TASK_ATTENTION",
  "IN_PROGRESS",
  "COMMENTS",
  "ASSIGNED",
] as const;
export type InboxSectionKind = (typeof inboxSectionKinds)[number];

export type InboxReason =
  | "REVIEW_REQUESTED"
  | "CI_FAILED"
  | "CHANGES_REQUESTED"
  | "WAITING_FOR_REVIEW"
  | "OVERDUE"
  | "BLOCKED"
  | "DUE_SOON"
  | "IN_REVIEW"
  | "IN_PROGRESS"
  | "NEW_COMMENTS"
  | "NEWLY_ASSIGNED";

/** 2.4 리뷰 대기열 항목. 인박스 PR 항목(2.1 pullRequest)도 같은 형태다. */
export type ReviewPullRequest = {
  readonly repositoryId: number;
  readonly repositoryFullName: string;
  readonly number: number;
  /** 업무 링크 제목, PR 원본 제목, "#번호" 순서(서버가 정한다). */
  readonly title: string;
  readonly url: string;
  /** 이 저장소를 연결한 프로젝트 중 내가 읽을 수 있는 것. 업무 링크로만 보이면 빈 배열. */
  readonly projectIds: readonly string[];
  readonly draft: boolean;
  readonly ci: CiStatus;
  readonly openedAt: string | null;
  readonly waitingSince: string | null;
  readonly waitHours: number | null;
  readonly overdue: boolean;
  readonly changesRequested: boolean;
  readonly approvals: number;
  readonly author: {
    readonly userId: string;
    readonly name: string | null;
  } | null;
  readonly reviewers: readonly {
    readonly githubLogin: string;
    readonly userId: string | null;
    readonly name: string | null;
    readonly requestedAt: string | null;
  }[];
  readonly tasks: readonly {
    readonly id: string;
    readonly key: string | null;
    readonly title: string;
    readonly status: TaskStatus;
    readonly projectId: string | null;
  }[];
};

export type ReviewQueue = {
  readonly count: number;
  readonly items: readonly ReviewPullRequest[];
};

export type InboxTask = {
  readonly id: string;
  readonly key: string | null;
  readonly title: string;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly projectId: string | null;
  readonly deadline: string | null;
  readonly blocked: boolean;
  readonly blockedReason: string | null;
};

export type InboxItem = {
  readonly key: string;
  readonly section: InboxSectionKind;
  readonly reasons: readonly InboxReason[];
  readonly at: string;
  readonly isNew: boolean;
  readonly readAt: string | null;
  readonly pullRequest: ReviewPullRequest | null;
  readonly task: InboxTask | null;
  readonly comments: {
    readonly count: number;
    readonly lastAt: string;
    readonly lastAuthorId: string;
    readonly lastAuthorName: string | null;
    readonly excerpt: string;
  } | null;
  /** 미룬 항목이면 다시 나올 날짜(YYYY-MM-DD). `includeSnoozed=true` 일 때만 미룬 항목이 온다. */
  readonly snoozedUntil?: string | null;
};

export type InboxSection = {
  readonly kind: InboxSectionKind;
  readonly count: number;
  readonly newCount: number;
  readonly items: readonly InboxItem[];
};

export type Inbox = {
  readonly generatedAt: string;
  readonly snoozedCount: number;
  readonly sections: readonly InboxSection[];
};
