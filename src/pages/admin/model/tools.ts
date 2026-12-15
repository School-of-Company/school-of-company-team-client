// 서버 docs/spec/s26-pr-autolink.md 6절(백필)과 s28-discord-commands.md 4절(명령 등록).
import { normalizeApiError } from "@/shared/api";

export type BackfillChange =
  "CREATED" | "CLOSING_UPGRADED" | "CLOSING_DOWNGRADED";

export interface BackfillLink {
  readonly taskId: string;
  readonly taskKey: string;
  readonly repositoryFullName: string;
  readonly number: number;
  readonly closing: boolean;
  readonly change: BackfillChange;
}

export interface BackfillResult {
  readonly dryRun: boolean;
  readonly repositories: number;
  readonly pullRequestsScanned: number;
  readonly linksCreated: number;
  readonly closingUpgraded: number;
  readonly closingDowngraded: number;
  readonly links: readonly BackfillLink[];
  readonly failedRepositories: readonly string[];
}

export interface RegisteredCommands {
  readonly registered: readonly string[];
}

export const backfillChangeLabels: Record<BackfillChange, string> = {
  CREATED: "새 링크",
  CLOSING_UPGRADED: "닫는 링크로 올림",
  CLOSING_DOWNGRADED: "닫지 않는 링크로 내림",
};

/** 수치 한 줄. 미리보기는 바뀔 수, 실행은 바뀐 수다. */
export function backfillMetrics(result: BackfillResult) {
  return [
    { label: "살펴본 저장소", value: result.repositories },
    { label: "살펴본 PR", value: result.pullRequestsScanned },
    { label: backfillChangeLabels.CREATED, value: result.linksCreated },
    {
      label: backfillChangeLabels.CLOSING_UPGRADED,
      value: result.closingUpgraded,
    },
    {
      label: backfillChangeLabels.CLOSING_DOWNGRADED,
      value: result.closingDowngraded,
    },
  ];
}

export const backfillChanges = (result: BackfillResult) =>
  result.linksCreated + result.closingUpgraded + result.closingDowngraded;

export function backfillHeadline(result: BackfillResult) {
  const changes = backfillChanges(result);
  if (result.dryRun)
    return changes === 0
      ? "바꿀 링크가 없어요"
      : `링크 ${changes}개가 바뀌어요`;
  return changes === 0 ? "바꾼 링크가 없어요" : `링크 ${changes}개를 바꿨어요`;
}

export const commandsMessage = ({ registered }: RegisteredCommands) =>
  `${registered.map((name) => `/${name}`).join(", ")} 명령어를 등록했어요.`;

/** 도구 오류 한 줄. 403 은 권한, 503 은 서버 설정이 빠진 경우다. */
export function toolErrorMessage(error: unknown) {
  const problem = normalizeApiError(error);
  if (problem.status === 403) return "헤드 어드민만 쓸 수 있어요.";
  if (problem.code === "DISCORD_NOT_CONFIGURED")
    return "서버에 Discord 설정이 없어 등록하지 못했어요. 운영자에게 Discord 환경 변수 설정을 요청해 주세요.";
  if (problem.code === "GITHUB_NOT_CONFIGURED")
    return "서버에 GitHub App 설정이 없어 연결하지 못했어요.";
  return problem.message;
}
