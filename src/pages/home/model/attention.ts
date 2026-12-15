import type { Attention, AttentionItem, AttentionRule } from "../api/home";
import { attentionRules } from "../api/home";

export const ruleLabels: Readonly<Record<AttentionRule, string>> = {
  OVERDUE: "마감 지남",
  CI_FAILED: "CI 실패",
  REVIEW_OVERDUE: "리뷰 24시간 초과",
  BLOCKED_TOO_LONG: "2일 넘게 막힘",
  HIGH_PRIORITY_UNASSIGNED: "담당자 없는 긴급/높음 업무",
  DUE_SOON: "오늘이나 내일 마감",
  MERGED_NOT_DONE: "merge됐지만 미완료",
  SPRINT_ENDING: "스프린트 종료 임박",
};

/** 서버 정렬(규칙 순 → 날짜 → id)을 유지한 채 규칙별로 묶는다. 빈 규칙은 뺀다. */
export function groupByRule(attention: Attention) {
  return attentionRules
    .map((rule) => ({
      rule,
      items: attention.items.filter((item) => item.rule === rule),
    }))
    .filter((group) => group.items.length > 0);
}

const seoulDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Asia/Seoul 기준 날짜(YYYY-MM-DD). 서버 판정과 같은 "오늘". */
export const seoulToday = (at: string | number) =>
  seoulDate.format(new Date(at));

/** `date - today`를 일 수로. 둘 다 YYYY-MM-DD. */
export const daysFrom = (today: string, date: string) =>
  Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

/** 마감까지 남은 날을 짧게: "오늘 마감", "내일 마감", "3일 지남", "3일 남음". */
export function dueLabel(today: string, date: string) {
  const days = daysFrom(today, date);
  if (days === 0) return "오늘 마감";
  if (days === 1) return "내일 마감";
  if (days > 14)
    return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
  return days < 0 ? `${-days}일 지남` : `${days}일 남음`;
}

/** 막힌 기간: 48시간 기준이 보이게 일 단위로 내림. */
export function blockedLabel(since: string, now: number) {
  const days = Math.floor((now - Date.parse(since)) / 86_400_000);
  return `${Math.max(days, 1)}일째 막힘`;
}

export const itemKey = (item: AttentionItem) =>
  [
    item.rule,
    item.task?.id ?? item.sprint?.id,
    item.pullRequest &&
      `${item.pullRequest.repositoryFullName}#${item.pullRequest.number}`,
    item.pullRequest?.reviewerLogin,
  ].join(":");

/** 인박스가 늘 보여 주는 규칙(마감, 막힘, 리뷰 대기). */
const inboxRules: ReadonlySet<AttentionRule> = new Set([
  "OVERDUE",
  "DUE_SOON",
  "BLOCKED_TOO_LONG",
  "REVIEW_OVERDUE",
]);

/** PR 한 건을 가리키는 키(저장소 이름 #번호). */
export const pullRequestKey = (pr: {
  readonly repositoryFullName: string;
  readonly number: number;
}) => `${pr.repositoryFullName}#${pr.number}`;

/**
 * 홈의 확인 필요 패널은 인박스와 겹치지 않는 것만 보인다. CI 실패는 인박스 '내 PR'(내가 연 PR)에 있는 PR 만 뺀다.
 * 남이 연 PR 이 내 업무에 걸려 실패한 것은 인박스에 없어서 남긴다.
 */
export const withoutInboxRules = (
  attention: Attention,
  myPullRequests: ReadonlySet<string> = new Set(),
): Attention => ({
  ...attention,
  items: attention.items.filter(
    (item) =>
      !inboxRules.has(item.rule) &&
      !(
        item.rule === "CI_FAILED" &&
        item.pullRequest &&
        myPullRequests.has(pullRequestKey(item.pullRequest))
      ),
  ),
});
