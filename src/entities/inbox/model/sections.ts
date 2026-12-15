import { addDays, todayIso, weekday } from "@/shared/lib";
import {
  inboxSectionKinds,
  type Inbox,
  type InboxItem,
  type InboxReason,
  type InboxSection,
  type InboxSectionKind,
} from "./types";

export const sectionLabels: Readonly<Record<InboxSectionKind, string>> = {
  REVIEW_REQUESTED: "리뷰할 PR",
  MY_PULL_REQUESTS: "내 PR",
  TASK_ATTENTION: "확인이 필요한 업무",
  IN_PROGRESS: "진행 중",
  COMMENTS: "새 댓글",
  ASSIGNED: "새로 맡은 업무",
};

export const reasonLabels: Readonly<Record<InboxReason, string>> = {
  REVIEW_REQUESTED: "리뷰 요청",
  CI_FAILED: "CI 실패",
  CHANGES_REQUESTED: "변경 요청",
  WAITING_FOR_REVIEW: "리뷰 대기",
  OVERDUE: "마감 지남",
  BLOCKED: "막힘",
  DUE_SOON: "마감 임박",
  IN_REVIEW: "리뷰 중",
  IN_PROGRESS: "진행 중",
  NEW_COMMENTS: "새 댓글",
  NEWLY_ASSIGNED: "새로 맡음",
};

export const reasonTones: Readonly<
  Record<InboxReason, "danger" | "warning" | "muted">
> = {
  REVIEW_REQUESTED: "muted",
  CI_FAILED: "danger",
  CHANGES_REQUESTED: "warning",
  WAITING_FOR_REVIEW: "muted",
  OVERDUE: "danger",
  BLOCKED: "danger",
  DUE_SOON: "warning",
  IN_REVIEW: "muted",
  IN_PROGRESS: "muted",
  NEW_COMMENTS: "muted",
  NEWLY_ASSIGNED: "muted",
};

const known = (kind: string): kind is InboxSectionKind =>
  (inboxSectionKinds as readonly string[]).includes(kind);

/** 서버 순서를 그대로 두고, 화면이 모르는 섹션과 빈 섹션은 뺀다. */
export function visibleSections(
  inbox: Inbox | undefined,
): readonly (InboxSection & { readonly label: string })[] {
  return (inbox?.sections ?? [])
    .filter((section) => known(section.kind) && section.items.length > 0)
    .map((section) => ({ ...section, label: sectionLabels[section.kind] }));
}

/** 사이드바 배지 숫자: 모든 섹션의 새 항목 수. */
export const inboxNewCount = (inbox: Inbox | undefined) =>
  (inbox?.sections ?? []).reduce(
    (sum, section) => sum + (known(section.kind) ? section.newCount : 0),
    0,
  );

/** 한 섹션의 새 항목 키(‘모두 읽음’). 서버 한도 200개까지. */
export const unreadKeys = (section: InboxSection) =>
  section.items
    .filter((item) => item.isNew)
    .map((item) => item.key)
    .slice(0, 200);

const isSnoozed = (item: InboxItem) => !!item.snoozedUntil;

/** 섹션 개수는 미룬 항목을 빼고 센다(미룬 항목을 싣는 조회에서도 서버와 같다). */
const counted = (section: InboxSection, items: readonly InboxItem[]) => {
  const active = items.filter((item) => !isSnoozed(item));
  return {
    ...section,
    items,
    count: active.length,
    newCount: active.filter((item) => item.isNew).length,
  };
};

/** 읽음 직후 화면: 키의 new 표시를 끈다. 새 댓글과 새로 맡은 업무는 읽으면 사라진다(D27-h). */
export function markedRead(inbox: Inbox, keys: readonly string[]): Inbox {
  const read = new Set(keys);
  const at = new Date().toISOString();
  return {
    ...inbox,
    sections: inbox.sections.map((section) => {
      const disappear =
        section.kind === "COMMENTS" || section.kind === "ASSIGNED";
      const items = section.items
        .filter((item) => !(disappear && read.has(item.key)))
        .map((item) =>
          read.has(item.key) ? { ...item, isNew: false, readAt: at } : item,
        );
      return counted(section, items);
    }),
  };
}

/**
 * 미루기 직후 화면(D27-i). 기본 조회는 항목을 빼고, 미룬 항목을 싣는 조회(`keep`)는 제자리에 두고 날짜만 단다.
 * `until`이 null 이면 미루기를 푼 것이다. 미룬 수는 상태가 바뀐 항목 수만큼 바꾼다.
 */
export function withSnooze(
  inbox: Inbox,
  key: string,
  until: string | null,
  keep: boolean,
): Inbox {
  let delta = 0;
  const sections = inbox.sections.map((section) => {
    const target = section.items.find((item) => item.key === key);
    if (!target) return section;
    const was = isSnoozed(target);
    if (!was && until) delta = 1;
    if (was && !until) delta = -1;
    const items =
      until && !keep
        ? section.items.filter((item) => item.key !== key)
        : section.items.map((item) =>
            item.key === key ? { ...item, snoozedUntil: until } : item,
          );
    return counted(section, items);
  });
  return {
    ...inbox,
    sections,
    snoozedCount: Math.max(0, inbox.snoozedCount + delta),
  };
}

/** 미루기 선택지(KST). 다음 주 월요일은 오늘이 월요일이어도 7일 뒤다. 서버 허용 범위는 내일~90일 뒤. */
export function snoozeDates(now: number | Date = Date.now()) {
  const today = todayIso(now);
  const day = weekday(today);
  return {
    tomorrow: addDays(today, 1),
    nextMonday: addDays(today, (8 - day) % 7 || 7),
    min: addDays(today, 1),
    max: addDays(today, 90),
  };
}
