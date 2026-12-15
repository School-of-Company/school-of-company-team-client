import { useState } from "react";
import {
  agentQueueLabel,
  priorityLabels,
  sizeLabels,
  statusLabels,
  taskSizes,
  taskStatuses,
  type TaskDetail,
  type TaskSize,
  type TaskPriority,
  type TaskStatus,
  type UpdateTask,
} from "@/entities/task";
import Link from "next/link";
import type { PlanningBucket } from "@/entities/project";
import type { Milestone } from "@/entities/milestone";
import { sprintStatusLabels } from "@/entities/sprint";
import { WhiteboardChips } from "@/entities/whiteboard";
import { routes } from "@/shared/config";
import { formatDate } from "@/shared/lib";
import { Badge, Input, Select } from "@/shared/ui";

const taskPriorities = Object.keys(priorityLabels) as TaskPriority[];

/** 날짜 칸은 입력 중 중간값(연도 한 자리씩)이 저장되지 않게 칸을 떠날 때와 Enter 에서만 저장한다. */
function commitOnBlur(current: string, commit: (value: string) => void) {
  return {
    defaultValue: current,
    onBlur: (event: { currentTarget: HTMLInputElement }) => {
      if (event.currentTarget.value !== current)
        commit(event.currentTarget.value);
    },
    onKeyDown: (event: { key: string; currentTarget: HTMLInputElement }) => {
      if (event.key === "Enter") event.currentTarget.blur();
    },
  };
}

