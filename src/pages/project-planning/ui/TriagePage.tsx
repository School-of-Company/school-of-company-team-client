"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { sprintApi, sprintQueries, type Sprint } from "@/entities/sprint";
import {
  SignalChip,
  TaskError,
  type SignalTone,
  statusLabels,
  taskApi,
  taskStatuses,
  type TaskStatus,
} from "@/entities/task";
import {
  triageApi,
  triageQueries,
  triageSourceLabels,
  type TriageItem,
  type TriagePullRequest,
} from "@/entities/triage";
import { formatDate } from "@/shared/lib";
import {
  Button,
  ChipSelect,
  EmptyState,
  ErrorState,
  InfoTip,
  ListSkeleton,
  StaleNotice,
} from "@/shared/ui";
import {
  TriagePartlyDone,
  useTriageAction,
  type TriageAction,
} from "../api/triage-actions";
import { ProjectFrame, type PlanningContext } from "./ProjectFrame";
import { TaskRow } from "./TaskRow";

/** 프로젝트 탭 "분류함": 아무도 정리하지 않은 업무를 한곳에서 정리한다(서버 계약 s29). */
export function TriagePage({ projectId }: { readonly projectId: string }) {
  return (
    <ProjectFrame projectId={projectId}>
      {(context) =>
        context.writes ? (
          <TriageList {...context} />
        ) : context.project.archived ? (
          <ErrorState title="아카이브된 프로젝트는 분류함을 쓸 수 없어요" />
        ) : (
          <ErrorState title="분류함은 업무를 고칠 수 있는 사람만 볼 수 있어요" />
        )
      }
    </ProjectFrame>
  );
}

