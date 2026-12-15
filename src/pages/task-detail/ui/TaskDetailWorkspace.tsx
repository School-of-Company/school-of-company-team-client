"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { taskApi, taskKeys, TaskError } from "@/entities/task";
import { projectAccess } from "@/entities/project";
import { TaskEditor } from "@/features/edit-task";
import { TaskGithubPanel } from "@/features/link-github-issue";
import { TaskComments } from "./TaskComments";
import { TaskDiscussion } from "./TaskDiscussion";
import { TaskHistory } from "./TaskHistory";
import { TaskDocuments } from "./TaskDocuments";
import { normalizeApiError } from "@/shared/api";
import { formatDate } from "@/shared/lib";
import { Button, Dialog, useToast } from "@/shared/ui";
import { TaskProperties } from "./TaskContent";
import { TaskDescription } from "./TaskDescription";
import { TaskDetailHeader } from "./TaskDetailHeader";
import { TaskDetailSkeleton } from "./TaskDetailSkeleton";
import { useTaskDetail } from "../model/useTaskDetail";

export function TaskDetailWorkspace({
  taskId,
  user,
  headerAction,
}: {
  readonly taskId: string;
  readonly headerAction?: ReactNode;
  readonly user?: {
    readonly id: string;
    readonly role: string;
    readonly name: string;
  };
}) {
  const client = useQueryClient();
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const {
    task,
    project,
    buckets,
    milestones,
    assignees,
    taskError,
    setDenied,
    changeStatus,
    changeBucket,
    changeSize,
    changeMilestone,
    changeField,
  } = useTaskDetail(taskId);
  const remove = useMutation({
    mutationFn: () => taskApi.delete(taskId),
    onSuccess: async () => {
      client.removeQueries({ queryKey: taskKeys.detail(taskId) });
      await client.invalidateQueries({ queryKey: taskKeys.all });
      toast("업무를 삭제했어요.", "success");
      router.push("/me");
    },
    onError: (cause) => {
      toast(normalizeApiError(cause).message, "error");
      setDeleting(false);
    },
  });
  if (taskError)
    return (
      <TaskError
        error={taskError}
        retryMissing
        // 404·403 뒤에는 상세·프로젝트 쿼리를 꺼 두므로(반복 방지) 권한이 돌아오면 사람이 다시 받는다.
        // 오류가 난 그 쿼리만 다시 받는다.
        onRetry={() => {
          setDenied(null);
          void task.refetch();
          if (project.error && task.data?.projectId) void project.refetch();
        }}
      />
    );
  // 업무 첫 조회만 기다린다. 프로젝트, GitHub, 문서는 각 칸이 고정 높이 자리와 자기 로딩, 오류 상태를 가진다
  // (곁가지 조회 하나가 실패해도 화면 전체가 스켈레톤에 묶이지 않는다).
  if (task.isPending) return <TaskDetailSkeleton back={!headerAction} />;
  if (!task.data) return null;
  const data = task.data;
  const access =
    project.data && user ? projectAccess(project.data, user) : null;
  const editable = !!user && (data.scope !== "PROJECT" || !!access?.editable);
  const canDelete =
    editable &&
    !!user &&
    (data.createdBy === user.id || user.role === "LEAD" || !!access?.manages);
  const candidates = project.data
    ? project.data.members.map((member) => ({
        id: member.userId,
        name: member.name,
      }))
    : (assignees.data ?? data.assignees);
  return (
    <div className="task-detail">
      <TaskDetailHeader
        task={data}
        headerAction={headerAction}
        editable={editable}
        canDelete={canDelete}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      />
      <div className="task-detail-grid">
        <div className="task-main">
          {project.data?.archived && (
            <p className="text-sm text-muted">
              아카이브된 프로젝트예요. 조회만 가능해요.
            </p>
          )}
          {project.isError && (
            <TaskError
              error={project.error}
              onRetry={() => void project.refetch()}
            />
          )}
          <TaskProperties
            task={data}
            editable={editable}
            pending={changeStatus.isPending}
            onStatus={(status) => {
              if (!changeStatus.isPending) changeStatus.mutate(status);
            }}
            buckets={buckets.data}
            bucketPending={changeBucket.isPending}
            onBucket={(bucketId) => {
              if (!changeBucket.isPending) changeBucket.mutate(bucketId);
            }}
            sizePending={changeSize.isPending}
            onSize={(size) => {
              if (!changeSize.isPending) changeSize.mutate(size);
            }}
            milestones={milestones.data}
            milestonePending={changeMilestone.isPending}
            onMilestone={(milestoneId) => {
              if (!changeMilestone.isPending)
                changeMilestone.mutate(milestoneId);
            }}
            fieldPending={changeField.isPending}
            onField={(body, label) => {
              if (!changeField.isPending) changeField.mutate({ body, label });
            }}
          />
          <TaskDescription task={data} />
          <div className="task-github-slot">
            <TaskGithubPanel
              task={data}
              editable={editable}
              onAccessLost={setDenied}
              onComplete={() => {
                if (!changeStatus.isPending) changeStatus.mutate("DONE");
              }}
              completing={changeStatus.isPending}
            />
          </div>
          <section>
            <h2 className="task-section-title">활동</h2>
            <dl className="task-activity">
              <div>
                <dt>생성</dt>
                <dd>{formatDate(data.createdAt)}</dd>
              </div>
              <div>
                <dt>최근 수정</dt>
                <dd>{formatDate(data.updatedAt)}</dd>
              </div>
            </dl>
            <TaskHistory taskId={data.id} />
          </section>
          <TaskComments taskId={data.id} viewer={user} />
          {data.scope !== "PERSONAL" && (
            <TaskDiscussion
              taskId={data.id}
              manages={user?.role === "LEAD" || !!access?.manages}
              onAccessLost={setDenied}
            />
          )}
          {data.scope !== "PERSONAL" && <TaskDocuments taskId={data.id} />}
        </div>
      </div>
      <Dialog
        open={editing}
        onClose={() => {
          if (!saving) setEditing(false);
        }}
        title="업무 수정"
      >
        {editing && (
          <TaskEditor
            scope={data.scope}
            initial={data}
            project={project.data}
            buckets={buckets.data ?? []}
            milestones={milestones.data ?? []}
            candidates={candidates}
            onCancel={() => setEditing(false)}
            onUpdate={async (body) => {
              setSaving(true);
              try {
                await taskApi.update(taskId, body);
                await client.invalidateQueries({ queryKey: taskKeys.all });
                setEditing(false);
                toast("업무를 수정했어요.", "success");
              } catch (cause) {
                const problem = normalizeApiError(cause);
                if (problem.status === 403 || problem.status === 404)
                  setDenied(cause);
                throw cause;
              } finally {
                setSaving(false);
              }
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={deleting}
        onClose={() => {
          if (!remove.isPending) setDeleting(false);
        }}
        title="업무를 삭제할까요?"
      >
        <p className="mb-6 text-sm text-muted">
          업무를 삭제해도 외부 Issue, PR, Discord 대화는 삭제하지 않아요.
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            disabled={remove.isPending}
            onClick={() => setDeleting(false)}
          >
            취소
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() => {
              if (!remove.isPending) remove.mutate();
            }}
          >
            삭제
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
