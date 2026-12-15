"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button, Dialog, InfoTip } from "@/shared/ui";
import {
  backfillPullRequestLinks,
  registerDiscordCommands,
} from "../api/tools";
import {
  backfillChangeLabels,
  backfillHeadline,
  backfillMetrics,
  commandsMessage,
  toolErrorMessage,
  type BackfillResult,
} from "../model/tools";

export function BackfillResultView({
  result,
}: {
  readonly result: BackfillResult;
}) {
  return (
    <div className="grid gap-3" aria-live="polite">
      <p role="status" className="text-sm font-semibold">
        {result.dryRun ? "미리보기: " : ""}
        {backfillHeadline(result)}
      </p>
      <dl className="stats-metrics">
        {backfillMetrics(result).map((metric) => (
          <div key={metric.label} className="stats-metric">
            <dt>{metric.label}</dt>
            <dd className="stats-metric-value">{metric.value}</dd>
          </div>
        ))}
      </dl>
      {result.links.length > 0 && (
        <ul className="list" aria-label="바뀌는 링크 목록">
          {result.links.map((link) => (
            <li
              key={`${link.taskId}-${link.repositoryFullName}-${link.number}`}
              className="list-row flex-wrap gap-y-1"
            >
              <span className="font-mono text-sm">{link.taskKey}</span>
              <span className="min-w-0 flex-1 text-sm wrap-anywhere">
                {link.repositoryFullName} #{link.number}
              </span>
              <span className="text-xs text-muted">
                {backfillChangeLabels[link.change]}
              </span>
            </li>
          ))}
        </ul>
      )}
      {result.failedRepositories.length > 0 && (
        <p role="alert" className="text-sm wrap-anywhere text-danger">
          읽지 못한 저장소: {result.failedRepositories.join(", ")}
        </p>
      )}
    </div>
  );
}

function PullRequestBackfill() {
  const [confirming, setConfirming] = useState(false);
  const preview = useMutation({
    mutationFn: () => backfillPullRequestLinks(true),
  });
  const apply = useMutation({
    mutationFn: () => backfillPullRequestLinks(false),
    onSuccess: () => setConfirming(false),
  });
  const busy = preview.isPending || apply.isPending;
  const result = apply.data ?? preview.data;
  const error = preview.error ?? apply.error;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          loading={preview.isPending}
          disabled={busy}
          onClick={() => {
            apply.reset();
            preview.mutate();
          }}
        >
          미리보기
        </Button>
        <Button
          disabled={busy || !preview.data || apply.isSuccess}
          onClick={() => setConfirming(true)}
        >
          연결하기
        </Button>
      </div>
      {error && !confirming && (
        <p role="alert" className="text-sm text-danger">
          {toolErrorMessage(error)}
        </p>
      )}
      {result && <BackfillResultView result={result} />}
      <Dialog
        open={confirming}
        onClose={() => {
          if (!apply.isPending) setConfirming(false);
        }}
        title="지난 PR을 연결할까요?"
      >
        <div className="grid gap-5">
          <p className="text-sm leading-6 text-muted">
            최근 90일 PR을 업무에 이어요. 업무 상태는 옮기지 않아요. 만든 링크는
            업무 상세에서 하나씩 해제해야 해요.
          </p>
          {apply.isError && (
            <p role="alert" className="text-sm text-danger">
              {toolErrorMessage(apply.error)}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="secondary"
              disabled={apply.isPending}
              onClick={() => setConfirming(false)}
            >
              취소
            </Button>
            <Button
              loading={apply.isPending}
              onClick={() => {
                if (!apply.isPending) apply.mutate();
              }}
            >
              연결하기
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function DiscordCommands() {
  const register = useMutation({ mutationFn: registerDiscordCommands });
  return (
    <div className="grid gap-4">
      <Button
        className="justify-self-start"
        variant="secondary"
        loading={register.isPending}
        onClick={() => {
          if (!register.isPending) register.mutate();
        }}
      >
        명령어 등록
      </Button>
      {register.isSuccess && (
        <p role="status" className="text-sm">
          {commandsMessage(register.data)}
        </p>
      )}
      {register.isError && (
        <p role="alert" className="text-sm text-danger">
          {toolErrorMessage(register.error)}
        </p>
      )}
    </div>
  );
}

export function AdminTools() {
  return (
    <div className="grid gap-10">
      <section
        className="settings-card grid gap-5"
        aria-labelledby="pr-backfill-heading"
      >
        <div className="flex items-center gap-1">
          <h2 id="pr-backfill-heading" className="text-xl font-semibold">
            지난 PR 연결
          </h2>
          <InfoTip label="지난 PR 연결 설명">
            프로젝트에 연결된 저장소에서 최근 90일 동안 갱신된 열린 PR과 머지된
            PR을 업무 키와 닫기 문구로 업무에 이어요. 미리보기는 아무것도 바꾸지
            않아요.
          </InfoTip>
        </div>
        <PullRequestBackfill />
      </section>
      <section
        className="settings-card grid gap-5"
        aria-labelledby="discord-commands-heading"
      >
        <div className="flex items-center gap-1">
          <h2 id="discord-commands-heading" className="text-xl font-semibold">
            Discord 명령어 등록
          </h2>
          <InfoTip label="Discord 명령어 등록 설명">
            팀 Discord 서버에 /hub 명령어를 등록해요. 명령어가 바뀐 배포 뒤에 한
            번 누르면 되고, 여러 번 눌러도 결과는 같아요.
          </InfoTip>
        </div>
        <DiscordCommands />
      </section>
    </div>
  );
}