function TriageList({ project, manages }: PlanningContext) {
  const query = useQuery(triageQueries.list(project.id));
  const data = query.data;
  // Sprint에 넣기는 프로젝트 ADMIN(PM, 헤드 어드민)만 할 수 있다(s4 D4-c). 참여자는 Sprint 목록도 받지 않는다.
  const sprints = useQuery({
    ...sprintQueries.list(project.id),
    enabled: manages,
  });
  const action = useTriageAction(project.id);
  const list = useRef<HTMLUListElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // 줄을 정리하면 그 줄이 사라지므로 포커스를 같은 자리의 다음 줄(마지막이면 앞 줄, 없으면 제목)로 옮긴다.
  const focusAt = useRef<number | null>(null);
  const items = data?.items;
  useEffect(() => {
    const index = focusAt.current;
    if (index === null || !items) return;
    focusAt.current = null;
    const rows = list.current?.querySelectorAll<HTMLElement>(
      ":scope > li .plan-task-title a",
    );
    const target = rows?.length
      ? rows[Math.min(index, rows.length - 1)]
      : heading.current;
    target?.focus();
  }, [items]);
  const openSprints = (sprints.data ?? []).filter(
    (sprint) => sprint.status !== "CLOSED",
  );

  const head = (
    <div className="planning-section-head">
      <h2 ref={heading} tabIndex={-1} className="planning-subhead">
        분류함
        {data && <span className="tabular-nums">{data.total}</span>}
        <InfoTip label="분류함 설명">
          담당자와 Sprint가 한 번도 정해지지 않은 업무가 최신순으로 모여요.
          담당자를 정하거나 Sprint에 넣거나 상태를 바꾸거나 분류 완료를 누르면
          목록에서 빠져요.
        </InfoTip>
      </h2>
    </div>
  );

  if (!data) {
    if (query.isError)
      return (
        <section className="grid gap-3">
          {head}
          <TaskError error={query.error} onRetry={() => void query.refetch()} />
        </section>
      );
    return (
      <section className="grid gap-3">
        {head}
        <ListSkeleton label="분류함 불러오는 중" />
      </section>
    );
  }

  return (
    <section className="triage-list grid gap-3">
      {head}
      <StaleNotice query={query} />
      {data.total > data.items.length && (
        <p className="text-sm text-muted">
          최신 {data.items.length}건만 보여요. 정리하면 다음 업무가 올라와요.
        </p>
      )}
      {data.items.length === 0 ? (
        <EmptyState title="분류할 업무가 없어요" />
      ) : (
        <ul ref={list} className="list">
          {data.items.map((item, index) => (
            <TriageRow
              key={item.task.id}
              item={item}
              projectId={project.id}
              members={project.members}
              sprints={manages ? openSprints : []}
              onAction={(next) => {
                focusAt.current = index;
                action.mutate(next);
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

const prTones: Readonly<
  Record<NonNullable<TriagePullRequest["state"]>, SignalTone>
> = {
  OPEN: "success",
  MERGED: "merged",
  CLOSED: "muted",
};

function TriageRow({
  item,
  projectId,
  members,
  sprints,
  onAction,
}: {
  readonly item: TriageItem;
  readonly projectId: string;
  readonly members: PlanningContext["project"]["members"];
  readonly sprints: readonly Sprint[];
  readonly onAction: (action: TriageAction) => void;
}) {
  const { task } = item;
  const statuses = taskStatuses.filter(
    // 일반 업무(TASK)는 리뷰 상태로 옮길 수 없다(서버 규칙).
    (status) =>
      status === task.status || task.type === "DEV" || status !== "REVIEW",
  );
  const run = (failure: string, call: () => Promise<unknown>) =>
    onAction({ taskId: task.id, run: call, failure });
  return (
    <TaskRow
      task={task}
      meta={
        <>
          <span>{triageSourceLabels[item.source]}</span>
          <time dateTime={item.createdAt} className="tabular-nums">
            {formatDate(item.createdAt)}
          </time>
          {item.pullRequests.map((pr) => (
            <a
              key={`${pr.repositoryFullName}#${pr.number}`}
              href={pr.url}
              target="_blank"
              rel="noreferrer"
              title={pr.title ?? undefined}
            >
              <SignalChip
                tone={pr.state ? prTones[pr.state] : "muted"}
                icon="merge"
              >
                {pr.repositoryFullName.split("/").pop()} #{pr.number}
              </SignalChip>
            </a>
          ))}
        </>
      }
      action={
        <span className="triage-actions">
          <ChipSelect
            label={`${task.title} 담당자`}
            value=""
            options={[
              { value: "", label: "담당자 정하기" },
              ...members.map((member) => ({
                value: member.userId,
                label: member.name,
              })),
            ]}
            onChange={(userId) => {
              if (userId)
                run("담당자를 정하지 못했어요.", () =>
                  taskApi.update(task.id, { assigneeIds: [userId] }),
                );
            }}
          />
          {sprints.length > 0 && (
            <ChipSelect
              label={`${task.title} Sprint`}
              value=""
              options={[
                { value: "", label: "Sprint에 넣기" },
                ...sprints.map((sprint) => ({
                  value: sprint.id,
                  label: sprint.name,
                })),
              ]}
              onChange={(sprintId) => {
                if (sprintId)
                  run("Sprint에 넣지 못했어요.", () =>
                    sprintApi.addTasks(projectId, sprintId, [task.id]),
                  );
              }}
            />
          )}
          <ChipSelect<TaskStatus>
            label={`${task.title} 상태`}
            value={task.status}
            options={statuses.map((status) => ({
              value: status,
              label: statusLabels[status],
            }))}
            onChange={(status) => {
              if (status === task.status) return;
              // 상태만 바꾸면 서버 기준으로는 아직 분류 전이라, 바꾼 뒤 분류 완료도 함께 누른다.
              run("상태를 바꾸지 못했어요.", async () => {
                await taskApi.move(task.id, {
                  status,
                  prevId: null,
                  nextId: null,
                });
                await triageApi.mark(projectId, task.id).catch((cause) => {
                  throw new TriagePartlyDone(
                    "상태는 바꿨지만 분류 완료로 두지 못했어요.",
                    cause,
                  );
                });
              });
            }}
          />
          <Button
            variant="secondary"
            className="ui-button-sm"
            aria-label={`${task.title} 분류 완료`}
            onClick={() =>
              run("분류 완료로 두지 못했어요.", () =>
                triageApi.mark(projectId, task.id),
              )
            }
          >
            분류 완료
          </Button>
        </span>
      }
    />
  );
}
