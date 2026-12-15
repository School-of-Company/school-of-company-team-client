import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import {
  calendarFeedQueryKey,
  createCalendarFeed,
  deleteCalendarFeed,
  getCalendarFeed,
  postCalendarFeed,
} from "../api/calendar-feed";
import type { CreatedCalendarFeed } from "./calendar-feed";

const token = "hub_cal_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcde";
const created: CreatedCalendarFeed = {
  url: `https://api.example/api/v1/public/calendar/${token}.ics`,
  teamUrl: `https://api.example/api/v1/public/calendar/${token}.ics?scope=team`,
  prefix: "hub_cal_AbCd",
  createdAt: "2026-12-15T09:00:00+09:00",
};

test("requests hit the s25 paths", async () => {
  const calls: unknown[][] = [];
  const original = { get: api.get, post: api.post, delete: api.delete };
  const reply =
    (data: unknown) =>
    async (...args: unknown[]) => {
      calls.push(args);
      return { data };
    };
  Object.assign(api, {
    get: reply({ enabled: false, prefix: null, createdAt: null }),
    post: reply(created),
    delete: reply(undefined),
  });
  try {
    assert.deepEqual(await getCalendarFeed(), {
      enabled: false,
      prefix: null,
      createdAt: null,
    });
    assert.equal(await postCalendarFeed(), created);
    await deleteCalendarFeed();
  } finally {
    Object.assign(api, original);
  }
  assert.deepEqual(calls, [
    ["/api/v1/me/calendar-feed"],
    ["/api/v1/me/calendar-feed"],
    ["/api/v1/me/calendar-feed"],
  ]);
});

test("creating a feed hands the url over without caching it", async () => {
  const client = new QueryClient();
  const events: string[] = [];
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    events.push(JSON.stringify(event.query.state));
  });
  let delivered: CreatedCalendarFeed | null = null;
  await createCalendarFeed(
    client,
    (feed) => {
      delivered = feed;
    },
    async () => created,
  );
  unsubscribe();
  assert.equal(delivered, created);
  assert.deepEqual(client.getQueryData(calendarFeedQueryKey), {
    enabled: true,
    prefix: "hub_cal_AbCd",
    createdAt: created.createdAt,
  });
  assert.equal(client.getMutationCache().getAll().length, 0);
  const caches = JSON.stringify([
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.state),
    events,
  ]);
  assert.ok(!caches.includes(token));
});
