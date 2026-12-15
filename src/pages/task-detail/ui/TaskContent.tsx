import {
  githubMilestoneName,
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
import { sprintStatusLabels } from "@/entities/sprint";
import { WhiteboardChips } from "@/entities/whiteboard";
import { routes } from "@/shared/config";
import { formatDate } from "@/shared/lib";
import { Input, Select } from "@/shared/ui";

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
  sizePending = false,
  onSize,
  fieldPending = false,
  onField,
}: {
  readonly task: TaskDetail;
  readonly editable: boolean;
  readonly pending: boolean;
  readonly onStatus: (status: TaskStatus) => void;
  readonly sizePending?: boolean;
  readonly onSize?: (size: TaskSize | null) => void;
  readonly fieldPending?: boolean;
  /** 우선순위, 시작일, 마감일 바로 수정. label 은 조사를 붙인 이름. */
  readonly onField?: (body: UpdateTask, label: string) => void;
}) {
  const githubMilestone = githubMilestoneName(task.githubMilestone);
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
        {githubMilestone && (
          <div>
            <dt>마일스톤</dt>
            <dd>{githubMilestone}</dd>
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
