export const settingsSections = [
  { id: "general", label: "기본 정보" },
  { id: "members", label: "멤버와 권한" },
  { id: "integrations", label: "연동" },
  { id: "notifications", label: "알림" },
] as const;

export type SettingsSection = (typeof settingsSections)[number]["id"];

/** `/projects/:id/settings/:section` 의 섹션. 기본 정보는 `/settings` 그대로다. */
export const sectionPath = (settingsPath: string, section: SettingsSection) =>
  section === "general" ? settingsPath : `${settingsPath}/${section}`;

/**
 * 주소에서 섹션을 고른다. 경로 조각이 먼저고, 예전 `?tab=` 주소는 같은 섹션으로 읽는다.
 * 모르는 값과 없어진 섹션(계획 버킷, 자동화, 접수 양식)은 기본 정보다.
 */
export function resolveSection(
  segment: string | undefined,
  legacyTab: string | null | undefined,
): SettingsSection {
  const wanted = segment ?? legacyTab ?? "general";
  return (
    settingsSections.find((section) => section.id === wanted)?.id ?? "general"
  );
}

/** `/projects/x/settings/members/...` → "members". 설정 경로 아래가 없으면 undefined. */
export const sectionSegment = (pathname: string) =>
  /\/settings\/([^/?#]+)/.exec(pathname)?.[1];
