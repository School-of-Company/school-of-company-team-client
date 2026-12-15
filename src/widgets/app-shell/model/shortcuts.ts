import { routes } from "@/shared/config";

export type ShortcutAction =
  | { readonly type: "create" }
  | { readonly type: "help" }
  | { readonly type: "go"; readonly href: string };

/** G 다음 키를 기다리는 시간. */
export const SEQUENCE_MS = 1000;

type KeyLike = {
  readonly key: string;
  /** 물리 키(KeyC 등). 한글 자판이면 key 가 "ㅊ"처럼 와서 이것으로 읽는다. */
  readonly code?: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly repeat?: boolean;
  readonly isComposing?: boolean;
  readonly defaultPrevented?: boolean;
  readonly target: EventTarget | null;
};

type ElementLike = {
  readonly tagName?: string;
  readonly isContentEditable?: boolean;
  readonly closest?: (selector: string) => unknown;
};

/** 글을 쓰는 중인 곳(입력란, 편집 영역)과 화이트보드 편집기 안이면 한 글자 단축키를 받지 않는다. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as ElementLike | null;
  if (!element || typeof element !== "object") return false;
  const tag = element.tagName?.toUpperCase();
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    element.isContentEditable === true ||
    !!element.closest?.(
      "[contenteditable='true'], .excalidraw, [role='application']",
    )
  );
}

export const shortcutList: readonly {
  readonly keys: readonly string[];
  readonly label: string;
}[] = [
  { keys: ["C"], label: "새 업무" },
  { keys: ["⌘K 또는 Ctrl K"], label: "명령 팔레트" },
  { keys: ["G", "I"], label: "내 할 일로 이동" },
  { keys: ["G", "R"], label: "리뷰로 이동" },
  { keys: ["?"], label: "단축키 보기" },
];

/**
 * 한 글자 단축키 판정. `pendingG`는 G 를 누른 시각(없으면 null).
 * `blocked`는 대화상자가 열려 있거나 화이트보드 편집기가 화면에 있을 때.
 */
export function resolveShortcut(
  event: KeyLike,
  pendingG: number | null,
  now: number,
  blocked = false,
): {
  readonly action: ShortcutAction | null;
  readonly pendingG: number | null;
} {
  const none = { action: null, pendingG: null };
  if (
    blocked ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.repeat ||
    event.isComposing ||
    event.defaultPrevented ||
    isTypingTarget(event.target)
  )
    return none;
  // 영문 글자가 아니면(한글 자판의 "ㅊ" 등) 물리 키 위치로 읽는다. "?"는 기호라 key 그대로 본다.
  const key = /^[a-z]$/i.test(event.key)
    ? event.key.toLowerCase()
    : /^Key[A-Z]$/.test(event.code ?? "") && event.key !== "?"
      ? event.code!.slice(3).toLowerCase()
      : event.key;
  if (pendingG !== null && now - pendingG <= SEQUENCE_MS) {
    if (key === "i")
      return { action: { type: "go", href: routes.home }, pendingG: null };
    if (key === "r")
      return { action: { type: "go", href: routes.reviews }, pendingG: null };
  }
  if (key === "g") return { action: null, pendingG: now };
  if (key === "c") return { action: { type: "create" }, pendingG: null };
  if (key === "?") return { action: { type: "help" }, pendingG: null };
  return none;
}
