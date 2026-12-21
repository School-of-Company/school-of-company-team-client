import type { TaskCard } from "@/entities/task/@x/triage";

export type TriageSource = "GITHUB_IMPORT" | "AUTOLINK" | "MANUAL";

export const triageSourceLabels: Readonly<Record<TriageSource, string>> = {
  GITHUB_IMPORT: "GitHub에서 가져옴",
  AUTOLINK: "PR 자동 연결",
  MANUAL: "직접 만듦",
};

export type TriagePullRequest = {
  readonly repositoryFullName: string;
  readonly number: number;
  readonly url: string;
  readonly title: string | null;
  readonly state: "OPEN" | "CLOSED" | "MERGED" | null;
};

export type TriageItem = {
  readonly task: TaskCard;
  readonly source: TriageSource;
  readonly createdAt: string;
  readonly pullRequests: readonly TriagePullRequest[];
};

/** 서버 계약 s29 2.1. 최신부터. */
export type TriagePage = {
  readonly total: number;
  readonly page: number;
  readonly size: number;
  readonly items: readonly TriageItem[];
};
