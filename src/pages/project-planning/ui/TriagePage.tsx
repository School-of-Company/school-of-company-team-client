"use client";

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
import { useTriageAction, type TriageAction } from "../api/triage-actions";
import { ProjectFrame, type PlanningContext } from "./ProjectFrame";
import { TaskRow } from "./TaskRow";

/** 프로젝트 탭 "분류함": 아무도 정리하지 않은 업무를 한곳에서 정리한다(서버 계약 s29). */
export function TriagePage({ projectId }: { readonly projectId: string }) {
  return (
    <ProjectFrame projectId={projectId}>
      {(context) =>
        context.writes ? (
          <TriageList {...context} />
        ) : (
          <ErrorState title="분류함은 업무를 고칠 수 있는 사람만 볼 수 있어요" />
        )
      }
    </ProjectFrame>
  );
}

function TriageList({ project }: PlanningContext) {
  const query = useQuery(triageQueries.list(project.id));
  const data = query.data;
  const sprints = useQuery(sprintQueries.list(project.id));
  const action = useTriageAction(project.id);
  const openSprints = (sprints.data ?? []).filter(
    (sprint) => sprint.status !== "CLOSED",
  );

  const head = (
    <div className="planning-section-head">
      <h2 className="planning-subhead">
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
      {data.items.length === 0 ? (
        <EmptyState title="분류할 업무가 없어요" />
      ) : (
        <ul className="list">
          {data.items.map((item) => (
            <TriageRow
              key={item.task.id}
              item={item}
              projectId={project.id}
              members={project.members}
              sprints={openSprints}
              onAction={(next) => action.mutate(next)}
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
                await triageApi.mark(projectId, task.id);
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
