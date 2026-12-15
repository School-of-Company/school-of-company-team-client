import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import {
  applyEventWebhook,
  eventWebhookQueryKey,
  getEventWebhook,
  postEventWebhookSecret,
  putEventWebhook,
} from "../api/event-webhook";
import {
  deliveryErrorLabel,
  rotatesSecret,
  webhookRequest,
  withoutSecret,
  type EventWebhookResponse,
} from "./event-webhook";

const response: EventWebhookResponse = {
  url: "http://n8n:5678/webhook/hub",
  updatedAt: "2026-12-15T01:00:00Z",
  secret: "whsec_plain-secret",
  recentDeliveries: [
    {
      id: "d1",
      event: "TASK_CREATED",
      status: "SENT",
      attempts: 1,
      httpStatus: 200,
      lastError: null,
      createdAt: "2026-12-15T01:00:00Z",
    },
  ],
};

test("webhook request trims the url and checks only its shape", () => {
  assert.deepEqual(webhookRequest("  https://hooks.example.com/hub "), {
    body: { url: "https://hooks.example.com/hub" },
  });
  assert.deepEqual(webhookRequest("http://n8n:5678/webhook/hub"), {
    body: { url: "http://n8n:5678/webhook/hub" },
  });
  assert.ok("error" in webhookRequest("   "));
  assert.ok("error" in webhookRequest("ftp://example.com"));
  assert.ok("error" in webhookRequest("https://a b"));
  assert.ok(
    "error" in webhookRequest(`https://example.com/${"a".repeat(500)}`),
  );
});

test("only a changed existing url warns about a new secret", () => {
  assert.equal(rotatesSecret(null, "https://a.example.com"), false);
  assert.equal(
    rotatesSecret("https://a.example.com", " https://a.example.com "),
    false,
  );
  assert.equal(
    rotatesSecret("https://a.example.com", "https://b.example.com"),
    true,
  );
});

test("requests hit the s24 paths with the url body", async () => {
  const calls: unknown[][] = [];
  const original = { get: api.get, put: api.put, post: api.post };
  const reply = async (...args: unknown[]) => {
    calls.push(args);
    return { data: response };
  };
  Object.assign(api, { get: reply, put: reply, post: reply });
  try {
    const read = await getEventWebhook();
    assert.ok(!("secret" in read));
    await putEventWebhook({ url: "https://hooks.example.com/hub" });
    await postEventWebhookSecret();
  } finally {
    Object.assign(api, original);
  }
  assert.deepEqual(calls, [
    ["/api/v1/team/event-webhook"],
    ["/api/v1/team/event-webhook", { url: "https://hooks.example.com/hub" }],
    ["/api/v1/team/event-webhook/secret"],
  ]);
});

test("saving or rotating hands the secret over without caching it", async () => {
  const client = new QueryClient();
  const events: string[] = [];
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    events.push(JSON.stringify(event.query.state));
  });
  let delivered: string | null = null;
  await applyEventWebhook(
    client,
    async () => response,
    (secret) => {
      delivered = secret;
    },
  );
  unsubscribe();
  assert.equal(delivered, response.secret);
  assert.deepEqual(
    client.getQueryData(eventWebhookQueryKey),
    withoutSecret(response),
  );
  assert.equal(client.getMutationCache().getAll().length, 0);
  const caches = JSON.stringify([
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.state),
    events,
  ]);
  assert.ok(!caches.includes("whsec_plain-secret"));
});

test("saving the same url delivers nothing", async () => {
  const client = new QueryClient();
  let delivered = false;
  await applyEventWebhook(
    client,
    async () => ({ ...response, secret: null }),
    () => {
      delivered = true;
    },
  );
  assert.equal(delivered, false);
});

test("delivery errors read as short Korean text", () => {
  assert.equal(deliveryErrorLabel("timeout"), "10초 안에 응답이 없었어요");
  assert.equal(
    deliveryErrorLabel("render_failed"),
    "본문을 읽지 못해 보내지 않았어요",
  );
  assert.equal(deliveryErrorLabel("HTTP 502"), "받는 쪽이 실패로 응답했어요");
  assert.equal(deliveryErrorLabel("something_new"), "something_new");
});
