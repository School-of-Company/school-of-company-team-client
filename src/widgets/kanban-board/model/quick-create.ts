/** 빠른 등록(C)의 등록 위치. 값은 등록 위치 선택 상자의 value 와 같다. */
export type QuickCreatePlace = "PERSONAL" | "TEAM" | `project:${string}`;

/** 지금 보는 화면이 정하는 기본 위치: 프로젝트 화면이면 그 프로젝트, 팀 공용 보드면 팀 공용, 나머지는 개인 업무. */
export function defaultPlace(pathname: string): QuickCreatePlace {
  const project = /^\/projects\/([^/?#]+)/.exec(pathname)?.[1];
  if (project) return `project:${decodeURIComponent(project)}`;
  if (pathname === "/team" || pathname.startsWith("/team/")) return "TEAM";
  return "PERSONAL";
}

export const placeProjectId = (place: QuickCreatePlace) =>
  place.startsWith("project:") ? place.slice("project:".length) : null;
