import assert from "node:assert/strict";
import { test } from "node:test";
import {
  discordRequired,
  isHeadAdmin,
  userDestination,
  visibleUsername,
  type User,
} from "./types";

const user: User = {
  id: "test-user",
  username: "test",
  name: "Test",
  major: null,
  role: "LEAD",
  status: "ACTIVE",
  createdAt: "2026-11-18T00:00:00Z",
  githubId: 123,
  githubLogin: "test",
  discordLinked: true,
  discordUsername: "test",
};

for (const status of ["PENDING", "REJECTED", "SUSPENDED"] as const) {
  test(`${status} users see status guidance even when Discord is linked`, () => {
    assert.equal(userDestination({ ...user, status }), "/pending");
    assert.equal(isHeadAdmin({ ...user, status }), false);
  });
}

test("an approved administrator without Discord must connect before entering work", () => {
  assert.equal(
    userDestination({ ...user, discordLinked: false }),
    "/connect-discord",
  );
});

test("approved and linked users enter their board while only LEAD sees administration", () => {
  assert.equal(userDestination(user), "/");
  assert.equal(isHeadAdmin(user), true);
  assert.equal(isHeadAdmin({ ...user, role: "MEMBER" }), false);
});

test("a legacy password account (no GitHub) enters work without Discord, as the server's AccessGate allows", () => {
  const legacy = {
    ...user,
    githubId: null,
    githubLogin: null,
    discordLinked: false,
    discordUsername: null,
  };
  assert.equal(userDestination(legacy), "/");
  for (const status of ["PENDING", "REJECTED", "SUSPENDED"] as const)
    assert.equal(userDestination({ ...legacy, status }), "/pending");
});

test("only GitHub accounts are told Discord is required", () => {
  const legacy = {
    ...user,
    githubId: null,
    githubLogin: null,
    discordLinked: false,
  };
  assert.equal(discordRequired(user), true);
  assert.equal(discordRequired(legacy), false);
});

test("GitHub 가입이 만든 gh-숫자 아이디는 화면에서 숨긴다", () => {
  assert.equal(visibleUsername("gh-265669856"), null);
  assert.equal(visibleUsername("admin"), "admin");
  assert.equal(visibleUsername("gh-team"), "gh-team");
});
