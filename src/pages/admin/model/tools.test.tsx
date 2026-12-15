import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AxiosError, AxiosHeaders } from "axios";
import { api } from "@/shared/api";
import {
  backfillPullRequestLinks,
  registerDiscordCommands,
} from "../api/tools";
import { BackfillResultView } from "../ui/AdminTools";
import {
  backfillHeadline,
  backfillMetrics,
  commandsMessage,
  toolErrorMessage,
  type BackfillResult,
} from "./tools";

const preview: BackfillResult = {
  dryRun: true,
  repositories: 3,
  pullRequestsScanned: 120,
  linksCreated: 2,
  closingUpgraded: 1,
  closingDowngraded: 0,
  links: [
    {
      taskId: "t1",
      taskKey: "HUB-12",
      repositoryFullName: "acme/web",
      number: 34,
      closing: true,
      change: "CREATED",
    },
  ],
  failedRepositories: ["acme/legacy"],
};

const httpError = (status: number, code: string) =>
  new AxiosError("fail", "ERR", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { code, message: `server ${code}` },
  });

test("backfill sends dryRun as a query and commands use PUT", async () => {
  const calls: unknown[][] = [];
  const original = { post: api.post, put: api.put };
  const reply = async (...args: unknown[]) => {
    calls.push(args);
    return { data: { registered: ["hub"] } };
  };
  Object.assign(api, { post: reply, put: reply });
  try {
    await backfillPullRequestLinks(true);
    await backfillPullRequestLinks(false);
    await registerDiscordCommands();
  } finally {
    Object.assign(api, original);
  }
  assert.deepEqual(calls, [
    [
      "/api/v1/github/pull-request-links/backfill",
      undefined,
      { params: { dryRun: true } },
    ],
    [
      "/api/v1/github/pull-request-links/backfill",
      undefined,
      { params: { dryRun: false } },
    ],
    ["/api/v1/discord/commands"],
  ]);
});

test("backfill counts read as one metrics row and a headline", () => {
  assert.deepEqual(
    backfillMetrics(preview).map((metric) => metric.value),
    [3, 120, 2, 1, 0],
  );
  assert.equal(backfillHeadline(preview), "링크 3개가 바뀌어요");
  assert.equal(
    backfillHeadline({ ...preview, dryRun: false }),
    "링크 3개를 바꿨어요",
  );
  assert.equal(
    backfillHeadline({
      ...preview,
      linksCreated: 0,
      closingUpgraded: 0,
    }),
    "바꿀 링크가 없어요",
  );
});

test("backfill result shows links and failed repositories", () => {
  const html = renderToStaticMarkup(<BackfillResultView result={preview} />);
  assert.match(html, /미리보기: 링크 3개가 바뀌어요/);
  assert.match(html, /HUB-12/);
  assert.match(html, /acme\/web #34/);
  assert.match(html, /새 링크/);
  assert.match(html, /읽지 못한 저장소: acme\/legacy/);
  const clean = renderToStaticMarkup(
    <BackfillResultView
      result={{ ...preview, links: [], failedRepositories: [] }}
    />,
  );
  assert.doesNotMatch(clean, /읽지 못한 저장소/);
  assert.doesNotMatch(clean, /<ul/);
});

test("tool errors explain permission and missing server settings", () => {
  assert.equal(
    toolErrorMessage(httpError(403, "ACCESS_DENIED")),
    "헤드 어드민만 쓸 수 있어요.",
  );
  assert.match(
    toolErrorMessage(httpError(503, "DISCORD_NOT_CONFIGURED")),
    /서버에 Discord 설정이 없어/,
  );
  assert.match(
    toolErrorMessage(httpError(503, "GITHUB_NOT_CONFIGURED")),
    /GitHub App 설정이 없어/,
  );
  assert.equal(
    toolErrorMessage(httpError(502, "DISCORD_REQUEST_FAILED")),
    "server DISCORD_REQUEST_FAILED",
  );
  assert.equal(
    commandsMessage({ registered: ["hub"] }),
    "/hub 명령어를 등록했어요.",
  );
});
