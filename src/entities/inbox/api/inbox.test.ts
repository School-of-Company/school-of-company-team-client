import assert from "node:assert/strict";
import { test } from "node:test";
import type { InternalAxiosRequestConfig } from "axios";
import { api } from "@/shared/api";
import { inboxApi, inboxQueries } from "./inbox";

async function capture(run: () => Promise<unknown>) {
  const original = api.defaults.adapter;
  const calls: InternalAxiosRequestConfig[] = [];
  api.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: {}, status: 204, statusText: "", headers: {}, config };
  };
  try {
    await run();
  } finally {
    api.defaults.adapter = original;
  }
  return calls;
}

test("읽음은 키 목록을 POST /me/inbox/read 로 보낸다", async () => {
  const [call] = await capture(() =>
    inboxApi.read(["review:1:2", "comments:a"]),
  );
  assert.equal(call?.method, "post");
  assert.equal(call?.url, "/api/v1/me/inbox/read");
  assert.deepEqual(JSON.parse(String(call?.data)), {
    keys: ["review:1:2", "comments:a"],
  });
});

test("미루기는 key 와 until 을, 해제는 unsnooze 로 key 를 보낸다", async () => {
  const calls = await capture(async () => {
    await inboxApi.snooze("attention:a", "2026-12-21");
    await inboxApi.unsnooze("attention:a");
  });
  assert.deepEqual(
    calls.map((call) => [call.url, JSON.parse(String(call.data))]),
    [
      ["/api/v1/me/inbox/snooze", { key: "attention:a", until: "2026-12-21" }],
      ["/api/v1/me/inbox/unsnooze", { key: "attention:a" }],
    ],
  );
});

test("미룬 항목 보기는 includeSnoozed=true 로 따로 된 키에 받는다", async () => {
  const plain = inboxQueries.inbox();
  const snoozed = inboxQueries.inbox(true);
  assert.notDeepEqual(plain.queryKey, snoozed.queryKey);
  const calls = await capture(async () => {
    // @ts-expect-error queryFn 컨텍스트는 쓰지 않는다
    await plain.queryFn?.({});
    // @ts-expect-error queryFn 컨텍스트는 쓰지 않는다
    await snoozed.queryFn?.({});
  });
  assert.deepEqual(
    calls.map((call) => [call.url, call.params]),
    [
      ["/api/v1/me/inbox", {}],
      ["/api/v1/me/inbox", { includeSnoozed: true }],
    ],
  );
});

test("팀 대기열은 고른 필터만 projectId, repositoryId 로 보내고 60초마다 다시 받는다", async () => {
  const calls = await capture(async () => {
    const all = inboxQueries.teamReviews("");
    const one = inboxQueries.teamReviews("p1");
    const repo = inboxQueries.teamReviews("p1", "123456");
    const repoOnly = inboxQueries.teamReviews("", "123456");
    assert.equal(all.refetchInterval, 60_000);
    for (const query of [all, one, repo, repoOnly])
      // @ts-expect-error queryFn 컨텍스트는 쓰지 않는다
      await query.queryFn?.({});
  });
  assert.deepEqual(
    calls.map((call) => [call.url, call.params]),
    [
      ["/api/v1/team/review-queue", {}],
      ["/api/v1/team/review-queue", { projectId: "p1" }],
      [
        "/api/v1/team/review-queue",
        { projectId: "p1", repositoryId: "123456" },
      ],
      ["/api/v1/team/review-queue", { repositoryId: "123456" }],
    ],
  );
});
