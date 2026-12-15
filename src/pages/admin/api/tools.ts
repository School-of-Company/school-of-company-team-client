import { api } from "@/shared/api";
import type { BackfillResult, RegisteredCommands } from "../model/tools";

export const backfillPullRequestLinks = async (dryRun: boolean) =>
  (
    await api.post<BackfillResult>(
      "/api/v1/github/pull-request-links/backfill",
      undefined,
      { params: { dryRun } },
    )
  ).data;

export const registerDiscordCommands = async () =>
  (await api.put<RegisteredCommands>("/api/v1/discord/commands")).data;
