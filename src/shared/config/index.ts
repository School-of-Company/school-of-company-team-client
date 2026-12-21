export const routes = {
  login: "/login",
  pending: "/pending",
  connectDiscord: "/connect-discord",
  home: "/",
  me: "/me",
  members: "/members",
  team: "/team",
  projects: "/projects",
  project: (projectId: string) => `/projects/${encodeURIComponent(projectId)}`,
  /** section 은 설정 섹션 경로(members, integrations 등). 없으면 기본 정보다. */
  projectSettings: (projectId: string, section?: string) =>
    `/projects/${encodeURIComponent(projectId)}/settings${section ? `/${section}` : ""}`,
  projectSprints: (projectId: string) =>
    `/projects/${encodeURIComponent(projectId)}/sprints`,
  projectSprint: (projectId: string, sprintId: string) =>
    `/projects/${encodeURIComponent(projectId)}/sprints/${encodeURIComponent(sprintId)}`,
  projectTriage: (projectId: string) =>
    `/projects/${encodeURIComponent(projectId)}/triage`,
  projectLinks: (projectId: string) =>
    `/projects/${encodeURIComponent(projectId)}/links`,
  projectWhiteboards: (projectId: string) =>
    `/projects/${encodeURIComponent(projectId)}/whiteboards`,
  task: (taskId: string) => `/tasks/${encodeURIComponent(taskId)}`,
  whiteboards: "/whiteboards",
  whiteboard: (id: string) => `/whiteboards/${encodeURIComponent(id)}`,
  stats: "/stats",
  reviews: "/reviews",
  culture: "/culture",
  guide: "/guide",
  admin: "/admin",
  account: "/account",
} as const;

export const BOARD_POLL_INTERVAL = 10_000;
