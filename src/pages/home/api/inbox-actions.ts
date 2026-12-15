"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  inboxApi,
  inboxKeys,
  markedRead,
  withSnooze,
  type Inbox,
} from "@/entities/inbox";
import { normalizeApiError } from "@/shared/api";
import { useToast } from "@/shared/ui";

/**
 * 읽음, 미루기, 미루기 해제. 화면은 바로 바꾸고, 끝나면 서버 판정으로 다시 받는다. 실패하면 되돌린다.
 * `includeSnoozed`는 지금 화면이 미룬 항목을 싣는 조회인지다(그 캐시를 바꾼다).
 */
export function useInboxActions(includeSnoozed = false) {
  const client = useQueryClient();
  const toast = useToast();
  const key = inboxKeys.inbox(includeSnoozed);
  const optimistic = async (change: (inbox: Inbox) => Inbox) => {
    await client.cancelQueries({ queryKey: key });
    const previous = client.getQueryData<Inbox>(key);
    if (previous) client.setQueryData(key, change(previous));
    return previous;
  };
  const rollback = (
    error: unknown,
    previous: Inbox | undefined,
    message: string,
  ) => {
    if (previous) client.setQueryData(key, previous);
    toast(`${message} ${normalizeApiError(error).message}`, "error");
  };
  const settle = () => client.invalidateQueries({ queryKey: inboxKeys.all });
  const read = useMutation({
    mutationFn: (keys: readonly string[]) => inboxApi.read(keys),
    onMutate: (keys) => optimistic((inbox) => markedRead(inbox, keys)),
    onError: (error, _keys, previous) =>
      rollback(error, previous, "읽음으로 표시하지 못했어요."),
    onSettled: settle,
  });
  const snooze = useMutation({
    mutationFn: ({ key: item, until }: { key: string; until: string }) =>
      inboxApi.snooze(item, until),
    onMutate: ({ key: item, until }) =>
      optimistic((inbox) => withSnooze(inbox, item, until, includeSnoozed)),
    onError: (error, _vars, previous) =>
      rollback(error, previous, "미루지 못했어요."),
    onSettled: settle,
  });
  const unsnooze = useMutation({
    mutationFn: (item: string) => inboxApi.unsnooze(item),
    onMutate: (item) =>
      optimistic((inbox) => withSnooze(inbox, item, null, includeSnoozed)),
    onError: (error, _item, previous) =>
      rollback(error, previous, "미루기를 풀지 못했어요."),
    onSettled: settle,
  });
  return {
    read: (keys: readonly string[]) => {
      if (keys.length > 0) read.mutate(keys);
    },
    snooze: (item: string, until: string) =>
      snooze.mutate({ key: item, until }),
    unsnooze: (item: string) => unsnooze.mutate(item),
  };
}
