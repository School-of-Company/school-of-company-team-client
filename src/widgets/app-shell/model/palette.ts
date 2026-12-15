import { routes } from "@/shared/config";

export type PaletteCommand =
  | {
      readonly id: string;
      readonly group: "명령" | "페이지" | "프로젝트";
      readonly label: string;
      readonly hint?: string;
      readonly href: string;
    }
  | {
      readonly id: "create";
      readonly group: "명령";
      readonly label: string;
      readonly hint?: string;
      readonly href?: undefined;
    };

/** 사이드바 순서와 같다. */
export const palettePages: readonly {
  readonly label: string;
  readonly href: string;
}[] = [
  { label: "내 할 일", href: routes.home },
  { label: "리뷰", href: routes.reviews },
  { label: "내 업무", href: routes.me },
  { label: "팀 공용", href: routes.team },
  { label: "프로젝트", href: routes.projects },
  { label: "화이트보드", href: routes.whiteboards },
  { label: "팀원", href: routes.members },
  { label: "통계", href: routes.stats },
  { label: "팀 문화", href: routes.culture },
  { label: "사용법", href: routes.guide },
  { label: "설정", href: routes.account },
];

const matches = (term: string, ...values: readonly string[]) =>
  values.some((value) => value.toLocaleLowerCase().includes(term));

/** 화면 안에서 바로 고르는 명령(새 업무, 페이지, 프로젝트). 업무는 서버 검색이 찾는다. */
export function paletteCommands(
  input: string,
  projects: readonly {
    readonly id: string;
    readonly key: string;
    readonly name: string;
  }[],
): readonly PaletteCommand[] {
  const term = input.trim().toLocaleLowerCase();
  const create: PaletteCommand = {
    id: "create",
    group: "명령",
    label: "새 업무",
    hint: "C",
  };
  const pages = palettePages.map((page): PaletteCommand => ({
    id: `page:${page.href}`,
    group: "페이지",
    label: page.label,
    href: page.href,
  }));
  if (!term) return [create, ...pages];
  return [
    ...(matches(term, "새 업무", "업무 만들기", "create", "new")
      ? [create]
      : []),
    ...pages.filter((page) => matches(term, page.label)),
    ...projects
      .filter((project) => matches(term, project.name, project.key))
      .slice(0, 5)
      .map((project): PaletteCommand => ({
        id: `project:${project.id}`,
        group: "프로젝트",
        label: project.name,
        hint: project.key,
        href: routes.project(project.id),
      })),
  ];
}
