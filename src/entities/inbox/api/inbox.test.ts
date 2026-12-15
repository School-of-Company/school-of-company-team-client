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

test("미루기는 key 와 until 을, 해제는 until null 을 보낸다", async () => {
  const calls = await capture(async () => {
    await inboxApi.snooze("attention:a", "2026-12-21");
    await inboxApi.snooze("attention:a", null);
  });
  assert.deepEqual(
    calls.map((call) => [call.url, JSON.parse(String(call.data))]),
    [
      ["/api/v1/me/inbox/snooze", { key: "attention:a", until: "2026-12-21" }],
      ["/api/v1/me/inbox/snooze", { key: "attention:a", until: null }],
    ],
  );
});

test("팀 대기열은 프로젝트를 고를 때만 projectId 를 보내고 60초마다 다시 받는다", async () => {
  const calls = await capture(async () => {
    const all = inboxQueries.teamReviews("");
    const one = inboxQueries.teamReviews("p1");
    assert.equal(all.refetchInterval, 60_000);
    // @ts-expect-error queryFn 컨텍스트는 쓰지 않는다
    await all.queryFn?.({});
    // @ts-expect-error queryFn 컨텍스트는 쓰지 않는다
    await one.queryFn?.({});
  });
  assert.deepEqual(
    calls.map((call) => [call.url, call.params]),
    [
      ["/api/v1/team/review-queue", {}],
      ["/api/v1/team/review-queue", { projectId: "p1" }],
    ],
  );
});
