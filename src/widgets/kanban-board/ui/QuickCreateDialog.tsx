"use client";

import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { projectAccess, projectQueries } from "@/entities/project";
import { activeUsersQueryOptions } from "@/entities/user";
import { Field, Select, Skeleton } from "@/shared/ui";
import {
  defaultPlace,
  placeProjectId,
  type QuickCreatePlace,
} from "../model/quick-create";
import { BoardCreateDialog } from "./BoardCreateDialog";

/**
 * C 단축키와 명령 팔레트의 새 업무. 기본 위치는 지금 보는 화면(프로젝트, 팀 공용)이고,
 * 그 프로젝트에 등록할 수 없거나 해당하는 화면이 없으면 개인 업무다. 위치는 창 안에서 바꿀 수 있다.
 */
export function QuickCreateDialog({
  user,
  onClose,
  onCreated,
  onImported,
}: {
  readonly user: { readonly id: string; readonly role: string };
  readonly onClose: () => void;
  readonly onCreated: (message: string, warning?: boolean) => Promise<void>;
  readonly onImported: (id: string) => void;
}) {
  const id = useId();
  const pathname = usePathname() ?? "/";
  const [opened] = useState(() => defaultPlace(pathname));
  const [chosen, setChosen] = useState<QuickCreatePlace | null>(null);
  const projects = useQuery(projectQueries.list());
  const wanted = chosen ?? opened;
  const projectId = placeProjectId(wanted);
  const detail = useQuery({
    ...projectQueries.detail(projectId ?? ""),
    enabled: projectId !== null,
  });
  const editable = !!detail.data && projectAccess(detail.data, user).editable;
  // 기본 위치의 프로젝트가 없거나 등록할 수 없으면 개인 업무로 연다. 직접 고른 프로젝트는 그대로 두고 안내한다.
  const fallback =
    chosen === null &&
    projectId !== null &&
    (detail.isError || (detail.data !== undefined && !editable));
  const place: QuickCreatePlace = fallback ? "PERSONAL" : wanted;
  const team = useQuery({
    ...activeUsersQueryOptions(),
    enabled: place === "TEAM",
  });
  const project = placeProjectId(place) ? detail.data : undefined;
  const options = (projects.data ?? []).filter((item) => !item.archived);
  return (
    <BoardCreateDialog
      scope={
        placeProjectId(place)
          ? "PROJECT"
          : place === "TEAM"
            ? "TEAM"
            : "PERSONAL"
      }
      project={project}
      people={
        project
          ? project.members.map((member) => ({
              id: member.userId,
              name: member.name,
            }))
          : place === "TEAM"
            ? (team.data ?? [])
            : []
      }
      initialStatus="BACKLOG"
      blocked={placeProjectId(place) !== null && !editable}
      onClose={onClose}
      onCreated={onCreated}
      onImported={onImported}
      header={
        <div className="mb-5">
          <Field id={id} label="등록 위치">
            <Select
              id={id}
              value={place}
              onChange={(event) =>
                setChosen(event.target.value as QuickCreatePlace)
              }
            >
              <option value="PERSONAL">개인 업무</option>
              <option value="TEAM">팀 공용</option>
              {options.map((item) => (
                <option key={item.id} value={`project:${item.id}`}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          {fallback && (
            <p role="status" className="mt-2 text-sm text-muted">
              {detail.isError
                ? "지금 보는 프로젝트를 불러오지 못해 개인 업무로 열었어요."
                : "지금 보는 프로젝트에는 업무를 등록할 수 없어 개인 업무로 열었어요."}
            </p>
          )}
          {placeProjectId(place) && detail.isPending && (
            // 입력 폼과 비슷한 높이를 잡아 프로젝트가 오면 창이 크게 늘어나지 않게 한다.
            <div
              role="status"
              aria-label="프로젝트를 확인하는 중"
              className="mt-5 grid gap-4"
            >
              <Skeleton className="h-10" />
              <Skeleton className="h-24" />
              <Skeleton className="h-10 w-1/2" />
            </div>
          )}
          {placeProjectId(place) && detail.isError && (
            <p role="alert" className="mt-2 text-sm text-danger">
              프로젝트를 불러오지 못했어요. 다른 위치를 골라 주세요.
            </p>
          )}
          {placeProjectId(place) && detail.data && !editable && (
            <p role="alert" className="mt-2 text-sm text-danger">
              이 프로젝트에는 업무를 등록할 수 없어요. 다른 위치를 골라 주세요.
            </p>
          )}
        </div>
      }
    />
  );
}
