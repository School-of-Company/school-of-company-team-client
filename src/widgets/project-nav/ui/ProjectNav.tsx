"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ProjectAvatar,
  projectAccess,
  type ProjectDetail,
} from "@/entities/project";
import { triageQueries, triageVisible } from "@/entities/triage";
import type { User } from "@/entities/user";
import { routes } from "@/shared/config";

export type ProjectNavProps = {
  readonly project: ProjectDetail;
  readonly user: Pick<User, "id" | "role">;
};

// 탭 순서는 AGENTS.md의 정보 구조 규칙을 따른다.
// 진행 방식(Sprint, Kanban)은 표시용 이름이라 탭을 숨기지 않는다.
export function ProjectNav({ project, user }: ProjectNavProps) {
  const pathname = usePathname() ?? "";
  const board = routes.project(project.id);
  const within = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const access = projectAccess(project, user);
  // 분류함은 업무를 고칠 수 있는 사람(서버의 프로젝트 WRITE)에게만 보이고, 서버가 거절하면 숨긴다.
  const triageCount = useQuery({
    ...triageQueries.count(project.id),
    enabled: access.editable,
  });
  const triage = triageVisible(access.editable, triageCount.error);
  const links: {
    readonly href: string;
    readonly label: string;
    readonly active: boolean;
    readonly badge?: number;
  }[] = [
    { href: board, label: "보드", active: pathname === board },
    {
      href: routes.projectSprints(project.id),
      label: "스프린트",
      active: within(routes.projectSprints(project.id)),
    },
    ...(triage
      ? [
          {
            href: routes.projectTriage(project.id),
            label: "분류함",
            active: within(routes.projectTriage(project.id)),
            badge: triageCount.data,
          },
        ]
      : []),
    {
      href: routes.projectLinks(project.id),
      label: "링크",
      active: within(routes.projectLinks(project.id)),
    },
    {
      href: routes.projectWhiteboards(project.id),
      label: "화이트보드",
      active: within(routes.projectWhiteboards(project.id)),
    },
    ...(access.manages
      ? [
          {
            href: routes.projectSettings(project.id),
            label: "설정",
            active: within(routes.projectSettings(project.id)),
          },
        ]
      : []),
  ];
  return (
    <nav
      aria-label={`${project.name} 프로젝트 메뉴`}
      className="project-nav flex min-w-0 overflow-x-auto border-b"
    >
      {links.map(({ href, label, active, badge }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className="ui-nav-link flex shrink-0 items-center border-b-2 border-transparent font-medium"
        >
          {label}
          {!!badge && (
            <span className="ui-badge badge-blue ml-1.5 tabular-nums">
              <span className="sr-only">분류할 업무 </span>
              {badge > 99 ? "99+" : badge}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** 프로젝트 안 화면의 공통 머리: 경로 · 제목 · 탭. 보드는 자기 헤더(개수·동작)를 쓴다. */
export function ProjectHeading({
  project,
  user,
  trail,
}: ProjectNavProps & {
  /** 경로 끝에 붙는 현재 위치(예: Sprint 이름). */
  readonly trail?: readonly {
    readonly label: string;
    readonly href?: string;
  }[];
}) {
  return (
    <>
      <header className="min-w-0">
        <p className="board-breadcrumb flex-wrap">
          <Link href={routes.projects}>프로젝트</Link>
          <span aria-hidden="true">/</span>
          {trail?.length ? (
            <Link href={routes.project(project.id)}>{project.key}</Link>
          ) : (
            <span>{project.key}</span>
          )}
          {trail?.map((item) => (
            <span key={item.label} className="contents">
              <span aria-hidden="true">/</span>
              {item.href ? (
                <Link href={item.href}>{item.label}</Link>
              ) : (
                <span className="min-w-0 wrap-anywhere">{item.label}</span>
              )}
            </span>
          ))}
        </p>
        <div className="flex min-w-0 items-center gap-3">
          <ProjectAvatar project={project} />
          <h1 className="text-xl font-semibold wrap-anywhere">
            {project.name}
          </h1>
        </div>
      </header>
      {project.archived && (
        <p role="status" className="text-sm text-muted">
          아카이브된 프로젝트예요. 조회만 가능해요.
        </p>
      )}
      <ProjectNav project={project} user={user} />
    </>
  );
}
