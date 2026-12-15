"use client";

import { Dialog } from "@/shared/ui";
import { shortcutList } from "../model/shortcuts";

/** ? 로 여는 단축키 표. 글을 쓰는 중이거나 화이트보드 편집기 안에서는 한 글자 단축키가 동작하지 않는다. */
export function ShortcutsDialog({
  open,
  onClose,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="단축키">
      <dl className="shortcut-list">
        {shortcutList.map((item) => (
          <div key={item.label} className="shortcut-row">
            <dt>{item.label}</dt>
            <dd>
              {item.keys.map((key, index) => (
                <span key={key}>
                  {index > 0 && <span className="text-muted"> 다음 </span>}
                  <kbd>{key}</kbd>
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="planning-note mt-4">
        입력란과 화이트보드에서는 한 글자 단축키가 동작하지 않아요.
      </p>
    </Dialog>
  );
}
