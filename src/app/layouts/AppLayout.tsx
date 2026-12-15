"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/widgets/app-shell";
import { BoardCreateDialog } from "@/widgets/kanban-board";
import { taskKeys } from "@/entities/task";
import { inboxKeys } from "@/entities/inbox";
import { isHeadAdmin, useMe, userAvatarUrl } from "@/entities/user";
import { Avatar, useToast } from "@/shared/ui";
import { routes } from "@/shared/config";
import { LogoutButton } from "@/features/auth";

export function AppLayout({ children }: { readonly children: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: taskKeys.all }),
      queryClient.invalidateQueries({ queryKey: inboxKeys.all }),
    ]);
  return (
    <AppShell
      isHeadAdmin={me.isPending ? undefined : isHeadAdmin(me.data)}
      // ponytail: C 단축키의 새 업무는 개인 업무다. 지금 보는 프로젝트로 만드는 건 그 보드의 등록 버튼을 쓴다.
      renderQuickCreate={(close) => (
        <BoardCreateDialog
          scope="PERSONAL"
          initialStatus="BACKLOG"
          people={[]}
          onClose={close}
          onCreated={async (notice, warning) => {
            toast(notice, warning ? "error" : undefined);
            close();
            await refresh();
          }}
          onImported={(id) => {
            close();
            void refresh();
            router.push(routes.task(id));
          }}
        />
      )}
      userSlot={
        <div className="app-user">
          <span className="flex min-w-0 items-center gap-2">
            {me.data ? (
              <Avatar name={me.data.name} src={userAvatarUrl(me.data)} />
            ) : (
              <span aria-hidden="true" className="ui-avatar ui-skeleton-text" />
            )}
            <span className="min-w-0 truncate text-sm font-medium">
              {me.data?.name ?? (
                <span aria-hidden="true" className="ui-skeleton-text">
                  사용자 이름
                </span>
              )}
            </span>
          </span>
          <LogoutButton appearance="link" />
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