export function TaskProperties({
  task,
  editable,
  pending,
  onStatus,
  buckets,
  bucketPending,
  onBucket,
  sizePending = false,
  onSize,
  milestones,
  milestonePending = false,
  onMilestone,
  fieldPending = false,
  onField,
}: {
  readonly task: TaskDetail;
  readonly editable: boolean;
  readonly pending: boolean;
  readonly onStatus: (status: TaskStatus) => void;
  /** 프로젝트 업무일 때만. 없으면 버킷 행을 읽기 전용으로 보인다. */
  readonly buckets?: readonly PlanningBucket[];
  readonly bucketPending: boolean;
  readonly onBucket: (bucketId: string) => void;
  readonly sizePending?: boolean;
  readonly onSize?: (size: TaskSize | null) => void;
  /** 프로젝트 업무일 때만. 없으면 Milestone 행을 읽기 전용으로 보인다. */
  readonly milestones?: readonly Milestone[];
  readonly milestonePending?: boolean;
  readonly onMilestone?: (milestoneId: string) => void;
  readonly fieldPending?: boolean;
  /** 우선순위, 시작일, 마감일 바로 수정. label 은 조사를 붙인 이름. */
  readonly onField?: (body: UpdateTask, label: string) => void;
}) {
  const current = task.planningBucket ?? null;
  const choices =
    buckets?.filter(
      (bucket) => !bucket.archived || bucket.id === current?.id,
    ) ?? [];
  return (
    <aside className="task-props" aria-label="업무 속성">
      <dl>
        <div className="task-prop-control">
          <dt>상태</dt>
          <dd>
            {editable ? (
              <Select
                aria-label="상태 변경"
                value={task.status}
                disabled={pending}
                onChange={(event) => {
                  const status = taskStatuses.find(
                    (value) => value === event.target.value,
                  );
                  if (status) onStatus(status);
                }}
              >
                {taskStatuses.map((status) => (
                  <option
                    key={status}
                    value={status}
                    disabled={task.type === "TASK" && status === "REVIEW"}
                  >
                    {statusLabels[status]}
                  </option>
                ))}
              </Select>
            ) : (
              <>
                <span
                  className="status-icon"
                  data-status={task.status}
                  aria-hidden="true"
                />
                {statusLabels[task.status]}
              </>
            )}
          </dd>
        </div>
        <div className={editable && onField ? "task-prop-control" : undefined}>
          <dt>우선순위</dt>
          <dd>
            {editable && onField ? (
              <Select
                aria-label="우선순위 변경"
                value={task.priority}
                disabled={fieldPending}
                onChange={(event) => {
                  const priority = taskPriorities.find(
                    (value) => value === event.target.value,
                  );
                  if (priority && priority !== task.priority)
                    onField({ priority }, "우선순위를");
                }}
              >
                {taskPriorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {priorityLabels[priority]}
                  </option>
                ))}
              </Select>
            ) : (
              <span className="priority-label" data-priority={task.priority}>
                {priorityLabels[task.priority]}
              </span>
            )}
          </dd>
        </div>
        <div className="task-prop-control">
          <dt>크기</dt>
          <dd>
            {editable && onSize ? (
              <Select
                aria-label="크기 변경"
                value={task.size ?? ""}
                disabled={sizePending}
                onChange={(event) =>
                  onSize(
                    taskSizes.find((value) => value === event.target.value) ??
                      null,
                  )
                }
              >
                <option value="">미정</option>
                {taskSizes.map((size) => (
                  <option key={size} value={size}>
                    {size} {sizeLabels[size]}
                  </option>
                ))}
              </Select>
            ) : task.size ? (
              `${task.size} ${sizeLabels[task.size]}`
            ) : (
              <span className="text-muted">미정</span>
            )}
          </dd>
        </div>
        <div>
          <dt>타입</dt>
          <dd>{task.type === "DEV" ? "개발 업무" : "일반 업무"}</dd>
        </div>
        <div>
          <dt>담당자</dt>
          <dd>
            {task.assignees.map((person) => person.name).join(", ") || (
              <span className="text-muted">미지정</span>
            )}
          </dd>
        </div>
        {task.agentQueue && <AgentQueueRow item={task.agentQueue} />}
        {task.scope === "PROJECT" && (
          <div className="task-prop-control">
            <dt>버킷</dt>
            <dd>
              {editable && choices.length > 0 ? (
                <Select
                  aria-label="계획 버킷 변경"
                  value={current?.id ?? ""}
                  disabled={bucketPending}
                  onChange={(event) => onBucket(event.target.value)}
                >
                  <option value="">없음</option>
                  {choices.map((bucket) => (
                    <option
                      key={bucket.id}
                      value={bucket.id}
                      disabled={bucket.archived}
                    >
                      {bucket.archived ? `${bucket.name} (보관)` : bucket.name}
                    </option>
                  ))}
                </Select>
              ) : current ? (
                <>
                  {current.name}
                  {current.archived && (
                    <span className="text-muted"> (보관)</span>
                  )}
                </>
              ) : (
                <span className="text-muted">없음</span>
              )}
            </dd>
          </div>
        )}
        {task.scope === "PROJECT" && task.projectId && (
          <div>
            <dt>스프린트</dt>
            <dd>
              {task.sprint ? (
                <>
                  <Link
                    href={routes.projectSprint(task.projectId, task.sprint.id)}
                    className="hover:underline"
                  >
                    {task.sprint.name}
                  </Link>
                  <span className="text-xs text-muted">
                    {sprintStatusLabels[task.sprint.status]}
                  </span>
                </>
              ) : (
                <span className="text-muted">없음</span>
              )}
            </dd>
          </div>
        )}
        {task.scope === "PROJECT" && (
          <div className="task-prop-control">
            <dt>마일스톤</dt>
            <dd>
              {editable &&
              onMilestone &&
              milestones &&
              milestones.length > 0 ? (
                <Select
                  aria-label="마일스톤 변경"
                  value={task.milestone?.id ?? ""}
                  disabled={milestonePending}
                  onChange={(event) => onMilestone(event.target.value)}
                >
                  <option value="">없음</option>
                  {milestones.map((milestone) => (
                    <option key={milestone.id} value={milestone.id}>
                      {milestone.name}
                    </option>
                  ))}
                </Select>
              ) : task.milestone ? (
                <>
                  {task.milestone.name}
                  {task.milestone.dueDate && (
                    <span className="text-xs text-muted">
                      {formatDate(task.milestone.dueDate)}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-muted">없음</span>
              )}
            </dd>
          </div>
        )}
        {task.type === "DEV" && task.scope !== "PERSONAL" && (
          <div>
            <dt>리뷰어</dt>
            <dd>
              {task.reviewers?.length ? (
                <ul className="task-reviewers">
                  {task.reviewers.map((person) => (
                    <li key={person.id}>
                      <span>{person.name}</span>
                      {person.githubLogin && (
                        <span className="text-xs text-muted">
                          @{person.githubLogin}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-muted">없음</span>
              )}
            </dd>
          </div>
        )}
        <div>
          <dt>파트</dt>
          <dd>
            {task.part?.name ?? <span className="text-muted">미지정</span>}
          </dd>
        </div>
        {editable && onField ? (
          <>
            <div className="task-prop-control">
              <dt>시작일</dt>
              <dd>
                <Input
                  type="date"
                  aria-label="시작일 변경"
                  key={task.startDate ?? ""}
                  max={task.deadline ?? undefined}
                  disabled={fieldPending}
                  {...commitOnBlur(task.startDate ?? "", (value) =>
                    onField({ startDate: value || null }, "시작일을"),
                  )}
                />
              </dd>
            </div>
            <div className="task-prop-control">
              <dt>마감일</dt>
              <dd>
                <Input
                  type="date"
                  aria-label="마감일 변경"
                  key={task.deadline ?? ""}
                  min={task.startDate ?? undefined}
                  disabled={fieldPending}
                  {...commitOnBlur(task.deadline ?? "", (value) =>
                    onField(
                      value ? { deadline: value } : { clearDeadline: true },
                      "마감일을",
                    ),
                  )}
                />
              </dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt>시작일</dt>
              <dd className={task.startDate ? undefined : "text-muted"}>
                {task.startDate ? formatDate(task.startDate) : "없음"}
              </dd>
            </div>
            <div>
              <dt>마감일</dt>
              <dd className={task.deadline ? undefined : "text-muted"}>
                {task.deadline ? formatDate(task.deadline) : "없음"}
              </dd>
            </div>
          </>
        )}
        {task.completedAt && (
          <div>
            <dt>완료</dt>
            <dd>{formatDate(task.completedAt)}</dd>
          </div>
        )}
        {!!task.whiteboards?.length && (
          <div>
            <dt>화이트보드</dt>
            <dd>
              <WhiteboardChips whiteboards={task.whiteboards} />
            </dd>
          </div>
        )}
      </dl>
    </aside>
  );
}

function AgentQueueRow({
  item,
}: {
  readonly item: NonNullable<TaskDetail["agentQueue"]>;
}) {
  // ponytail: 처음 그린 시각으로 선점 만료를 본다. 서버도 만료된 선점을 대기로 보내므로 폴링이 맞춰 준다.
  const [now] = useState(() => Date.now());
  const label = agentQueueLabel(item, now);
  const claimed = label === "에이전트 진행 중";
  return (
    <div>
      <dt>에이전트</dt>
      <dd className="grid gap-1">
        <span>
          <Badge className="badge-blue">{label}</Badge>
        </span>
        {claimed && item.claimedBy && (
          <span className="text-xs text-muted">{item.claimedBy.name}</span>
        )}
        {item.note && <span className="text-sm">{item.note}</span>}
        {item.dueAt && (
          <span className="text-xs text-muted">
            기한 {formatDate(item.dueAt)}
          </span>
        )}
      </dd>
    </div>
  );
}
