import type { MouseEvent, ReactNode } from "react";
import { CiChip, SignalChip } from "@/entities/task/@x/inbox";
import { relativeSince } from "@/shared/lib";
import { repoShortName, waitLabel } from "../model/format";
import { reasonLabels, reasonTones } from "../model/sections";
import type { InboxReason, ReviewPullRequest } from "../model/types";

/** PR 한 건을 한 줄로: 무엇(저장소 #번호 제목), 왜(이유 칩), 얼마나(대기, 경과), CI. 줄 전체가 GitHub 링크다. */
export function PullRequestRow({
  pullRequest: pr,
  reasons = [],
  at,
  now,
  isNew = false,
  snoozed = false,
  onOpen,
  extra,
  actions,
}: {
  readonly pullRequest: ReviewPullRequest;
  readonly reasons?: readonly InboxReason[];
  /** 대기 중이 아닐 때 경과 시간을 잴 시각. */
  readonly at?: string | null;
  readonly now: number;
  readonly isNew?: boolean;
  /** 미룬 항목(미룬 항목 보기에서만). 흐리게 그린다. */
  readonly snoozed?: boolean;
  readonly onOpen?: (event: MouseEvent<HTMLAnchorElement>) => void;
  readonly extra?: ReactNode;
  readonly actions?: ReactNode;
}) {
  const since = at ?? pr.openedAt;
  return (
    <li
      className="list-row inbox-row"
      data-new={isNew || undefined}
      data-snoozed={snoozed || undefined}
    >
      <a
        href={pr.url}
        target="_blank"
        rel="noopener noreferrer"
        className="list-row-main"
        onClick={onOpen}
        // 가운데 버튼(새 탭)만 연 것으로 본다. 오른쪽 클릭 메뉴는 읽음으로 바꾸지 않는다.
        onAuxClick={(event) => {
          if (event.button === 1) onOpen?.(event);
        }}
      >
        <span className="inbox-new" aria-hidden={!isNew}>
          {isNew && <span className="sr-only">새 항목, </span>}
        </span>
        <span className="list-row-key" title={pr.repositoryFullName}>
          {repoShortName(pr.repositoryFullName)} #{pr.number}
        </span>
        <span className="list-row-title">{pr.title}</span>
      </a>
      <span className="list-row-meta">
        {reasons.map((reason) => (
          <SignalChip
            key={reason}
            tone={reasonTones[reason]}
            icon={reasonTones[reason] === "muted" ? "clock" : "alert"}
          >
            {reasonLabels[reason]}
          </SignalChip>
        ))}
        {extra}
        {pr.waitHours !== null ? (
          <span
            className={`tabular-nums${pr.overdue ? "text-danger" : ""}`}
            title={pr.overdue ? "24시간 넘게 기다렸어요" : undefined}
          >
            {waitLabel(pr.waitHours)}
          </span>
        ) : (
          since && <span>{relativeSince(since, now)}</span>
        )}
        <CiChip status={pr.ci} />
        {actions}
      </span>
    </li>
  );
}
