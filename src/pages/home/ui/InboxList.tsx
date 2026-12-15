"use client";

import Link from "next/link";
import { useId, useState, type MouseEvent, type ReactNode } from "react";
import {
  PullRequestRow,
  reasonLabels,
  reasonTones,
  unreadKeys,
  visibleSections,
  type Inbox,
  type InboxItem,
  type InboxSection,
} from "@/entities/inbox";
import { SignalChip } from "@/entities/task";
import { routes } from "@/shared/config";
import { formatDate, relativeSince } from "@/shared/lib";
import { Button, Icon, IconButton } from "@/shared/ui";
import { useInboxActions } from "../api/inbox-actions";
import { dueLabel, seoulToday } from "../model/attention";
import { SnoozeDialog } from "./SnoozeDialog";

/** 섹션은 서버 순서 그대로. 빈 섹션은 그리지 않는다(모두 비면 화면이 빈 상태를 그린다). */
export function InboxList({
  inbox,
  includeSnoozed = false,
  onOpenTask,
}: {
  readonly inbox: Inbox;
  /** 미룬 항목도 실린 조회(미룬 항목 보기). */
  readonly includeSnoozed?: boolean;
  /** 데스크톱에서 업무를 옆 패널로 연다. 처리했으면 true. */
  readonly onOpenTask: (
    id: string,
    event: MouseEvent<HTMLAnchorElement>,
  ) => void;
}) {
  const actions = useInboxActions(includeSnoozed);
  const [snoozing, setSnoozing] = useState<{
    readonly key: string;
    readonly title: string;
  } | null>(null);
  const now = Date.parse(inbox.generatedAt);
  const today = seoulToday(inbox.generatedAt);
  return (
    <div className="my-work-groups">
      {visibleSections(inbox).map((section) => (
        <SectionView
          key={section.kind}
          section={section}
          label={section.label}
          now={now}
          today={today}
          onReadAll={() => actions.read(unreadKeys(section))}
          onOpen={(item) => (event) => {
            if (item.isNew) actions.read([item.key]);
            if (item.task) onOpenTask(item.task.id, event);
          }}
          onSnooze={(item, title) => setSnoozing({ key: item.key, title })}
          onUnsnooze={(item) => actions.unsnooze(item.key)}
        />
      ))}
      {snoozing && (
        <SnoozeDialog
          title={snoozing.title}
          onClose={() => setSnoozing(null)}
          onPick={(until) => {
            actions.snooze(snoozing.key, until);
            setSnoozing(null);
          }}
        />
      )}
    </div>
  );
}

function SectionView({
  section,
  label,
  now,
  today,
  onReadAll,
  onOpen,
  onSnooze,
  onUnsnooze,
}: {
  readonly section: InboxSection;
  readonly label: string;
  readonly now: number;
  readonly today: string;
  readonly onReadAll: () => void;
  readonly onOpen: (
    item: InboxItem,
  ) => (event: MouseEvent<HTMLAnchorElement>) => void;
  readonly onSnooze: (item: InboxItem, title: string) => void;
  readonly onUnsnooze: (item: InboxItem) => void;
}) {
  const id = useId();
  return (
    <section className="task-group" aria-labelledby={id}>
      <div className="inbox-section-header">
        <h2 id={id} className="task-group-title">
          {label}
          <span className="task-group-count tabular-nums">{section.count}</span>
          {section.newCount > 0 && (
            <span className="ui-badge badge-blue tabular-nums">
              새 {section.newCount}
            </span>
          )}
        </h2>
        {section.newCount > 0 && (
          <Button
            variant="ghost"
            className="ui-button-sm ml-auto"
            onClick={onReadAll}
          >
            모두 읽음
          </Button>
        )}
      </div>
      <ul className="list">
        {section.items.map((item) => {
          const title = item.pullRequest?.title ?? item.task?.title ?? item.key;
          const snooze = item.snoozedUntil ? (
            <>
              <span className="tabular-nums">
                {snoozedLabel(item.snoozedUntil)}
              </span>
              <Button
                variant="ghost"
                className="ui-button-sm"
                aria-label={`${title} 미루기 풀기`}
                onClick={() => onUnsnooze(item)}
              >
                미루기 풀기
              </Button>
            </>
          ) : (
            <IconButton
              variant="ghost"
              className="inbox-snooze"
              aria-label={`${title} 미루기`}
              aria-haspopup="dialog"
              onClick={() => onSnooze(item, title)}
            >
              <Icon name="clock" />
            </IconButton>
          );
          return item.pullRequest ? (
            <PullRequestRow
              key={item.key}
              pullRequest={item.pullRequest}
              reasons={item.reasons}
              at={item.at}
              now={now}
              isNew={item.isNew}
              snoozed={!!item.snoozedUntil}
              onOpen={onOpen(item)}
              actions={snooze}
            />
          ) : (
            item.task && (
              <TaskItemRow
                key={item.key}
                item={item}
                now={now}
                today={today}
                onOpen={onOpen(item)}
                actions={snooze}
              />
            )
          );
        })}
      </ul>
    </section>
  );
}

function TaskItemRow({
  item,
  now,
  today,
  onOpen,
  actions,
}: {
  readonly item: InboxItem;
  readonly now: number;
  readonly today: string;
  readonly onOpen: (event: MouseEvent<HTMLAnchorElement>) => void;
  readonly actions: ReactNode;
}) {
  const task = item.task!;
  const comments = item.comments;
  return (
    <li
      className="list-row inbox-row"
      data-new={item.isNew || undefined}
      data-snoozed={item.snoozedUntil ? true : undefined}
    >
      <Link
        href={routes.task(task.id)}
        className="list-row-main"
        onClick={onOpen}
      >
        <span className="inbox-new" aria-hidden={!item.isNew}>
          {item.isNew && <span className="sr-only">새 항목, </span>}
        </span>
        <span className="list-row-key">{task.key ?? "업무"}</span>
        <span className="list-row-title">{task.title}</span>
      </Link>
      <span className="list-row-meta">
        {item.reasons.map((reason) => (
          <SignalChip
            key={reason}
            tone={reasonTones[reason]}
            icon={reasonTones[reason] === "muted" ? "clock" : "alert"}
            title={
              reason === "BLOCKED"
                ? (task.blockedReason ?? undefined)
                : reason === "NEW_COMMENTS" && comments
                  ? `${comments.lastAuthorName ?? "팀원"}: ${comments.excerpt}`
                  : undefined
            }
          >
            {reason === "NEW_COMMENTS" && comments
              ? `${reasonLabels[reason]} ${comments.count}`
              : reasonLabels[reason]}
          </SignalChip>
        ))}
        {task.deadline && (
          <span
            className={task.deadline < today ? "text-danger" : undefined}
            title={`마감 ${formatDate(task.deadline)}`}
          >
            {dueLabel(today, task.deadline)}
          </span>
        )}
        <span>{relativeSince(item.at, now)}</span>
        {actions}
      </span>
    </li>
  );
}

/** "12월 21일까지 미룸" (날짜 문자열을 KST 날짜로 읽는다). */
const snoozedLabel = (until: string) =>
  `${formatDate(`${until}T00:00:00+09:00`, { year: undefined })}까지 미룸`;
